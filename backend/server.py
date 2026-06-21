import asyncio
import base64
import logging
import os
import random
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional, Dict, Any

from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from cards_data import (  # noqa: E402
    CARD_CATALOG,
    CARD_BY_ID,
    RANK_EVOLVE_GAP,
    EVOLVE_REQ_COPIES,
    upgrade_cost,
    computed_stats,
)
from battle_sim import simulate_battle  # noqa: E402

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ---------- Models ----------
class CreatePlayerIn(BaseModel):
    device_id: str
    display_name: Optional[str] = None


class PlayerCardModel(BaseModel):
    card_id: str
    level: int = 1
    stars: int = 0
    copies: int = 1  # extra copies for evolve


class PlayerModel(BaseModel):
    id: str
    device_id: str
    display_name: str
    level: int = 1
    xp: int = 0
    gold: int = 500
    crystals: int = 50
    trophies: int = 0
    wins: int = 0
    losses: int = 0
    league: str = "Wood"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_login: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    login_streak: int = 0
    last_login_claim_date: Optional[str] = None  # YYYY-MM-DD
    deck: List[str] = []  # 3 card_ids
    cards: List[PlayerCardModel] = []
    fragments: Dict[str, int] = {}


class DeckIn(BaseModel):
    deck: List[str]


class BattleStartIn(BaseModel):
    player_id: str
    stage_id: str


class ClaimQuestIn(BaseModel):
    player_id: str
    quest_id: str


