import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { usePresence } from "../realtime/PresenceContext";
import { useSocket } from "../realtime/SocketContext";
import { useTheme } from "../theme/ThemeContext";
import { radius } from "../theme/tokens";
import type { AppStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AppStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { session, logout } = useAuth();
  const { colors, mode } = useTheme();
  const { connected } = useSocket();
  const { isOnline } = usePresence();

  const online = connected && isOnline(session?.phoneNumber);
  const statusColor = online
    ? mode === "dark"
      ? "#22c55e"
      : "#16a34a"
    : colors.mutedForeground;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        <Card style={styles.card}>
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>
            Signed in as
          </Text>
          <Text style={[styles.name, { color: colors.cardForeground }]}>
            {session?.name ?? session?.phoneNumber}
          </Text>

          <View style={styles.statusRow}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusLabel, { color: statusColor }]}>
              {online ? "Online" : "Connecting…"}
            </Text>
          </View>

          {session && !session.isVerified ? (
            <Pressable
              onPress={() => navigation.navigate("Verify")}
              style={[
                styles.banner,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.bannerTitle, { color: colors.secondaryForeground }]}>
                Verify your email
              </Text>
              <Text style={[styles.bannerText, { color: colors.mutedForeground }]}>
                Confirm your email address to secure your account. Tap to verify.
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.actions}>
            <Button label="Log out" onPress={logout} />
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 448,
    alignSelf: "center",
  },
  caption: {
    fontSize: 14,
  },
  name: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "600",
  },
  statusRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  banner: {
    marginTop: 20,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  bannerText: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    marginTop: 24,
  },
});
