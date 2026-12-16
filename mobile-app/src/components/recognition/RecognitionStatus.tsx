import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Hand, Wifi, WifiOff } from "lucide-react-native";

import { useTheme } from "../../theme/ThemeContext";
import type { ConnectionStatus } from "../../types/recognition";

interface RecognitionStatusProps {
  connection: ConnectionStatus;
  isSigning: boolean;
}

const CONNECTION_LABEL: Record<ConnectionStatus, string> = {
  idle: "Idle",
  connecting: "Connecting",
  open: "Connected",
  closed: "Disconnected",
  error: "Error",
};

export function RecognitionStatus({
  connection,
  isSigning,
}: RecognitionStatusProps) {
  const { colors } = useTheme();

  const connectionBg =
    connection === "open"
      ? "#16a34a"
      : connection === "error"
        ? colors.destructive
        : colors.secondary;
  const connectionFg =
    connection === "open" || connection === "error"
      ? "#ffffff"
      : colors.secondaryForeground;

  return (
    <View style={styles.row}>
      <View style={[styles.badge, { backgroundColor: connectionBg }]}>
        {connection === "connecting" ? (
          <ActivityIndicator size="small" color={connectionFg} />
        ) : connection === "open" ? (
          <Wifi size={12} color={connectionFg} />
        ) : (
          <WifiOff size={12} color={connectionFg} />
        )}
        <Text style={[styles.badgeText, { color: connectionFg }]}>
          {CONNECTION_LABEL[connection]}
        </Text>
      </View>

      <View
        style={[
          styles.badge,
          isSigning
            ? { backgroundColor: colors.primary }
            : [styles.badgeOutline, { borderColor: colors.border }],
        ]}
      >
        <Hand
          size={12}
          color={isSigning ? colors.primaryForeground : colors.foreground}
        />
        <Text
          style={[
            styles.badgeText,
            { color: isSigning ? colors.primaryForeground : colors.foreground },
          ]}
        >
          {isSigning ? "Signing…" : "Ready"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeOutline: {
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "500",
  },
});
