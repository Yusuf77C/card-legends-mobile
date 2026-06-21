import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame } from "@/src/GameContext";
import { CurrencyPill } from "@/src/components/CurrencyPill";
import { colors, radius, spacing } from "@/src/theme";
import { fetchStages, Stage } from "@/src/api";

export default function BattleScreen() {
  const { player } = useGame();
  const router = useRouter();
  const [stages, setStages] = useState<Stage[]>([]);
  const [chapter, setChapter] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStages().then((s) => {
      setStages(s);
      setLoading(false);
    });
  }, []);

  if (!player) return null;

  const chapters = [...new Set(stages.map((s) => s.chapter))].sort();
  const chStages = stages.filter((s) => s.chapter === chapter);

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>PvE Kampanya</Text>
          <Text style={styles.subtitle}>Deste: {player.deck.length}/3 kart</Text>
        </View>
        <View style={styles.currencies}>
          <CurrencyPill icon="circle-multiple" value={player.gold} color="#FFCC00" />
          <CurrencyPill icon="diamond-stone" value={player.crystals} color="#00D4FF" />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {chapters.map((ch) => (
          <Pressable
            key={ch}
            style={[styles.chip, chapter === ch && styles.chipActive]}
            onPress={() => setChapter(ch)}
            testID={`chapter-${ch}`}
          >
            <Text style={[styles.chipText, chapter === ch && styles.chipTextActive]}>Bölüm {ch}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {chStages.map((s) => (
            <Pressable
              key={s.id}
              style={[styles.stageRow, s.is_boss && styles.bossRow]}
              onPress={() => {
                if (player.deck.length < 3) {
                  router.push("/cards");
                  return;
                }
                router.push({ pathname: "/battle/[stageId]", params: { stageId: s.id } });
              }}
              testID={`stage-${s.id}`}
            >
              <View style={[styles.stageIcon, { backgroundColor: s.is_boss ? colors.brand : colors.surfaceTertiary }]}>
                <MaterialCommunityIcons
                  name={s.is_boss ? "skull" : "sword"}
                  size={28}
                  color={s.is_boss ? "#fff" : colors.brandSecondary}
                />
              </View>
              <View style={{ flex: 1, marginLeft: spacing.md }}>
                <Text style={styles.stageName}>{s.name}</Text>
                <Text style={styles.stageDiff}>Zorluk · {s.difficulty}</Text>
                <View style={styles.rewardRow}>
                  <MaterialCommunityIcons name="circle-multiple" size={12} color="#FFCC00" />
                  <Text style={styles.rewardText}>{s.gold_reward}</Text>
                  <MaterialCommunityIcons name="diamond-stone" size={12} color="#00D4FF" style={{ marginLeft: 8 }} />
                  <Text style={styles.rewardText}>{s.crystal_reward}</Text>
                  {s.is_boss && (
                    <>
                      <MaterialCommunityIcons name="puzzle" size={12} color="#FF3366" style={{ marginLeft: 8 }} />
                      <Text style={styles.rewardText}>Parça şansı yüksek</Text>
                    </>
                  )}
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={28} color={colors.onSurfaceTertiary} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  title: { color: "#fff", fontSize: 22, fontWeight: "900" },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  currencies: { flexDirection: "row", gap: 6 },
  chipRow: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingVertical: 6, flexDirection: "row" },
  chip: { flexShrink: 0, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, justifyContent: "center" },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: "700", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  scroll: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bossRow: { borderColor: colors.brand },
  stageIcon: { width: 56, height: 56, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  stageName: { color: "#fff", fontWeight: "800", fontSize: 15 },
  stageDiff: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
  rewardRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  rewardText: { color: colors.onSurfaceSecondary, fontSize: 11, marginLeft: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
