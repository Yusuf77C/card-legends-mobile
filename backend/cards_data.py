"""Static catalog of all 55 cards for Card Legends MVP.

Each card has a unique anime/JRPG fantasy character identity with a
dedicated portrait prompt for Gemini Nano Banana.
"""
from typing import List, Dict


BASIC_ELEMENTS = ["fire", "water", "earth", "air"]
ALL_ELEMENTS = BASIC_ELEMENTS + ["light", "dark"]
ROLES = ["Tank", "Warrior", "Assassin", "Mage", "Support"]


RANK_BASE_STATS = {
    "E":  {"hp": 280,  "atk": 28,  "spd": 1.0},
    "D":  {"hp": 360,  "atk": 38,  "spd": 1.05},
    "C":  {"hp": 470,  "atk": 52,  "spd": 1.1},
    "B":  {"hp": 620,  "atk": 72,  "spd": 1.15},
    "A":  {"hp": 820,  "atk": 100, "spd": 1.2},
    "S":  {"hp": 1080, "atk": 140, "spd": 1.25},
    "SS": {"hp": 1450, "atk": 195, "spd": 1.3},
}

ROLE_MULT = {
    "Tank":     {"hp": 1.6, "atk": 0.7, "spd": 0.85},
    "Warrior":  {"hp": 1.1, "atk": 1.1, "spd": 1.0},
    "Assassin": {"hp": 0.75, "atk": 1.45, "spd": 1.3},
    "Mage":     {"hp": 0.85, "atk": 1.4, "spd": 0.95},
    "Support":  {"hp": 1.05, "atk": 0.85, "spd": 1.1},
}

ELEMENT_ADVANTAGE = {
    "fire": "earth",
    "earth": "air",
    "air": "water",
    "water": "fire",
    "light": "dark",
    "dark": "light",
}


def ability_pair(role: str, element: str) -> List[Dict]:
    el_word = {"fire": "Flame", "water": "Tide", "earth": "Stone", "air": "Gale", "light": "Radiant", "dark": "Shadow"}[element]
    if role == "Tank":
        return [
            {"name": f"{el_word} Bulwark", "type": "shield", "cd": 8.0, "value": 0.4, "desc": "%40 kalkan, 4sn"},
            {"name": "Taunt Roar", "type": "taunt", "cd": 12.0, "value": 1.0, "desc": "Düşmanları kendine çeker"},
        ]
    if role == "Warrior":
        return [
            {"name": f"{el_word} Slash", "type": "burst_dmg", "cd": 6.0, "value": 1.8, "desc": "%180 hasarlı vuruş"},
            {"name": "Battle Cry", "type": "atk_buff", "cd": 14.0, "value": 0.3, "desc": "Takıma %30 ATK, 5sn"},
        ]
    if role == "Assassin":
        return [
            {"name": f"{el_word} Strike", "type": "burst_dmg", "cd": 5.0, "value": 2.2, "desc": "%220 hasarlı tek hedef"},
            {"name": "Shadow Step", "type": "evade", "cd": 12.0, "value": 0.6, "desc": "3sn boyunca %60 kaçış"},
        ]
    if role == "Mage":
        return [
            {"name": f"{el_word} Nova", "type": "aoe_dmg", "cd": 7.0, "value": 1.3, "desc": "Tüm düşmanlara %130 hasar"},
            {"name": f"{el_word} Bolt", "type": "burst_dmg", "cd": 4.0, "value": 1.5, "desc": "%150 hasarlı vuruş"},
        ]
    return [
        {"name": f"{el_word} Mend", "type": "heal", "cd": 8.0, "value": 0.35, "desc": "Bir müttefiği %35 HP iyileştir"},
        {"name": "Inspire", "type": "spd_buff", "cd": 14.0, "value": 0.25, "desc": "Takıma %25 SPD, 5sn"},
    ]


# --- 55 unique anime fantasy characters ----
# Each entry = (rank, element, role, name, portrait_subject_description)
# The descriptions feed Gemini Nano Banana for vivid anime/JRPG art.

