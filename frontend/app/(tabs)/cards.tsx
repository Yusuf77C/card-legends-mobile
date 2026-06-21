import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { useGame, cardById } from "@/src/GameContext";
import { CardItem } from "@/src/components/CardItem";
import { CurrencyPill } from "@/src/components/CurrencyPill";
import { colors, radius, spacing, elementColors, rankColors, elementIcon, elementLabel } from "@/src/theme";
import { updateDeck } from "@/src/api";

const RANKS = ["ALL", "E", "D", "C", "B", "A", "S", "SS"];
const ELEMENTS = ["all", "fire", "water", "earth", "air", "light", "dark"];

export default function CardsScreen() {
  const { player, catalog, setPlayer, refresh, loadCatalog, catalogLoading } = useGame();
  const router = useRouter();
  const [tab, setTab] = useState<"collection" | "deck">("collection");
  const [rankFilter, setRankFilter] = useState<string>("ALL");
  const [elemFilter, setElemFilter] = useState<string>("all");
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const owned = useMemo(() => {
    const map: Record<string, { level: number; stars: number; copies: number }> = {};
    (player?.cards || []).forEach((c) => (map[c.card_id] = { level: c.level, stars: c.stars, copies: c.copies }));
    return map;
  }, [player?.cards]);

  const filtered = useMemo(() => {
    return catalog.filter((c) => {
      if (rankFilter !== "ALL" && c.rank !== rankFilter) return false;
      if (elemFilter !== "all" && c.element !== elemFilter) return false;
      return true;
    });
  }, [catalog, rankFilter, elemFilter]);

  if (!player) return null;

  const ownedFiltered = filtered.filter((c) => owned[c.id]);

  const collectedCount = Object.keys(owned).length;
  const totalCount = catalog.length;

  const setDeckSlot = async (slot: number, cardId: string) => {
    if (!player) return;
    if (player.deck.includes(cardId)) {
      setToast("Bu kart zaten destede");
      setTimeout(() => setToast(null), 1500);
      return;
    }
    const newDeck = [...player.deck];
    while (newDeck.length < 3) newDeck.push("");
    newDeck[slot] = cardId;
    if (newDeck.filter(Boolean).length !== 3) {
      setToast("3 kart seçmelisin");
      setTimeout(() => setToast(null), 1500);
      return;
    }
    try {
      await updateDeck(player.id, newDeck.filter(Boolean));
      setPlayer({ ...player, deck: newDeck.filter(Boolean) });
      setPickingSlot(null);
      setToast("Deste güncellendi");
      await refresh();
    } catch (e: any) {
      setToast(e.message);
    }
    setTimeout(() => setToast(null), 1500);
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Koleksiyon</Text>
          <Text style={styles.subtitle}>{collectedCount} / {totalCount} kart</Text>
        </View>
        <View style={styles.currencies}>
          <CurrencyPill icon="circle-multiple" value={player.gold} color="#FFCC00" />
          <CurrencyPill icon="diamond-stone" value={player.crystals} color="#00D4FF" />
        </View>
      </View>

      {/* Tab switch */}
      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tabBtn, tab === "collection" && styles.tabBtnActive]}
          onPress={() => setTab("collection")}
          testID="tab-collection"
        >
          <Text style={[styles.tabText, tab === "collection" && styles.tabTextActive]}>Koleksiyon</Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === "deck" && styles.tabBtnActive]}
          onPress={() => setTab("deck")}
          testID="tab-deck"
        >
          <Text style={[styles.tabText, tab === "deck" && styles.tabTextActive]}>Deste</Text>
        </Pressable>
      </View>

      {tab === "deck" && (
        <View style={styles.deckRow}>
          {[0, 1, 2].map((i) => {
            const cid = player.deck[i];
            const card = cid ? cardById(catalog, cid) : null;
            const o = cid ? owned[cid] : null;
            return (
              <Pressable
                key={i}
                onPress={() => setPickingSlot(pickingSlot === i ? null : i)}
                style={[styles.deckSlot, pickingSlot === i && styles.deckSlotActive]}
                testID={`deck-slot-${i}`}
              >
                {card && o ? (
                  <CardItem card={card} level={o.level} stars={o.stars} size="md" />
                ) : (
                  <View style={styles.emptySlot}>
                    <MaterialCommunityIcons name="plus" size={32} color={colors.onSurfaceTertiary} />
                    <Text style={styles.emptySlotText}>Kart Seç</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {RANKS.map((r) => (
          <Pressable
            key={r}
            onPress={() => setRankFilter(r)}
            style={[styles.chip, rankFilter === r && { borderColor: rankColors[r] || colors.brand, backgroundColor: colors.surfaceTertiary }]}
            testID={`chip-rank-${r}`}
          >
            <Text style={[styles.chipText, rankFilter === r && { color: rankColors[r] || colors.brand }]}>{r}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {ELEMENTS.map((el) => (
          <Pressable
            key={el}
            onPress={() => setElemFilter(el)}
            style={[styles.chip, elemFilter === el && { borderColor: elementColors[el] || colors.brand, backgroundColor: colors.surfaceTertiary }]}
            testID={`chip-elem-${el}`}
          >
            {el !== "all" && (
              <MaterialCommunityIcons name={elementIcon[el] as any} size={14} color={elementColors[el]} />
            )}
            <Text style={[styles.chipText, elemFilter === el && { color: elementColors[el] || colors.brand }]}>
              {el === "all" ? "Tümü" : elementLabel[el]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Grid */}
      <FlatList
        data={tab === "deck" && pickingSlot !== null ? ownedFiltered : filtered}
        keyExtractor={(c) => c.id}
        numColumns={3}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: spacing.sm, marginBottom: spacing.sm }}
        renderItem={({ item }) => {
          const o = owned[item.id];
          const dim = o ? 1 : 0.35;
          return (
            <View style={{ opacity: dim }}>
              <CardItem
                card={item}
                level={o?.level || 1}
                stars={o?.stars || 0}
                copies={(o?.copies || 0) > 0 ? o!.copies : 0}
                size="md"
                onPress={() => {
                  if (!o) {
                    setToast(`${item.name} henüz toplanmadı`);
                    setTimeout(() => setToast(null), 1500);
                    return;
                  }
                  if (tab === "deck" && pickingSlot !== null) {
                    setDeckSlot(pickingSlot, item.id);
                  } else {
                    router.push({ pathname: "/card/[id]", params: { id: item.id } });
                  }
                }}
                testID={`card-${item.id}`}
              />
            </View>
          );
        }}
      />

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
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  title: { color: "#fff", fontSize: 22, fontWeight: "900" },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  currencies: { flexDirection: "row", gap: 6 },

  tabsRow: { flexDirection: "row", marginHorizontal: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.pill, padding: 4, marginBottom: spacing.sm },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: "center" },
  tabBtnActive: { backgroundColor: colors.brand },
  tabText: { color: colors.onSurfaceTertiary, fontWeight: "700" },
  tabTextActive: { color: "#fff" },

  deckRow: { flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.sm, justifyContent: "space-between" },
  deckSlot: { flex: 1, alignItems: "center" },
  deckSlotActive: { transform: [{ scale: 1.04 }] },
  emptySlot: {
    width: 108, height: 146,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  emptySlotText: { color: colors.onSurfaceTertiary, fontSize: 11 },

  chipRow: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingVertical: 6, flexDirection: "row" },
  chip: {
    flexShrink: 0,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: "700", fontSize: 12 },

  grid: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 100, gap: spacing.sm },

  toast: { position: "absolute", bottom: 90, alignSelf: "center", backgroundColor: colors.brand, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  toastText: { color: "#fff", fontWeight: "700" },
});
