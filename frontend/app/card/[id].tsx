import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame, cardById } from "@/src/GameContext";
import { CardImageHero } from "@/src/components/CardItem";
import { CurrencyPill } from "@/src/components/CurrencyPill";
import { colors, radius, spacing, elementColors, rankColors, elementIcon, roleIcon, elementLabel } from "@/src/theme";
import { upgradeCard, evolveCard, fuseFragments, recycleCard } from "@/src/api";

const EVOLVE_GAP: Record<string, number> = { E: 10, D: 15, C: 20, B: 25, A: 30, S: 35, SS: 40 };
const EVOLVE_COPIES = [2, 4, 8];

export default function CardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { player, catalog, refresh, loadCatalog } = useGame();
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  if (!player || !id) return null;
  const card = cardById(catalog, id);
  if (!card) return null;
  const owned = player.cards.find((c) => c.card_id === id);
  const frags = player.fragments[id] || 0;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const doUpgrade = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await upgradeCard(player.id, card.id);
      showToast(`Lv ${r.level}! -${r.gold_spent} altın`);
      await refresh();
    } catch (e: any) {
      showToast(e.message);
    }
    setBusy(false);
  };

  const doEvolve = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await evolveCard(player.id, card.id);
      showToast(`⭐ ${r.stars} yıldız! -${r.crystals_spent} kristal`);
      await refresh();
    } catch (e: any) {
      showToast(e.message);
    }
    setBusy(false);
  };

  const doFuse = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fuseFragments(player.id, card.id);
      showToast(`+1 kopya! Parça: ${frags - 10}`);
      await refresh();
    } catch (e: any) {
      showToast(e.message);
    }
    setBusy(false);
  };

  const doRecycle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await recycleCard(player.id, card.id);
      showToast(`+${r.crystals_gained} kristal`);
      await refresh();
    } catch (e: any) {
      showToast(e.message);
    }
    setBusy(false);
  };

  const elem = elementColors[card.element];
  const rankCol = rankColors[card.rank];
  const level = owned?.level || 0;
  const stars = owned?.stars || 0;
  const copies = owned?.copies || 0;
  const maxLevel = (stars + 1) * EVOLVE_GAP[card.rank];
  const needCopies = stars < 3 ? EVOLVE_COPIES[stars] : 0;
  const canEvolve = stars < 3 && level >= maxLevel && copies >= needCopies;

  const levelMult = 1 + Math.max(0, level - 1) * 0.08;
  const starMult = 1 + stars * 0.25;
  const hp = Math.floor(card.base_hp * levelMult * starMult);
  const atk = Math.floor(card.base_atk * levelMult * starMult);

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View>
          <CardImageHero cardId={card.id} height={340} />
          <Pressable onPress={() => router.back()} style={styles.back} testID="back-btn">
            <MaterialCommunityIcons name="chevron-left" size={28} color="#fff" />
          </Pressable>
          <View style={styles.heroOverlay}>
            <View style={styles.titleRow}>
              <View style={[styles.rankBadge, { backgroundColor: rankCol }]}>
                <Text style={styles.rankText}>{card.rank}</Text>
              </View>
              <View style={[styles.elemBadge, { backgroundColor: elem }]}>
                <MaterialCommunityIcons name={elementIcon[card.element] as any} size={14} color="#000" />
                <Text style={styles.elemText}>{elementLabel[card.element]}</Text>
              </View>
              <View style={styles.roleBadge}>
                <MaterialCommunityIcons name={roleIcon[card.role] as any} size={14} color="#fff" />
                <Text style={styles.roleText}>{card.role}</Text>
              </View>
            </View>
            <Text style={styles.cardName}>{card.name}</Text>
            <View style={styles.starsRow}>
              {[0, 1, 2].map((i) => (
                <MaterialCommunityIcons key={i} name={i < stars ? "star" : "star-outline"} size={18} color="#FFC107" />
              ))}
              <Text style={styles.levelLabel}> · Lv {level}/{maxLevel}</Text>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          {/* Stats */}
          <View style={styles.statsGrid}>
            <Stat icon="heart" color="#EF4444" label="HP" value={hp} />
            <Stat icon="sword" color="#FF3366" label="ATK" value={atk} />
            <Stat icon="speedometer" color="#00D4FF" label="SPD" value={card.base_spd} />
            <Stat icon="content-copy" color="#FFC107" label="Kopya" value={copies} />
          </View>

          {/* Abilities */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Yetenekler</Text>
            {card.abilities.map((ab, i) => (
              <View key={i} style={styles.abilityRow}>
                <View style={[styles.abilityIcon, { backgroundColor: elem }]}>
                  <MaterialCommunityIcons name="auto-fix" size={20} color="#000" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.abilityName}>{ab.name}</Text>
                  <Text style={styles.abilityDesc}>{ab.desc} · CD {ab.cd}s</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Fragments */}
          {frags > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Kart Parçaları</Text>
              <View style={styles.fragRow}>
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${Math.min(100, (frags / 10) * 100)}%` }]} />
                </View>
                <Text style={styles.fragText}>{frags}/10</Text>
              </View>
              <Pressable
                style={[styles.actionBtn, frags < 10 && styles.actionBtnDisabled]}
                disabled={frags < 10}
                onPress={doFuse}
                testID="fuse-btn"
              >
                <Text style={styles.actionText}>{frags >= 10 ? "Birleştir (20 kristal)" : `${10 - frags} parça gerek`}</Text>
              </Pressable>
            </View>
          )}

          {owned && (
            <View style={styles.actionGrid}>
              <Pressable
                style={[styles.bigBtn, level >= maxLevel && styles.bigBtnDisabled]}
                disabled={level >= maxLevel || busy}
                onPress={doUpgrade}
                testID="upgrade-btn"
              >
                <MaterialCommunityIcons name="arrow-up-bold" size={22} color="#fff" />
                <Text style={styles.bigBtnText}>Seviye Yükselt</Text>
                <Text style={styles.bigBtnSub}>{level >= maxLevel ? "Önce evolve" : "Altın gerekli"}</Text>
              </Pressable>
              <Pressable
                style={[styles.bigBtn, !canEvolve && styles.bigBtnDisabled, { backgroundColor: colors.brand }]}
                disabled={!canEvolve || busy}
                onPress={doEvolve}
                testID="evolve-btn"
              >
                <MaterialCommunityIcons name="star" size={22} color="#fff" />
                <Text style={styles.bigBtnText}>Evolve ⭐</Text>
                <Text style={styles.bigBtnSub}>{stars < 3 ? `${needCopies} kopya · Lv ${maxLevel}` : "Maksimum"}</Text>
              </Pressable>
            </View>
          )}

          {owned && copies > 0 && (
            <Pressable style={styles.recycleBtn} onPress={doRecycle} testID="recycle-btn">
              <MaterialCommunityIcons name="recycle" size={18} color={colors.brandSecondary} />
              <Text style={styles.recycleText}>1 Kopya Geri Dönüştür</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <CurrencyPill icon="circle-multiple" value={player.gold} color="#FFCC00" />
        <CurrencyPill icon="diamond-stone" value={player.crystals} color="#00D4FF" />
      </View>

      {toast && (
        <View style={[styles.toast, { pointerEvents: "none" }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function Stat({ icon, color, label, value }: { icon: string; color: string; label: string; value: any }) {
  return (
    <View style={styles.statBox}>
      <MaterialCommunityIcons name={icon as any} size={20} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  back: {
    position: "absolute", top: 12, left: 12,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center", justifyContent: "center",
  },
  heroOverlay: { position: "absolute", bottom: 0, left: 0, right: 0, padding: spacing.lg, gap: 4 },
  titleRow: { flexDirection: "row", gap: 6, marginBottom: 4 },
  rankBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm },
  rankText: { color: "#000", fontWeight: "900" },
  elemBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, gap: 4 },
  elemText: { color: "#000", fontWeight: "800", fontSize: 11 },
  roleBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: colors.surfaceTertiary, gap: 4 },
  roleText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  cardName: { color: "#fff", fontSize: 30, fontWeight: "900" },
  starsRow: { flexDirection: "row", alignItems: "center" },
  levelLabel: { color: "#fff", fontWeight: "700", marginLeft: 6 },

  content: { padding: spacing.lg, gap: spacing.md },
  statsGrid: { flexDirection: "row", gap: spacing.sm },
  statBox: { flex: 1, alignItems: "center", padding: spacing.sm, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, gap: 2, borderWidth: 1, borderColor: colors.border },
  statValue: { color: "#fff", fontSize: 18, fontWeight: "900" },
  statLabel: { color: colors.onSurfaceTertiary, fontSize: 10 },

  section: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  sectionTitle: { color: "#fff", fontWeight: "800", fontSize: 16 },

  abilityRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  abilityIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  abilityName: { color: "#fff", fontWeight: "700", fontSize: 13 },
  abilityDesc: { color: colors.onSurfaceTertiary, fontSize: 11 },

  fragRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  progressBar: { flex: 1, height: 10, backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.brandSecondary },
  fragText: { color: "#fff", fontWeight: "700" },
  actionBtn: { backgroundColor: colors.brandSecondary, paddingVertical: 10, borderRadius: radius.pill, alignItems: "center" },
  actionBtnDisabled: { backgroundColor: colors.surfaceTertiary },
  actionText: { color: "#000", fontWeight: "800" },

  actionGrid: { flexDirection: "row", gap: spacing.sm },
  bigBtn: { flex: 1, backgroundColor: colors.brandSecondary, padding: spacing.md, borderRadius: radius.md, alignItems: "center", gap: 2 },
  bigBtnDisabled: { opacity: 0.5 },
  bigBtnText: { color: "#fff", fontWeight: "900", fontSize: 14 },
  bigBtnSub: { color: "rgba(255,255,255,0.85)", fontSize: 10 },

  recycleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill },
  recycleText: { color: colors.brandSecondary, fontWeight: "700" },

  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6, padding: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  toast: { position: "absolute", top: 70, alignSelf: "center", backgroundColor: colors.brand, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  toastText: { color: "#fff", fontWeight: "700" },
});