# ---------- Helpers ----------
def serialize(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


async def get_player(pid: str) -> dict:
    p = await db.players.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Player not found")
    return p


def starter_cards() -> List[dict]:
    """3 random E-rank cards + 1 random D as starter."""
    e_cards = [c for c in CARD_CATALOG if c["rank"] == "E"]
    d_cards = [c for c in CARD_CATALOG if c["rank"] == "D"]
    picks = random.sample(e_cards, 3) + random.sample(d_cards, 1)
    return [{"card_id": c["id"], "level": 1, "stars": 0, "copies": 1} for c in picks]


# ---------- Stages ----------
STAGES = []
for ch in range(1, 6):  # 5 chapters
    for st in range(1, 7):  # 6 stages each
        is_boss = st == 6
        difficulty = (ch - 1) * 6 + st
        rank_pool = ["E"] * 6 + ["D"] * 6 + ["C"] * 4 + ["B"] * 2
        STAGES.append({
            "id": f"ch{ch}_st{st}",
            "chapter": ch,
            "stage": st,
            "name": f"Bölüm {ch} - {st}" + (" BOSS" if is_boss else ""),
            "is_boss": is_boss,
            "difficulty": difficulty,
            "gold_reward": 40 + difficulty * 10 + (200 if is_boss else 0),
            "crystal_reward": 3 + difficulty + (10 if is_boss else 0),
            "xp_reward": 10 + difficulty * 2,
            "fragment_chance": 0.35 if is_boss else 0.12,
        })


def stage_enemy_deck(stage: dict) -> List[dict]:
    diff = stage["difficulty"]
    # Pick 3 enemy cards based on difficulty
    if stage["is_boss"]:
        pool_ranks = (["B"] * 2 + ["C"] * 3 + ["D"] * 2) if diff < 18 else (["A"] * 2 + ["B"] * 3 + ["C"] * 2)
    elif diff <= 6:
        pool_ranks = ["E"] * 3
    elif diff <= 12:
        pool_ranks = ["E", "D", "D"]
    elif diff <= 18:
        pool_ranks = ["D", "C", "C"]
    elif diff <= 24:
        pool_ranks = ["C", "C", "B"]
    else:
        pool_ranks = ["B", "B", "A"]
    pool_ranks = random.sample(pool_ranks, 3) if len(pool_ranks) >= 3 else pool_ranks[:3]
    enemy = []
    for r in pool_ranks:
        candidates = [c for c in CARD_CATALOG if c["rank"] == r]
        c = random.choice(candidates)
        level = min(60, 1 + diff * 2)
        stars = min(3, diff // 8)
        enemy.append({"card_id": c["id"], "level": level, "stars": stars})
    return enemy


# ---------- Daily Quests ----------
QUEST_TEMPLATES = [
    {"id": "q_battle3", "title": "3 PvE Savaşı yap", "type": "battles_played", "target": 3, "reward_gold": 200, "reward_crystals": 10},
    {"id": "q_win2", "title": "2 PvE Savaşı kazan", "type": "battles_won", "target": 2, "reward_gold": 250, "reward_crystals": 15},
    {"id": "q_kill5", "title": "5 düşman kart yen", "type": "enemies_defeated", "target": 5, "reward_gold": 150, "reward_crystals": 8},
    {"id": "q_boss1", "title": "1 Boss yen", "type": "bosses_defeated", "target": 1, "reward_gold": 400, "reward_crystals": 20},
]


def today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


async def ensure_quests(pid: str) -> dict:
    today = today_str()
    quest_doc = await db.daily_quests.find_one({"player_id": pid, "date": today}, {"_id": 0})
    if quest_doc:
        return quest_doc
    quest_doc = {
        "player_id": pid,
        "date": today,
        "quests": [
            {
                **q,
                "progress": 0,
                "claimed": False,
            }
            for q in QUEST_TEMPLATES
        ],
    }
    await db.daily_quests.insert_one(dict(quest_doc))
    quest_doc.pop("_id", None)
    return quest_doc


async def track_quest(pid: str, qtype: str, amount: int = 1):
    today = today_str()
    doc = await db.daily_quests.find_one({"player_id": pid, "date": today})
    if not doc:
        await ensure_quests(pid)
        doc = await db.daily_quests.find_one({"player_id": pid, "date": today})
    if not doc:
        return
    changed = False
    for q in doc["quests"]:
        if q["type"] == qtype and q["progress"] < q["target"]:
            q["progress"] = min(q["target"], q["progress"] + amount)
            changed = True
    if changed:
        await db.daily_quests.update_one({"player_id": pid, "date": today}, {"$set": {"quests": doc["quests"]}})


# ---------- Endpoints ----------
@api_router.get("/")
async def root():
    return {"message": "Card Legends API", "cards": len(CARD_CATALOG)}


@api_router.get("/cards/catalog")
async def get_catalog():
    return {"cards": CARD_CATALOG}


@api_router.post("/auth/anonymous")
async def anonymous_login(body: CreatePlayerIn):
    existing = await db.players.find_one({"device_id": body.device_id}, {"_id": 0})
    if existing:
        # Update last login
        await db.players.update_one({"id": existing["id"]}, {"$set": {"last_login": datetime.now(timezone.utc)}})
        return existing
    pid = str(uuid.uuid4())
    name = body.display_name or f"Gezgin#{pid[:4].upper()}"
    cards = starter_cards()
    player = {
        "id": pid,
        "device_id": body.device_id,
        "display_name": name,
        "level": 1, "xp": 0,
        "gold": 500, "crystals": 50,
        "trophies": 0, "wins": 0, "losses": 0,
        "league": "Wood",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_login": datetime.now(timezone.utc).isoformat(),
        "login_streak": 0,
        "last_login_claim_date": None,
        "deck": [c["card_id"] for c in cards[:3]],
        "cards": cards,
        "fragments": {},
    }
    await db.players.insert_one(dict(player))
    player.pop("_id", None)
    await ensure_quests(pid)
    return player


@api_router.get("/player/{pid}")
async def get_player_endpoint(pid: str):
    return await get_player(pid)


@api_router.put("/player/{pid}/deck")
async def update_deck(pid: str, body: DeckIn):
    if len(body.deck) != 3:
        raise HTTPException(400, "Deck must have exactly 3 cards")
    player = await get_player(pid)
    owned_ids = {c["card_id"] for c in player["cards"]}
    for cid in body.deck:
        if cid not in owned_ids:
            raise HTTPException(400, f"Card not owned: {cid}")
        if cid not in CARD_BY_ID:
            raise HTTPException(400, f"Unknown card: {cid}")
    await db.players.update_one({"id": pid}, {"$set": {"deck": body.deck}})
    return {"ok": True, "deck": body.deck}


@api_router.post("/player/{pid}/upgrade/{card_id}")
async def upgrade_card(pid: str, card_id: str):
    player = await get_player(pid)
    if card_id not in CARD_BY_ID:
        raise HTTPException(400, "Unknown card")
    pc = next((c for c in player["cards"] if c["card_id"] == card_id), None)
    if not pc:
        raise HTTPException(400, "Card not owned")
    rank = CARD_BY_ID[card_id]["rank"]
    # Evolve cap: can't level above (stars+1) * gap
    max_level = (pc["stars"] + 1) * RANK_EVOLVE_GAP[rank]
    if pc["level"] >= max_level:
        raise HTTPException(400, f"Önce evolve gerek (Lv {max_level} cap)")
    cost = upgrade_cost(rank, pc["level"])
    if player["gold"] < cost:
        raise HTTPException(400, f"Yetersiz altın (Gerekli: {cost})")
    pc["level"] += 1
    await db.players.update_one(
        {"id": pid},
        {"$set": {"cards": player["cards"]}, "$inc": {"gold": -cost}},
    )
    return {"ok": True, "level": pc["level"], "stars": pc["stars"], "gold_spent": cost}


@api_router.post("/player/{pid}/evolve/{card_id}")
async def evolve_card(pid: str, card_id: str):
    player = await get_player(pid)
    pc = next((c for c in player["cards"] if c["card_id"] == card_id), None)
    if not pc:
        raise HTTPException(400, "Card not owned")
    if pc["stars"] >= 3:
        raise HTTPException(400, "Max yıldız")
    rank = CARD_BY_ID[card_id]["rank"]
    needed_level = (pc["stars"] + 1) * RANK_EVOLVE_GAP[rank]
    if pc["level"] < needed_level:
        raise HTTPException(400, f"Lv {needed_level} gerekli")
    copies_needed = EVOLVE_REQ_COPIES[pc["stars"] + 1]
    if pc["copies"] < copies_needed:
        raise HTTPException(400, f"{copies_needed} kopya gerekli (var: {pc['copies']})")
    crystal_cost = 50 * (pc["stars"] + 1)
    if player["crystals"] < crystal_cost:
        raise HTTPException(400, f"Yetersiz kristal (Gerekli: {crystal_cost})")
    pc["stars"] += 1
    pc["copies"] -= copies_needed
    await db.players.update_one(
        {"id": pid},
        {"$set": {"cards": player["cards"]}, "$inc": {"crystals": -crystal_cost}},
    )
    return {"ok": True, "stars": pc["stars"], "crystals_spent": crystal_cost}


@api_router.post("/player/{pid}/fuse/{card_id}")
async def fuse_fragments(pid: str, card_id: str):
    """Convert 10 fragments -> 1 card (or extra copy)."""
    player = await get_player(pid)
    if card_id not in CARD_BY_ID:
        raise HTTPException(400, "Unknown card")
    frags = player.get("fragments", {})
    have = frags.get(card_id, 0)
    if have < 10:
        raise HTTPException(400, f"10 parça gerekli (var: {have})")
    crystal_cost = 20
    if player["crystals"] < crystal_cost:
        raise HTTPException(400, "Yetersiz kristal")
    frags[card_id] = have - 10
    pc = next((c for c in player["cards"] if c["card_id"] == card_id), None)
    if pc:
        pc["copies"] += 1
    else:
        player["cards"].append({"card_id": card_id, "level": 1, "stars": 0, "copies": 1})
    await db.players.update_one(
        {"id": pid},
        {"$set": {"cards": player["cards"], "fragments": frags}, "$inc": {"crystals": -crystal_cost}},
    )
    return {"ok": True, "card_id": card_id, "fragments_left": frags[card_id]}


@api_router.get("/stages")
async def list_stages():
    return {"stages": STAGES}


@api_router.post("/battle/start")
async def battle_start(body: BattleStartIn):
    player = await get_player(body.player_id)
    stage = next((s for s in STAGES if s["id"] == body.stage_id), None)
    if not stage:
        raise HTTPException(400, "Unknown stage")
    if len(player["deck"]) < 3:
        raise HTTPException(400, "Deste 3 kart olmalı")

    # Build player team from deck
    player_team = []
    for cid in player["deck"]:
        pc = next((c for c in player["cards"] if c["card_id"] == cid), None)
        if not pc:
            raise HTTPException(400, f"Deste kart bulunamadı: {cid}")
        player_team.append({"card_id": cid, "level": pc["level"], "stars": pc["stars"]})

    enemy_team = stage_enemy_deck(stage)
    seed = random.randint(0, 10**9)
    result = simulate_battle(player_team, enemy_team, seed=seed)

    # Rewards
    rewards = {"gold": 0, "crystals": 0, "xp": 0, "fragments": {}}
    if result["winner"] == "player":
        rewards["gold"] = stage["gold_reward"]
        rewards["crystals"] = stage["crystal_reward"]
        rewards["xp"] = stage["xp_reward"]
        # Fragment drop
        if random.random() < stage["fragment_chance"]:
            # Drop frags for a random card up to stage difficulty
            drop_card = random.choice([c for c in CARD_CATALOG if c["rank"] in (["E","D","C"] if not stage["is_boss"] else ["C","B","A"]) ])
            amt = random.randint(2, 5)
            rewards["fragments"][drop_card["id"]] = amt
        # Extra copy chance on boss
        if stage["is_boss"] and random.random() < 0.25:
            drop_card = random.choice([c for c in CARD_CATALOG if c["rank"] in ["C","B"]])
            rewards["fragments"][drop_card["id"]] = rewards["fragments"].get(drop_card["id"], 0) + random.randint(3, 6)

    # Apply rewards & track quests
    updates: Dict[str, Any] = {}
    incs: Dict[str, int] = {}
    if rewards["gold"]:
        incs["gold"] = rewards["gold"]
    if rewards["crystals"]:
        incs["crystals"] = rewards["crystals"]
    if rewards["xp"]:
        incs["xp"] = rewards["xp"]
    if result["winner"] == "player":
        incs["wins"] = 1
        incs["trophies"] = 10 + (15 if stage["is_boss"] else 0)
    else:
        incs["losses"] = 1
        incs["trophies"] = -5

    # Apply fragments
    frags = player.get("fragments", {})
    for cid, amt in rewards["fragments"].items():
        frags[cid] = frags.get(cid, 0) + amt
    updates["fragments"] = frags

    update_doc: Dict[str, Any] = {}
    if updates:
        update_doc["$set"] = updates
    if incs:
        update_doc["$inc"] = incs
    if update_doc:
        await db.players.update_one({"id": body.player_id}, update_doc)

    # Quests
    await track_quest(body.player_id, "battles_played", 1)
    if result["winner"] == "player":
        await track_quest(body.player_id, "battles_won", 1)
        defeated = sum(1 for e in result["enemy_final"] if e["hp"] <= 0)
        if defeated:
            await track_quest(body.player_id, "enemies_defeated", defeated)
        if stage["is_boss"]:
            await track_quest(body.player_id, "bosses_defeated", 1)

    return {"result": result, "rewards": rewards, "stage": stage}


@api_router.get("/quests/{pid}")
async def get_quests(pid: str):
    await get_player(pid)
    return await ensure_quests(pid)


@api_router.post("/quests/claim")
async def claim_quest(body: ClaimQuestIn):
    await get_player(body.player_id)
    today = today_str()
    doc = await db.daily_quests.find_one({"player_id": body.player_id, "date": today})
    if not doc:
        raise HTTPException(400, "Quests not found")
    q = next((x for x in doc["quests"] if x["id"] == body.quest_id), None)
    if not q:
        raise HTTPException(400, "Quest not found")
    if q["claimed"]:
        raise HTTPException(400, "Zaten alındı")
    if q["progress"] < q["target"]:
        raise HTTPException(400, "Tamamlanmadı")
    q["claimed"] = True
    await db.daily_quests.update_one({"_id": doc["_id"]}, {"$set": {"quests": doc["quests"]}})
    await db.players.update_one(
        {"id": body.player_id},
        {"$inc": {"gold": q["reward_gold"], "crystals": q["reward_crystals"]}},
    )
    return {"ok": True, "reward_gold": q["reward_gold"], "reward_crystals": q["reward_crystals"]}


LOGIN_REWARDS = [
    {"day": 1, "gold": 100, "crystals": 10},
    {"day": 2, "gold": 200, "crystals": 15},
    {"day": 3, "gold": 300, "crystals": 20, "fragments": 3},
    {"day": 4, "gold": 400, "crystals": 25},
    {"day": 5, "gold": 500, "crystals": 30, "fragments": 5},
    {"day": 6, "gold": 700, "crystals": 40},
    {"day": 7, "gold": 1000, "crystals": 60, "fragments": 10},
]


@api_router.get("/login-reward/{pid}")
async def login_reward_status(pid: str):
    p = await get_player(pid)
    return {
        "login_streak": p.get("login_streak", 0),
        "last_login_claim_date": p.get("last_login_claim_date"),
        "today": today_str(),
        "rewards": LOGIN_REWARDS,
        "can_claim": p.get("last_login_claim_date") != today_str(),
    }


@api_router.post("/login-reward/{pid}/claim")
async def claim_login_reward(pid: str):
    p = await get_player(pid)
    today = today_str()
    if p.get("last_login_claim_date") == today:
        raise HTTPException(400, "Zaten alındı")
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
    streak = p.get("login_streak", 0)
    if p.get("last_login_claim_date") == yesterday:
        streak += 1
    else:
        streak = 1
    streak = min(streak, 7)
    reward = LOGIN_REWARDS[streak - 1]
    # Frag drop (random C-rank)
    frags = p.get("fragments", {})
    if "fragments" in reward:
        drop = random.choice([c for c in CARD_CATALOG if c["rank"] in ["C", "B"]])
        frags[drop["id"]] = frags.get(drop["id"], 0) + reward["fragments"]
    await db.players.update_one(
        {"id": pid},
        {
            "$set": {"login_streak": streak, "last_login_claim_date": today, "fragments": frags},
            "$inc": {"gold": reward["gold"], "crystals": reward["crystals"]},
        },
    )
    return {"ok": True, "day": streak, "reward": reward}


@api_router.get("/cards/{card_id}/portrait.png")
async def get_portrait_png(card_id: str):
    """Return cached portrait as binary PNG (no generation). 404 if not yet cached."""
    from fastapi import Response
    if card_id not in CARD_BY_ID:
        raise HTTPException(404, "Unknown card")
    cached = await db.card_images.find_one({"card_id": card_id}, {"_id": 0, "image": 1})
    if not cached:
        raise HTTPException(404, "Portrait not ready")
    return Response(
        content=base64.b64decode(cached["image"]),
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@api_router.get("/card-image/{card_id}")
async def get_card_image(card_id: str):
    """Return cached AI-generated image base64 or generate on demand using Gemini Nano Banana."""
    if card_id not in CARD_BY_ID:
        raise HTTPException(404, "Unknown card")
    cached = await db.card_images.find_one({"card_id": card_id}, {"_id": 0})
    if cached:
        return {"card_id": card_id, "image": cached["image"], "cached": True}
    b64 = await _generate_portrait(card_id)
    return {"card_id": card_id, "image": b64, "cached": False}


@api_router.get("/cards/images-status")
async def cards_images_status():
    """Lightweight: only IDs that have cached portraits — no image bytes."""
    docs = await db.card_images.find({}, {"_id": 0, "card_id": 1}).to_list(200)
    return {"ready": [d["card_id"] for d in docs], "total": len(CARD_CATALOG)}


@api_router.get("/cards/images")
async def list_card_images():
    """Return a map of card_id -> base64 of all currently cached portraits.

    NOTE: Heavy. Prefer `/api/cards/images-status` + per-card binary endpoint.
    """
    docs = await db.card_images.find({}, {"_id": 0, "card_id": 1, "image": 1}).to_list(200)
    return {"images": {d["card_id"]: d["image"] for d in docs}}


async def _generate_portrait(card_id: str) -> str:
    from emergentintegrations.llm.chat import LlmChat, UserMessage  # type: ignore
    c = CARD_BY_ID[card_id]
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(500, "EMERGENT_LLM_KEY missing")
    subject = c.get("portrait_prompt") or f"{c['name']}, a {c['role']} of {c['element']}"
    prompt = (
        "Anime / JRPG mobile gacha game character card art, vertical 3:4 portrait, "
        "vibrant saturated colors, cinematic dramatic lighting, full-body or upper-body hero pose, "
        "ultra-detailed, no text, no logo, no UI elements, no border. "
        f"Subject: {subject}. Background hints at {c['element']} element."
    )
    chat = LlmChat(api_key=api_key, session_id=f"card-{card_id}", system_message="You are an art generator.")
    chat.with_model("gemini", "gemini-3.1-flash-image-preview").with_params(modalities=["image", "text"])
    _text, images = await chat.send_message_multimodal_response(UserMessage(text=prompt))
    if not images:
        raise HTTPException(502, "No image returned")
    b64 = images[0]["data"]
    await db.card_images.update_one(
        {"card_id": card_id},
        {"$set": {"card_id": card_id, "image": b64, "created_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return b64


_PREWARM_STATE = {"running": False}


async def prewarm_card_portraits():
    """Sequentially generate any missing card portraits (background task)."""
    if _PREWARM_STATE["running"]:
        return
    _PREWARM_STATE["running"] = True
    try:
        cached_ids = {d["card_id"] async for d in db.card_images.find({}, {"card_id": 1})}
        missing = [c["id"] for c in CARD_CATALOG if c["id"] not in cached_ids]
        logger.info(f"Prewarming {len(missing)} card portraits…")
        for cid in missing:
            try:
                await _generate_portrait(cid)
                logger.info(f"Generated portrait for {cid}")
            except Exception as e:
                logger.warning(f"Portrait gen failed for {cid}: {e}")
                await asyncio.sleep(2)
            await asyncio.sleep(0.3)
        logger.info("Portrait prewarm complete.")
    finally:
        _PREWARM_STATE["running"] = False


@api_router.post("/cards/prewarm")
async def trigger_prewarm():
    """Kick off background portrait generation if not running."""
    if _PREWARM_STATE["running"]:
        return {"status": "already_running"}
    asyncio.create_task(prewarm_card_portraits())
    return {"status": "started"}


@app.on_event("startup")
async def _startup_prewarm():
    asyncio.create_task(prewarm_card_portraits())


@api_router.post("/player/{pid}/recycle/{card_id}")
async def recycle_card(pid: str, card_id: str):
    """Recycle one extra copy for crystals."""
    player = await get_player(pid)
    pc = next((c for c in player["cards"] if c["card_id"] == card_id), None)
    if not pc:
        raise HTTPException(400, "Card not owned")
    if pc["copies"] <= 0:
        raise HTTPException(400, "Geri dönüştürülebilir kopya yok")
    rank = CARD_BY_ID[card_id]["rank"]
    crystal_value = {"E": 5, "D": 10, "C": 20, "B": 40, "A": 80, "S": 150, "SS": 300}[rank]
    pc["copies"] -= 1
    await db.players.update_one(
        {"id": pid},
        {"$set": {"cards": player["cards"]}, "$inc": {"crystals": crystal_value}},
    )
    return {"ok": True, "crystals_gained": crystal_value}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
