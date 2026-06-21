import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Dimensions, Animated, Easing } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { portraitUrl } from "@/src/GameContext";
import { useGame } from "@/src/GameContext";
import { colors, radius, spacing, elementColors, elementIcon, rankColors } from "@/src/theme";
import { startBattle } from "@/src/api";

type Fighter = {
  uid: string;
  side: "P" | "E";
  slot: number;
  card_id: string;
  name: string;
  element: string;
  role: string;
  rank: string;
  hp: number;
  hp_max: number;
  alive: boolean;
};

type FloatLabel = { uid: string; text: string; ts: number; color: string };

const SCREEN_W = Dimensions.get("window").width;
const CARD_W = Math.floor((SCREEN_W - 32 - 16) / 3); // 3 cells with gaps
const CARD_H = Math.floor(CARD_W * 1.35);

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
  const [floats, setFloats] = useState<FloatLabel[]>([]);
  const [lastAttack, setLastAttack] = useState<{ from: string; to: string; ts: number } | null>(null);
  const [attackerUid, setAttackerUid] = useState<string | null>(null);
  const [hitUid, setHitUid] = useState<string | null>(null);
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

  useEffect(() => {
    if (!result) return;
    const log = result.result.log;
    if (logIdx >= log.length) {
      // small pause before showing result so last hit can register
      const t = setTimeout(() => setDone(true), 700);
      return () => clearTimeout(t);
    }
    const cur = log[logIdx];
    const nextT = log[logIdx + 1]?.t ?? cur.t;
    // Slower, more readable pacing.
    // Attacks get a guaranteed minimum gap so each hit lands clearly.
    let base = (nextT - cur.t) * 700;
    if (cur.type === "attack") base = Math.max(base, 650);
    else if (cur.type === "fate") base = Math.max(base, 1100);
    else if (cur.type === "heal" || cur.type === "buff") base = Math.max(base, 500);
    else base = Math.max(base, 300);
    const delay = Math.min(1600, base) / speedRef.current;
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
        arr.map((f) =>
          f.uid === e.to
            ? { ...f, hp: e.target_hp ?? f.hp, hp_max: e.target_hp_max ?? f.hp_max, alive: (e.target_hp ?? f.hp) > 0 }
            : f
        );
      if (isPlayerTarget) setPlayers(updater);
      else setEnemies(updater);
      if (e.type === "attack" && e.from && e.to) {
        setLastAttack({ from: e.from, to: e.to, ts: Date.now() });
        // Trigger discrete attack/hit animations on the involved cells
        setAttackerUid(e.from);
        setHitUid(e.to);
        const dur = 450 / speedRef.current;
        setTimeout(() => {
          setAttackerUid((prev) => (prev === e.from ? null : prev));
          setHitUid((prev) => (prev === e.to ? null : prev));
        }, dur);
      }
      setFloats((arr) => [
        ...arr.slice(-8),
        {
          uid: e.to,
          text: e.type === "heal" ? `+${e.amount}` : e.dmg ? (e.crit ? `${e.dmg}!` : `${e.dmg}`) : "",
          ts: Date.now(),
          color: e.type === "heal" ? "#10B981" : e.crit ? "#FFC107" : "#fff",
        },
      ]);
      setTimeout(() => setFloats((arr) => arr.filter((f) => Date.now() - f.ts < 1500)), 1600);
    } else if (e.type === "fate") {
      setFate({ title: e.title, desc: e.desc, to: e.to });
      setTimeout(() => setFate(null), 1800 / speedRef.current);
    }
  };

  // Compute current target for each fighter based on alive states (mirrors server-side pick_target)
  const playerTargets = useMemo(() => computeTargets(players, enemies), [players, enemies]);
  const enemyTargets = useMemo(() => computeTargets(enemies, players), [enemies, players]);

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
        <Pressable onPress={() => router.back()} style={styles.actionBtn}>
          <Text style={styles.actionText}>Geri</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  if (!result) return null;
  const winner = result.result.winner === "player";

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      {/* Header */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} testID="battle-close" style={styles.iconBtn}>
          <MaterialCommunityIcons name="close" size={22} color="#fff" />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.stageText}>{result.stage.name}</Text>
          <Text style={styles.stageSub}>3v3 Otomatik Savaş</Text>
        </View>
        <Pressable onPress={() => setSpeed(speed === 1 ? 2 : 1)} style={styles.speedBtn} testID="speed-btn">
          <MaterialCommunityIcons name="fast-forward" size={14} color="#fff" />
          <Text style={styles.speedText}>x{speed}</Text>
        </Pressable>
      </View>

      <LinearGradient
        colors={[colors.surface, "#1a0e1f", colors.surface]}
        style={styles.arena}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        {/* Enemy team */}
        <View style={styles.teamRow} testID="enemy-team">
          {enemies.map((f) => (
            <FighterCell
              key={f.uid}
              f={f}
              float={floats.find((fl) => fl.uid === f.uid)}
              hit={lastAttack?.to === f.uid}
            />
          ))}
        </View>

        {/* Engagement / targeting row */}
        <View style={styles.engagement}>
          {[0, 1, 2].map((slot) => {
            const p = players[slot];
            const e = enemies[slot];
            const playerAlive = p?.alive;
            const enemyAlive = e?.alive;
            const playerTargetSlot = playerTargets[slot]; // enemy slot p targets
            const enemyTargetSlot = enemyTargets[slot]; // player slot e targets
            const playerOffset = playerTargetSlot != null ? playerTargetSlot - slot : 0;
            const enemyOffset = enemyTargetSlot != null ? enemyTargetSlot - slot : 0;
            return (
              <View key={slot} style={styles.engCol}>
                <ArrowDown active={enemyAlive} offset={enemyOffset} color="#FF6B6B" />
                <View style={styles.engDivider} />
                <ArrowUp active={playerAlive} offset={playerOffset} color="#00D4FF" />
              </View>
            );
          })}
        </View>

        {/* Player team */}
        <View style={styles.teamRow} testID="player-team">
          {players.map((f) => (
            <FighterCell
              key={f.uid}
              f={f}
              float={floats.find((fl) => fl.uid === f.uid)}
              hit={hitUid === f.uid}
              attacking={attackerUid === f.uid}
            />
          ))}
        </View>
      </LinearGradient>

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
                    <Text style={styles.rewardText}>+{amt} parça</Text>
                  </View>
                ))}
              </View>
            )}
            <Pressable
              style={styles.bigBtn}
              onPress={async () => {
                await refresh();
                router.back();
              }}
              testID="result-continue-btn"
            >
              <Text style={styles.bigBtnText}>Devam</Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

