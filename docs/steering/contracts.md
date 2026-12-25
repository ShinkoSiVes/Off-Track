# Contracts

One person does the camera side and the other does the sound side. The two sides only meet through the types below.

## Folders

| Folder | Side | Takes in | Gives out |
|---|---|---|---|
| `src/capture` | Camera | Camera and motion sensors | `Frame` |
| `src/depth` | Camera | `Frame` | `DepthMap` |
| `src/fusion` | Camera | `DepthMap` and `EchoReading` | `Dot` list |
| `src/view` | Camera | `Dot` list | Dot map on screen |
| `src/items` | Camera | `Frame` and distances from fusion | `FoundItem` |
| `src/echo` | Sound | Speaker and microphone | `EchoReading` |
| `src/map` | Camera | `Dot` list and `FoundItem` | Nearest surface or item |
| `src/guide` | Sound | Answers from map | Speech, beeps, vibration |
| `src/app` | Sound | Taps and spoken requests | Starts and stops each step |
| `src/shared` | Both | Nothing | `types.ts` and fake data |

## Units and directions

- Distances are in meters. Angles are in degrees.
- Heading 0 is where the phone pointed when the scan started. It increases clockwise.
- The user is at 0, 0, 0. x is right, y is up and z is forward at heading 0.
- `DepthMap` values are relative, and a larger value means nearer.
- `null` means nothing was detected. It never means the way is clear.

## Shared types

These go in `src/shared/types.ts`.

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

Build against the fake room, which has four walls and one chair, until the other side's real code is ready.
