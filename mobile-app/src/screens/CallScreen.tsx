import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  type DimensionValue,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MediaStream,
  RoomProvider,
  RTCView,
  useParticipant,
  useRoom,
} from "@videosdk.live/react-native-sdk";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuth } from "../auth/AuthContext";
import { useSocket } from "../realtime/SocketContext";
import { useTheme } from "../theme/ThemeContext";
import { VIDEOSDK_TOKEN } from "../config/env";
import type { ThemeColors } from "../theme/colors";
import type { AppStackParamList } from "../navigation/types";

type CallScreenProps = NativeStackScreenProps<AppStackParamList, "Call">;

const pct = (value: number): DimensionValue => `${value}%` as DimensionValue;

function ParticipantTile({
  participantId,
  colors,
}: {
  participantId: string;
  colors: ThemeColors;
}) {
  const { webcamStream, webcamOn, micOn, displayName, isLocal } =
    useParticipant(participantId);

  const streamURL = useMemo(() => {
    const track = webcamStream?.track;
    return webcamOn && track ? new MediaStream([track]).toURL() : null;
  }, [webcamOn, webcamStream]);

  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: colors.muted, borderColor: colors.border },
      ]}
    >
      {streamURL ? (
        <RTCView
          streamURL={streamURL}
          objectFit="cover"
          setMirror={isLocal}
          zOrder={isLocal ? 1 : 0}
          style={styles.video}
        />
      ) : (
        <View style={styles.placeholder}>
          <VideoOff size={28} color={colors.mutedForeground} />
          <Text style={[styles.placeholderText, { color: colors.mutedForeground }]}>
            Camera off
          </Text>
        </View>
      )}

      <View style={styles.nameBadge}>
        {!micOn ? <MicOff size={13} color="#f87171" /> : null}
        <Text style={styles.nameText} numberOfLines={1}>
          {displayName || "Guest"}
          {isLocal ? " (You)" : ""}
        </Text>
      </View>
    </View>
  );
}

function ControlButton({
  active,
  onPress,
  colors,
  OnIcon,
  OffIcon,
  label,
}: {
  active: boolean;
  onPress: () => void;
  colors: ThemeColors;
  OnIcon: LucideIcon;
  OffIcon: LucideIcon;
  label: string;
}) {
  const Icon = active ? OnIcon : OffIcon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.controlButton,
        {
          backgroundColor: active ? colors.secondary : colors.muted,
          borderColor: colors.border,
        },
      ]}
    >
      <Icon
        size={22}
        color={active ? colors.secondaryForeground : colors.mutedForeground}
      />
    </Pressable>
  );
}

function CallRoom({
  meetingId,
  onLeave,
}: {
  meetingId: string;
  onLeave: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { socket } = useSocket();

  const {
    participants,
    localParticipant,
    toggleMic,
    toggleCam,
    leave,
    isMicEnabled,
    isCamEnabled,
  } = useRoom({ onRoomLeft: onLeave });

  const participantIds = useMemo(() => {
    const ids: string[] = [];
    if (localParticipant?.id) ids.push(localParticipant.id);
    for (const id of participants.keys()) {
      if (id !== localParticipant?.id) ids.push(id);
    }
    return ids;
  }, [participants, localParticipant]);

  useEffect(() => {
    if (!socket) return;
    const onRemoteGone = () => leave();
    socket.on("user-disconnected-from-meeting", onRemoteGone);
    return () => {
      socket.off("user-disconnected-from-meeting", onRemoteGone);
    };
  }, [socket, leave]);

  const handleLeave = () => {
    socket?.emit("leave-call", { meetingId });
    leave();
  };

  const columns = participantIds.length <= 2 ? 1 : 2;
  const rows = Math.max(1, Math.ceil(participantIds.length / columns));

  return (
    <View
      style={[
        styles.room,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <View style={styles.grid}>
        {participantIds.length === 0 ? (
          <View
            style={[
              styles.waiting,
              { borderColor: colors.border, backgroundColor: colors.muted },
            ]}
          >
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.waitingText, { color: colors.mutedForeground }]}>
              Waiting for the other participant to join…
            </Text>
          </View>
        ) : (
          participantIds.map((id) => (
            <View
              key={id}
              style={[styles.cell, { width: pct(100 / columns), height: pct(100 / rows) }]}
            >
              <ParticipantTile participantId={id} colors={colors} />
            </View>
          ))
        )}
      </View>

      <View
        style={[
          styles.controls,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <ControlButton
          active={isMicEnabled}
          onPress={() => toggleMic()}
          colors={colors}
          OnIcon={Mic}
          OffIcon={MicOff}
          label={isMicEnabled ? "Mute microphone" : "Unmute microphone"}
        />
        <ControlButton
          active={isCamEnabled}
          onPress={() => toggleCam()}
          colors={colors}
          OnIcon={Video}
          OffIcon={VideoOff}
          label={isCamEnabled ? "Turn camera off" : "Turn camera on"}
        />
        <Pressable
          onPress={handleLeave}
          accessibilityRole="button"
          accessibilityLabel="Leave call"
          style={[styles.leaveButton, { backgroundColor: colors.destructive }]}
        >
          <PhoneOff size={22} color={colors.destructiveForeground} />
        </Pressable>
      </View>
    </View>
  );
}

export function CallScreen({ route, navigation }: CallScreenProps) {
  const { meetingId, isVoiceCall } = route.params;
  const { session } = useAuth();
  const { colors } = useTheme();
  const [permission, setPermission] = useState<"pending" | "granted" | "denied">(
    "pending",
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (Platform.OS !== "android") {
        if (active) setPermission("granted");
        return;
      }
      try {
        const result = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        const micOk =
          result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
          PermissionsAndroid.RESULTS.GRANTED;
        const camOk =
          result[PermissionsAndroid.PERMISSIONS.CAMERA] ===
          PermissionsAndroid.RESULTS.GRANTED;
        if (active) {
          setPermission(micOk && (isVoiceCall || camOk) ? "granted" : "denied");
        }
      } catch {
        if (active) setPermission("denied");
      }
    })();
    return () => {
      active = false;
    };
  }, [isVoiceCall]);

  if (permission === "pending") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (permission === "denied") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.deniedText, { color: colors.foreground }]}>
          Camera and microphone access is required to place a call.
        </Text>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.backButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.backButtonText, { color: colors.primaryForeground }]}>
            Go back
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <RoomProvider
      config={{
        roomId: meetingId,
        micEnabled: true,
        camEnabled: !isVoiceCall,
        participantName: session?.name ?? "Guest",
        defaultCamera: "front",
      }}
      token={VIDEOSDK_TOKEN}
      joinWithoutUserInteraction={true}
    >
      <CallRoom meetingId={meetingId} onLeave={() => navigation.goBack()} />
    </RoomProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  deniedText: {
    fontSize: 15,
    textAlign: "center",
  },
  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  backButtonText: {
    fontWeight: "600",
  },
  room: {
    flex: 1,
    paddingHorizontal: 8,
  },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    padding: 4,
  },
  tile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  video: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  placeholderText: {
    fontSize: 13,
  },
  nameBadge: {
    position: "absolute",
    left: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  nameText: {
    color: "#ffffff",
    fontSize: 12,
    maxWidth: 160,
  },
  waiting: {
    flex: 1,
    margin: 4,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  waitingText: {
    fontSize: 14,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  controlButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  leaveButton: {
    width: 64,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
});
