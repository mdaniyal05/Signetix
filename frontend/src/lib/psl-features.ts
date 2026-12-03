export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface DetectedHand {
  handedness: string;
  landmarks: Landmark[];
}

export const NUM_HAND_LANDMARKS = 21;
export const PER_HAND_FEATURE_DIM = 78;
export const FRAME_FEATURE_DIM = 158;

const MAX_NUM_HANDS = 2;
const PRESENCE_OFFSET = PER_HAND_FEATURE_DIM * MAX_NUM_HANDS;
const HAND_SLOTS = ["Left", "Right"];

const BONE_PARENT = [0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
const BONE_CHILD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const ANGLE_FIRST = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18];
const ANGLE_SECOND = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19];

export function computeJointAngles(landmarks: Landmark[]): number[] {
  const unit: Array<[number, number, number]> = [];
  for (let bone = 0; bone < BONE_PARENT.length; bone += 1) {
    const parent = landmarks[BONE_PARENT[bone]];
    const child = landmarks[BONE_CHILD[bone]];
    const vector: [number, number, number] = [
      child.x - parent.x,
      child.y - parent.y,
      child.z - parent.z,
    ];
    let norm = Math.hypot(vector[0], vector[1], vector[2]);
    if (norm === 0) norm = 1e-8;
    unit.push([vector[0] / norm, vector[1] / norm, vector[2] / norm]);
  }

  const angles: number[] = [];
  for (let pair = 0; pair < ANGLE_FIRST.length; pair += 1) {
    const first = unit[ANGLE_FIRST[pair]];
    const second = unit[ANGLE_SECOND[pair]];
    let cosine = first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
    cosine = Math.min(1, Math.max(-1, cosine));
    angles.push((Math.acos(cosine) * 180) / Math.PI);
  }
  return angles;
}

export function buildHandFeature(landmarks: Landmark[]): number[] {
  const coords: number[] = [];
  for (const landmark of landmarks) {
    coords.push(landmark.x, landmark.y, landmark.z);
  }
  return coords.concat(computeJointAngles(landmarks));
}

export function buildFrameFeature(hands: DetectedHand[]): number[] {
  const feature = new Array<number>(FRAME_FEATURE_DIM).fill(0);
  const slotFilled = [false, false];

  for (const hand of hands) {
    let slot = HAND_SLOTS.indexOf(hand.handedness);
    if (slot < 0) slot = 0;
    if (slotFilled[slot]) {
      const free = slotFilled.findIndex((filled) => !filled);
      if (free < 0) continue;
      slot = free;
    }

    const start = slot * PER_HAND_FEATURE_DIM;
    const handFeature = buildHandFeature(hand.landmarks);
    for (let index = 0; index < PER_HAND_FEATURE_DIM; index += 1) {
      feature[start + index] = handFeature[index];
    }
    feature[PRESENCE_OFFSET + slot] = 1;
    slotFilled[slot] = true;
  }
  return feature;
}
