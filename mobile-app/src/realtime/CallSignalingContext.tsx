import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Phone, PhoneOff, Video } from "lucide-react-native";

import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import { hasVideoSdkToken } from "../config/env";
import { createMeeting } from "../lib/videosdk";
import { navigationRef } from "../navigation/navigationRef";
import { useSocket } from "./SocketContext";

interface IncomingCall {
  meetingId: string;
  senderPhoneNumber: string;
  targetPhoneNumbers: string[];
  isVoiceCall: boolean;
  callinitiator: string;
}

interface CallSignalingValue {
  startCall: (
    targetPhoneNumbers: string[],
    isVoiceCall?: boolean,
  ) => Promise<void>;
}

const CallSignalingContext = createContext<CallSignalingValue>({
  startCall: async () => undefined,
});

function goToCall(meetingId: string, isVoiceCall: boolean) {
  if (navigationRef.isReady()) {
    navigationRef.navigate("Call", { meetingId, isVoiceCall });
  }
}

export function CallSignalingProvider({ children }: { children: ReactNode }) {
  const { socket } = useSocket();
  const { session } = useAuth();
  const { colors } = useTheme();
  const myPhone = session?.phoneNumber;
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);

  useEffect(() => {
    if (!socket) return;
    const onOffer = (data: IncomingCall) => setIncoming(data);
    const onDeclined = () => Alert.alert("Call declined");
    const onFailed = (data: { message?: string }) =>
      Alert.alert("Could not reach the other participant", data?.message);

    socket.on("meeting-id-offer", onOffer);
    socket.on("call-declined", onDeclined);
    socket.on("meeting-id-failed", onFailed);
    return () => {
      socket.off("meeting-id-offer", onOffer);
      socket.off("call-declined", onDeclined);
      socket.off("meeting-id-failed", onFailed);
    };
  }, [socket]);

  const startCall = useCallback(
    async (targetPhoneNumbers: string[], isVoiceCall = false) => {
      if (!socket || !myPhone) {
        Alert.alert("Not connected", "Try again in a moment.");
        return;
      }
      if (!hasVideoSdkToken()) {
        Alert.alert("Calling unavailable", "No VideoSDK token is configured.");
        return;
      }
      try {
        const meetingId = await createMeeting();
        socket.emit("meeting-id", {
          userPhoneNumber: myPhone,
          targetPhoneNumbers,
          meetingId,
          isVoiceCall,
          isOnCall: true,
          callinitiator: myPhone,
        });
        goToCall(meetingId, isVoiceCall);
      } catch (error) {
        Alert.alert(
          "Could not start the call",
          error instanceof Error ? error.message : undefined,
        );
      }
    },
    [socket, myPhone],
  );

  const acceptCall = useCallback(() => {
    if (!incoming || !socket || !myPhone) return;
    socket.emit("meeting-accepted", {
      userPhoneNumber: myPhone,
      targetPhoneNumbers: incoming.targetPhoneNumbers,
      meetingId: incoming.meetingId,
      isVoiceCall: incoming.isVoiceCall,
      isOnCall: true,
      callinitiator: incoming.callinitiator,
    });
    const { meetingId, isVoiceCall } = incoming;
    setIncoming(null);
    goToCall(meetingId, isVoiceCall);
  }, [incoming, socket, myPhone]);

  const declineCall = useCallback(() => {
    if (!incoming || !socket || !myPhone) return;
    socket.emit("meeting-id-decline", {
      userPhoneNumber: myPhone,
      targetPhoneNumbers: incoming.targetPhoneNumbers,
      meetingId: incoming.meetingId,
      isVoiceCall: incoming.isVoiceCall,
      isOnCall: false,
      callinitiator: incoming.callinitiator,
    });
    setIncoming(null);
  }, [incoming, socket, myPhone]);

  const value = useMemo<CallSignalingValue>(() => ({ startCall }), [startCall]);

  return (
    <CallSignalingContext.Provider value={value}>
      {children}
      <Modal
        visible={incoming !== null}
        transparent
        animationType="fade"
        onRequestClose={declineCall}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.titleRow}>
              {incoming?.isVoiceCall ? (
                <Phone size={20} color={colors.foreground} />
              ) : (
                <Video size={20} color={colors.foreground} />
              )}
              <Text style={[styles.title, { color: colors.foreground }]}>
                Incoming {incoming?.isVoiceCall ? "voice" : "video"} call
              </Text>
            </View>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {incoming?.senderPhoneNumber} is calling you.
            </Text>
            <View style={styles.actions}>
              <Pressable
                onPress={declineCall}
                style={[styles.actionButton, { backgroundColor: colors.destructive }]}
              >
                <PhoneOff size={18} color={colors.destructiveForeground} />
                <Text
                  style={[styles.actionText, { color: colors.destructiveForeground }]}
                >
                  Decline
                </Text>
              </Pressable>
              <Pressable
                onPress={acceptCall}
                style={[styles.actionButton, { backgroundColor: colors.primary }]}
              >
                <Phone size={18} color={colors.primaryForeground} />
                <Text style={[styles.actionText, { color: colors.primaryForeground }]}>
                  Accept
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </CallSignalingContext.Provider>
  );
}

export function useCallSignaling(): CallSignalingValue {
  return useContext(CallSignalingContext);
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
  },
  subtitle: {
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginTop: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
