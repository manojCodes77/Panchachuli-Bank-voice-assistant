import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.controllers import chat as controller
from app.services import agent, speech

SELFIE = {"selfie": ("selfie.jpg", b"photo", "image/jpeg")}
PAN = {
    "pan_number": "AAAPS1234A",
    "full_name": "Manoj Singh Rawat",
    "date_of_birth": "01-01-1995",
}
DETAILS = {
    "aadhaar_details_confirmed": True,
    "email": "a@example.com",
    "occupation": "Teacher",
}


@pytest.fixture
def talk(client, monkeypatch):
    """Send one message while a script plays Sarvam: (tool, values) runs a tool, text answers."""
    chat = {}

    def talk(*script, message="Hello", path="/api/chat", **request):
        turns, requests = list(script), []

        def completions(**request):
            requests.append(request)
            is_action = "tools" in request
            if is_action and (not turns or isinstance(turns[0], str)):
                return reply_with(None, None)
            turn = turns.pop(0) if is_action or turns else "ok"
            return reply_with(turn, None) if isinstance(turn, str) else reply_with(None, turn)

        def language(input):
            return SimpleNamespace(language_code="hi-IN", script_code="Latn")

        fake = SimpleNamespace(
            chat=SimpleNamespace(completions_v2=completions),
            text=SimpleNamespace(identify_language=language),
        )
        monkeypatch.setattr(agent, "sarvam", lambda: fake)
        request = request or {"json": {"message": message, "chat_id": chat.get("id")}}
        response = client.post(path.replace("ID", chat.get("id", "")), **request)
        assert response.status_code == 200, response.text
        body = response.json()
        chat["id"] = body["chat_id"]
        return body, requests

    return talk


def reply_with(content, call):
    calls = None
    if call:
        function = {"name": call[0], "arguments": json.dumps(call[1])}
        dump = {"id": "1", "type": "function", "function": function}
        calls = [
            SimpleNamespace(id="1", function=SimpleNamespace(**function), model_dump=lambda: dump)
        ]
    message = SimpleNamespace(content=content, tool_calls=calls)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def test_customer_opens_an_account_in_any_order(talk, client):
    talk(("save_details", {"account_type": "savings"}), "Mobile?")
    body, _ = talk(("send_aadhaar_otp", {"aadhaar_number": "234567890120", "consent": True}), "?")
    talk(("verify_aadhaar_otp", {"otp": body["demo_otp"]}), "PAN?")
    body, _ = talk(("open_camera", {}), "Take it")
    assert body["open_camera"]
    body, _ = talk("Matched", path="/api/chat/ID/selfie", files=SELFIE)
    assert body["progress"]["Selfie"]

    body, requests = talk(("open_account", {}), "Not yet")
    assert "Mobile number, PAN, Personal details" in json.dumps(requests[-1]["messages"])
    assert not body["progress"]["Account opened"]

    body, requests = talk(("send_mobile_otp", {"mobile": "9876543210"}), "OTP?")
    otp = body["demo_otp"]
    assert otp not in json.dumps(requests)
    talk(("verify_mobile_otp", {"otp": otp}), "ok")
    talk(("verify_pan", PAN), "ok")
    body, _ = talk(("save_details", DETAILS), ("open_account", {}), "Opened")
    assert all(body["progress"].values())


def test_pan_is_checked_only_with_the_aadhaar_name_and_birth_date(talk):
    _, requests = talk(("verify_pan", PAN), "Aadhaar first")
    assert "Do Aadhaar first" in requests[-1]["messages"][-2]["content"]
    talk(("send_aadhaar_otp", {"aadhaar_number": "234567890120", "consent": True}), "?")
    talk(("verify_aadhaar_otp", {"otp": "123456"}), "PAN?")
    body, requests = talk(("verify_pan", {**PAN, "full_name": "Someone Else"}), "Sorry")
    assert "from Aadhaar" in requests[-1]["messages"][-2]["content"]
    assert not body["progress"]["PAN"]


