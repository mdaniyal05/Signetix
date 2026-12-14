import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AuthSession } from "../types/api";

const STORAGE_KEY = "signetix.session";

let cachedSession: AuthSession | null = null;

export async function hydrateSession(): Promise<AuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cachedSession = raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    cachedSession = null;
  }
  return cachedSession;
}

export function getSession(): AuthSession | null {
  return cachedSession;
}

export function setSession(session: AuthSession): void {
  cachedSession = session;
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session)).catch(() => {});
}

export function updateSession(patch: Partial<AuthSession>): void {
  if (!cachedSession) return;
  setSession({ ...cachedSession, ...patch });
}

export function clearSession(): void {
  cachedSession = null;
  AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}
