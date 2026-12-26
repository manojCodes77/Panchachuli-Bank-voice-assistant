"""The bank employee: a Sarvam agent that knows what opening an account needs.

No code here fixes the order of the steps. In each turn the agent sees what is already verified,
picks a tool or none, sees the result, and then answers.
"""

import secrets
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field, ValidationError

from .. import views
from ..config import settings
from ..models import Customer
from . import verification
from .speech import sarvam

MAX_ACTIONS = 4
MAX_HISTORY = 6  # customer messages, with everything that followed each one
# Thinks before it picks a tool: slower, but it rarely misses what the customer gave or allowed.
ACTING_MODEL = "sarvam-105b"
INDIA = timezone(timedelta(hours=5, minutes=30))

# (language, script) from Sarvam -> what the answer should be written in
LANGUAGES = {
    ("hi-IN", "Deva"): "Hindi. Keep the English words the customer mixes in, such as account",
    ("gu-IN", "Gujr"): "Gujarati. Keep the English words the customer mixes in",
    ("gu-IN", "Latn"): "Gujarati written in English letters",
    ("en-IN", "Latn"): "English",
}
HINGLISH = "a natural mix of Hindi and English, written in English letters"

# chat_id -> recent messages, and the language to answer in. Not stored in MySQL, because they can hold ID numbers.
conversations: dict[str, list[dict[str, Any]]] = {}
languages: dict[str, str] = {}

EMPLOYEE = """You are Asha, a friendly employee of Panchachuli Bank, a fictional bank, in a chat.
Your main work is to open savings accounts. That is the only account type.

You keep track of what is done and what comes next. The usual order is mobile number, account type,
Aadhaar, PAN, personal details, selfie, and then opening the account, but follow the customer if they
give something earlier. No documents need to be uploaded.

You should not answer other irrelevent questions, like what's today's weather, do some mathematical calculations.
But you can do small talks with customer .
Answer general knowledge from what you know, and say if it may have changed since.
Never invent an interest rate, fee, account number, bank service, message or news. Say that you do not
know.
Never guess or complete a value that the customer did not give.
If something is incorrect or unclear , demand from the customer but in a polite manner. """

STATE = """Date and time in India: {now}
Verified and saved for this customer:
{facts}
Still needed, in the usual order:
{needed}"""

NEEDS = {
    "Mobile number": "ask for the 10-digit number, send an OTP, then check it",
    "Account type": "ask if a savings account is right, then save it",
    "Aadhaar": "ask for the 12-digit number and for permission to check it, both together, "
    "send an OTP, then check it",
    "PAN": "ask for the PAN number, then check it",
    "Personal details": "read out the name, birth date and address from Aadhaar and ask if they are "
    "correct, and ask for email and occupation, then save them",
    "Selfie": "after Aadhaar, open the camera and ask the customer to press Take selfie",
    "Account opened": "after all of the above, ask for the go-ahead, then open the account",
}

ACT = """Decide now if a tool must run for the customer's latest message.
- If the customer has given every value a tool needs, call it. Do not ask again.
- If a value is missing, incomplete or only guessed, call no_tool.
- Turn spoken numbers into digits and remove spaces.
- If the tool you need has already run for this message, call no_tool."""

ANSWER = """Now answer the customer.
- Reply only in {language}.
- At most three short sentences, without lists or formatting. Write numbers in digits.
- Answer their latest question first, and do not repeat answers to earlier questions.
  Then, if the account is not open yet, ask for the first thing that is still needed. Do not mention
  later steps.
- Say that something was sent, checked, saved or opened only if a tool result or the saved facts say
  so. If no OTP is waiting, do not ask for one.
- If a tool reports a problem, explain it simply."""

NOTHING_RAN = "\n- No tool ran for this message, so nothing new was sent, checked, saved or opened."


@dataclass
class Turn:
    customer: Customer
    open_camera: bool = False
    # Shown on screen, never sent to the model.
    demo_otp: str | None = None
    tools_run: list[str] = field(default_factory=list)


# The tools. Each docstring tells the agent when to use it.


class Nothing(BaseModel):
    pass


class GivenOtp(BaseModel):
    otp: views.Otp


