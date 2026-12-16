import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from "react-native-vision-camera";
import {
  ArrowLeft,
  Camera as CameraIcon,
  CameraOff,
  Eraser,
} from "lucide-react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { CaptionBar } from "../components/recognition/CaptionBar";
import { RecognitionStatus } from "../components/recognition/RecognitionStatus";
import { RECOGNITION_FPS } from "../config/env";
import { usePslRecognition } from "../hooks/usePslRecognition";
import { signLabel } from "../lib/psl-translations";
import { useTheme } from "../theme/ThemeContext";
import { radius } from "../theme/tokens";
import type { PslLanguage } from "../types/api";
import type { AppStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AppStackParamList, "Recognition">;

const LANGUAGE: PslLanguage = "English";
const SNAPSHOT_QUALITY = 60;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function RecognitionScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice("front");
  const cameraRef = useRef<Camera>(null);

  const [active, setActive] = useState(false);
  const [error, setError] = useState("");

  const recognition = usePslRecognition({ enabled: active });
  const { connection, sendFrame } = recognition;

  const startCamera = useCallback(async () => {
    setError("");
    const granted = hasPermission ? true : await requestPermission();
    if (!granted) {
      setError("Camera permission is required to translate signs.");
      return;
    }
    if (!device) {
      setError("No front camera was found on this device.");
      return;
    }
    setActive(true);
  }, [device, hasPermission, requestPermission]);

  const stopCamera = useCallback(() => setActive(false), []);

  useEffect(() => {
    if (!active || connection !== "open") return;

    let cancelled = false;
    let inFlight = false;

    const capture = () => {
      if (cancelled || inFlight) return;
      const camera = cameraRef.current;
      if (!camera) return;
      inFlight = true;
      camera
        .takeSnapshot({ quality: SNAPSHOT_QUALITY })
        .then(async (snapshot) => {
          const response = await fetch("file://" + snapshot.path);
          const blob = await response.blob();
          const base64 = await blobToBase64(blob);
          sendFrame(base64, Date.now() / 1000);
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight = false;
        });
    };

    const timer = setInterval(capture, Math.round(1000 / RECOGNITION_FPS));
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active, connection, sendFrame]);

  const recentWords = recognition.transcript.slice(-8).reverse();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
        >
          <ArrowLeft size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        {active ? (
          <RecognitionStatus
            connection={connection}
            isSigning={recognition.isSigning}
          />
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.foreground }]}>Recognition</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Translate PSL signs from your camera
        </Text>

        <View
          style={[
            styles.cameraCard,
            { backgroundColor: colors.muted, borderColor: colors.border },
          ]}
        >
          {active && device ? (
            <>
              <Camera
                ref={cameraRef}
                device={device}
                isActive={active}
                style={StyleSheet.absoluteFill}
              />
              <CaptionBar
                latest={recognition.latest}
                isSigning={recognition.isSigning}
                language={LANGUAGE}
                style={styles.caption}
              />
            </>
          ) : (
            <View style={styles.placeholder}>
              <CameraOff size={40} color={colors.mutedForeground} />
              {error ? (
                <Text style={[styles.error, { color: colors.destructive }]}>
                  {error}
                </Text>
              ) : null}
              <Pressable
                onPress={startCamera}
                style={[styles.startButton, { backgroundColor: colors.primary }]}
              >
                <CameraIcon size={18} color={colors.primaryForeground} />
                <Text
                  style={[styles.startLabel, { color: colors.primaryForeground }]}
                >
                  {error ? "Try again" : "Start camera"}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {active ? (
          <View
            style={[
              styles.transcript,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.transcriptHeader}>
              <Text style={[styles.transcriptTitle, { color: colors.cardForeground }]}>
                Transcript
              </Text>
              <Pressable
                onPress={recognition.clearTranscript}
                disabled={recognition.transcript.length === 0}
                style={styles.clearButton}
                hitSlop={8}
              >
                <Eraser size={16} color={colors.mutedForeground} />
                <Text style={[styles.clearLabel, { color: colors.mutedForeground }]}>
                  Clear
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.sentence, { color: colors.mutedForeground }]}>
              {recognition.sentence || "Recognized words will appear here."}
            </Text>
            {recentWords.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
              >
                {recentWords.map((entry) => (
                  <View
                    key={entry.id}
                    style={[styles.chip, { backgroundColor: colors.secondary }]}
                  >
                    <Text
                      style={[styles.chipText, { color: colors.secondaryForeground }]}
                    >
                      {signLabel(entry.word, LANGUAGE)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        {active ? (
          <Pressable
            onPress={stopCamera}
            style={[styles.stopButton, { borderColor: colors.border }]}
          >
            <CameraOff size={18} color={colors.foreground} />
            <Text style={[styles.stopLabel, { color: colors.foreground }]}>
              Stop camera
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  backText: {
    fontSize: 16,
  },
  body: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 15,
  },
  cameraCard: {
    width: "100%",
    aspectRatio: 3 / 4,
    marginTop: 4,
    borderWidth: 1,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 16,
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
  error: {
    fontSize: 14,
    textAlign: "center",
  },
  startButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.lg,
  },
  startLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  transcript: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 12,
    gap: 8,
  },
  transcriptHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  transcriptTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  clearLabel: {
    fontSize: 14,
  },
  sentence: {
    fontSize: 14,
    lineHeight: 20,
  },
  chips: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  stopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  stopLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
});
