import { useMemo } from "react";
import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme,
} from "@react-navigation/native";

import { AuthProvider } from "./src/auth/AuthContext";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { navigationRef } from "./src/navigation/navigationRef";
import { CallSignalingProvider } from "./src/realtime/CallSignalingContext";
import { SocketProvider } from "./src/realtime/SocketContext";
import { PresenceProvider } from "./src/realtime/PresenceContext";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";

function ThemedApp() {
  const { mode, colors } = useTheme();

  const navigationTheme = useMemo<Theme>(() => {
    const base = mode === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.card,
        text: colors.foreground,
        border: colors.border,
        primary: colors.primary,
      },
    };
  }, [mode, colors]);

  return (
    <>
      <StatusBar
        barStyle={mode === "dark" ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <RootNavigator />
      </NavigationContainer>
    </>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SocketProvider>
            <PresenceProvider>
              <CallSignalingProvider>
                <ThemedApp />
              </CallSignalingProvider>
            </PresenceProvider>
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
