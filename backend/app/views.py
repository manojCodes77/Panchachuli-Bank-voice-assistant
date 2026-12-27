"""View: the JSON that comes in and goes out. FastAPI refuses a request that does not fit."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Otp = Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]


class Mobile(BaseModel):
    mobile: str = Field(pattern=r"^[6-9][0-9]{9}$", description="10-digit Indian mobile number")


class MobileOtp(Mobile):
    otp: Otp


class Aadhaar(BaseModel):
    aadhaar_number: str = Field(pattern=r"^[2-9][0-9]{11}$", description="All 12 digits")
    consent: Literal[True] = Field(description="The customer clearly agreed to the Aadhaar check")


class AadhaarOtp(BaseModel):
    reference: str
    otp: Otp


class AadhaarDetails(BaseModel):
    full_name: str
    date_of_birth: str
    gender: str
    address: str


class Pan(BaseModel):
    pan_number: Annotated[
        str, StringConstraints(to_upper=True, pattern=r"^[A-Za-z]{5}[0-9]{4}[A-Za-z]$")
    ]
    full_name: str = Field(min_length=2, max_length=150, description="Exactly as on the Aadhaar")
    date_of_birth: str = Field(
        pattern=r"^[0-9]{2}-[0-9]{2}-[0-9]{4}$", description="DD-MM-YYYY, exactly as on the Aadhaar"
    )


class OtpSent(BaseModel):
    reference: str | None = None
    demo_otp: str | None = Field(description="Null when a real OTP went to the phone")


class Verified(BaseModel):
    verified: Literal[True] = True


class ChatMessage(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    chat_id: str | None = Field(None, description="Leave out to start a new chat")


class ChatReply(BaseModel):
    chat_id: str
    reply: str
    progress: dict[str, bool]
    open_camera: bool = Field(description="The page should let the customer take a selfie")
    demo_otp: str | None


class Transcript(BaseModel):
    text: str


class SpokenText(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
