from backend.tests.conftest import WORKSPACE_B
from backend.tests.test_matcher import CV, JOB


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_analyze_with_text(client):
    res = client.post("/api/analyze", data={"job_description": JOB, "resume_text": CV})
    assert res.status_code == 200
    body = res.json()
    assert 0 <= body["score"] <= 100
    assert any(m["skill"] == "Python" for m in body["matched"])


def test_analyze_errors(client):
    res = client.post("/api/analyze", data={"job_description": JOB})
    assert res.status_code == 400 and res.json()["error"]["code"] == "resume_required"

    res = client.post("/api/analyze", data={"job_description": "corta", "resume_text": CV})
    assert res.json()["error"]["code"] == "job_description_too_short"

    res = client.post(
        "/api/analyze",
        data={"job_description": JOB},
        files={"file": ("cv.pdf", b"esto no es un pdf", "application/pdf")},
    )
    assert res.status_code == 415 and res.json()["error"]["code"] == "invalid_pdf"


def test_applications_crud_and_move(client):
    ids = []
    for company in ("Acme", "Globex", "Initech"):
        res = client.post("/api/applications", json={
            "company": company, "role": "Dev", "job_description": JOB, "status": "saved",
        })
        assert res.status_code == 201, res.text
        assert "Python" in res.json()["job_skills"]
        ids.append(res.json()["id"])

    # Mover la última tarjeta a "applied" y luego al principio de "saved"
    board = client.post(f"/api/applications/{ids[2]}/move", json={"status": "applied", "position_index": 0}).json()
    moved = next(a for a in board if a["id"] == ids[2])
    assert moved["status"] == "applied" and moved["applied_at"] is not None

    board = client.post(f"/api/applications/{ids[2]}/move", json={"status": "saved", "position_index": 0}).json()
    saved = sorted((a for a in board if a["status"] == "saved"), key=lambda a: a["position_index"])
    assert [a["id"] for a in saved] == [ids[2], ids[0], ids[1]]

    res = client.patch(f"/api/applications/{ids[0]}", json={"notes": "Llamar el lunes", "salary_min": 1000})
    assert res.json()["notes"] == "Llamar el lunes"

    assert client.delete(f"/api/applications/{ids[1]}").status_code == 204
    assert len(client.get("/api/applications").json()) == 2


def test_validation_and_workspace_isolation(client):
    res = client.post("/api/applications", json={
        "company": "Acme", "role": "Dev", "salary_min": 2000, "salary_max": 1000,
    })
    assert res.status_code == 422

    app_id = client.post("/api/applications", json={"company": "Acme", "role": "Dev"}).json()["id"]
    other_headers = {"X-Workspace-Id": WORKSPACE_B}
    assert client.get(f"/api/applications/{app_id}/analysis", headers=other_headers).status_code == 404
    assert client.delete(f"/api/applications/{app_id}", headers=other_headers).status_code == 404
    assert client.get("/api/applications", headers={"X-Workspace-Id": "not-a-uuid"}).status_code == 400


def test_resume_and_application_analysis(client):
    resume = client.post("/api/resumes", data={"text": CV, "title": "Mi CV"})
    assert resume.status_code == 201, resume.text
    assert "Python" in resume.json()["skills"]

    app_id = client.post("/api/applications", json={
        "company": "Acme", "role": "Dev", "job_description": JOB,
    }).json()["id"]
    res = client.post(f"/api/applications/{app_id}/analyze", json={"resume_id": resume.json()["id"]})
    assert res.status_code == 200
    score = res.json()["score"]

    assert client.get(f"/api/applications/{app_id}/analysis").json()["score"] == score
    apps = client.get("/api/applications").json()
    assert apps[0]["match_score"] == score


def test_auto_seed_reset_clear_and_stats(client):
    # WORKSPACE_B es nuevo: la primera llamada lo siembra automáticamente con 11 postulaciones
    other = {"X-Workspace-Id": WORKSPACE_B}
    res = client.post("/api/workspace/init", headers=other)
    assert res.status_code == 200 and res.json()["applications"] == 11

    stats = client.get("/api/stats", headers=other).json()
    assert stats["total"] == 11
    assert stats["by_status"]["offer"] == 1
    funnel = {f["stage"]: f["count"] for f in stats["funnel"]}
    assert funnel["applied"] >= funnel["hr_interview"] >= funnel["technical"] >= funnel["offer"] == 1
    assert len(stats["weekly"]) == 8
    assert stats["top_skills"][0]["count"] >= 2
    assert stats["avg_match_score"] is not None

    # Vaciar y volver a cargar ejemplos
    assert client.post("/api/workspace/clear", headers=other).json()["applications"] == 0
    assert client.get("/api/stats", headers=other).json()["total"] == 0
    assert client.post("/api/workspace/reset", headers=other).json()["applications"] == 11
