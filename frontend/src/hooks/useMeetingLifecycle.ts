import { useEffect, useRef, useState } from "react";
import { useMeeting } from "@videosdk.live/react-sdk";
import { toast } from "sonner";

import { VIDEOSDK_TOKEN } from "@/config/env";
import { useSocket } from "@/realtime/SocketContext";

function tokenSecondsLeft(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1] ?? ""));
    return typeof payload.exp === "number"
      ? payload.exp - Math.floor(Date.now() / 1000)
      : null;
  } catch {
    return null;
  }
}

const JOIN_TIMEOUT_MS = 15000;
const RING_TIMEOUT_MS = 60000;

export function useMeetingLifecycle(meetingId: string, onLeave: () => void) {
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const { socket } = useSocket();

  const joinedRef = useRef(false);
  const lastJoinAtRef = useRef(0);

  const meeting = useMeeting({
    onMeetingJoined: () => {
      joinedRef.current = true;
      setJoined(true);
    },
    onMeetingLeft: onLeave,
    onError: (error) => {
      console.error("[VideoSDK error]", error);
      toast.error("Call error", {
        description:
          (error as { message?: string })?.message ?? JSON.stringify(error),
      });
    },
  });

  const { join, leave } = meeting;

  useEffect(() => {
    const secondsLeft = tokenSecondsLeft(VIDEOSDK_TOKEN);
    if (secondsLeft !== null && secondsLeft <= 0) {
      setJoinError(
        "Your VideoSDK token has expired. Generate a new one and update VITE_VIDEOSDK_TOKEN, then redeploy.",
      );
      return;
    }

    const safeJoin = () => {
      if (joinedRef.current) return;
      if (Date.now() - lastJoinAtRef.current < 2500) return;
      lastJoinAtRef.current = Date.now();
      join();
    };

    safeJoin();
    const retry = window.setInterval(() => {
      if (joinedRef.current) {
        window.clearInterval(retry);
        return;
      }
      safeJoin();
    }, 2000);

    return () => window.clearInterval(retry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (joined || joinError) return;
    const timer = window.setTimeout(() => {
      if (!joined) {
        console.error("[VideoSDK] join timed out", {
          tokenPresent: VIDEOSDK_TOKEN.trim().length > 0,
          tokenSecondsLeft: tokenSecondsLeft(VIDEOSDK_TOKEN),
          meetingId,
        });
        setJoinError(
          "Couldn't connect to the meeting. This is usually an expired or invalid VideoSDK token. Check VITE_VIDEOSDK_TOKEN in Vercel, then redeploy.",
        );
      }
    }, JOIN_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [joined, joinError, meetingId]);

  const handleLeaveCall = () => {
    socket?.emit("leave-call", { meetingId });
    leave();
  };

  const endCallRef = useRef<() => void>(() => {});
  useEffect(() => {
    endCallRef.current = () => {
      handleLeaveCall();
      onLeave();
    };
  });

  useEffect(() => {
    if (!socket) return;
    const onDeclined = () => endCallRef.current();
    socket.on("call-declined", onDeclined);
    return () => {
      socket.off("call-declined", onDeclined);
    };
  }, [socket]);

  const answeredRef = useRef(false);
  const remoteCount = meeting.participants.size;
  useEffect(() => {
    if (remoteCount > 0) answeredRef.current = true;
  }, [remoteCount]);

  useEffect(() => {
    if (!joined) return;
    const timer = window.setTimeout(() => {
      if (!answeredRef.current) endCallRef.current();
    }, RING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [joined]);

  return { joined, joinError, handleLeaveCall, ...meeting };
}
