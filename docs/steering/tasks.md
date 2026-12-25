# Tasks

Person A is ShinkoSiVes (head dev). Person B is PaulR-1.

- Each task gets its own branch and PR.
- A feature is finished when both tasks are merged and we have tried it together on a phone.
- If one person finishes early, they review and test the other task.

| Feature | Person A | Person B | Finished when |
|---|---|---|---|
| 1. Setup, first | Create the app project and the HTTPS test link | Write `types.ts`, the fake room and a test page that uses them | Both phones open the page |
| 2. Phone tests, until 10:00 AM | Test depth speed and whether dots stay in place | Test echo distance, beeps and speech | We decide to go ahead or switch |
| 3. Scan, from 10:00 AM | Camera, permissions, photos and phone direction | One-button screen and spoken coaching | A full turn is captured without looking |
| 4. Dot map | Run the depth model and turn photos into dots | Store the dots and draw them | The room shows as dots on one phone |
| 5. Beeps, by 3:00 PM | Find the nearest surface where the phone points | Beeps that speed up, and spoken distances | Pointing at a near wall beeps faster |
| 6. Echo distance, from 3:00 PM | Use echo readings to correct the dots | Play chirps, record and measure distance | Distances pass the echo test |
| 7. Vibration | Pulses that match the distance | Make chirps, speech, beeps and vibration take turns | Android vibrates and iPhone beeps |
| 8. Find items, by 6:00 PM | Detect the five items and place them on the map | Take the spoken request and guide the user to the item | The app points to a backpack |
| 9. Test and fix, 6:00 to 8:00 PM | Run the eyes-closed test and fix | Run the blindfold test and fix | The demo works three times in a row |
| 10. Submit, 8:00 to 10:00 PM | Record and edit the video | Write the Devpost page and `CREDITS.md` | Submitted |

The five items are chair, table, backpack, bottle and laptop.

## What to cut if we fall behind

Cut from the top of this list first.

1. 3D sound
2. Finding items
3. Vibration
4. Echo distance

Never cut the scan, the beeps, the spoken guidance or full use without looking.