def test_customer_is_asked_to_try_later_when_every_check_is_down(talk, monkeypatch):
    def refuse(*_):
        raise HTTPException(502, "The identity service is not available right now")

    aadhaar = ("send_aadhaar_otp", {"aadhaar_number": "234567890120", "consent": True})
    talk(aadhaar, "OTP?")
    talk(("verify_aadhaar_otp", {"otp": "123456"}), "PAN?")
    monkeypatch.setattr(agent.verification, "send_aadhaar_otp", refuse)
    monkeypatch.setattr(agent.verification, "verify_selfie", refuse)
    # The PAN check is in the script, but it must not run after the refusal.
    _, requests = talk(aadhaar, "Later", ("verify_pan", PAN))
    assert agent.TRY_LATER in requests[-1]["messages"][-1]["content"]
    assert len(requests) == 2
    # Another value does not end the outage. Only the same check does.
    _, requests = talk(("save_details", {"email": "a@example.com"}), "Later")
    assert agent.TRY_LATER in requests[-1]["messages"][-1]["content"]
    monkeypatch.setattr(agent.verification, "send_aadhaar_otp", lambda _: "sample")
    _, requests = talk(aadhaar, "OTP?")
    assert agent.NEXT_STEP in requests[-1]["messages"][-1]["content"]
    _, requests = talk("Later", path="/api/chat/ID/selfie", files=SELFIE)
    assert agent.TRY_LATER in requests[-1]["messages"][-1]["content"]


def test_a_wrong_otp_can_be_corrected_at_once(talk):
    talk(("send_aadhaar_otp", {"aadhaar_number": "234567890120", "consent": True}), "OTP?")
    _, requests = talk(("verify_aadhaar_otp", {"otp": "111111"}), "Again?")
    assert agent.NEXT_STEP in requests[-1]["messages"][-1]["content"]


def test_problems_are_given_to_the_agent_without_the_value(talk):
    _, requests = talk(("send_mobile_otp", {"mobile": "12345"}), "Please repeat it.")
    assert requests[-1]["messages"][-2]["content"] == "Problem: missing or not valid: mobile"


def test_answer_uses_the_language_of_the_customer(talk):
    hinglish = agent.describe_language("hi-IN", "Latn")
    _, requests = talk("Haan ji", message="mujhe savings account open karna hai")
    assert hinglish in requests[-1]["messages"][-1]["content"]
    _, requests = talk("Haan ji", message="123456")
    assert hinglish in requests[-1]["messages"][-1]["content"]


def test_a_short_first_message_in_an_indian_script_sets_the_language(talk):
    talk("ok", message="வணக்கம்")
    assert list(agent.languages.values())[-1] == agent.describe_language("hi-IN", "Latn")


@pytest.mark.parametrize("code", agent.LANGUAGES)
def test_every_language_has_a_voice(code):
    voices = [*speech.VOICES.values(), speech.ENGLISH]
    assert code in [language for language, _ in voices]


def test_sarvam_failure_is_502(client, monkeypatch):
    def broken():
        raise RuntimeError("service down")

    monkeypatch.setattr(agent, "sarvam", broken)
    assert client.post("/api/chat", json={"message": "Hello"}).status_code == 502


def test_unknown_chat_is_404(client):
    assert client.post("/api/chat", json={"message": "Hi", "chat_id": "x"}).status_code == 404


def test_browser_recording_is_transcribed(client, monkeypatch):
    monkeypatch.setattr(controller.speech, "transcribe", lambda audio, kind: f"{audio} {kind}")
    recording = {"audio": ("speech", b"abc", "audio/webm;codecs=opus")}
    assert client.post("/api/speech-to-text", files=recording).json()["text"] == "b'abc' audio/webm"


def test_personal_requests_are_declined_and_forgotten(talk):
    _, requests = talk(("decline", {}), "I can only help with banking")
    assert "Do not give any part of the answer" in requests[-1]["messages"][-1]["content"]
    _, requests = talk("Hello")
    assert "I can only help with banking" not in json.dumps(requests[-1]["messages"])
