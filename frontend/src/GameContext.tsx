import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { ensureSession, fetchCatalog, fetchPlayer, Player, Card } from "./api";

type GameState = {
  player: Player | null;
  catalog: Card[];
  refresh: () => Promise<void>;
  setPlayer: (p: Player) => void;
  loading: boolean;
  error: string | null;
};

const GameContext = createContext<GameState>({} as GameState);

export function GameProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [catalog, setCatalog] = useState<Card[]>([]);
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

  useEffect(() => {
    (async () => {
      try {
        const [p, cat] = await Promise.all([ensureSession(), fetchCatalog()]);
        setPlayer(p);
        setCatalog(cat);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <GameContext.Provider value={{ player, catalog, refresh, setPlayer, loading, error }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => useContext(GameContext);

export function cardById(catalog: Card[], id: string) {
  return catalog.find((c) => c.id === id);
}
