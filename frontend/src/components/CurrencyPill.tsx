import React from "react";
import { View, Text, StyleSheet } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { colors, radius, spacing } from "../theme";

export function CurrencyPill({ icon, value, color, testID }: { icon: string; value: number | string; color: string; testID?: string }) {
  return (
    <View style={styles.pill} testID={testID}>
      <MaterialCommunityIcons name={icon as any} size={16} color={color} />
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  value: { color: "#fff", fontWeight: "700", fontSize: 13 },
});