/** Mirrors server's pick_target: same-slot preferred, else first alive enemy. */
function computeTargets(self: Fighter[], foes: Fighter[]): (number | null)[] {
  return self.map((f) => {
    if (!f.alive) return null;
    const aliveFoes = foes.filter((x) => x.alive);
    if (!aliveFoes.length) return null;
    const sameSlot = aliveFoes.find((x) => x.slot === f.slot);
    return (sameSlot ?? aliveFoes[0]).slot;
  });
}

function FighterCell({ f, float, hit, attacking }: { f: Fighter; float?: FloatLabel; hit?: boolean; attacking?: boolean }) {
  const elem = elementColors[f.element] || colors.brand;
  const rankCol = rankColors[f.rank] || colors.brand;
  const pct = Math.max(0, (f.hp / f.hp_max) * 100);
  const hpColor = pct < 30 ? "#EF4444" : pct < 60 ? "#F59E0B" : "#10B981";
  const sideColor = f.side === "P" ? "#00D4FF" : "#FF6B6B";

  // Animated values
  const scale = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const flashOpacity = useRef(new Animated.Value(0)).current;

  // Attacker lunge animation (player up, enemy down toward opponent row)
  useEffect(() => {
    if (!attacking) return;
    const dir = f.side === "P" ? -1 : 1;
    Animated.sequence([
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.12, duration: 140, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
        Animated.timing(translateY, { toValue: dir * 18, duration: 140, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 1, duration: 280, useNativeDriver: true, easing: Easing.in(Easing.cubic) }),
        Animated.timing(translateY, { toValue: 0, duration: 280, useNativeDriver: true, easing: Easing.in(Easing.cubic) }),
      ]),
    ]).start();
  }, [attacking, f.side, scale, translateY]);

  // Defender shake + red flash on hit
  useEffect(() => {
    if (!hit) return;
    flashOpacity.setValue(0.7);
    Animated.timing(flashOpacity, { toValue: 0, duration: 360, useNativeDriver: true, easing: Easing.out(Easing.quad) }).start();
    Animated.sequence([
      Animated.timing(translateX, { toValue: -6, duration: 50, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: -4, duration: 50, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 4, duration: 50, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [hit, flashOpacity, translateX]);

  return (
    <Animated.View
      style={[
        cell.wrapper,
        { width: CARD_W, height: CARD_H, borderColor: rankCol },
        !f.alive && cell.dead,
        attacking && { borderColor: sideColor, shadowColor: sideColor, shadowOpacity: 0.9, shadowRadius: 12, elevation: 10 },
        hit && cell.hit,
        { transform: [{ scale }, { translateY }, { translateX }] },
      ]}
    >
      {/* Side indicator stripe */}
      <View style={[cell.sideStripe, { backgroundColor: sideColor }]} />

      {/* Portrait */}
      <LinearGradient colors={[elem + "55", elem + "22", "#0a0a0a"]} style={StyleSheet.absoluteFill} />
      <Image
        source={{ uri: portraitUrl(f.card_id) }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.4)", "transparent", "rgba(0,0,0,0.9)"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Red hit flash overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#FF1744", opacity: flashOpacity },
        ]}
      />

      {/* Rank + element badges */}
      <View style={[cell.rankBadge, { backgroundColor: rankCol }]}>
        <Text style={cell.rankText}>{f.rank}</Text>
      </View>
      <View style={[cell.elemBadge, { backgroundColor: elem }]}>
        <MaterialCommunityIcons name={elementIcon[f.element] as any} size={11} color="#000" />
      </View>

      {/* Attacker indicator: small "ATK!" tag */}
      {attacking && (
        <View style={[cell.atkTag, { backgroundColor: sideColor }]} pointerEvents="none">
          <Text style={cell.atkTagText}>ATK!</Text>
        </View>
      )}

      {/* Damage / heal float */}
      {float && float.text ? (
        <Text style={[cell.float, { color: float.color }]}>{float.text}</Text>
      ) : null}

      {/* Dead overlay */}
      {!f.alive && (
        <View style={cell.deadOverlay} pointerEvents="none">
          <MaterialCommunityIcons name="skull" size={36} color="#fff" />
        </View>
      )}

      {/* Bottom info: name + HP bar */}
      <View style={cell.bottom} pointerEvents="none">
        <Text style={cell.name} numberOfLines={1}>
          {f.name}
        </Text>
        <View style={cell.hpOuter}>
          <View style={[cell.hpFill, { width: `${pct}%`, backgroundColor: hpColor }]} />
        </View>
        <Text style={cell.hpText}>{f.hp}/{f.hp_max}</Text>
      </View>
    </Animated.View>
  );
}

function ArrowUp({ active, offset, color }: { active: boolean; offset: number; color: string }) {
  if (!active) return <View style={arrow.placeholder} />;
  const cross = offset !== 0;
  return (
    <View style={arrow.col}>
      <MaterialCommunityIcons
        name={cross ? (offset > 0 ? "arrow-top-right-bold" : "arrow-top-left-bold") : "arrow-up-bold"}
        size={22}
        color={color}
      />
      {cross && (
        <View style={[arrow.tag, { borderColor: color }]}>
          <Text style={[arrow.tagText, { color }]}>E{(offset > 0 ? "+" : "") + offset}</Text>
        </View>
      )}
    </View>
  );
}

function ArrowDown({ active, offset, color }: { active: boolean; offset: number; color: string }) {
  if (!active) return <View style={arrow.placeholder} />;
  const cross = offset !== 0;
  return (
    <View style={arrow.col}>
      {cross && (
        <View style={[arrow.tag, { borderColor: color }]}>
          <Text style={[arrow.tagText, { color }]}>P{(offset > 0 ? "+" : "") + offset}</Text>
        </View>
      )}
      <MaterialCommunityIcons
        name={cross ? (offset > 0 ? "arrow-bottom-right-bold" : "arrow-bottom-left-bold") : "arrow-down-bold"}
        size={22}
        color={color}
      />
    </View>
  );
}

const arrow = StyleSheet.create({
  col: { alignItems: "center", justifyContent: "center", gap: 2, height: 28 },
  placeholder: { height: 28 },
  tag: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  tagText: { fontSize: 9, fontWeight: "800" },
});

const cell = StyleSheet.create({
  wrapper: {
    borderRadius: radius.md,
    borderWidth: 2,
    overflow: "hidden",
    position: "relative",
    backgroundColor: colors.surfaceSecondary,
  },
  sideStripe: {
    position: "absolute",
    left: 0, top: 0, bottom: 0,
    width: 3,
    zIndex: 5,
  },
  dead: { opacity: 0.45 },
  hit: {
    borderColor: "#FFC107",
    shadowColor: "#FFC107",
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 8,
  },
  rankBadge: {
    position: "absolute",
    top: 5, left: 5,
    paddingHorizontal: 5, paddingVertical: 1,
    borderRadius: radius.sm,
    zIndex: 3,
  },
  rankText: { color: "#000", fontWeight: "900", fontSize: 10 },
  elemBadge: {
    position: "absolute",
    top: 5, right: 5,
    width: 18, height: 18,
    borderRadius: 9,
    alignItems: "center", justifyContent: "center",
    zIndex: 3,
  },
  float: {
    position: "absolute",
    right: 6,
    top: 26,
    fontSize: 18,
    fontWeight: "900",
    textShadowColor: "#000",
    textShadowRadius: 4,
    zIndex: 4,
  },
  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
  },
  bottom: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    padding: 6,
    gap: 2,
  },
  name: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    textShadowColor: "#000",
    textShadowRadius: 3,
  },
  hpOuter: {
    height: 5,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  hpFill: { height: "100%", borderRadius: radius.pill },
  hpText: { color: "#fff", fontSize: 9, fontWeight: "700", textShadowColor: "#000", textShadowRadius: 2 },
  atkTag: {
    position: "absolute",
    top: 28,
    left: "50%",
    marginLeft: -22,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
    zIndex: 5,
  },
  atkTagText: { color: "#000", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  stageText: { color: "#fff", fontWeight: "900", fontSize: 14 },
  stageSub: { color: colors.onSurfaceTertiary, fontSize: 11 },
  speedBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: radius.pill,
  },
  speedText: { color: "#fff", fontWeight: "900", fontSize: 12 },

  arena: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    justifyContent: "space-between",
  },
  teamRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  engagement: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: spacing.sm,
  },
  engCol: {
    width: CARD_W,
    alignItems: "center",
    gap: 4,
  },
  engDivider: {
    height: 1,
    width: "70%",
    backgroundColor: colors.borderStrong,
  },

  fateModal: {
    position: "absolute",
    left: 0, right: 0, top: 0, bottom: 0,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  fateBox: {
    backgroundColor: colors.surfaceSecondary,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: "#FFCC00",
    alignItems: "center",
    gap: 6,
    minWidth: 240,
  },
  fateTitle: { color: "#FFCC00", fontWeight: "900", fontSize: 22, letterSpacing: 1 },
  fateDesc: { color: "#fff", fontSize: 13 },
  fateTarget: { color: colors.onSurfaceTertiary, fontSize: 11 },

  resultOverlay: {
    position: "absolute",
    left: 0, right: 0, top: 0, bottom: 0,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.85)",
  },
  resultBox: {
    backgroundColor: colors.surfaceSecondary,
    padding: spacing.xl,
    borderRadius: radius.lg,
    alignItems: "center",
    gap: 8,
    minWidth: 280,
    borderWidth: 2,
    borderColor: colors.brand,
  },
  resultTitle: { fontSize: 28, fontWeight: "900", letterSpacing: 2 },
  rewardList: { gap: 6, alignItems: "flex-start", marginVertical: spacing.md },
  rewardItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  rewardText: { color: "#fff", fontWeight: "700" },
  bigBtn: {
    backgroundColor: colors.brand,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: radius.pill,
    alignItems: "center",
  },
  bigBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1 },

  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, gap: spacing.md },
  loadingText: { color: colors.onSurfaceSecondary },
  actionBtn: { backgroundColor: colors.brand, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill },
  actionText: { color: "#fff", fontWeight: "800" },
});
