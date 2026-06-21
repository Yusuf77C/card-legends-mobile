import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Card, fetchCardImage } from "../api";
import { useGame } from "../GameContext";
import { rankColors, elementColors, elementIcon, colors, radius, spacing } from "../theme";

type Props = {
  card: Card;
  level?: number;
  stars?: number;
  copies?: number;
  size?: "sm" | "md" | "lg";
  onPress?: () => void;
  testID?: string;
  selected?: boolean;
};

export function CardItem({ card, level = 1, stars = 0, copies = 0, size = "md", onPress, testID, selected }: Props) {
  const dim = size === "sm" ? 80 : size === "lg" ? 150 : 108;
  const elem = elementColors[card.element];
  const rankCol = rankColors[card.rank];
  const { images } = useGame();
  const portrait = images[card.id];

  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={[
        styles.card,
        { width: dim, height: dim * 1.35, borderColor: selected ? colors.brand : rankCol },
      ]}
    >
      {/* Portrait or themed placeholder */}
      {portrait ? (
        <Image source={{ uri: portrait }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      ) : (
        <LinearGradient
          colors={[elem + "55", elem + "22", "#0a0a0a"]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Subtle vignette so badges + name stay readable */}
      <LinearGradient
        colors={["rgba(0,0,0,0.45)", "transparent", "transparent", "rgba(0,0,0,0.85)"]}
        locations={[0, 0.25, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Element accent border glow */}
      <View style={[styles.glowBorder, { borderColor: elem + "66" }]} pointerEvents="none" />

      {/* Top-left rank badge */}
      <View style={[styles.rankBadge, { backgroundColor: rankCol }]}>
        <Text style={styles.rankText}>{card.rank}</Text>
      </View>
      {/* Top-right element badge */}
      <View style={[styles.elemBadge, { backgroundColor: elem }]}>
        <MaterialCommunityIcons name={elementIcon[card.element] as any} size={14} color="#000" />
      </View>

      {!portrait && (
        <View style={styles.placeholderMid} pointerEvents="none">
          <ActivityIndicator color={elem} size="small" />
          <Text style={[styles.placeholderText, { color: elem }]} numberOfLines={2}>
            {card.name}
          </Text>
        </View>
      )}

      {/* Bottom info */}
      <View style={styles.bottomInfo} pointerEvents="none">
        <Text style={styles.cardName} numberOfLines={1}>
          {card.name}
        </Text>
        <View style={styles.row}>
          <View style={styles.stars}>
            {[0, 1, 2].map((i) => (
              <MaterialCommunityIcons
                key={i}
                name={i < stars ? "star" : "star-outline"}
                size={10}
                color="#FFC107"
              />
            ))}
          </View>
          <Text style={styles.levelText}>Lv{level}</Text>
        </View>
      </View>

      {copies > 0 && (
        <View style={styles.copies}>
          <Text style={styles.copiesText}>x{copies}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function CardImageHero({ cardId, height = 280 }: { cardId: string; height?: number }) {
  const { images } = useGame();
  const cached = images[cardId];
  const [src, setSrc] = useState<string | null>(cached || null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);

  // Update if context cache changes
  React.useEffect(() => {
    if (cached && !src) setSrc(cached);
  }, [cached, src]);

  const load = async () => {
    setLoading(true);
    setErr(false);
    try {
      const data = await fetchCardImage(cardId);
      setSrc(data);
    } catch {
      setErr(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[heroStyles.hero, { height }]}>
      {src ? (
        <Image source={{ uri: src }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, heroStyles.placeholder]}>
          {loading ? (
            <ActivityIndicator color={colors.brand} size="large" />
          ) : (
            <Pressable onPress={load} style={heroStyles.genBtn} testID="generate-portrait-btn">
              <MaterialCommunityIcons name="auto-fix" size={28} color="#fff" />
              <Text style={heroStyles.genText}>{err ? "Tekrar Dene" : "AI Portresi Oluştur"}</Text>
            </Pressable>
          )}
        </View>
      )}
      <LinearGradient
        colors={["transparent", "transparent", colors.surface]}
        style={StyleSheet.absoluteFill}
        locations={[0, 0.55, 1]}
      />
    </View>
  );
}

const heroStyles = StyleSheet.create({
  hero: { width: "100%", backgroundColor: colors.surfaceSecondary, overflow: "hidden" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  genBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  genText: { color: "#fff", fontWeight: "700" },
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 2,
    overflow: "hidden",
    position: "relative",
  },
  glowBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.md - 2,
    borderWidth: 1,
  },
  rankBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    zIndex: 2,
  },
  rankText: { color: "#000", fontWeight: "900", fontSize: 11 },
  elemBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    borderRadius: radius.pill,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  placeholderMid: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "30%",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 6,
  },
  placeholderText: { fontSize: 11, fontWeight: "800", textAlign: "center" },
  bottomInfo: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.sm,
  },
  cardName: { color: "#fff", fontWeight: "800", fontSize: 12, textShadowColor: "#000", textShadowRadius: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 2 },
  stars: { flexDirection: "row" },
  levelText: { color: "#FFC107", fontSize: 10, fontWeight: "700" },
  copies: {
    position: "absolute",
    bottom: 6,
    right: 6,
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    zIndex: 3,
  },
  copiesText: { color: "#fff", fontWeight: "800", fontSize: 10 },
});
