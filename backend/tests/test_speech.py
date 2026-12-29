import base64
from types import SimpleNamespace

import pytest

from app.services import speech


@pytest.mark.parametrize(
    ("text", "language"),
    [
        ("Your account is open", "en-IN"),
        ("आपका account खुल गया", "hi-IN"),
        ("तुमचे account उघडले आहे", "mr-IN"),
        ("আপনার account", "bn-IN"),
        ("ਤੁਹਾਡਾ account", "pa-IN"),
        ("તમારું account", "gu-IN"),
        ("ଆପଣଙ୍କ account", "od-IN"),
        ("உங்கள் account", "ta-IN"),
        ("మీ account", "te-IN"),
        ("ನಿಮ್ಮ account", "kn-IN"),
        ("നിങ്ങളുടെ account", "ml-IN"),
    ],
)
def test_the_script_decides_the_spoken_language(monkeypatch, text, language):
    assert spoken(monkeypatch, text)["language_code"] == language


def test_long_numbers_are_read_digit_by_digit(monkeypatch):
    assert spoken(monkeypatch, "OTP 123456, year 1995")["text"] == "OTP 1 2 3 4 5 6, year 1995"


def spoken(monkeypatch, text):
    """What speak() sends to Sarvam."""
    sent = {}

    def convert(**request):
        sent.update(request)
        return SimpleNamespace(audios=[base64.b64encode(b"mp3").decode()])

    fake = SimpleNamespace(text_to_speech=SimpleNamespace(convert=convert))
    monkeypatch.setattr(speech, "sarvam", lambda: fake)
    assert speech.speak(text) == b"mp3"
    return sent
