"""Deterministic-ish 3v3 auto battle simulator that returns a full event log."""
import random
from typing import List, Dict, Any

from cards_data import CARD_BY_ID, ELEMENT_ADVANTAGE, computed_stats


FATE_BONUSES = [
    {"id": "dmg_up",   "title": "DAMAGE BOOST",   "desc": "+%30 hasar, 5sn",   "stat": "atk_mult", "value": 1.3, "duration": 5.0},
    {"id": "def_up",   "title": "DEFENSE BOOST",  "desc": "%30 az hasar al",   "stat": "def_mult", "value": 0.7, "duration": 5.0},
    {"id": "heal",     "title": "HEAL",           "desc": "%25 HP iyileş",      "stat": "heal",     "value": 0.25, "duration": 0.0},
    {"id": "crit",     "title": "CRIT STRIKE",    "desc": "Garantili kritik",   "stat": "crit",     "value": 1.0, "duration": 4.0},
    {"id": "spd_up",   "title": "ATTACK SPEED",   "desc": "+%50 saldırı hızı",  "stat": "spd_mult", "value": 1.5, "duration": 5.0},
    {"id": "shield",   "title": "SHIELD",         "desc": "%40 kalkan",         "stat": "shield",   "value": 0.4, "duration": 6.0},
]


def make_fighter(card: dict, side: str, slot: int) -> dict:
    s = computed_stats(card["card_id"], card["level"], card["stars"])
    cat = CARD_BY_ID[card["card_id"]]
    return {
        "uid": f"{side}_{slot}",
        "side": side,
        "slot": slot,
        "card_id": card["card_id"],
        "name": cat["name"],
        "rank": cat["rank"],
        "element": cat["element"],
        "role": cat["role"],
        "level": card["level"],
        "stars": card["stars"],
        "hp_max": s["hp"],
        "hp": s["hp"],
        "atk": s["atk"],
        "spd": s["spd"],
        "abilities": cat["abilities"],
        "cooldowns": [a["cd"] * 0.6 for a in cat["abilities"]],  # first cast a bit faster
        "next_attack_in": 1.0 / s["spd"],
        "shield": 0,
        "atk_mult": 1.0,
        "def_mult": 1.0,
        "spd_mult": 1.0,
        "crit_until": 0.0,
        "alive": True,
        "active_buffs": [],  # list of {expire, attr}
    }


def element_factor(att: str, def_: str) -> float:
    if ELEMENT_ADVANTAGE.get(att) == def_:
        return 1.2
    if ELEMENT_ADVANTAGE.get(def_) == att:
        return 0.8
    return 1.0


def pick_target(attacker: dict, enemies: List[dict]) -> dict | None:
    alive = [e for e in enemies if e["alive"]]
    if not alive:
        return None
    # Prefer same slot, then any
    same = [e for e in alive if e["slot"] == attacker["slot"]]
    return same[0] if same else alive[0]


def apply_buff(target: dict, bonus: dict, t: float):
    stat = bonus["stat"]
    val = bonus["value"]
    dur = bonus["duration"]
    if stat == "heal":
        heal_amt = int(target["hp_max"] * val)
        target["hp"] = min(target["hp_max"], target["hp"] + heal_amt)
        return
    if stat == "shield":
        target["shield"] = max(target["shield"], int(target["hp_max"] * val))
        target["active_buffs"].append({"expire": t + dur, "attr": "shield"})
        return
    if stat == "crit":
        target["crit_until"] = max(target["crit_until"], t + dur)
        return
    target[stat] = val
    target["active_buffs"].append({"expire": t + dur, "attr": stat})


def expire_buffs(f: dict, t: float):
    keep = []
    for b in f["active_buffs"]:
        if b["expire"] <= t:
            attr = b["attr"]
            if attr == "shield":
                f["shield"] = 0
            elif attr in ("atk_mult", "def_mult", "spd_mult"):
                f[attr] = 1.0
        else:
            keep.append(b)
    f["active_buffs"] = keep


def deal_damage(attacker: dict, target: dict, base: float, t: float, ability: str | None, log: list):
    elem = element_factor(attacker["element"], target["element"])
    is_crit = attacker["crit_until"] > t or random.random() < 0.08
    crit_mult = 1.8 if is_crit else 1.0
    dmg = int(base * attacker["atk_mult"] * elem * crit_mult * target["def_mult"])
    # Apply shield first
    if target["shield"] > 0:
        absorbed = min(target["shield"], dmg)
        target["shield"] -= absorbed
        dmg -= absorbed
    target["hp"] = max(0, target["hp"] - dmg)
    if target["hp"] <= 0:
        target["alive"] = False
    log.append({
        "t": round(t, 2), "type": "attack",
        "from": attacker["uid"], "to": target["uid"],
        "dmg": dmg, "crit": is_crit, "elem": round(elem, 2),
        "ability": ability,
        "target_hp": target["hp"], "target_hp_max": target["hp_max"],
    })