CARD_DEFS = [
    # ===== E rank (10) — basic elements only =====
    ("E", "fire",  "Tank",     "Ember Boar",         "muscular fierce orange warthog beastman wearing volcanic stone armor, swirling embers"),
    ("E", "water", "Warrior",  "Tide Pikeman",       "young blue-haired anime warrior in pearl scale armor wielding a coral spear, ocean spray"),
    ("E", "earth", "Assassin", "Mossback Wolf",      "sleek green-furred anime wolf with glowing emerald eyes leaping through ferns"),
    ("E", "air",   "Mage",     "Breeze Sprite",      "tiny cute anime fairy girl with translucent wings, swirling silver wind orbs"),
    ("E", "fire",  "Support",  "Hearth Cleric",      "kind young anime priestess holding a glowing red lantern, warm flame halo"),
    ("E", "water", "Tank",     "Reef Turtle Knight", "armored anime samurai turtle with coral and seashell armor, deep blue glow"),
    ("E", "earth", "Warrior",  "Rock Brute",         "burly anime brute with brown stone skin and crystal spaulders, swinging boulder hammer"),
    ("E", "air",   "Assassin", "Wind Striker",       "agile anime ninja in pale cyan silk, blurred motion lines, swift dagger spin"),
    ("E", "fire",  "Mage",     "Spark Apprentice",   "young red-haired anime mage apprentice with sparks dancing on fingertips, wizard staff"),
    ("E", "water", "Support",  "River Acolyte",      "soft blue-haired anime acolyte holding flowing water orbs, lotus petals around"),

    # ===== D rank (10) — basic elements only =====
    ("D", "fire",  "Tank",     "Lava Salamander",    "hulking anime salamander beastman with cracked obsidian armor leaking molten lava"),
    ("D", "water", "Warrior",  "Frost Pikeman",      "silver-haired anime soldier in icy plate armor wielding a frosted halberd, snow flurry"),
    ("D", "earth", "Assassin", "Thorn Stalker",      "lithe anime rogue covered in vine tattoos, wielding twin thorn daggers, jungle backdrop"),
    ("D", "air",   "Mage",     "Sky Sage",           "wise old anime sage with floating prayer beads, cyan winds, hovering cloud platform"),
    ("D", "fire",  "Support",  "Phoenix Pilgrim",    "graceful anime priestess with flaming phoenix wings emerging from her back"),
    ("D", "water", "Tank",     "Abyss Crab",         "massive anime crab knight with iridescent shell, two enormous claw shields raised"),
    ("D", "earth", "Warrior",  "Iron Centurion",     "stoic anime knight in dark iron armor with a tower greatshield, mountain peak"),
    ("D", "air",   "Assassin", "Cloud Reaper",       "winged anime reaper in tattered grey robes, scythe glinting through stormclouds"),
    ("D", "fire",  "Mage",     "Cinder Witch",       "fiery red-haired anime witch in crimson dress casting twin fireballs, ember storm"),
    ("D", "water", "Support",  "Tide Druid",         "calm anime druid with seaweed cloak holding glowing pearl, school of fish around"),

    # ===== C rank (10) — all 6 elements =====
    ("C", "fire",  "Tank",     "Magma Golem",        "colossal anime stone golem with cracks of molten lava glowing inside, fiery aura"),
    ("C", "water", "Warrior",  "Tsunami Berserker",  "muscular anime berserker with wet long hair, dual scimitars, wave crashing behind"),
    ("C", "earth", "Assassin", "Forest Archer",      "graceful anime elven archer in green cloak drawing a glowing wooden bow, deep forest"),
    ("C", "air",   "Mage",     "Storm Caller",       "anime sorceress in white robes, lightning crackling between her hands, dark sky"),
    ("C", "light", "Support",  "Dawn Healer",        "radiant anime priestess in golden robes, holding sun staff, soft halo of light rays"),
    ("C", "dark",  "Tank",     "Crypt Guardian",     "skeletal anime knight in black armor wielding a tower shield, purple ghost flames"),
    ("C", "fire",  "Warrior",  "Inferno Gladiator",  "tan-skinned anime gladiator with flaming whip and chains, arena dust and embers"),
    ("C", "water", "Assassin", "Mist Stalker",       "shadowy anime ninja girl in pale blue mask, water tendrils trailing from blades"),
    ("C", "earth", "Mage",     "Stone Sorcerer",     "anime sorcerer floating boulders telekinetically, crystal staff, granite ruins"),
    ("C", "air",   "Support",  "Wind Priestess",     "long-haired anime priestess on a hovering disc, swirling wind ribbons, blessing pose"),

    # ===== B rank (10) — all 6 elements =====
    ("B", "fire",  "Tank",     "Brimstone Knight",   "imposing anime knight in red and black demon-plate, flaming greatshield, hellscape"),
    ("B", "water", "Warrior",  "Leviathan Squire",   "blue-haired anime warrior riding a small sea-serpent, trident raised, ocean spray"),
    ("B", "earth", "Assassin", "Vine Reaper",        "anime assassin shrouded in dark green vines, sickle in each hand, glowing eyes"),
    ("B", "air",   "Mage",     "Lightning Sage",     "anime sage with flowing white hair, lightning arcs around staff, mountain peak"),
    ("B", "light", "Support",  "Radiant Bishop",     "anime bishop in white-gold cassock wielding a glowing crook, divine sun behind"),
    ("B", "dark",  "Tank",     "Bone Behemoth",      "huge anime undead behemoth with skull helmet, spiked shoulder pauldrons, dark mist"),
    ("B", "fire",  "Warrior",  "Flame Centurion",    "anime centurion in crimson Roman-style plate, flaming gladius, sun setting"),
    ("B", "water", "Assassin", "Abyss Ninja",        "dark-clad anime ninja with glowing blue mask emerging from a pool of water"),
    ("B", "earth", "Mage",     "Druid of Echoes",    "anime druid covered in moss and antlers, summoning a stone golem familiar"),
    ("B", "air",   "Support",  "Sky Oracle",         "anime oracle in flowing silver robes with floating wind orbs and prophetic glow"),

    # ===== A rank (5) =====
    ("A", "fire",  "Tank",     "Pyre Minotaur",      "massive horned anime minotaur warrior with flaming great-axe and lava armor"),
    ("A", "water", "Warrior",  "Trident Wyvern Knight", "anime knight riding a small blue wyvern, golden trident raised against stormy sea"),
    ("A", "earth", "Assassin", "Mountain Wraith",    "ghostly anime assassin made of crumbling rock and mist, glowing green carved face"),
    ("A", "air",   "Mage",     "Tempest Archmage",   "powerful anime archmage with white-and-blue robes, hurricane swirling around staff"),
    ("A", "light", "Support",  "Seraph Cleric",      "winged anime angel cleric with six wings, golden halo, scattering healing feathers"),

    # ===== S rank (5) =====
    ("S", "fire",  "Tank",     "Fire Wolf Lord",     "majestic anime alpha wolf with flame mane, leather armor, war-torn battlefield"),
    ("S", "water", "Warrior",  "Ice Spear King",     "regal anime king in icy crown wielding a glowing ice spear, frozen throne behind"),
    ("S", "earth", "Assassin", "Shadow Stalker",     "lithe anime ninja in black with green earth runes, dual obsidian kunai, smoke"),
    ("S", "air",   "Mage",     "Thunder Sorceress",  "fierce anime sorceress with electric pink hair, lightning bolts forming around her"),
    ("S", "light", "Support",  "Holy Paladin",       "anime paladin in shining silver-gold armor with cross-blade, divine rays from sky"),

    # ===== SS rank (5) =====
    ("SS", "fire", "Tank",     "Inferno Dragon Knight", "epic anime knight fused with a red dragon, scaled armor, breathing fire"),
    ("SS", "water","Warrior",  "Frost Titan",        "colossal anime titan made of glacial ice wielding an iceberg-greatsword, blizzard"),
    ("SS", "dark", "Assassin", "Spider Queen",       "stunning anime spider queen with eight glowing eyes, silken cape, throne of webs"),
    ("SS", "air",  "Mage",     "Thunder Dragon",     "majestic anime thunder dragon with crackling blue scales, lightning storm sky"),
    ("SS", "light","Support",  "Black Knight Saint", "tall anime knight in obsidian armor with golden halo, light pouring from chest"),
]


