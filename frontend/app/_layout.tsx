import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox, View, ActivityIndicator, Text, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { GameProvider, useGame } from "@/src/GameContext";
import { colors } from "@/src/theme";

LogBox.ignoreAllLogs(true);

SplashScreen.preventAutoHideAsync();

function Gate() {
  const { loading, error } = useGame();
  if (loading) {
    return (
      <View style={gateStyles.center} testID="boot-loading">
        <ActivityIndicator color={colors.brand} size="large" />
        <Text style={gateStyles.txt}>Yükleniyor…</Text>
      </View>
    );
  }
  if (error) {
    return (
      <View style={gateStyles.center} testID="boot-error">
        <Text style={gateStyles.err}>Bağlantı hatası: {error}</Text>
      </View>
    );
  }
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />;
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaProvider>
        <GameProvider>
          <Gate />
        </GameProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const gateStyles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, gap: 12 },
  txt: { color: colors.onSurfaceSecondary },
  err: { color: colors.error, paddingHorizontal: 24, textAlign: "center" },
});
