import React, { useEffect } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame } from "@/src/GameContext";
import { CurrencyPill } from "@/src/components/CurrencyPill";
import { colors, radius, spacing } from "@/src/theme";

export default function ProfileScreen() {
  const { player, catalog, loadCatalog } = useGame();

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  if (!player) return null;

  const total = catalog.length;
  const collected = player.cards.length;
  const totalCopies = player.cards.reduce((s, c) => s + c.copies, 0);
  const winRate = player.wins + player.losses > 0 ? Math.round((player.wins / (player.wins + player.losses)) * 100) : 0;

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.avatarBlock}>
          <View style={styles.avatar}>
            <MaterialCommunityIcons name="account" size={56} color="#fff" />
          </View>
          <Text style={styles.name}>{player.display_name}</Text>
          <Text style={styles.subtitle}>{player.league} Ligi · Seviye {player.level}</Text>
          <View style={styles.currencyRow}>
            <CurrencyPill icon="circle-multiple" value={player.gold} color="#FFCC00" />
            <CurrencyPill icon="diamond-stone" value={player.crystals} color="#00D4FF" />
            <CurrencyPill icon="trophy" value={player.trophies} color="#FF3366" />
          </View>
        </View>

        <View style={styles.statGrid}>
          <Stat icon="sword-cross" label="Galibiyet" value={player.wins} color={colors.success} />
          <Stat icon="emoticon-sad" label="Mağlubiyet" value={player.losses} color={colors.error} />
          <Stat icon="percent" label="Kazanma %" value={`${winRate}%`} color={colors.brandSecondary} />
          <Stat icon="cards" label="Kart" value={`${collected}/${total}`} color={colors.brandTertiary} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Koleksiyon İlerlemesi</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${(collected / total) * 100}%` }]} />
          </View>
          <Text style={styles.sectionSub}>{collected} / {total} kart · {totalCopies} toplam kopya</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Başarımlar</Text>
          <Achievement done={player.wins >= 1} title="İlk Zafer" desc="1 PvE savaşı kazan" />
          <Achievement done={player.wins >= 10} title="Yükselen Çırak" desc={`10 savaş kazan (${player.wins}/10)`} />
          <Achievement done={collected >= 10} title="Koleksiyoncu" desc={`10 farklı kart topla (${collected}/10)`} />
          <Achievement done={player.cards.some((c) => c.stars >= 1)} title="İlk Evolve" desc="Bir kartı 1 yıldıza yükselt" />
          <Achievement done={collected >= total} title="Efsane Koleksiyoner" desc="Tüm kartları topla" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icon, label, value, color }: { icon: string; label: string; value: any; color: string }) {
  return (
    <View style={styles.statCard}>
      <MaterialCommunityIcons name={icon as any} size={24} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Achievement({ done, title, desc }: { done: boolean; title: string; desc: string }) {
  return (
    <View style={styles.achRow}>
      <MaterialCommunityIcons name={done ? "trophy" : "trophy-outline"} size={22} color={done ? colors.brandTertiary : colors.onSurfaceTertiary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.achTitle, !done && { color: colors.onSurfaceTertiary }]}>{title}</Text>
        <Text style={styles.achDesc}>{desc}</Text>
      </View>
      {done && <MaterialCommunityIcons name="check-circle" size={20} color={colors.success} />}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  avatarBlock: { alignItems: "center", gap: 8 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.surfaceSecondary, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.brand },
  name: { color: "#fff", fontSize: 22, fontWeight: "900" },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: 13 },
  currencyRow: { flexDirection: "row", gap: 6, marginTop: 8 },

  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  statCard: { flexBasis: "47%", flexGrow: 1, alignItems: "center", padding: spacing.md, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, gap: 4 },
  statValue: { color: "#fff", fontSize: 20, fontWeight: "900" },
  statLabel: { color: colors.onSurfaceTertiary, fontSize: 11 },

  section: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  sectionTitle: { color: "#fff", fontWeight: "800", fontSize: 16 },
  sectionSub: { color: colors.onSurfaceTertiary, fontSize: 12 },
  progressBar: { height: 10, backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.brand, borderRadius: radius.pill },

  achRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: 6 },
  achTitle: { color: "#fff", fontWeight: "700" },
  achDesc: { color: colors.onSurfaceTertiary, fontSize: 12 },
});
