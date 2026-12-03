import { describe, expect, it } from "vitest";

import { buildFrameFeature, FRAME_FEATURE_DIM } from "@/lib/psl-features";
import parityCases from "./fixtures/feature-parity.json";

interface ParityCase {
  hands: { handedness: string; landmarks: number[][] }[];
  expected: number[];
}

describe("psl-features parity with Python feature_builder", () => {
  it("reproduces the reference 158-dim feature for every case", () => {
    for (const parityCase of parityCases as ParityCase[]) {
      const hands = parityCase.hands.map((hand) => ({
        handedness: hand.handedness,
        landmarks: hand.landmarks.map(([x, y, z]) => ({ x, y, z })),
      }));

      const feature = buildFrameFeature(hands);

      expect(feature).toHaveLength(FRAME_FEATURE_DIM);
      expect(feature).toHaveLength(parityCase.expected.length);
      for (let index = 0; index < feature.length; index += 1) {
        expect(feature[index]).toBeCloseTo(parityCase.expected[index], 3);
      }
    }
  });
});
