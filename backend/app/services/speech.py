"""Sarvam connection, and speech to text."""

from sarvamai import SarvamAI

from ..config import settings


def sarvam() -> SarvamAI:
    return SarvamAI(api_subscription_key=settings.sarvam_api_key)


def transcribe(audio: bytes, content_type: str) -> str:
    """Detects the language. "codemix" keeps English words in English inside a Hindi sentence."""
    result = sarvam().speech_to_text.transcribe(
        file=("speech", audio, content_type),
        model="saaras:v4",
        mode="codemix",
        language_code="unknown",
        keyterms=["Panchachuli Bank", "Aadhaar", "PAN", "OTP", "savings account"],
    )
    return result.transcript
