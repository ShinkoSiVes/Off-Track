// Copied from docs/steering/contracts.md, which also explains the units and directions.
// Tell the other person before changing anything here.

export type Vec3 = { x: number; y: number; z: number };

export type Quality = 'measured' | 'estimated';

export interface Frame {
  id: number;
  image: ImageBitmap;
  heading: number;
  pitch: number;
  roll: number;
  fov: number;
}

export interface DepthMap {
  frameId: number;
  width: number;
  height: number;
  values: Float32Array;
}

export interface EchoReading {
  heading: number;
  pitch: number;
  meters: number | null;
  confidence: number;
}

export interface Dot {
  position: Vec3;
  quality: Quality;
}

export interface FoundItem {
  label: string;
  position: Vec3;
  score: number;
}

export interface RoomMap {
  addDots(dots: Dot[]): void;
  addItem(item: FoundItem): void;
  nearest(heading: number, width: number): { meters: number; quality: Quality } | null;
  findItem(label: string): FoundItem | null;
  clear(): void;
}
