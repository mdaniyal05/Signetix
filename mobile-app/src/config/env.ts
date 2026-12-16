import { VIDEOSDK_TOKEN } from "./secrets";

export const API_BASE_URL = "http://localhost:8080";
export const SOCKET_URL = API_BASE_URL;
export { VIDEOSDK_TOKEN };
export const hasVideoSdkToken = (): boolean =>
  VIDEOSDK_TOKEN.trim().length > 0;

export const PSL_WS_URL = "ws://localhost:8000/ws";
export const RECOGNITION_FPS = 10;
export const RECOGNITION_FRAME_WIDTH = 360;
