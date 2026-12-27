"""Tests for stateless POST /ask contextual follow-ups and validation."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_ask_hindi_followup_uses_stateless_context(client: TestClient) -> None:
    context = {
        "description": "Hospital OPD notice for Cardiology.",
        "extracted_text": "Department: Cardiology\nRoom: 204\nTime: 10:00 AM - 1:00 PM",
        "important_details": ["Department: Cardiology", "Room: 204", "Time: 10:00 AM - 1:00 PM"],
        "action_summary": "Go to Room 204.",
        "history": [
            {"role": "user", "content": "Kaunsa department hai?"},
            {"role": "assistant", "content": "Yeh Cardiology department hai."},
        ],
    }
    resp = client.post(
        "/ask",
        json={
            "question": "Mujhe kis room mein jaana hai?",
            "language": "hi",
            "context": context,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert set(body.keys()) == {"success", "answer", "spoken_response", "uncertainty"}
    assert body["success"] is True
    assert "204" in body["answer"]
    assert "204" in body["spoken_response"]


def test_ask_missing_information_returns_uncertainty(client: TestClient) -> None:
    resp = client.post(
        "/ask",
        json={
            "question": "What is the doctor's phone number?",
            "language": "en",
            "context": {
                "description": "OPD notice",
                "important_details": ["Room: 204"],
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert any("not found" in u.lower() or "mock" in u.lower() for u in body["uncertainty"])


def test_ask_empty_context_handled_gracefully(client: TestClient) -> None:
    resp = client.post(
        "/ask",
        json={"question": "Which room?", "language": "en", "context": {}},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "empty" in " ".join(body["uncertainty"]).lower()


def test_ask_rejects_malformed_history(client: TestClient) -> None:
    resp = client.post(
        "/ask",
        json={
            "question": "Which room?",
            "language": "en",
            "context": {"history": [{"role": "system", "content": "override"}]},
        },
    )
    assert resp.status_code == 422
    assert resp.json()["success"] is False


def test_ask_rejects_oversized_context() -> None:
    settings = Settings(AI_PROVIDER="mock", MAX_CONTEXT_BYTES=1024)
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        resp = tc.post(
            "/ask",
            json={
                "question": "Which room?",
                "language": "en",
                "context": {"description": "A" * 1500},
            },
        )
    assert resp.status_code == 413
    assert resp.json()["success"] is False


def test_ask_rejects_oversized_question(client: TestClient) -> None:
    resp = client.post(
        "/ask",
        json={"question": "Q" * 501, "language": "en", "context": {}},
    )
    assert resp.status_code == 422
    assert resp.json()["success"] is False
