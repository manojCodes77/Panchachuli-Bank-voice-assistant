"""Sarvam connection, speech to text, and text to speech."""

import base64
import re

from sarvamai import SarvamAI

from ..config import settings


# Letters that show the language -> the language code, and a woman's voice for it. The first match wins.
VOICES = {
    # Marathi and Hindi share a script. These are common in Marathi, but not used in Hindi.
    r"आहे|आणि|तुमच|आपला|ळ": ("mr-IN", "ishita_mr_conversational"),
    r"[\u0900-\u0963]": ("hi-IN", "aparna_hi_customer"),
    r"[\u0980-\u09ff]": ("bn-IN", "roopa_bn_conversational"),
    # Sarvam's own Punjabi voices are men, so Asha keeps her Hindi voice.
    r"[\u0a00-\u0a7f]": ("pa-IN", "aparna_hi_customer"),
    r"[\u0a80-\u0aff]": ("gu-IN", "pooja_gu_customer"),
    r"[\u0b00-\u0b7f]": ("od-IN", "ipsita_or_customer"),
    r"[\u0b80-\u0bff]": ("ta-IN", "nila_ta_customer"),
    r"[\u0c00-\u0c7f]": ("te-IN", "bindu_te_customer"),
    r"[\u0c80-\u0cff]": ("kn-IN", "sahana_kn_customer"),
    r"[\u0d00-\u0d7f]": ("ml-IN", "anagha_ml_companion"),
}
ENGLISH = ("en-IN", "aparna_hi_customer")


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
    """Asha's voice, as MP3. The letters of the text decide the language."""
    language, speaker = next(
        (voice for letters, voice in VOICES.items() if re.search(letters, text)), ENGLISH
    )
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
