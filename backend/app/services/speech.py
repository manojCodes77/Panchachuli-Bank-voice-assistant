"""Sarvam connection, speech to text, and text to speech."""

import base64
import re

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


def speak(text: str) -> bytes:
    """Asha's voice, as MP3. The script of the text decides the language."""
    if re.search(r"[\u0a80-\u0aff]", text):
        language, speaker = "gu-IN", "pooja_gu_customer"
    elif re.search(r"[\u0900-\u097f]", text):
        language, speaker = "hi-IN", "aparna_hi_customer"
    else:
        language, speaker = "en-IN", "aparna_hi_customer"
    # Read a phone or account number digit by digit, not as one huge number.
    text = re.sub(r"\d{5,}", lambda number: " ".join(number[0]), text)
    result = sarvam().text_to_speech.convert(
        text=text,
        language_code=language,
        speaker=speaker,
        model="bulbul:v4-flash",
        output_audio_codec="mp3",
        enable_preprocessing=True,
    )
    return base64.b64decode(result.audios[0])