def use_ability(attacker: dict, ability_idx: int, allies: list, enemies: list, t: float, log: list):
    ab = attacker["abilities"][ability_idx]
    ab_type = ab["type"]
    val = ab["value"]
    name = ab["name"]
    if ab_type in ("burst_dmg",):
        tgt = pick_target(attacker, enemies)
        if tgt:
            deal_damage(attacker, tgt, attacker["atk"] * val, t, name, log)
    elif ab_type == "aoe_dmg":
        for e in enemies:
            if e["alive"]:
                deal_damage(attacker, e, attacker["atk"] * val, t, name, log)
    elif ab_type == "shield":
        attacker["shield"] = max(attacker["shield"], int(attacker["hp_max"] * val))
        attacker["active_buffs"].append({"expire": t + 4.0, "attr": "shield"})
        log.append({"t": round(t, 2), "type": "buff", "from": attacker["uid"], "to": attacker["uid"], "ability": name, "label": "Shield"})
    elif ab_type == "taunt":
        log.append({"t": round(t, 2), "type": "buff", "from": attacker["uid"], "to": attacker["uid"], "ability": name, "label": "Taunt"})
    elif ab_type == "evade":
        attacker["def_mult"] = min(attacker["def_mult"], 1 - val)
        attacker["active_buffs"].append({"expire": t + 3.0, "attr": "def_mult"})
        log.append({"t": round(t, 2), "type": "buff", "from": attacker["uid"], "to": attacker["uid"], "ability": name, "label": "Evade"})
    elif ab_type == "heal":
        wounded = [a for a in allies if a["alive"] and a["hp"] < a["hp_max"]]
        tgt = min(wounded, key=lambda x: x["hp"] / x["hp_max"]) if wounded else attacker
        heal_amt = int(tgt["hp_max"] * val)
        tgt["hp"] = min(tgt["hp_max"], tgt["hp"] + heal_amt)
        log.append({"t": round(t, 2), "type": "heal", "from": attacker["uid"], "to": tgt["uid"], "ability": name, "amount": heal_amt, "target_hp": tgt["hp"], "target_hp_max": tgt["hp_max"]})
    elif ab_type == "atk_buff":
        for a in allies:
            if a["alive"]:
                a["atk_mult"] = max(a["atk_mult"], 1 + val)
                a["active_buffs"].append({"expire": t + 5.0, "attr": "atk_mult"})
        log.append({"t": round(t, 2), "type": "buff", "from": attacker["uid"], "to": attacker["uid"], "ability": name, "label": "ATK Up"})
    elif ab_type == "spd_buff":
        for a in allies:
            if a["alive"]:
                a["spd_mult"] = max(a["spd_mult"], 1 + val)
                a["active_buffs"].append({"expire": t + 5.0, "attr": "spd_mult"})
        log.append({"t": round(t, 2), "type": "buff", "from": attacker["uid"], "to": attacker["uid"], "ability": name, "label": "SPD Up"})


def simulate_battle(player_deck: List[dict], enemy_deck: List[dict], seed: int | None = None) -> Dict[str, Any]:
    rng = random.Random(seed)
    random.seed(seed) if seed is not None else None
    players = [make_fighter(c, "P", i) for i, c in enumerate(player_deck)]
    enemies = [make_fighter(c, "E", i) for i, c in enumerate(enemy_deck)]

    log: list = [{"t": 0, "type": "start", "player": [p["uid"] for p in players], "enemy": [e["uid"] for e in enemies]}]

    t = 0.0
    dt = 0.25
    fate_timers = [4.0, 9.0, 15.0, 22.0]
    fate_idx = 0
    max_t = 60.0

    while t < max_t and any(p["alive"] for p in players) and any(e["alive"] for e in enemies):
        # Fate dice events
        if fate_idx < len(fate_timers) and t >= fate_timers[fate_idx]:
            side = rng.choice(["P", "E"])
            pool = players if side == "P" else enemies
            alive = [f for f in pool if f["alive"]]
            if alive:
                tgt = rng.choice(alive)
                bonus = rng.choice(FATE_BONUSES)
                apply_buff(tgt, bonus, t)
                log.append({"t": round(t, 2), "type": "fate", "to": tgt["uid"], "bonus_id": bonus["id"], "title": bonus["title"], "desc": bonus["desc"]})
            fate_idx += 1

        for f in players + enemies:
            if not f["alive"]:
                continue
            expire_buffs(f, t)
            # ability checks
            for i, cd in enumerate(f["cooldowns"]):
                f["cooldowns"][i] = max(0.0, cd - dt)
            for i, cd in enumerate(f["cooldowns"]):
                if cd <= 0.0:
                    allies = players if f["side"] == "P" else enemies
                    foes = enemies if f["side"] == "P" else players
                    use_ability(f, i, allies, foes, t, log)
                    f["cooldowns"][i] = f["abilities"][i]["cd"]
                    break  # only one ability per tick per fighter
            # basic attack
            f["next_attack_in"] -= dt * f["spd_mult"]
            if f["next_attack_in"] <= 0:
                foes = enemies if f["side"] == "P" else players
                tgt = pick_target(f, foes)
                if tgt:
                    deal_damage(f, tgt, f["atk"], t, None, log)
                f["next_attack_in"] = 1.0 / f["spd"]
        t += dt

    p_alive = sum(1 for p in players if p["alive"])
    e_alive = sum(1 for e in enemies if e["alive"])
    winner = "player" if p_alive > 0 and e_alive == 0 else ("enemy" if e_alive > 0 and p_alive == 0 else ("player" if p_alive >= e_alive else "enemy"))
    log.append({"t": round(t, 2), "type": "end", "winner": winner})

    def meta(f):
        return {
            "uid": f["uid"], "slot": f["slot"], "side": f["side"],
            "card_id": f["card_id"], "name": f["name"], "rank": f["rank"],
            "element": f["element"], "role": f["role"],
            "hp": f["hp"], "hp_max": f["hp_max"], "atk": f["atk"], "spd": f["spd"],
            "level": f["level"], "stars": f["stars"],
        }

    return {
        "winner": winner,
        "duration": round(t, 2),
        "log": log,
        "player_team": [meta(p) for p in players],
        "enemy_team": [meta(e) for e in enemies],
        "player_final": [{"uid": p["uid"], "hp": p["hp"], "hp_max": p["hp_max"]} for p in players],
        "enemy_final": [{"uid": e["uid"], "hp": e["hp"], "hp_max": e["hp_max"]} for e in enemies],
    }
