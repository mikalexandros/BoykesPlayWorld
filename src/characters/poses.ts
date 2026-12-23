/**
 * Houdingen voor de animaties die niet in de modellen zitten (springen, juichen, balen, uitglijden).
 * Hoeken in radialen rond de assen van het personage: +x = voorover (een hangende arm of been gaat dan naar achteren),
 * +y = naar links draaien, +z = linkerarm omhoog. `arm`, `leg` enzovoort gelden voor links en gespiegeld voor rechts.
 */
type Angles = [x: number, y: number, z: number];
type Center = 'spine' | 'chest' | 'neck' | 'head';
type Paired = 'arm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot';
export type Joint = Center | `${Paired}${'L' | 'R'}`;
export interface PoseDef extends Partial<Record<Joint | Paired, Angles>> {
  /** Zakt door de knieën met de voeten op de grond: de heuphoogte volgt dan uit de benen. */
  grounded?: boolean;
}

export const BONES: Record<Joint, string> = {
  spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head',
  armL: 'LeftArm', forearmL: 'LeftForeArm', handL: 'LeftHand', thighL: 'LeftUpLeg', shinL: 'LeftLeg', footL: 'LeftFoot',
  armR: 'RightArm', forearmR: 'RightForeArm', handR: 'RightHand', thighR: 'RightUpLeg', shinR: 'RightLeg', footR: 'RightFoot',
};
export const PAIRED: Paired[] = ['arm', 'forearm', 'hand', 'thigh', 'shin', 'foot'];

export const POSES = {
  crouch: { grounded: true, spine: [0.3, 0, 0], chest: [0.12, 0, 0], head: [-0.3, 0, 0], arm: [0.95, 0, 0.25], forearm: [0.2, 0, 0], thigh: [-0.95, 0, 0.12], shin: [1.5, 0, 0], foot: [-0.55, 0, 0] },
  launch: { spine: [-0.12, 0, 0], chest: [-0.12, 0, 0], head: [-0.2, 0, 0], arm: [-0.5, 0, 1.6], forearm: [0, 0, 0.25], thigh: [0.3, 0, 0.06], shin: [0.25, 0, 0], foot: [0.75, 0, 0] },
  tuck: { spine: [0.12, 0, 0], chest: [0.05, 0, 0], head: [-0.08, 0, 0], arm: [-0.25, 0, 1.2], forearm: [-0.3, 0, 0.35], thighL: [-1.15, 0, 0.25], shinL: [1.45, 0, 0], thighR: [0.15, 0, -0.2], shinR: [1.15, 0, 0], foot: [0.35, 0, 0] },
  reach: { spine: [0.1, 0, 0], head: [0.16, 0, 0], arm: [-0.1, 0, 1.4], forearm: [0, 0, 0.3], thigh: [-0.5, 0, 0.16], shin: [0.35, 0, 0], foot: [-0.2, 0, 0] },
  land: { grounded: true, spine: [0.36, 0, 0], chest: [0.12, 0, 0], head: [-0.2, 0, 0], arm: [-0.35, 0, 0.55], forearm: [-0.3, 0, 0], thigh: [-1.05, 0, 0.2], shin: [1.65, 0, 0], foot: [-0.6, 0, 0] },
  cheer: { chest: [-0.08, 0, 0], head: [-0.12, 0, 0], arm: [-0.25, 0, 1.75], forearm: [-0.1, 0, 0.3] },
  ready: { grounded: true, spine: [0.16, 0, 0], head: [-0.14, 0, 0], arm: [-0.45, 0, 0.1], forearm: [-1.1, 0, 0], thigh: [-0.45, 0, 0.12], shin: [0.75, 0, 0], foot: [-0.3, 0, 0] },
  sad: { grounded: true, spine: [0.26, 0, 0], chest: [0.16, 0, 0], neck: [0.12, 0, 0], head: [0.24, 0, 0], arm: [-0.38, 0, -0.18], thigh: [-0.18, 0, 0], shin: [0.32, 0, 0], foot: [-0.14, 0, 0] },
  slip: { spine: [-0.3, 0, 0], chest: [-0.1, 0, 0], head: [0.3, 0, 0], arm: [-0.3, 0, 1.3], forearm: [-0.2, 0, 0.2], thighL: [-0.95, 0, 0.1], shinL: [0.3, 0, 0], thighR: [-0.35, 0, -0.15], shinR: [0.5, 0, 0], foot: [-0.35, 0, 0] },
} satisfies Record<string, PoseDef>;
export type PoseName = keyof typeof POSES;

/** De sprong als tijdlijn: -1..0 inzakken, 0..1 in de lucht, 1..2 landen en opveren. null = de gewone houding. */
export const JUMP: [at: number, pose: PoseName | null][] = [
  [-1, null], [-0.3, 'crouch'], [0, 'crouch'], [0.14, 'launch'], [0.3, 'launch'], [0.55, 'tuck'], [0.86, 'reach'], [1, 'reach'], [1.28, 'land'], [2, null],
];
