# Design

This is the plan. Nothing here has been tested on a phone yet.

## How it works

1. **Set up:** the user taps once and allows the camera, microphone and motion sensors. Spoken prompts explain each step.
2. **Scan:** the user holds the phone up and turns slowly. The app takes a frame about every 25 degrees.
3. **Depth:** an AI model on the phone estimates how near each part of the frame is. The result is relative, not in meters.
4. **Echo:** between frames, the phone plays a short chirp and times the echo from whatever is straight ahead.
5. **Map:** the app uses the echo distances to turn the camera depth into meters, then adds the dots to the map.
6. **Guide:** when the user points the phone somewhere, the beeps or vibration pulses speed up if the nearest surface is close.

## Camera depth

- Use Depth Anything V2 **Small** through Transformers.js (Apache 2.0, about 19 to 27 MB compressed). The Base and Large versions are non-commercial, so do not use them.
- Run it on single frames, not live video.

## Echo distance

- **Signal:** a 3 ms chirp from 5 to 10 kHz, repeated and averaged to reduce noise.
- **Detection:** compare the recording with the chirp and find two peaks, the direct sound from the speaker and the echo.
- **Distance:** the time between the peaks, times 343 m/s, divided by 2. A wall 1 m away returns in about 5.8 ms.
- **Range:** 0.5 to 3 m is the target. Closer than about 0.5 m, the echo overlaps the chirp.
- **Settings:** turn off echo cancellation, noise suppression and automatic gain.
- Chirps come from the phone speaker, so headphones stay disconnected during a scan.

## Combining the two

Each frame needs a scale and an offset before its depth means meters, and one echo cannot give both. Collect echoes in several directions, fit the values that match them best, and line up neighboring frames where they overlap. If the echoes disagree, say that distances are estimates. This is our own design and the least certain part of the build.

## Phone limits

| Feature | Android (Chrome) | iPhone (Safari) | If it fails |
|---|---|---|---|
| Camera depth | Yes | Fastest on iOS 26 or later | Slower mode with fewer frames |
| Echo distance | Needs testing | High risk: sound can move to the earpiece | Camera only, distances marked as estimates |
| Vibration | Yes, but strength cannot be changed | Not officially supported | Beeps |
| Turning in place | Yes | Yes, after permission | No backup, this is required |
| Walking while mapping | Later version | Not supported | Scan again from the new spot |

The camera needs light. In a dark room only the echo works.

## Tests that decide the build

If the depth and dots tests both fail, we switch to another idea.

| Test | Pass mark | If it fails |
|---|---|---|
| Eyes-closed use | A teammate starts and finishes a scan without looking, in 4 of 5 tries | Simplify the steps and prompts |
| Depth speed | One frame in under 2 seconds on our slowest demo phone | Smaller and fewer frames |
| Dots stay in place | After a full turn, a corner is within 15 degrees of where it started | Scan 90 to 120 degrees only |
| Echo distance | Within 20 cm of a tape measure at 1, 2 and 3 m, in 8 of 10 tries | Drop the echo and mark distances as estimates |
| Blindfold check | A teammate finds the nearest wall and an open path in 4 of 5 tries | Simplify the sounds |

## Not in this version

Walking while mapping, stair detection, outdoor use and mapping in the dark.
