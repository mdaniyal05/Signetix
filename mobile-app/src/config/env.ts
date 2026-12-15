import { VIDEOSDK_TOKEN } from "./secrets";

export const API_BASE_URL = "http://localhost:8080";
export const SOCKET_URL = API_BASE_URL;
export { VIDEOSDK_TOKEN };
export const hasVideoSdkToken = (): boolean =>
  VIDEOSDK_TOKEN.trim().length > 0;
