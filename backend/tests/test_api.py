"""End-to-end API tests covering harder economy, strict sequential progression, quiz removal, and security."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import config
from app.main import app
from seed.missions_data import build_all_missions


@pytest.fixture()
def client(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_codequest.db"
    monkeypatch.setattr(config, "DB_PATH", db_file)
    from app import database
    monkeypatch.setattr(database, "DB_PATH", db_file)

    with TestClient(app) as c:
        yield c


def _headers():
    return {"X-Requested-With": "CODEQUEST"}


def test_full_user_journey_hard_economy_sequential_progression_and_security(client: TestClient):
    # 1. Register user — starts at Level 1 with 0 ByteCoins
    r = client.post(
        "/api/auth/register",
        json={
            "username": "pilot_ada",
            "email": "ada@codequest.local",
            "password": "secret123",
            "confirm_password": "secret123",
            "accept_terms": True,
        },
        headers=_headers(),
    )
    assert r.status_code == 201
    user = r.json()["user"]
    assert user["profile"]["byte_coins"] == 0
    assert user["profile"]["level"] == 1

    # Duplicate username blocked
    dup = client.post(
        "/api/auth/register",
        json={
            "username": "pilot_ada",
            "password": "secret123",
            "confirm_password": "secret123",
            "accept_terms": True,
        },
        headers=_headers(),
    )
    assert dup.status_code == 409

    # 2. Worlds constellation: rich branching edges + sequential route_edges 1..10, only World 1 open initially
    worlds_res = client.get("/api/worlds")
    assert worlds_res.status_code == 200
    worlds_data = worlds_res.json()
    worlds = worlds_data["worlds"]
    assert len(worlds) == 10
    assert len(worlds_data["edges"]) >= 15
    assert worlds_data["route_edges"] == [[i, i + 1] for i in range(1, 10)]
    assert worlds[0]["is_unlocked"] is True
    for idx in range(1, 10):
        assert worlds[idx]["is_unlocked"] is False

    w1_res = client.get("/api/worlds/1/levels")
    assert w1_res.status_code == 200
    w1_payload = w1_res.json()
    levels = w1_payload["levels"]
    assert len(levels) == 11
    assert len(w1_payload["topology"]["edges"]) >= 16
    assert w1_payload["topology"]["route_edges"] == [[i, i + 1] for i in range(1, 11)]
    assert w1_payload["quizzes"] == []
    by_order = {l["order_index"]: l for l in levels}
    lvl1_id = by_order[1]["id"]

    # 3. Negative code tests: banned Python syntax, robot. prefix & infinite loop
    bad_run = client.post(
        f"/api/levels/{lvl1_id}/run",
        json={"code": "import os\nmove(3)"},
        headers=_headers(),
    )
    assert bad_run.status_code == 200
    assert bad_run.json()["success"] is False
    assert bad_run.json()["error"]["type"] in ("SecurityError", "SyntaxError")

    prefix_run = client.post(
        f"/api/levels/{lvl1_id}/run",
        json={"code": "robot.move(3)"},
        headers=_headers(),
    )
    assert prefix_run.status_code == 200
    assert prefix_run.json()["success"] is False

    loop_run = client.post(
        f"/api/levels/{lvl1_id}/run",
        json={"code": "during true:\n    let x = 1"},
        headers=_headers(),
    )
    assert loop_run.json()["success"] is False

    # 4. Quiz endpoint is permanently gone (HTTP 410)
    quiz_gone = client.post(
        "/api/worlds/1/quizzes/w1-radar-trace/submit",
        json={"answer": [2, 0]},
        headers=_headers(),
    )
    assert quiz_gone.status_code == 410

    # 5. Solve Mission 1 ONLY: stays Level 1, cannot afford Copper Byte (90 BC, lvl 2),
    #    and unlocks strictly Mission 2 (next_level_id == M2)
    ok_run = client.post(
        f"/api/levels/{lvl1_id}/run",
        json={"code": "move()\nmove()\nmove()"},
        headers=_headers(),
    )
    assert ok_run.status_code == 200
    data = ok_run.json()
    assert data["success"] is True
    assert data["stars"] == 3
    assert data["rewards"]["xp_awarded"] == 24
    assert data["rewards"]["coins_awarded"] == 5  # 4 base + 1 three-star bonus
    assert data["next_level_id"] == by_order[2]["id"]

    me_after_m1 = client.get("/api/auth/me").json()["user"]
    assert me_after_m1["profile"]["level"] == 1
    assert me_after_m1["profile"]["xp"] < 250
    assert me_after_m1["profile"]["byte_coins"] < 90

    # Skipping ahead to Mission 3 or Mission 6 is forbidden
    skip_r = client.get(f"/api/levels/{by_order[3]['id']}")
    assert skip_r.status_code == 403

    w1_after_m1 = client.get("/api/worlds/1/levels").json()
    st_after_m1 = {l["order_index"]: l["status"] for l in w1_after_m1["levels"]}
    assert st_after_m1[1] == "completed"
    assert st_after_m1[2] == "unlocked"
    for locked_ord in range(3, 12):
        assert st_after_m1[locked_ord] == "locked"

    # Continue mission points strictly to Mission 2
    cont_after_m1 = client.get("/api/progress").json()["continue_mission"]
    assert cont_after_m1["level_id"] == by_order[2]["id"]
    assert cont_after_m1["order_index"] == 2

    # Cheapest shop skin Copper Byte (90 BC, lvl 2) MUST be blocked after 3 missions too!
    w1_missions = {
        m["order_index"]: m
        for m in build_all_missions()
        if m["world_order"] == 1
    }
    shop = client.get("/api/shop").json()
    assert len(shop["skins"]) == 40
    copper = next(s for s in shop["skins"] if s["slug"] == "copper-byte")
    singularity = next(s for s in shop["skins"] if s["slug"] == "singularity")
    assert copper["price"] == 90
    assert copper["required_level"] == 2

    for ord_idx in (2, 3):
        run_r = client.post(
            f"/api/levels/{by_order[ord_idx]['id']}/run",
            json={"code": w1_missions[ord_idx]["solution_code"]},
            headers=_headers(),
        )
        assert run_r.status_code == 200
        assert run_r.json()["success"] is True
        assert run_r.json()["next_level_id"] == by_order[ord_idx + 1]["id"]

    me_after_m3 = client.get("/api/auth/me").json()["user"]
    assert me_after_m3["profile"]["level"] == 1
    assert me_after_m3["profile"]["byte_coins"] < 90
    buy_after_m3 = client.post("/api/shop/purchase", json={"skin_id": copper["id"]}, headers=_headers())
    assert buy_after_m3.status_code in (400, 403)

    # 6. Complete remaining World 1 missions 4..10 sequentially -> Boss 11 unlocks -> defeat Boss 11
    for ord_idx in range(4, 11):
        cont = client.get("/api/progress").json()["continue_mission"]
        assert cont["order_index"] == ord_idx
        run_r = client.post(
            f"/api/levels/{by_order[ord_idx]['id']}/run",
            json={"code": w1_missions[ord_idx]["solution_code"]},
            headers=_headers(),
        )
        assert run_r.status_code == 200
        assert run_r.json()["success"] is True
        assert run_r.json()["next_level_id"] == by_order[ord_idx + 1]["id"]

    # Daily reward gives +10 XP, +3 BC
    daily_r = client.post("/api/quests/daily-reward", headers=_headers())
    assert daily_r.status_code == 200
    assert daily_r.json()["rewards"]["xp_awarded"] == 10
    assert daily_r.json()["rewards"]["coins_awarded"] == 3

    # Defeat Boss 11 -> World 2 unlocks ONLY (World 3 stays locked!)
    rb = client.post(
        f"/api/levels/{by_order[11]['id']}/run",
        json={"code": w1_missions[11]["solution_code"]},
        headers=_headers(),
    )
    assert rb.status_code == 200
    assert rb.json()["success"] is True

    worlds_after_boss = client.get("/api/worlds").json()["worlds"]
    assert worlds_after_boss[1]["is_unlocked"] is True   # World 2: Syntax City
    assert worlds_after_boss[2]["is_unlocked"] is False  # World 3 remains locked until World 2 Boss!

    # Insufficient level blocked for legendary Singularity
    high_lvl = client.post("/api/shop/purchase", json={"skin_id": singularity["id"]}, headers=_headers())
    assert high_lvl.status_code == 403

    # After finishing World 1 + achievements, player has Level 2+ and >= 90 BC -> Copper Byte purchase succeeds!
    buy = client.post("/api/shop/purchase", json={"skin_id": copper["id"]}, headers=_headers())
    assert buy.status_code == 200

    # Duplicate purchase blocked
    buy_again = client.post("/api/shop/purchase", json={"skin_id": copper["id"]}, headers=_headers())
    assert buy_again.status_code == 409

    # Equip owned skin
    eq = client.post("/api/inventory/equip", json={"skin_id": copper["id"], "glow_color": "#6D7CFF"}, headers=_headers())
    assert eq.status_code == 200
    assert eq.json()["equipped"]["skin_id"] == copper["id"]

    # Equip unowned skin blocked
    eq_fail = client.post("/api/inventory/equip", json={"skin_id": singularity["id"]}, headers=_headers())
    assert eq_fail.status_code == 403

    # 7. Regular user blocked from Admin endpoints
    adm = client.get("/api/admin/users")
    assert adm.status_code == 403

    # 8. Settings persistence & Logout / Re-login
    sett = client.patch("/api/settings", json={"language": "en", "theme": "light"}, headers=_headers())
    assert sett.status_code == 200
    assert sett.json()["settings"]["language"] == "en"

    client.post("/api/auth/logout", headers=_headers())
    assert client.get("/api/auth/me").json()["authenticated"] is False

    bad_login = client.post("/api/auth/login", json={"username": "pilot_ada", "password": "wrong"}, headers=_headers())
    assert bad_login.status_code == 401

    relogin = client.post("/api/auth/login", json={"username": "pilot_ada", "password": "secret123"}, headers=_headers())
    assert relogin.status_code == 200
    re_user = relogin.json()["user"]
    assert re_user["profile"]["xp"] > 0
    assert re_user["equipped_robot"]["skin_id"] == copper["id"]
    assert re_user["settings"]["language"] == "en"
