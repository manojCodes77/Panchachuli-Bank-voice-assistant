"""The seven steps of opening a savings account, in the order they must happen."""

from pydantic import BaseModel


class Step(BaseModel):
    id: str
    title: str


STEPS = [
    Step(id="mobile_otp", title="Mobile number and OTP"),
    Step(id="account_type", title="Account type"),
    Step(id="aadhaar", title="Aadhaar verification"),
    Step(id="pan", title="PAN verification"),
    Step(id="personal_details", title="Personal details"),
    Step(id="selfie", title="Selfie check"),
    Step(id="account_created", title="Account created"),
]
