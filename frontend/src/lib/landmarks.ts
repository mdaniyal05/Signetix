import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

import { PSL_HAND_MODEL_URL, PSL_WASM_BASE_URL } from "@/config/env";
import { buildFrameFeature } from "@/lib/psl-features";

let landmarkerPromise: Promise<HandLandmarker> | null = null;

export function getHandLandmarker(): Promise<HandLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = FilesetResolver.forVisionTasks(PSL_WASM_BASE_URL)
      .then((fileset) =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: PSL_HAND_MODEL_URL },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.7,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.5,
        }),
      )
      .catch((error: unknown) => {
        landmarkerPromise = null;
        throw error;
      });
  }
  return landmarkerPromise;
}

export interface FeatureResult {
  feature: number[];
  hasHand: boolean;
}

interface RawHandResult {
  landmarks?: { x: number; y: number; z: number }[][];
  handednesses?: { categoryName: string }[][];
  handedness?: { categoryName: string }[][];
}

export function detectFeature(
  landmarker: HandLandmarker,
  image: HTMLVideoElement | HTMLCanvasElement,
  timestampMs: number,
): FeatureResult {
  const result = landmarker.detectForVideo(image, timestampMs) as unknown as RawHandResult;
  const handedness = result.handednesses ?? result.handedness ?? [];
  const hands = (result.landmarks ?? []).map((landmarks, index) => ({
    handedness: handedness[index]?.[0]?.categoryName ?? "Unknown",
    landmarks,
  }));

  return { feature: buildFrameFeature(hands), hasHand: hands.length > 0 };
}
