import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame } from "@/src/GameContext";
import { colors, radius, spacing, elementColors, roleIcon, rankColors } from "@/src/theme";
import { startBattle } from "@/src/api";

type Fighter = {
  uid: string; side: "P" | "E"; slot: number;
  card_id: string; name: string; element: string; role: string; rank: string;
  hp: number; hp_max: number; alive: boolean;
};

export default function BattleRunner() {
  const { stageId } = useLocalSearchParams<{ stageId: string }>();
  const { player, refresh } = useGame();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [logIdx, setLogIdx] = useState(0);
  const [players, setPlayers] = useState<Fighter[]>([]);
  const [enemies, setEnemies] = useState<Fighter[]>([]);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [done, setDone] = useState(false);
  const [fate, setFate] = useState<any>(null);
  const [floats, setFloats] = useState<{ uid: string; text: string; ts: number; color: string }[]>([]);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (!player || !stageId) return;
    (async () => {
      try {
        const r = await startBattle(player.id, stageId);
        setResult(r);
        const pTeam: Fighter[] = (r.result.player_team || []).map((m: any) => ({
          uid: m.uid, side: "P" as const, slot: m.slot,
          card_id: m.card_id, name: m.name, element: m.element, role: m.role, rank: m.rank,
          hp: m.hp_max, hp_max: m.hp_max, alive: true,
        }));
        const eTeam: Fighter[] = (r.result.enemy_team || []).map((m: any) => ({
          uid: m.uid, side: "E" as const, slot: m.slot,
          card_id: m.card_id, name: m.name, element: m.element, role: m.role, rank: m.rank,
          hp: m.hp_max, hp_max: m.hp_max, alive: true,
        }));
        setPlayers(pTeam);
        setEnemies(eTeam);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [stageId, player?.id]);

  // Drive playback
  useEffect(() => {
    if (!result) return;
    const log = result.result.log;
    if (logIdx >= log.length) {
      setDone(true);
      return;
    }
    const cur = log[logIdx];
    const nextT = log[logIdx + 1]?.t ?? cur.t;
    const delay = Math.max(70, Math.min(900, (nextT - cur.t) * 280)) / speedRef.current;
    const timer = setTimeout(() => {
      applyEvent(cur);
      setLogIdx((i) => i + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [logIdx, result, speed]);

  const applyEvent = (e: any) => {
    if (e.type === "attack" || e.type === "heal") {
      const isPlayerTarget = e.to?.startsWith("P_");
      const updater = (arr: Fighter[]) =>
        arr.map((f) => (f.uid === e.to ? { ...f, hp: e.target_hp ?? f.hp, hp_max: e.target_hp_max ?? f.hp_max, alive: (e.target_hp ?? f.hp) > 0 } : f));
      if (isPlayerTarget) setPlayers(updater); else setEnemies(updater);
      setFloats((arr) => [
        ...arr.slice(-8),
        {
          uid: e.to,
          text: e.type === "heal" ? `+${e.amount}` : (e.dmg ? (e.crit ? `${e.dmg}!` : `${e.dmg}`) : ""),
          ts: Date.now(),
          color: e.type === "heal" ? "#10B981" : (e.crit ? "#FFC107" : "#fff"),
        },
      ]);
      setTimeout(() => setFloats((arr) => arr.filter((f) => Date.now() - f.ts < 1100)), 1200);
    } else if (e.type === "fate") {
      setFate({ title: e.title, desc: e.desc, to: e.to });
      setTimeout(() => setFate(null), 1500 / speedRef.current);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.brand} size="large" />
        <Text style={styles.loadingText}>Savaş hazırlanıyor…</Text>
      </SafeAreaView>
    );
  }
  if (error) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={{ color: colors.error }}>{error}</Text>
        <Pressable onPress={() => router.back()} style={styles.actionBtn}><Text style={styles.actionText}>Geri</Text></Pressable>
      </SafeAreaView>
    );
  }
  if (!result) return null;

  const winner = result.result.winner === "player";

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} testID="battle-close">
          <MaterialCommunityIcons name="close" size={26} color="#fff" />
        </Pressable>
        <Text style={styles.stageText}>{result.stage.name}</Text>
        <Pressable onPress={() => setSpeed(speed === 1 ? 2 : 1)} style={styles.speedBtn} testID="speed-btn">
          <Text style={styles.speedText}>x{speed}</Text>
        </Pressable>
      </View>

      <View style={styles.arena}>
        {/* Enemy row */}
        <View style={styles.teamRow}>
          {enemies.map((f) => <FighterRow key={f.uid} f={f} float={floats.find((fl) => fl.uid === f.uid)} />)}
        </View>

        <View style={styles.midDivider}>
          <MaterialCommunityIcons name="sword-cross" size={24} color={colors.brand} />
          <Text style={styles.vsText}>VS</Text>
        </View>

        {/* Player row */}
        <View style={styles.teamRow}>
          {players.map((f) => <FighterRow key={f.uid} f={f} float={floats.find((fl) => fl.uid === f.uid)} />)}
        </View>
      </View>

      {fate && (
        <View style={[styles.fateModal, { pointerEvents: "none" }]} testID="fate-modal">
          <View style={styles.fateBox}>
            <MaterialCommunityIcons name="dice-6" size={36} color="#FFCC00" />
            <Text style={styles.fateTitle}>{fate.title}</Text>
            <Text style={styles.fateDesc}>{fate.desc}</Text>
            <Text style={styles.fateTarget}>→ {fate.to.startsWith("P_") ? "Senin takım" : "Düşman"}</Text>
          </View>
        </View>
      )}

      {done && (
        <View style={styles.resultOverlay} testID="battle-result">
          <View style={styles.resultBox}>
            <MaterialCommunityIcons
              name={winner ? "trophy" : "emoticon-sad"}
              size={56}
              color={winner ? "#FFCC00" : colors.error}
            />
            <Text style={[styles.resultTitle, { color: winner ? "#FFCC00" : colors.error }]}>
              {winner ? "ZAFER!" : "MAĞLUBİYET"}
            </Text>

            {winner && result.rewards && (
              <View style={styles.rewardList}>
                {result.rewards.gold > 0 && (
                  <View style={styles.rewardItem}>
                    <MaterialCommunityIcons name="circle-multiple" size={20} color="#FFCC00" />
                    <Text style={styles.rewardText}>+{result.rewards.gold} altın</Text>
                  </View>
                )}
                {result.rewards.crystals > 0 && (
                  <View style={styles.rewardItem}>
                    <MaterialCommunityIcons name="diamond-stone" size={20} color="#00D4FF" />
                    <Text style={styles.rewardText}>+{result.rewards.crystals} kristal</Text>
                  </View>
                )}
                {result.rewards.xp > 0 && (
                  <View style={styles.rewardItem}>
                    <MaterialCommunityIcons name="star-four-points" size={20} color="#FF3366" />
                    <Text style={styles.rewardText}>+{result.rewards.xp} XP</Text>
                  </View>
                )}
                {Object.entries(result.rewards.fragments || {}).map(([cid, amt]: any) => (
                  <View key={cid} style={styles.rewardItem}>
                    <MaterialCommunityIcons name="puzzle" size={20} color={colors.brand} />
                    <Text style={styles.rewardText}>+{amt} parça ({cid.split("_").slice(0, 2).join(" ")})</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.resultActions}>
              <Pressable
                style={styles.bigBtn}
                onPress={async () => { await refresh(); router.back(); }}
                testID="result-continue-btn"
              >
                <Text style={styles.bigBtnText}>Devam</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function FighterRow({ f, float }: { f: Fighter; float?: any }) {
  const elem = elementColors[f.element] || colors.brand;
  const pct = Math.max(0, (f.hp / f.hp_max) * 100);
  return (
    <View style={[fStyles.row, !f.alive && fStyles.rowDead]}>
      <View style={[fStyles.avatar, { backgroundColor: elem + "33", borderColor: elem }]}>
        <MaterialCommunityIcons name={(roleIcon[f.role] as any) || "sword"} size={22} color={elem} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={fStyles.nameRow}>
          <Text style={fStyles.name} numberOfLines={1}>{f.name}</Text>
          {f.rank && (
            <View style={[fStyles.rankPill, { backgroundColor: rankColors[f.rank] || colors.brand }]}>
              <Text style={fStyles.rankText}>{f.rank}</Text>
            </View>
          )}
        </View>
        <View style={fStyles.barOuter}>
          <View style={[fStyles.barFill, { width: `${pct}%`, backgroundColor: pct < 30 ? colors.error : "#10B981" }]} />
        </View>
        <Text style={fStyles.hpText}>{f.hp}/{f.hp_max}</Text>
      </View>
      {float && <Text style={[fStyles.float, { color: float.color }]}>{float.text}</Text>}
    </View>
  );
}

const fStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", padding: 8, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, marginBottom: 6, gap: 10, borderWidth: 1, borderColor: colors.border },
  rowDead: { opacity: 0.35 },
  avatar: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { color: "#fff", fontWeight: "800", fontSize: 13, flex: 1 },
  rankPill: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  rankText: { color: "#000", fontSize: 9, fontWeight: "900" },
  barOuter: { height: 8, backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, overflow: "hidden", marginTop: 4 },
  barFill: { height: "100%", borderRadius: radius.pill },
  hpText: { color: colors.onSurfaceTertiary, fontSize: 10, marginTop: 2 },
  float: { fontSize: 18, fontWeight: "900", position: "absolute", right: 8, top: 4 },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  stageText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  speedBtn: { backgroundColor: colors.brand, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  speedText: { color: "#fff", fontWeight: "900" },

  arena: { flex: 1, padding: spacing.md, justifyContent: "space-between" },
  teamRow: { gap: 4 },
  midDivider: { alignItems: "center", paddingVertical: spacing.md, gap: 4 },
  vsText: { color: colors.brand, fontWeight: "900", letterSpacing: 4 },

  fateModal: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.55)" },
  fateBox: { backgroundColor: colors.surfaceSecondary, padding: spacing.xl, borderRadius: radius.lg, borderWidth: 2, borderColor: "#FFCC00", alignItems: "center", gap: 6, minWidth: 240 },
  fateTitle: { color: "#FFCC00", fontWeight: "900", fontSize: 22, letterSpacing: 1 },
  fateDesc: { color: "#fff", fontSize: 13 },
  fateTarget: { color: colors.onSurfaceTertiary, fontSize: 11 },

  resultOverlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.85)" },
  resultBox: { backgroundColor: colors.surfaceSecondary, padding: spacing.xl, borderRadius: radius.lg, alignItems: "center", gap: 8, minWidth: 280, borderWidth: 2, borderColor: colors.brand },
  resultTitle: { fontSize: 28, fontWeight: "900", letterSpacing: 2 },
  rewardList: { gap: 6, alignItems: "flex-start", marginVertical: spacing.md },
  rewardItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  rewardText: { color: "#fff", fontWeight: "700" },
  resultActions: { width: "100%" },
  bigBtn: { backgroundColor: colors.brand, paddingVertical: 12, borderRadius: radius.pill, alignItems: "center" },
  bigBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1 },

  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, gap: spacing.md },
  loadingText: { color: colors.onSurfaceSecondary },
  actionBtn: { backgroundColor: colors.brand, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill },
  actionText: { color: "#fff", fontWeight: "800" },
});
