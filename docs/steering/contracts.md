# Contracts

We work on the same feature at the same time, each on a different task. The tasks only meet through the types below.

## Folders and tasks

| Folder | Feature and person | Takes in | Gives out |
|---|---|---|---|
| `src/capture` | Scan, A | Camera and motion sensors | `Frame` |
| `src/depth` | Dot map, A | `Frame` | `DepthMap` |
| `src/fusion` | Dot map and echo distance, A | `DepthMap` and `EchoReading` | `Dot` list |
| `src/view` | Dot map, B | `Dot` list | Dot map on screen |
| `src/items` | Find items, A | `Frame` and distances from fusion | `FoundItem` |
| `src/echo` | Echo distance, B | Speaker and microphone | `EchoReading` |
| `src/map` | Dot map, B. Beeps, A | `Dot` list and `FoundItem` | Nearest surface or item |
| `src/guide` | Beeps and find items, B. Vibration, both | Answers from map | Speech, beeps, vibration |
| `src/app` | Scan and find items, B | Taps and spoken requests | Starts and stops each step |
| `src/shared` | All, both | Nothing | `types.ts` and fake data |

## Units and directions

- Distances are in meters. Angles are in degrees.
- Heading 0 is where the phone pointed when the scan started. It increases clockwise.
- The user is at 0, 0, 0. x is right, y is up and z is forward at heading 0.
- `DepthMap` values are relative, and a larger value means nearer.
- `null` means nothing was detected. It never means the way is clear.

## Shared types

Person B adds these as `src/shared/types.ts` in the setup feature.

```ts
type Vec3 = { x: number; y: number; z: number };
type Quality = "measured" | "estimated";
interface Frame { id: number; image: ImageBitmap; heading: number; pitch: number; roll: number; fov: number; }
interface DepthMap { frameId: number; width: number; height: number; values: Float32Array; }
interface EchoReading { heading: number; pitch: number; meters: number | null; confidence: number; }
interface Dot { position: Vec3; quality: Quality; }
interface FoundItem { label: string; position: Vec3; score: number; }
interface RoomMap {
  addDots(dots: Dot[]): void;
  addItem(item: FoundItem): void;
  nearest(heading: number, width: number): { meters: number; quality: Quality } | null;
  findItem(label: string): FoundItem | null;
  clear(): void;
}
```

## Fake data

At the start of a feature, each person adds fake output for their task first, such as a made-up room with four walls and one chair. The other person builds against it until the real code is ready.
