"""Controller: one check per route. They do not depend on each other or on a chat."""

from fastapi import APIRouter, UploadFile

from .. import views
from ..models import MAX_PHOTO_BYTES
from ..services import verification

router = APIRouter(prefix="/api", tags=["verification"])


@router.post("/mobile/send-otp")
def send_mobile_otp(body: views.Mobile) -> views.OtpSent:
    return views.OtpSent(demo_otp=verification.send_mobile_otp(body.mobile))


@router.post("/mobile/verify-otp")
def verify_mobile_otp(body: views.MobileOtp) -> views.Verified:
    verification.verify_mobile_otp(body.mobile, body.otp)
    return views.Verified()


@router.post("/aadhaar/send-otp")
def send_aadhaar_otp(body: views.Aadhaar) -> views.OtpSent:
    reference = verification.send_aadhaar_otp(body.aadhaar_number)
    demo_otp = verification.SAMPLE_OTP if verification.is_sample() else None
    return views.OtpSent(reference=reference, demo_otp=demo_otp)


@router.post("/aadhaar/verify-otp")
def verify_aadhaar_otp(body: views.AadhaarOtp) -> views.AadhaarDetails:
    return verification.verify_aadhaar_otp(body.reference, body.otp)[0]


@router.post("/pan/verify")
def verify_pan(body: views.Pan) -> views.Verified:
    verification.verify_pan(body.pan_number, body.full_name, body.date_of_birth)
    return views.Verified()


@router.post("/selfie/verify")
def verify_selfie(selfie: UploadFile, id_photo: UploadFile) -> views.Verified:
    verification.verify_selfie(
        selfie.file.read(MAX_PHOTO_BYTES), id_photo.file.read(MAX_PHOTO_BYTES)
    )
    return views.Verified()
