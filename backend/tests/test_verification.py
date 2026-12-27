import httpx
import pytest
from fastapi import HTTPException

from app.config import settings
from app.services import verification

MOBILE = {"mobile": "9876543210"}
PAN = {"pan_number": "aaaps1234a", "full_name": "A B", "date_of_birth": "01-02-1990"}


def test_mobile_otp_works_once_and_locks_after_five_wrong_tries(client):
    otp = client.post("/api/mobile/send-otp", json=MOBILE).json()["demo_otp"]
    check = lambda value: client.post("/api/mobile/verify-otp", json={**MOBILE, "otp": value})  # noqa: E731
    assert check(otp).json() == {"verified": True}
    assert check(otp).status_code == 422

    otp = client.post("/api/mobile/send-otp", json=MOBILE).json()["demo_otp"]
    for _ in range(5):
        assert check("000000" if otp != "000000" else "111111").status_code == 422
    assert check(otp).status_code == 422


def test_each_check_works_alone(client):
    aadhaar = {"aadhaar_number": "234567890120", "consent": True}
    sent = client.post("/api/aadhaar/send-otp", json=aadhaar).json()
    answer = {"reference": sent["reference"], "otp": sent["demo_otp"]}
    assert (
        client.post("/api/aadhaar/verify-otp", json=answer).json()["full_name"]
        == "Manoj Singh Rawat"
    )
    assert client.post("/api/pan/verify", json=PAN).json()["verified"]
    photos = {"selfie": ("a.png", b"a", "image/png"), "id_photo": ("b.png", b"b", "image/png")}
    assert client.post("/api/selfie/verify", files=photos).json() == {"verified": True}


def test_refused_values_are_not_repeated(client):
    aadhaar = {"aadhaar_number": "123456789012", "consent": True}
    response = client.post("/api/aadhaar/send-otp", json=aadhaar)
    assert response.status_code == 422
    assert "123456789012" not in response.text


PAN_MATCH = {"status": "VALID", "name_match": True, "dob_match": True}


@pytest.fixture
def deepvue(monkeypatch):
    """Answer Deepvue calls from a dictionary of path -> (status, JSON)."""

    def answer_with(answers):
        def request(method, url, **_):
            status, body = answers[url.removeprefix(settings.deepvue_base_url)]
            return httpx.Response(status, json=body)

        monkeypatch.setattr(settings, "identity_mode", "deepvue")
        monkeypatch.setattr(verification.httpx, "request", request)

    return answer_with


def test_deepvue_answers_are_read_as_documented(deepvue):
    data = {
        "name": "A B",
        "dateOfBirth": "01-01-1990",
        "gender": "F",
        "photo": "cGhvdG8=",
        "address": {"house": "1", "street": None, "state": "Gujarat", "pin": 380001},
    }
    deepvue(
        {
            "/v2/ekyc/aadhaar/generate-otp": (200, {"reference_id": 7}),
            "/v2/ekyc/aadhaar/verify-otp": (200, {"data": data}),
            "/v1/authorize": (200, {"access_token": "token"}),
            "/v1/verification/pan-name-dob": (200, {"data": PAN_MATCH}),
            "/v1/liveness-check": (200, {"data": {"is_live": True}}),
            "/v2/facematch": (200, {"data": {"match": False}}),
        }
    )
    assert verification.send_aadhaar_otp("234567890120") == "7"
    details, photo = verification.verify_aadhaar_otp("7", "123456")
    assert (details.address, photo) == ("1, Gujarat, 380001", b"photo")
    verification.verify_pan("AAAPS1234A", "A B", "01-02-1990")
    with pytest.raises(HTTPException, match="does not match"):
        verification.verify_selfie(b"selfie", b"id")


def test_customer_hears_what_went_wrong(deepvue):
    expired = {"code": 502, "sub_code": "INVALID_SESSION"}
    no_face = {"code": 200, "sub_code": "FACE_NOT_DETECTED"}
    deepvue(
        {
            "/v2/ekyc/aadhaar/verify-otp": (500, expired),
            "/v1/authorize": (200, {"access_token": "token"}),
            "/v1/liveness-check": (200, no_face),
        }
    )
    with pytest.raises(HTTPException, match="expired"):
        verification.verify_aadhaar_otp("7", "123456")
    with pytest.raises(HTTPException, match="No live face"):
        verification.verify_selfie(b"selfie", b"id")


@pytest.mark.parametrize(
    "signed_in, pan, status",
    [
        ((200, {"access_token": "t"}), (422, {}), 422),
        ((200, {"access_token": "t"}), (200, {"data": None}), 502),
        ((200, {"access_token": "t"}), (500, {}), 502),
        ((422, {}), (200, {}), 502),  # Wrong keys are not the customer's mistake.
    ],
)
def test_deepvue_problems(deepvue, signed_in, pan, status):
    deepvue({"/v1/authorize": signed_in, "/v1/verification/pan-name-dob": pan})
    with pytest.raises(HTTPException) as raised:
        verification.verify_pan("AAAPS1234A", "A B", "01-02-1990")
    assert raised.value.status_code == status


@pytest.mark.parametrize(
    "data, problem",
    [
        ({"status": "INVALID", "status_code": "F"}, "not valid"),
        ({**PAN_MATCH, "name_match": False}, "name"),
        ({**PAN_MATCH, "dob_match": False}, "birth date"),
    ],
)
def test_pan_of_another_person_is_refused(deepvue, data, problem):
    deepvue(
        {
            "/v1/authorize": (200, {"access_token": "token"}),
            "/v1/verification/pan-name-dob": (200, {"data": data}),
        }
    )
    with pytest.raises(HTTPException, match=problem):
        verification.verify_pan("AAAPS1234A", "A B", "01-02-1990")


def test_birth_date_is_sent_the_way_deepvue_wants_it(monkeypatch):
    sent = []
    monkeypatch.setattr(settings, "identity_mode", "deepvue")
    monkeypatch.setattr(verification, "sign_in", dict)
    monkeypatch.setattr(
        verification, "deepvue", lambda *_, json, **__: sent.append(json) or {"data": PAN_MATCH}
    )
    verification.verify_pan("AAAPS1234A", "A B", "15-06-1985")
    assert sent[0]["dob"] == "1985-06-15"
    with pytest.raises(HTTPException, match="real date"):
        verification.verify_pan("AAAPS1234A", "A B", "31-02-1985")
