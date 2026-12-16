import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";

import { PSL_WS_URL } from "../config/env";
import {
  initialRecognitionState,
  parseServerMessage,
  recognitionReducer,
  transcriptToSentence,
} from "../lib/recognition-state";

interface UsePslRecognitionOptions {
  enabled: boolean;
  serverUrl?: string;
}

export function usePslRecognition({
  enabled,
  serverUrl = PSL_WS_URL,
}: UsePslRecognitionOptions) {
  const [state, dispatch] = useReducer(
    recognitionReducer,
    initialRecognitionState,
  );

  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cleanedUp = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const connect = () => {
      dispatch({ type: "connection", status: "connecting" });
      const socket = new WebSocket(serverUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        attempts = 0;
        dispatch({ type: "connection", status: "open" });
      };
      socket.onmessage = (event: WebSocketMessageEvent) => {
        const message = parseServerMessage(String(event.data));
        if (message) dispatch({ type: "message", message, at: Date.now() });
      };
      socket.onerror = () => dispatch({ type: "connection", status: "error" });
      socket.onclose = () => {
        if (cleanedUp) return;
        dispatch({ type: "connection", status: "connecting" });
        const delay = Math.min(500 * 2 ** attempts, 5000);
        attempts += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      cleanedUp = true;
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      const socket = socketRef.current;
      if (socket) {
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
        socket.close();
      }
      socketRef.current = null;
      dispatch({ type: "connection", status: "idle" });
    };
  }, [enabled, serverUrl]);

  const sendFrame = useCallback((base64: string, timestampSeconds: number) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(
      JSON.stringify({ type: "frame", data: base64, t: timestampSeconds }),
    );
  }, []);

  const clearTranscript = useCallback(() => dispatch({ type: "clear" }), []);

  const sentence = useMemo(
    () => transcriptToSentence(state.transcript),
    [state.transcript],
  );

  return { ...state, sentence, clearTranscript, sendFrame };
}