def build_card(card_id: str, definition) -> dict:
    rank, element, role, name, prompt = definition
    base = RANK_BASE_STATS[rank]
    mult = ROLE_MULT[role]
    return {
        "id": card_id,
        "name": name,
        "rank": rank,
        "element": element,
        "role": role,
        "base_hp": round(base["hp"] * mult["hp"]),
        "base_atk": round(base["atk"] * mult["atk"]),
        "base_spd": round(base["spd"] * mult["spd"], 2),
        "abilities": ability_pair(role, element),
        "portrait_prompt": prompt,
    }


def build_catalog() -> List[dict]:
    cards: List[dict] = []
    # Group by rank to assign indices that stay stable across runs
    per_rank: Dict[str, int] = {}
    for definition in CARD_DEFS:
        rank, element, role, name, _ = definition
        per_rank[rank] = per_rank.get(rank, 0) + 1
        idx = per_rank[rank]
        card_id = f"{rank.lower()}_{element}_{role.lower()}_{idx}"
        cards.append(build_card(card_id, definition))
    return cards


CARD_CATALOG = build_catalog()
CARD_BY_ID = {c["id"]: c for c in CARD_CATALOG}


RANK_EVOLVE_GAP = {"E": 10, "D": 15, "C": 20, "B": 25, "A": 30, "S": 35, "SS": 40}
EVOLVE_REQ_COPIES = {1: 2, 2: 4, 3: 8}


def computed_stats(card_id: str, level: int, stars: int):
    c = CARD_BY_ID[card_id]
    level_mult = 1 + (level - 1) * 0.08
    star_mult = 1 + stars * 0.25
    return {
        "hp": int(c["base_hp"] * level_mult * star_mult),
        "atk": int(c["base_atk"] * level_mult * star_mult),
        "spd": round(c["base_spd"], 2),
    }


def upgrade_cost(rank: str, level: int) -> int:
    base = {"E": 50, "D": 80, "C": 130, "B": 220, "A": 360, "S": 600, "SS": 1000}[rank]
    return int(base * (1 + level * 0.35))