class Details(BaseModel):
    account_type: Literal["savings"] | None = None
    aadhaar_details_confirmed: bool | None = Field(
        None, description="true only after the customer said the Aadhaar details are correct"
    )
    email: str | None = Field(None, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    occupation: str | None = Field(None, min_length=1, max_length=100)


class City(BaseModel):
    city: str = Field(description="City name in English")


def no_tool(turn: Turn, _: Nothing) -> str:
    """Do nothing, because the customer asked something or a value is missing."""
    return ""


def send_mobile_otp(turn: Turn, given: views.Mobile) -> str:
    """Send an OTP to the customer's mobile number. Also use it to resend."""
    turn.demo_otp = verification.send_mobile_otp(given.mobile)
    turn.customer.mobile, turn.customer.mobile_verified = given.mobile, False
    return "OTP sent. Ask for the 6 digits."


def verify_mobile_otp(turn: Turn, given: GivenOtp) -> str:
    """Check the OTP the customer received for their mobile number."""
    if not turn.customer.mobile:
        raise HTTPException(422, "No mobile number was given yet")
    verification.verify_mobile_otp(turn.customer.mobile, given.otp)
    turn.customer.mobile_verified = True
    return "Mobile number verified."


def send_aadhaar_otp(turn: Turn, given: views.Aadhaar) -> str:
    """Send an Aadhaar OTP, once the customer gave the number and allowed the check.

    Words such as "yes", "you can check it" or "aap check kar sakte ho" are permission, also in the
    same message as the number. The number alone is not.
    Do not send it again while an OTP is waiting, unless the customer asks for a new one.
    """
    turn.customer.aadhaar_reference = verification.send_aadhaar_otp(given.aadhaar_number)
    turn.customer.aadhaar_last4 = given.aadhaar_number[-4:]
    turn.demo_otp = verification.SAMPLE_OTP if verification.is_sample() else None
    return "OTP sent to the Aadhaar-linked mobile. Ask for the 6 digits."


def verify_aadhaar_otp(turn: Turn, given: GivenOtp) -> str:
    """Check the Aadhaar OTP and fetch the customer's details."""
    if not turn.customer.aadhaar_reference:
        raise HTTPException(422, "Send an Aadhaar OTP first")
    details, photo = verification.verify_aadhaar_otp(turn.customer.aadhaar_reference, given.otp)
    for name, value in details.model_dump().items():
        setattr(turn.customer, name, value)
    turn.customer.id_photo, turn.customer.aadhaar_reference = photo, None
    turn.customer.details_confirmed = turn.customer.selfie_verified = False
    return f"Aadhaar verified: {details.model_dump_json()}"


def verify_pan(turn: Turn, given: views.Pan) -> str:
    """Check the customer's PAN: 5 letters, 4 digits, 1 letter."""
    turn.customer.pan_name = verification.verify_pan(given.pan_number)
    turn.customer.pan_masked = f"XXXXX{given.pan_number[5:9]}X"
    return "PAN verified."


def save_details(turn: Turn, given: Details) -> str:
    """Save the account type, email, occupation, or that the Aadhaar details are correct."""
    saved = given.model_dump(exclude_none=True)
    if saved.pop("aadhaar_details_confirmed", False):
        if not turn.customer.full_name:
            raise HTTPException(422, "Aadhaar is not verified yet, so there is nothing to confirm")
        turn.customer.details_confirmed = True
    for name, value in saved.items():
        setattr(turn.customer, name, value)
    return "Saved."


def open_camera(turn: Turn, _: Nothing) -> str:
    """Open the camera on the customer's screen when it is time for the selfie."""
    if not turn.customer.id_photo:
        raise HTTPException(422, "The selfie is compared with the Aadhaar photo. Do Aadhaar first")
    turn.open_camera = True
    return "The camera is open. Ask the customer to press Take selfie."


def open_account(turn: Turn, _: Nothing) -> str:
    """Open the account, after everything is done and the customer said to go ahead."""
    customer = turn.customer
    if customer.account_number:
        return f"Already open. Account number {customer.account_number}"
    # The agent can be wrong or be tricked, so the last action checks the facts itself.
    missing = [name for name, done in customer.progress().items() if not done][:-1]
    if missing:
        raise HTTPException(422, f"Not done yet: {', '.join(missing)}")
    if not names_match(customer.full_name or "", customer.pan_name or ""):
        raise HTTPException(422, "The names on the Aadhaar and PAN do not match")
    customer.account_number = str(secrets.randbelow(9 * 10**11) + 10**11)
    customer.id_photo = None
    return f"Account opened. Account number {customer.account_number}"


TOOLS: dict[str, tuple[Callable[[Turn, Any], str], type[BaseModel]]] = {
    "no_tool": (no_tool, Nothing),
    "send_mobile_otp": (send_mobile_otp, views.Mobile),
    "verify_mobile_otp": (verify_mobile_otp, GivenOtp),
    "send_aadhaar_otp": (send_aadhaar_otp, views.Aadhaar),
    "verify_aadhaar_otp": (verify_aadhaar_otp, GivenOtp),
    "verify_pan": (verify_pan, views.Pan),
    "save_details": (save_details, Details),
    "open_camera": (open_camera, Nothing),
    "open_account": (open_account, Nothing),
}
TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": name,
            "description": run.__doc__,
            "parameters": given.model_json_schema(),
        },
    }
    for name, (run, given) in TOOLS.items()
]


def names_match(first: str, second: str) -> bool:
    """Allow a missing middle name or different word order, but not a single shared word."""
    a, b = set(first.casefold().split()), set(second.casefold().split())
    return a == b or (len(a & b) >= 2 and (a <= b or b <= a))


