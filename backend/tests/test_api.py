import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import main
from app.db import Base, get_db

engine = create_engine(
    "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
)
TestSession = sessionmaker(bind=engine)


@pytest.fixture
def client():
    Base.metadata.create_all(engine)
    main.app.dependency_overrides[get_db] = lambda: (yield from _session())
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)


def _session():
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


PROJECT_PAYLOAD = {
    "name": "Test SP15",
    "poi_limit_kw": 4000,
    "solar": {
        "nameplate_kw": 5000,
        "dc_ac_ratio": 1.25,
        "tracking_type": "single_axis",
        "latitude": 34.96,
        "longitude": -117.41,
    },
    "battery": {
        "power_kw": 2000,
        "capacity_kwh": 8000,
        "round_trip_efficiency": 0.87,
        "soc_min_kwh": 800,
        "soc_max_kwh": 7600,
        "soc_start_kwh": 1600,
        "allow_grid_charging": True,
    },
}


def test_project_crud(client):
    created = client.post("/project-configs", json=PROJECT_PAYLOAD).json()
    pid = created["id"]
    assert created["battery"]["power_kw"] == 2000

    assert any(p["id"] == pid for p in client.get("/project-configs").json())
    assert client.get(f"/project-configs/{pid}").json()["name"] == "Test SP15"

    updated = PROJECT_PAYLOAD | {"name": "Renamed"}
    assert client.put(f"/project-configs/{pid}", json=updated).json()["name"] == "Renamed"

    assert client.delete(f"/project-configs/{pid}").status_code == 204
    assert client.get(f"/project-configs/{pid}").status_code == 404


def test_run_and_read_scenario(client, monkeypatch):
    # Stub the network fetch so the endpoint test is fast and deterministic.
    da = [10.0] * 24
    da[19] = 200.0
    monkeypatch.setattr(main, "get_day_ahead_lmp", lambda d, n: da)
    monkeypatch.setattr(main, "get_real_time_lmp", lambda d, n: [12.0] * 24)

    pid = client.post("/project-configs", json=PROJECT_PAYLOAD).json()["id"]
    run = client.post(
        "/scenarios", json={"project_config_id": pid, "sim_date": "2024-04-14"}
    )
    assert run.status_code == 200
    detail = run.json()
    assert detail["status"] == "complete"
    assert len(detail["hourly"]) == 24
    assert detail["day_ahead_revenue"] > 0

    sid = detail["id"]
    assert client.get(f"/scenarios/{sid}").json()["cycles_used"] is not None
    assert any(s["id"] == sid for s in client.get("/scenarios").json())
