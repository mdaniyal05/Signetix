import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { signLabel } from "../../lib/psl-translations";
import type { PslLanguage } from "../../types/api";
import type { TranscriptEntry } from "../../types/recognition";

interface CaptionBarProps {
  latest: TranscriptEntry | null;
  isSigning: boolean;
  language?: PslLanguage;
  speaker?: string | null;
  style?: StyleProp<ViewStyle>;
}

export function CaptionBar({
  latest,
  isSigning,
  language = "English",
  speaker,
  style,
}: CaptionBarProps) {
  return (
    <View style={[styles.wrap, style]} pointerEvents="none">
      {latest ? (
        <View style={styles.activePill}>
          {speaker ? <Text style={styles.speaker}>{speaker}</Text> : null}
          <Text style={styles.word}>{signLabel(latest.word, language)}</Text>
        </View>
      ) : (
        <View style={styles.idlePill}>
          <Text style={styles.idleText}>
            {isSigning ? "Reading sign…" : "Sign a word, then rest your hands"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  speaker: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(255,255,255,0.6)",
  },
  word: {
    fontSize: 20,
    fontWeight: "600",
    color: "#ffffff",
    textTransform: "capitalize",
  },
  idlePill: {
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  idleText: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
  },
});