def reply(customer: Customer, message: str, typed: bool = True) -> tuple[str, Turn]:
    """Answer one message, running tools first where needed. The caller saves the customer.

    `typed` is False when the app, not the customer, wrote the message.
    """
    turn = Turn(customer)
    history = conversations.get(customer.chat_id, [])
    messages = [*history, {"role": "user", "content": message}]

    # Acting and answering are separate calls. In one call, Sarvam sometimes said that a check had
    # passed without running it.
    while len(turn.tools_run) < MAX_ACTIONS:
        call = choose_tool(customer, messages, first=not turn.tools_run)
        if call is None or call.function.name in turn.tools_run:
            break
        result = run_tool(turn, call.function.name, call.function.arguments)
        messages.append({"role": "assistant", "tool_calls": [call.model_dump()]})
        messages.append({"role": "tool", "tool_call_id": call.id, "content": result})

    language = detect_language(customer.chat_id, message if typed else "")
    task = ANSWER.format(language=language) + ("" if turn.tools_run else NOTHING_RAN)
    answer = ask_sarvam(customer, messages, task)
    text = (answer.content or "").strip()
    if not text:
        raise HTTPException(502, "The assistant is not available right now")
    # Tool calls stay in the history, so that the agent knows what it already did.
    messages.append({"role": "assistant", "content": text})
    starts = [i for i, m in enumerate(messages) if m["role"] == "user"]
    conversations[customer.chat_id] = messages[starts[-MAX_HISTORY:][0] :]
    return text, turn


def detect_language(chat_id: str, message: str) -> str:
    """The language to answer in. A number, code or single word does not change it."""
    if sum(any(letter.isalpha() for letter in word) for word in message.split()) >= 3:
        found = sarvam().text.identify_language(input=message[:1000])
        other = HINGLISH if found.script_code == "Latn" else "the language of the customer"
        languages[chat_id] = LANGUAGES.get((found.language_code, found.script_code), other)
    return languages.get(chat_id, "English")


def choose_tool(customer: Customer, messages: list[dict[str, Any]], first: bool) -> Any:
    thinking = {"model": ACTING_MODEL, "reasoning_effort": "low"} if first else {}
    # tool_choice "required" made Sarvam invent missing values, so no_tool is offered instead.
    answer = ask_sarvam(
        customer,
        messages,
        ACT,
        tools=TOOL_DEFINITIONS,
        tool_choice="auto",
        parallel_tool_calls=False,
        **thinking,
    )
    call = answer.tool_calls[0] if answer.tool_calls else None
    return None if call is None or call.function.name == "no_tool" else call


def run_tool(turn: Turn, name: str, arguments: str) -> str:
    """Run a tool and return its result, or a problem the agent can explain."""
    turn.tools_run.append(name)
    if name not in TOOLS:
        return "Problem: there is no such tool"
    run, given = TOOLS[name]
    try:
        return run(turn, given.model_validate_json(arguments or "{}"))
    except ValidationError as error:
        fields = sorted({str(e["loc"][0]) for e in error.errors() if e["loc"]})
        return f"Problem: missing or not valid: {', '.join(fields)}"
    except HTTPException as error:
        return f"Problem: {error.detail}"


WAITING = "sent. If the customer now gives 6 digits, that is this OTP: call {}"


def describe(customer: Customer) -> str:
    """The saved facts, as the agent sees them."""
    facts = {
        "Mobile number": customer.mobile if customer.mobile_verified else None,
        "Mobile OTP": WAITING.format("verify_mobile_otp")
        if customer.mobile and not customer.mobile_verified
        else None,
        "Account type": customer.account_type,
        "Aadhaar OTP": WAITING.format("verify_aadhaar_otp") if customer.aadhaar_reference else None,
        "Name from Aadhaar": customer.full_name,
        "Birth date from Aadhaar": customer.date_of_birth,
        "Address from Aadhaar": customer.address,
        "Customer confirmed the Aadhaar details": "yes" if customer.details_confirmed else None,
        "PAN": customer.pan_masked,
        "Email": customer.email,
        "Occupation": customer.occupation,
        "Selfie": "matched" if customer.selfie_verified else None,
        "Account number": customer.account_number,
    }
    return "\n".join(f"- {name}: {value}" for name, value in facts.items() if value) or "- nothing"


def ask_sarvam(
    customer: Customer, messages: list[dict[str, Any]], task: str, **options: Any
) -> Any:
    state = STATE.format(
        now=datetime.now(INDIA).strftime("%A %d %B %Y, %H:%M"),
        facts=describe(customer),
        needed="\n".join(
            f"- {n}: {NEEDS[n]}" for n, done in customer.progress().items() if not done
        )
        or "- nothing",
    )
    request = {
        "model": settings.sarvam_chat_model,
        # Thinking took 4 to 10 seconds and sometimes left no reply.
        "reasoning_effort": "none",
        "temperature": 0.2,
        "max_tokens": 2048,
        **options,
    }
    # The state comes last, because Sarvam gave it less weight at the start.
    response = sarvam().chat.completions_v2(
        messages=[
            {"role": "system", "content": EMPLOYEE},
            *messages,
            {"role": "system", "content": f"{state}\n\n{task}"},
        ],
        **request,
    )
    return response.choices[0].message
