"""Controller: talk to the bank employee by text, voice or selfie."""

import logging

from fastapi import APIRouter, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session as DbSession

from .. import views
from ..models import MAX_PHOTO_BYTES, Customer, Session
from ..services import agent, speech, verification

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["chat"])


@router.post("/chat")
def chat(body: views.ChatMessage) -> views.ChatReply:
    with Session() as db:
        if body.chat_id is None:
            customer = Customer()
            db.add(customer)
            db.commit()
        else:
            customer = find(db, body.chat_id)
        return answer(db, customer, body.message)


@router.post("/chat/{chat_id}/selfie")
def selfie(chat_id: str, selfie: UploadFile) -> views.ChatReply:
    """Check the selfie against the Aadhaar photo, then let the employee react to the result."""
    photo = selfie.file.read(MAX_PHOTO_BYTES + 1)
    if selfie.content_type not in ("image/jpeg", "image/png") or len(photo) > MAX_PHOTO_BYTES:
        raise HTTPException(422, "The selfie must be a JPEG or PNG photo of at most 5 MB")
    with Session() as db:
        customer = find(db, chat_id)
        if customer.id_photo is None:
            raise HTTPException(422, "Aadhaar must be verified before the selfie")
        try:
            verification.verify_selfie(photo, customer.id_photo)
            customer.selfie_verified = True
            db.commit()
            agent.note_outage(customer, "selfie")
            event = "(I took the selfie. It matched the Aadhaar photo.)"
        except HTTPException as error:
            event = f"(I took the selfie. Problem: {error.detail})"
            agent.note_outage(customer, "selfie", error)
        return answer(db, customer, event, typed=False)


@router.post("/speech-to-text")
def speech_to_text(audio: UploadFile) -> views.Transcript:
    # Browsers send "audio/webm;codecs=opus". Sarvam wants only the first part.
    content_type = (audio.content_type or "audio/wav").split(";")[0]
    try:
        return views.Transcript(text=speech.transcribe(audio.file.read(), content_type))
    except Exception as error:
        raise unavailable(error) from None


@router.post("/text-to-speech")
def text_to_speech(body: views.SpokenText) -> Response:
    """Asha's voice for the live conversation."""
    try:
        return Response(speech.speak(body.text), media_type="audio/mpeg")
    except Exception as error:
        raise unavailable(error) from None


def find(db: DbSession, chat_id: str) -> Customer:
    customer = db.get(Customer, chat_id)
    if customer is None:
        raise HTTPException(404, "Chat not found")
    return customer


def answer(db: DbSession, customer: Customer, message: str, typed: bool = True) -> views.ChatReply:
    try:
        text, turn = agent.reply(customer, message, typed)
    except Exception as error:
        raise unavailable(error) from None
    finally:
        db.commit()  # Keep what a tool already verified, even if the answer failed.
    progress = customer.progress()
    # The agent sometimes asks for the selfie without opening the camera.
    selfie_is_next = [name for name, done in progress.items() if not done][:1] == ["Selfie"]
    return views.ChatReply(
        chat_id=customer.chat_id,
        reply=text,
        progress=progress,
        open_camera=turn.open_camera or selfie_is_next,
        demo_otp=turn.demo_otp,
    )


def unavailable(error: Exception) -> HTTPException:
    # Log the type only: the full error can repeat what the customer said.
    status = getattr(error, "status_code", None)
    logger.error("Sarvam call failed: %s (HTTP status %s)", type(error).__name__, status)
    return HTTPException(502, "The assistant is not available right now")
