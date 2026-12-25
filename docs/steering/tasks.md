# Tasks

- **Camera:** ShinkoSiVes (head dev)
- **Sound:** PaulR-1

We work at the same time. Each task gets its own branch and PR.

| When | Camera | Sound |
|---|---|---|
| By 10:00 AM | Depth speed test, and a test that dots stay in place | Echo test, beeps and speech |
| By 3:00 PM | Scan photos and phone direction | One-button screen and spoken coaching |
| By 3:00 PM | Dot map: make, store and draw the dots | Beeps that speed up, and spoken distances |
| By 3:00 PM | Find the nearest surface where the phone points | Echo distance: play chirps, record and measure |
| By 6:00 PM | Correct the dots with echo readings | Vibration, taking turns with chirps, speech and beeps |
| By 6:00 PM | Detect the five items and place them on the map | Take the spoken request and guide the user to the item |
| 6:00 to 8:00 PM | Run the eyes-closed test and fix | Run the blindfold test and fix |
| 8:00 to 10:00 PM | Record and edit the video | Write the Devpost page and finish `CREDITS.md` |

At 10:00 AM we use the test results to go ahead or switch ideas. No new features after 6:00 PM.

The five items are chair, table, backpack, bottle and laptop.

## Where the two sides meet

1. Beeps need the nearest surface from the camera side.
2. Correcting the dots needs echo readings from the sound side.
3. Item directions need the detected items from the camera side.

When both sides of one of these are merged, try it together on both phones.

## Demo phones

- Samsung S23+ (ShinkoSiVes)
- Redmi Note 13 Pro 5G, Android 13, Chrome (PaulR-1)

We have no iPhone to test on, so do not claim that the app works on one.

## What to cut if we fall behind

Cut from the top of this list first.

1. 3D sound
2. Finding items
3. Vibration
4. Echo distance

Never cut the scan, the beeps, the spoken guidance or full use without looking.
