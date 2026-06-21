import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode, useRef } from "react";
import { ensureSession, fetchPlayer, fetchCatalog, Player, Card, API } from "./api";

type GameState = {
  player: Player | null;
  catalog: Card[];
  images: Record<string, string>; // card_id -> data uri
  refresh: () => Promise<void>;
  setPlayer: (p: Player) => void;
  loading: boolean;
  error: string | null;
};

const GameContext = createContext<GameState>({} as GameState);

export function GameProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [catalog, setCatalog] = useState<Card[]>([]);
  const [images, setImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const totalCardsRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!player) return;
    try {
      const p = await fetchPlayer(player.id);
      setPlayer(p);
    } catch (e: any) {
      setError(e.message);
    }
  }, [player]);

  const fetchImages = useCallback(async () => {
    try {
      const r = await fetch(`${API}/cards/images`);
      if (!r.ok) return;
      const j = await r.json();
      const map: Record<string, string> = {};
      for (const [cid, b64] of Object.entries(j.images || {})) {
        map[cid] = `data:image/png;base64,${b64 as string}`;
      }
      setImages(map);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [p, cat] = await Promise.all([ensureSession(), fetchCatalog()]);
        setPlayer(p);
        setCatalog(cat);
        totalCardsRef.current = cat.length;
        // Kick off background prewarm on backend
        fetch(`${API}/cards/prewarm`, { method: "POST" }).catch(() => {});
        await fetchImages();
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [fetchImages]);

  // Poll for new cached images until full set is ready
  useEffect(() => {
    if (!catalog.length) return;
    const interval = setInterval(() => {
      if (Object.keys(images).length >= totalCardsRef.current) {
        clearInterval(interval);
        return;
      }
      fetchImages();
    }, 6000);
    return () => clearInterval(interval);
  }, [catalog.length, images, fetchImages]);

  return (
    <GameContext.Provider value={{ player, catalog, images, refresh, setPlayer, loading, error }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => useContext(GameContext);

export function cardById(catalog: Card[], id: string) {
  return catalog.find((c) => c.id === id);
}
