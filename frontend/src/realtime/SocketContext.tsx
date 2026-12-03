import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";

import { useAuth } from "@/auth/AuthContext";
import { getSession } from "@/auth/auth-storage";
import { refreshAccessToken } from "@/api/client";
import { SOCKET_URL } from "@/config/env";

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
});

/** One Socket.io connection for the signed-in user; registers their phone for routing. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const phoneNumber = session?.phoneNumber;
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!phoneNumber) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
      return;
    }

    // Send the access token on each (re)connect; the backend derives identity from it.
    const instance = io(SOCKET_URL, {
      transports: ["websocket"],
      autoConnect: true,
      auth: (cb) => cb({ token: getSession()?.accessToken ?? "" }),
    });
    socketRef.current = instance;
    setSocket(instance);

    const register = () => {
      instance.emit("socket-registration", { userPhoneNumber: phoneNumber });
      setConnected(true);
    };
    instance.on("connect", register);
    instance.on("disconnect", () => setConnected(false));

    // On a rejected handshake, refresh the token once and let socket.io retry.
    let refreshing = false;
    const onConnectError = async (error: Error) => {
      setConnected(false);
      if (error.message !== "UNAUTHORIZED" || refreshing) return;
      refreshing = true;
      const refreshed = await refreshAccessToken();
      refreshing = false;
      if (refreshed) instance.connect();
    };
    instance.on("connect_error", onConnectError);

    return () => {
      instance.off("connect", register);
      instance.off("connect_error", onConnectError);
      instance.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
    };
  }, [phoneNumber]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocket(): SocketContextValue {
  return useContext(SocketContext);
}
