"""Backend tests for Card Legends MVP."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
# Fallback to frontend .env file value if env not exported
if not BASE_URL:
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("EXPO_PUBLIC_BACKEND_URL"):
                    BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                    break
    except Exception:
        pass

assert BASE_URL, "EXPO_PUBLIC_BACKEND_URL must be set"


@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def player(api):
    device_id = f"TEST_{uuid.uuid4().hex[:12]}"
    r = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id})
    assert r.status_code == 200, r.text
    p = r.json()
    assert len(p["cards"]) == 4
    assert len(p["deck"]) == 3
    return p


# --- Catalog ---
class TestCatalog:
    def test_returns_55_cards(self, api):
        r = api.get(f"{BASE_URL}/api/cards/catalog")
        assert r.status_code == 200
        data = r.json()
        assert "cards" in data
        assert len(data["cards"]) == 55
        # Check rank distribution
        ranks = [c["rank"] for c in data["cards"]]
        for rk in ["E", "D", "C", "B", "A", "S", "SS"]:
            assert ranks.count(rk) >= 5


# --- Anonymous auth ---
class TestAnonymousAuth:
    def test_creates_with_4_starters_and_3_deck(self, api):
        device_id = f"TEST_{uuid.uuid4().hex[:12]}"
        r = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id})
        assert r.status_code == 200
        p = r.json()
        assert p["gold"] == 500
        assert p["crystals"] == 50
        assert len(p["cards"]) == 4
        assert len(p["deck"]) == 3
        # All deck cards are owned
        owned = {c["card_id"] for c in p["cards"]}
        assert all(d in owned for d in p["deck"])

    def test_idempotent_same_device(self, api):
        device_id = f"TEST_{uuid.uuid4().hex[:12]}"
        r1 = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id})
        r2 = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id})
        assert r1.json()["id"] == r2.json()["id"]


# --- Deck ---
class TestDeck:
    def test_update_valid_deck(self, api, player):
        owned = [c["card_id"] for c in player["cards"]][:3]
        r = api.put(f"{BASE_URL}/api/player/{player['id']}/deck", json={"deck": owned})
        assert r.status_code == 200
        # Verify persisted
        gr = api.get(f"{BASE_URL}/api/player/{player['id']}")
        assert gr.json()["deck"] == owned

    def test_reject_wrong_size(self, api, player):
        owned = [c["card_id"] for c in player["cards"]][:2]
        r = api.put(f"{BASE_URL}/api/player/{player['id']}/deck", json={"deck": owned})
        assert r.status_code == 400

    def test_reject_not_owned(self, api, player):
        catalog = api.get(f"{BASE_URL}/api/cards/catalog").json()["cards"]
        owned = {c["card_id"] for c in player["cards"]}
        not_owned = next(c["id"] for c in catalog if c["id"] not in owned)
        owned_list = [c["card_id"] for c in player["cards"]][:2]
        r = api.put(
            f"{BASE_URL}/api/player/{player['id']}/deck",
            json={"deck": owned_list + [not_owned]},
        )
        assert r.status_code == 400


# --- Upgrade & Evolve ---
class TestUpgradeEvolve:
    def test_upgrade_consumes_gold_and_increases_level(self, api, player):
        cid = player["cards"][0]["card_id"]
        before = api.get(f"{BASE_URL}/api/player/{player['id']}").json()
        r = api.post(f"{BASE_URL}/api/player/{player['id']}/upgrade/{cid}")
        assert r.status_code == 200, r.text
        body = r.json()
        after = api.get(f"{BASE_URL}/api/player/{player['id']}").json()
        assert after["gold"] == before["gold"] - body["gold_spent"]
        pc = next(c for c in after["cards"] if c["card_id"] == cid)
        assert pc["level"] == 2

    def test_upgrade_blocks_at_evolve_gate(self, api):
        # Create fresh player and pump gold via direct upgrades until block
        device_id = f"TEST_{uuid.uuid4().hex[:12]}"
        p = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id}).json()
        # Find an E-rank card (gate at level 10)
        e_card = next((c for c in p["cards"] if c["card_id"].startswith("e_")), None)
        if not e_card:
            pytest.skip("No E-rank in starter")
        cid = e_card["card_id"]
        # Upgrade until either gate hit or gold runs out
        hit_gate = False
        for _ in range(15):
            r = api.post(f"{BASE_URL}/api/player/{p['id']}/upgrade/{cid}")
            if r.status_code == 400 and "evolve" in r.text.lower():
                hit_gate = True
                break
            if r.status_code == 400:
                # gold out -- give up gracefully
                pytest.skip(f"Ran out of gold before reaching gate: {r.text}")
        assert hit_gate, "Expected evolve gate to block upgrade at level cap"

    def test_evolve_requires_copies(self, api, player):
        cid = player["cards"][0]["card_id"]
        # Most likely 1 copy only -- should fail
        r = api.post(f"{BASE_URL}/api/player/{player['id']}/evolve/{cid}")
        assert r.status_code == 400


# --- Stages ---
class TestStages:
    def test_returns_30_stages_with_bosses(self, api):
        r = api.get(f"{BASE_URL}/api/stages")
        assert r.status_code == 200
        stages = r.json()["stages"]
        assert len(stages) == 30
        bosses = [s for s in stages if s["is_boss"]]
        assert len(bosses) == 5


# --- Battle ---
class TestBattle:
    def test_battle_runs_and_returns_log(self, api, player):
        r = api.post(
            f"{BASE_URL}/api/battle/start",
            json={"player_id": player["id"], "stage_id": "ch1_st1"},
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["result"]["winner"] in ("player", "enemy")
        assert len(body["result"]["player_team"]) == 3
        assert len(body["result"]["enemy_team"]) == 3
        assert len(body["result"]["log"]) > 2
        assert "rewards" in body

    def test_battle_updates_quests(self, api, player):
        # Trigger battle then check quest progress
        api.post(
            f"{BASE_URL}/api/battle/start",
            json={"player_id": player["id"], "stage_id": "ch1_st1"},
        )
        qr = api.get(f"{BASE_URL}/api/quests/{player['id']}")
        assert qr.status_code == 200
        quests = qr.json()["quests"]
        battles_q = next(q for q in quests if q["type"] == "battles_played")
        assert battles_q["progress"] >= 1


# --- Quests ---
class TestQuests:
    def test_get_quests_creates_today(self, api, player):
        r = api.get(f"{BASE_URL}/api/quests/{player['id']}")
        assert r.status_code == 200
        data = r.json()
        assert len(data["quests"]) == 4

    def test_claim_incomplete_fails(self, api, player):
        r = api.post(
            f"{BASE_URL}/api/quests/claim",
            json={"player_id": player["id"], "quest_id": "q_boss1"},
        )
        # boss probably not killed in TestBattle, so progress<target => fail
        assert r.status_code == 400

    def test_claim_completed_quest(self, api):
        # Fresh player, play 3 battles to finish q_battle3, then claim
        device_id = f"TEST_{uuid.uuid4().hex[:12]}"
        p = api.post(f"{BASE_URL}/api/auth/anonymous", json={"device_id": device_id}).json()
        for _ in range(3):
            api.post(f"{BASE_URL}/api/battle/start", json={"player_id": p["id"], "stage_id": "ch1_st1"})
        before = api.get(f"{BASE_URL}/api/player/{p['id']}").json()
        r = api.post(
            f"{BASE_URL}/api/quests/claim",
            json={"player_id": p["id"], "quest_id": "q_battle3"},
        )
        assert r.status_code == 200, r.text
        after = api.get(f"{BASE_URL}/api/player/{p['id']}").json()
        assert after["gold"] > before["gold"]


# --- Login reward ---
class TestLoginReward:
    def test_status_and_claim(self, api, player):
        r = api.get(f"{BASE_URL}/api/login-reward/{player['id']}")
        assert r.status_code == 200
        data = r.json()
        assert len(data["rewards"]) == 7
        assert data["can_claim"] is True

        c = api.post(f"{BASE_URL}/api/login-reward/{player['id']}/claim")
        assert c.status_code == 200
        body = c.json()
        assert body["day"] == 1

        # 2nd claim same day rejected
        c2 = api.post(f"{BASE_URL}/api/login-reward/{player['id']}/claim")
        assert c2.status_code == 400


# --- Card image (endpoint existence; no LLM call assertion) ---
class TestCardImage:
    def test_endpoint_unknown_card_404(self, api):
        r = api.get(f"{BASE_URL}/api/card-image/nonexistent_card_xyz")
        assert r.status_code == 404

    def test_endpoint_responds_for_valid_card(self, api):
        # Just verify the endpoint exists and returns 200 (cached) or 5xx (gen issue) — NOT a hard fail on 5xx
        catalog = api.get(f"{BASE_URL}/api/cards/catalog").json()["cards"]
        cid = catalog[0]["id"]
        r = api.get(f"{BASE_URL}/api/card-image/{cid}", timeout=60)
        # Endpoint must exist; we accept 200 OR 5xx (generation failure ok in test env)
        assert r.status_code in (200, 500, 502), f"Unexpected status {r.status_code}: {r.text[:200]}"
