import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame } from "@/src/GameContext";
import { CurrencyPill } from "@/src/components/CurrencyPill";
import { colors, spacing, radius } from "@/src/theme";
import { claimLoginReward, fetchQuests, loginRewardStatus, claimQuest } from "@/src/api";

export default function HomeScreen() {
  const { player, refresh } = useGame();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [loginInfo, setLoginInfo] = useState<any>(null);
  const [quests, setQuests] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadDailies = async () => {
    if (!player) return;
    try {
      const [li, qd] = await Promise.all([loginRewardStatus(player.id), fetchQuests(player.id)]);
      setLoginInfo(li);
      setQuests(qd.quests || []);
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    loadDailies();
  }, [player?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    await loadDailies();
    setRefreshing(false);
  };

  const claimLogin = async () => {
    if (!player) return;
    try {
      const r = await claimLoginReward(player.id);
      setToast(`Gün ${r.day}: +${r.reward.gold} altın, +${r.reward.crystals} kristal`);
      await onRefresh();
    } catch (e: any) {
      setToast(e.message);
    }
    setTimeout(() => setToast(null), 2200);
  };

  const claimQ = async (qid: string) => {
    if (!player) return;
    try {
      const r = await claimQuest(player.id, qid);
      setToast(`Görev tamam! +${r.reward_gold} altın`);
      await onRefresh();
    } catch (e: any) {
      setToast(e.message);
    }
    setTimeout(() => setToast(null), 2200);
  };

  if (!player) return null;

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      {/* Header */}
      <View style={styles.header} testID="home-header">
        <View>
          <Text style={styles.title}>Card Legends</Text>
          <Text style={styles.subtitle}>{player.display_name} · Lv {player.level}</Text>
        </View>
        <View style={styles.currencies}>
          <CurrencyPill icon="circle-multiple" value={player.gold} color="#FFCC00" testID="currency-gold" />
          <CurrencyPill icon="diamond-stone" value={player.crystals} color="#00D4FF" testID="currency-crystal" />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
      >
        {/* Hero banner */}
        <Pressable onPress={() => router.push("/battle")} testID="home-pve-btn">
          <LinearGradient
            colors={["#FF3366", "#FF6B35", "#0F1218"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.heroLeft}>
              <Text style={styles.heroBadge}>PvE KAMPANYA</Text>
              <Text style={styles.heroTitle}>Bölümlere Dal</Text>
              <Text style={styles.heroDesc}>3v3 otomatik savaşlar · Altın, kristal ve kart parçası ödülleri</Text>
              <View style={styles.heroCta}>
                <Text style={styles.heroCtaText}>SAVAŞA GİR</Text>
                <MaterialCommunityIcons name="chevron-right" size={18} color="#fff" />
              </View>
            </View>
            <MaterialCommunityIcons name="sword-cross" size={72} color="rgba(255,255,255,0.35)" />
          </LinearGradient>
        </Pressable>

        {/* Daily login */}
        {loginInfo && (
          <View style={styles.section} testID="daily-login-card">
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Günlük Giriş</Text>
              <Text style={styles.sectionSub}>Seri: {loginInfo.login_streak}/7</Text>
            </View>
            <View style={styles.daysRow}>
              {loginInfo.rewards.map((r: any, idx: number) => {
                const claimed = idx < loginInfo.login_streak;
                const isToday = idx === loginInfo.login_streak && loginInfo.can_claim;
                return (
                  <View
                    key={r.day}
                    style={[
                      styles.dayBox,
                      claimed && styles.dayBoxClaimed,
                      isToday && styles.dayBoxToday,
                    ]}
                  >
                    <Text style={styles.dayText}>G{r.day}</Text>
                    <MaterialCommunityIcons
                      name={claimed ? "check-circle" : r.fragments ? "puzzle" : "diamond-stone"}
                      size={20}
                      color={claimed ? "#10B981" : isToday ? "#FFCC00" : "#CBD5E1"}
                    />
                    <Text style={styles.dayReward}>{r.crystals}c</Text>
                  </View>
                );
              })}
            </View>
            {loginInfo.can_claim ? (
              <Pressable style={styles.claimBtn} onPress={claimLogin} testID="claim-login-btn">
                <Text style={styles.claimBtnText}>Bugünkü Ödülü Al</Text>
              </Pressable>
            ) : (
              <View style={[styles.claimBtn, styles.claimBtnDisabled]}>
                <Text style={styles.claimBtnDisabledText}>Bugün alındı</Text>
              </View>
            )}
          </View>
        )}

        {/* Daily quests */}
        <View style={styles.section} testID="daily-quests-card">
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Günlük Görevler</Text>
            <Text style={styles.sectionSub}>{quests.filter((q) => q.progress >= q.target && !q.claimed).length} hazır</Text>
          </View>
          {quests.map((q) => (
            <View key={q.id} style={styles.questRow} testID={`quest-row-${q.id}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.questTitle}>{q.title}</Text>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.min(100, (q.progress / q.target) * 100)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.questRewards}>
                  +{q.reward_gold} altın · +{q.reward_crystals} kristal · {q.progress}/{q.target}
                </Text>
              </View>
              <Pressable
                style={[
                  styles.questBtn,
                  q.claimed && styles.questBtnClaimed,
                  q.progress < q.target && !q.claimed && styles.questBtnLocked,
                ]}
                disabled={q.claimed || q.progress < q.target}
                onPress={() => claimQ(q.id)}
                testID={`quest-claim-${q.id}`}
              >
                <Text style={styles.questBtnText}>
                  {q.claimed ? "ALINDI" : q.progress >= q.target ? "AL" : "..."}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>

        {/* Quick links */}
        <View style={styles.quickRow}>
          <Pressable style={styles.quick} onPress={() => router.push("/cards")} testID="home-cards-btn">
            <MaterialCommunityIcons name="cards" size={28} color={colors.brandSecondary} />
            <Text style={styles.quickText}>Koleksiyon</Text>
          </Pressable>
          <Pressable style={styles.quick} onPress={() => router.push("/profile")} testID="home-profile-btn">
            <MaterialCommunityIcons name="trophy" size={28} color={colors.brandTertiary} />
            <Text style={styles.quickText}>Profil</Text>
          </Pressable>
        </View>
      </ScrollView>

      {toast && (
        <View style={[styles.toast, { pointerEvents: "none" }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { color: "#fff", fontSize: 22, fontWeight: "900", letterSpacing: 0.5 },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  currencies: { flexDirection: "row", gap: 6 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.lg },
  hero: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 160,
  },
  heroLeft: { flex: 1, gap: 6 },
  heroBadge: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    backgroundColor: "rgba(0,0,0,0.3)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    alignSelf: "flex-start",
    letterSpacing: 1,
  },
  heroTitle: { color: "#fff", fontSize: 26, fontWeight: "900" },
  heroDesc: { color: "rgba(255,255,255,0.85)", fontSize: 12 },
  heroCta: {
    backgroundColor: "#000",
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 6,
  },
  heroCtaText: { color: "#fff", fontWeight: "800", letterSpacing: 0.6, marginRight: 2 },

  section: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  sectionTitle: { color: "#fff", fontWeight: "800", fontSize: 16 },
  sectionSub: { color: colors.onSurfaceTertiary, fontSize: 12 },

  daysRow: { flexDirection: "row", gap: 4, marginBottom: spacing.md },
  dayBox: {
    flex: 1, alignItems: "center", padding: 6, gap: 3,
    backgroundColor: colors.surfaceTertiary, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border,
  },
  dayBoxClaimed: { borderColor: colors.success, opacity: 0.6 },
  dayBoxToday: { borderColor: colors.brandTertiary, backgroundColor: "rgba(255,204,0,0.1)" },
  dayText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  dayReward: { color: colors.onSurfaceTertiary, fontSize: 9 },

  claimBtn: { backgroundColor: colors.brand, paddingVertical: 10, borderRadius: radius.pill, alignItems: "center" },
  claimBtnText: { color: "#fff", fontWeight: "800", letterSpacing: 0.5 },
  claimBtnDisabled: { backgroundColor: colors.surfaceTertiary },
  claimBtnDisabledText: { color: colors.onSurfaceTertiary, fontWeight: "700" },

  questRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: 8 },
  questTitle: { color: "#fff", fontWeight: "700", fontSize: 13 },
  progressBar: { height: 6, backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, marginTop: 6, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.brandSecondary, borderRadius: radius.pill },
  questRewards: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 4 },
  questBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    minWidth: 70,
    alignItems: "center",
  },
  questBtnClaimed: { backgroundColor: colors.surfaceTertiary },
  questBtnLocked: { backgroundColor: colors.surfaceTertiary },
  questBtnText: { color: "#fff", fontWeight: "800", fontSize: 11 },

  quickRow: { flexDirection: "row", gap: spacing.md },
  quick: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  quickText: { color: "#fff", fontWeight: "700" },

  toast: {
    position: "absolute",
    bottom: 90,
    alignSelf: "center",
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  toastText: { color: "#fff", fontWeight: "700" },
});
