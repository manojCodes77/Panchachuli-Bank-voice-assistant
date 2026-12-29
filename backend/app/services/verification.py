"""Mobile, Aadhaar, PAN and selfie checks. Each works alone and knows nothing about the others.

Problems are HTTPExceptions, and never repeat an Aadhaar or PAN number.
"""

import base64
import logging
import secrets
import time
from datetime import datetime
from typing import Any

import httpx
from fastapi import HTTPException

from ..config import settings
from ..views import AadhaarDetails

logger = logging.getLogger(__name__)

SAMPLE_OTP = "123456"
OTP_SECONDS = 300
MAX_OTP_TRIES = 5

# Deepvue's reasons that the customer can do something about.
CUSTOMER_PROBLEMS = {
    "AADHAAR_MOBILE_NOT_LINKED": "No mobile number is linked to this Aadhaar",
    "VERIFICATION_PENDING": "An OTP was already sent. Please wait a little before asking again",
    "INVALID_SESSION": "The OTP has expired. Please request a new one",
    "NO_FACE_DETECTED": "No face was seen. Please take the selfie again",
}

# mobile -> [otp, expiry, wrong tries]. Kept in memory: an OTP lives five minutes.
mobile_otps: dict[str, list[Any]] = {}


def is_sample() -> bool:
    return settings.identity_mode == "sample"


def send_mobile_otp(mobile: str) -> str:
    """No SMS provider is connected, so the OTP is returned to show on screen."""
    otp = f"{secrets.randbelow(10**6):06}"
    mobile_otps[mobile] = [otp, time.time() + OTP_SECONDS, 0]
    return otp


def verify_mobile_otp(mobile: str, otp: str) -> None:
    sent = mobile_otps.get(mobile)
    if sent is None or time.time() > sent[1] or sent[2] >= MAX_OTP_TRIES:
        raise HTTPException(422, "Please request a new OTP")
    if otp != sent[0]:
        sent[2] += 1
        raise HTTPException(422, "The OTP is not correct")
    del mobile_otps[mobile]


def send_aadhaar_otp(aadhaar_number: str) -> str:
    """Send an OTP to the Aadhaar-linked mobile and return a reference for the next call."""
    if is_sample():
        return "sample"
    return str(ekyc("generate-otp", aadhaar_number=aadhaar_number)["reference_id"])


def verify_aadhaar_otp(reference: str, otp: str) -> tuple[AadhaarDetails, bytes]:
    """The customer's Aadhaar details and photo."""
    if is_sample():
        if otp != SAMPLE_OTP:
            raise HTTPException(422, "The Aadhaar OTP is not correct")
        details = AadhaarDetails(
            full_name="Manoj Singh Rawat",
            date_of_birth="01-01-1995",
            gender="M",
            address="Kilkot, Ranikhet Range, Uttarakhand, 263645",
        )
        return details, b"sample-photo"
    data = ekyc("verify-otp", reference_id=reference, otp=otp)["data"]
    parts = ("house", "street", "landmark", "locality", "vtc", "district", "state", "pin")
    details = AadhaarDetails(
        full_name=data["name"],
        date_of_birth=data["dateOfBirth"],
        gender=data["gender"],
        address=", ".join(str(data["address"][p]) for p in parts if data["address"].get(p)),
    )
    return details, base64.b64decode(data["photo"])


def verify_pan(pan_number: str, full_name: str, date_of_birth: str) -> None:
    """Refuse a PAN that is not valid or belongs to another name or birth date (DD-MM-YYYY)."""
    try:
        dob = datetime.strptime(date_of_birth, "%d-%m-%Y").strftime("%Y-%m-%d")
    except ValueError:
        raise HTTPException(422, "The birth date is not a real date") from None
    if is_sample():
        return
    body = {
        "pan_number": pan_number,
        "name": full_name,
        "dob": dob,
        "consent": "Y",
        "purpose": "account opening",
    }
    data = deepvue("POST", "/v1/verification/pan-name-dob", headers=sign_in(), json=body)["data"]
    if data["status"] != "VALID":
        raise HTTPException(422, "This PAN is not valid")
    if not data["name_match"]:
        raise HTTPException(422, "The name on this PAN is different")
    if not data["dob_match"]:
        raise HTTPException(422, "The birth date on this PAN is different")


def verify_selfie(selfie: bytes, id_photo: bytes) -> None:
    """Refuse a selfie that is not a live face or does not match the ID photo."""
    if is_sample():
        return
    headers = sign_in()
    image = {"image": base64.b64encode(selfie).decode()}
    live = deepvue("POST", "/v1/liveness-check", headers=headers, json=image)
    # Without a face, Deepvue sends no "data".
    if not live.get("data", {}).get("is_live"):
        raise HTTPException(422, "No live face was seen. Please take the selfie again")
    photos = {"file_a": ("id.jpg", id_photo), "file_b": ("selfie.jpg", selfie)}
    if not deepvue("POST", "/v2/facematch", headers=headers, files=photos)["data"]["match"]:
        raise HTTPException(422, "The selfie does not match the Aadhaar photo")


class Answer(dict[str, Any]):
    """Deepvue's JSON. A missing or empty field is a service problem, not a crash."""

    def __init__(self, fields: dict[str, Any]):
        super().__init__({name: value for name, value in fields.items() if value is not None})

    def __missing__(self, key: str) -> Any:
        raise HTTPException(502, "The identity service sent an unexpected answer")


def deepvue(method: str, path: str, headers: dict[str, str], **options: Any) -> Answer:
    headers = {"x-api-key": settings.deepvue_client_secret, **headers}
    try:
        response = httpx.request(
            method, settings.deepvue_base_url + path, headers=headers, timeout=60, **options
        )
        answer = response.json(object_hook=Answer)
    except (httpx.HTTPError, ValueError):
        # "from None" because the original error can contain the ID number in its URL.
        raise HTTPException(502, "The identity service is not available right now") from None
    if isinstance(answer, Answer) and answer.get("sub_code") in CUSTOMER_PROBLEMS:
        raise HTTPException(422, CUSTOMER_PROBLEMS[answer["sub_code"]])
    if response.status_code in (400, 409, 422):
        raise HTTPException(422, "The identity service did not accept these details")
    if response.is_error or not isinstance(answer, Answer):
        # The customer does not see the reason, such as IP_NOT_ALLOWLISTED, so it is logged here.
        reason = answer.get("sub_code") if isinstance(answer, Answer) else None
        logger.error("Deepvue refused: %s (HTTP status %s)", reason, response.status_code)
        raise HTTPException(502, "The identity service is not available right now")
    return answer


def ekyc(action: str, **params: str) -> Answer:
    return deepvue(
        "POST",
        f"/v2/ekyc/aadhaar/{action}",
        headers={"client-id": settings.deepvue_client_id, "X-Deepvue-Origin": "acme-web"},
        params={**params, "consent": "Y", "purpose": "account opening"},
    )


def sign_in() -> dict[str, str]:
    keys = {
        "client_id": (None, settings.deepvue_client_id),
        "client_secret": (None, settings.deepvue_client_secret),
    }
    try:
        token = deepvue("POST", "/v1/authorize", headers={}, files=keys)["access_token"]
    except HTTPException:
        raise HTTPException(502, "The identity service is not available right now") from None
    return {"Authorization": f"Bearer {token}"}
