"""Static catalog of all 55 cards for Card Legends MVP."""
from typing import List, Dict


# Element availability: E,D -> only fire/water/earth/air. C+ -> +light/dark
BASIC_ELEMENTS = ["fire", "water", "earth", "air"]
ALL_ELEMENTS = BASIC_ELEMENTS + ["light", "dark"]
ROLES = ["Tank", "Warrior", "Assassin", "Mage", "Support"]


# Base stats per rank (level 1, 1 star)
RANK_BASE_STATS = {
    "E":  {"hp": 280,  "atk": 28,  "spd": 1.0},
    "D":  {"hp": 360,  "atk": 38,  "spd": 1.05},
    "C":  {"hp": 470,  "atk": 52,  "spd": 1.1},
    "B":  {"hp": 620,  "atk": 72,  "spd": 1.15},
    "A":  {"hp": 820,  "atk": 100, "spd": 1.2},
    "S":  {"hp": 1080, "atk": 140, "spd": 1.25},
    "SS": {"hp": 1450, "atk": 195, "spd": 1.3},
}

# Role multipliers applied to base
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
    # Support
    return [
        {"name": f"{el_word} Mend", "type": "heal", "cd": 8.0, "value": 0.35, "desc": "Bir müttefiği %35 HP iyileştir"},
        {"name": "Inspire", "type": "spd_buff", "cd": 14.0, "value": 0.25, "desc": "Takıma %25 SPD, 5sn"},
    ]


# Card name pools per element to keep names thematic
NAMES = {
    "fire": ["Ignis", "Pyra", "Volkan", "Ember", "Cendre", "Saren", "Vulken", "Ash", "Cinder", "Inferna", "Drakka", "Solaris"],
    "water": ["Marin", "Tidus", "Naiya", "Wavelyn", "Aquan", "Mira", "Brakai", "Riven", "Coraline", "Tsunari", "Lazura"],
    "earth": ["Geode", "Terran", "Boltar", "Quartz", "Moss", "Bryn", "Verra", "Sylvan", "Roanok", "Granitha", "Petros"],
    "air": ["Zephyr", "Aerin", "Nimbus", "Skye", "Galen", "Velia", "Stratos", "Sora", "Aero", "Tempest", "Cirrus"],
    "light": ["Solana", "Lumen", "Astera", "Halen", "Ravi", "Daevon"],
    "dark": ["Noctis", "Mor", "Umbra", "Nyx", "Vail", "Erebos"],
}


def build_card(card_id: str, name: str, rank: str, element: str, role: str) -> dict:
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
    }


def build_catalog() -> List[dict]:
    """Deterministic 55-card catalog."""
    cards: List[dict] = []
    rank_counts = [("E", 10), ("D", 10), ("C", 10), ("B", 10), ("A", 5), ("S", 5), ("SS", 5)]
    for rank, count in rank_counts:
        elements = BASIC_ELEMENTS if rank in ("E", "D") else ALL_ELEMENTS
        for i in range(count):
            element = elements[i % len(elements)]
            role = ROLES[i % len(ROLES)]
            pool = NAMES[element]
            name = pool[i % len(pool)]
            card_id = f"{rank.lower()}_{element}_{role.lower()}_{i+1}"
            cards.append(build_card(card_id, f"{name} {rank}", rank, element, role))
    return cards


CARD_CATALOG = build_catalog()
CARD_BY_ID = {c["id"]: c for c in CARD_CATALOG}


# Per-rank evolve gate (levels per star)
RANK_EVOLVE_GAP = {"E": 10, "D": 15, "C": 20, "B": 25, "A": 30, "S": 35, "SS": 40}
EVOLVE_REQ_COPIES = {1: 2, 2: 4, 3: 8}


def computed_stats(card_id: str, level: int, stars: int):
    """Apply level and star scaling to a card."""
    c = CARD_BY_ID[card_id]
    level_mult = 1 + (level - 1) * 0.08  # +8% per level
    star_mult = 1 + stars * 0.25         # +25% per star
    return {
        "hp": int(c["base_hp"] * level_mult * star_mult),
        "atk": int(c["base_atk"] * level_mult * star_mult),
        "spd": round(c["base_spd"], 2),
    }


def upgrade_cost(rank: str, level: int) -> int:
    base = {"E": 50, "D": 80, "C": 130, "B": 220, "A": 360, "S": 600, "SS": 1000}[rank]
    return int(base * (1 + level * 0.35))
