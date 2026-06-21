import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { ensureSession, fetchPlayer, fetchCatalog, Player, Card, API } from "./api";

type GameState = {
  player: Player | null;
  catalog: Card[];
  catalogLoading: boolean;
  loadCatalog: () => Promise<void>;
  refresh: () => Promise<void>;
  setPlayer: (p: Player) => void;
  loading: boolean;
  error: string | null;
};

const GameContext = createContext<GameState>({} as GameState);

export function GameProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [catalog, setCatalog] = useState<Card[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!player) return;
    try {
      const p = await fetchPlayer(player.id);
      setPlayer(p);
    } catch (e: any) {
      setError(e.message);
    }
  }, [player]);

  const loadCatalog = useCallback(async () => {
    if (catalog.length || catalogLoading) return;
    setCatalogLoading(true);
    try {
      const cat = await fetchCatalog();
      setCatalog(cat);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCatalogLoading(false);
    }
  }, [catalog.length, catalogLoading]);

  // Boot: only the player session (one fast call). Defer everything else.
  useEffect(() => {
    (async () => {
      try {
        const p = await ensureSession();
        setPlayer(p);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
      // Kick background portrait prewarm without blocking boot.
      fetch(`${API}/cards/prewarm`, { method: "POST" }).catch(() => {});
    })();
  }, []);

  return (
    <GameContext.Provider value={{ player, catalog, catalogLoading, loadCatalog, refresh, setPlayer, loading, error }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => useContext(GameContext);

export function cardById(catalog: Card[], id: string) {
  return catalog.find((c) => c.id === id);
}

export function portraitUrl(cardId: string): string {
  return `${API}/cards/${cardId}/portrait.png`;
}
