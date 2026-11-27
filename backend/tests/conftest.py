import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.config import Settings, get_settings
from backend.db import Base, get_db
from backend.main import app
from backend.models import Workspace

WORKSPACE_A = str(uuid.UUID("11111111-1111-1111-1111-111111111111"))
WORKSPACE_B = str(uuid.UUID("22222222-2222-2222-2222-222222222222"))


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)

    # Pre-crea WORKSPACE_A vacío para tests determinísticos (WORKSPACE_B prueba auto-seed)
    with session_factory() as db:
        db.add(Workspace(id=uuid.UUID(WORKSPACE_A)))
        db.commit()

    def _get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_settings] = lambda: Settings()
    with TestClient(app, headers={"X-Workspace-Id": WORKSPACE_A}) as test_client:
        yield test_client
    app.dependency_overrides.clear()
