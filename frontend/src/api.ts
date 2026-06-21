import AsyncStorage from "@react-native-async-storage/async-storage";

const BACKEND = process.env.EXPO_PUBLIC_BACKEND_URL;
const API = `${BACKEND}/api`;

const DEVICE_KEY = "cl_device_id";
const PLAYER_KEY = "cl_player_id";

async function getOrCreateDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    await AsyncStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export type Player = {
  id: string;
  display_name: string;
  level: number;
  xp: number;
  gold: number;
  crystals: number;
  trophies: number;
  wins: number;
  losses: number;
  league: string;
  deck: string[];
  cards: { card_id: string; level: number; stars: number; copies: number }[];
  fragments: Record<string, number>;
};

export type Card = {
  id: string;
  name: string;
  rank: string;
  element: string;
  role: string;
  base_hp: number;
  base_atk: number;
  base_spd: number;
  abilities: { name: string; type: string; cd: number; value: number; desc: string }[];
};

export type Stage = {
  id: string;
  chapter: number;
  stage: number;
  name: string;
  is_boss: boolean;
  difficulty: number;
  gold_reward: number;
  crystal_reward: number;
  xp_reward: number;
};

export async function ensureSession(): Promise<Player> {
  const device_id = await getOrCreateDeviceId();
  const res = await fetch(`${API}/auth/anonymous`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_id }),
  });
  if (!res.ok) throw new Error("auth failed");
  const player: Player = await res.json();
  await AsyncStorage.setItem(PLAYER_KEY, player.id);
  return player;
}

export async function getPlayerId(): Promise<string | null> {
  return await AsyncStorage.getItem(PLAYER_KEY);
}

export async function fetchPlayer(pid: string): Promise<Player> {
  const r = await fetch(`${API}/player/${pid}`);
  if (!r.ok) throw new Error("player fetch failed");
  return r.json();
}

export async function fetchCatalog(): Promise<Card[]> {
  const r = await fetch(`${API}/cards/catalog`);
  if (!r.ok) throw new Error("catalog failed");
  return (await r.json()).cards;
}

export async function fetchStages(): Promise<Stage[]> {
  const r = await fetch(`${API}/stages`);
  if (!r.ok) throw new Error("stages failed");
  return (await r.json()).stages;
}

export async function updateDeck(pid: string, deck: string[]) {
  const r = await fetch(`${API}/player/${pid}/deck`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deck }),
  });
  if (!r.ok) throw new Error((await r.json()).detail || "deck update failed");
  return r.json();
}

export async function upgradeCard(pid: string, cardId: string) {
  const r = await fetch(`${API}/player/${pid}/upgrade/${cardId}`, { method: "POST" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "upgrade failed");
  return j;
}

export async function evolveCard(pid: string, cardId: string) {
  const r = await fetch(`${API}/player/${pid}/evolve/${cardId}`, { method: "POST" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "evolve failed");
  return j;
}

export async function fuseFragments(pid: string, cardId: string) {
  const r = await fetch(`${API}/player/${pid}/fuse/${cardId}`, { method: "POST" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "fuse failed");
  return j;
}

export async function recycleCard(pid: string, cardId: string) {
  const r = await fetch(`${API}/player/${pid}/recycle/${cardId}`, { method: "POST" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "recycle failed");
  return j;
}

export async function startBattle(pid: string, stageId: string) {
  const r = await fetch(`${API}/battle/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player_id: pid, stage_id: stageId }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "battle failed");
  return j;
}

export async function fetchQuests(pid: string) {
  const r = await fetch(`${API}/quests/${pid}`);
  return r.json();
}

export async function claimQuest(pid: string, questId: string) {
  const r = await fetch(`${API}/quests/claim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player_id: pid, quest_id: questId }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "claim failed");
  return j;
}

export async function loginRewardStatus(pid: string) {
  const r = await fetch(`${API}/login-reward/${pid}`);
  return r.json();
}

export async function claimLoginReward(pid: string) {
  const r = await fetch(`${API}/login-reward/${pid}/claim`, { method: "POST" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.detail || "claim failed");
  return j;
}

export async function fetchCardImage(cardId: string): Promise<string> {
  const r = await fetch(`${API}/card-image/${cardId}`);
  if (!r.ok) throw new Error("image fetch failed");
  const j = await r.json();
  return `data:image/png;base64,${j.image}`;
}

export { API, BACKEND };
