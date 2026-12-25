from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

client = TestClient(app)


def test_steps_start_with_mobile_and_end_with_the_account():
    steps = client.get("/api/steps").json()
    assert len(steps) == 7
    assert steps[0]["id"] == "mobile_otp"
    assert steps[-1]["id"] == "account_created"


def test_web_page_may_call_the_server():
    response = client.get("/api/steps", headers={"Origin": settings.frontend_origin})
    assert response.headers["access-control-allow-origin"] == settings.frontend_origin
