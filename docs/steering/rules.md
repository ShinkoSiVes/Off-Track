# Rules

## Product rules

- We build for blind people. A feature that needs sight to use is not finished.
- Every instruction reaches the user by speech, sound or vibration. The dot map is only for viewers and the demo.
- Never say a path is "safe" or "clear". Say "nothing detected".
- Say when a distance is an estimate.
- Off-Track is used with a white cane. Never claim that it replaces one.

## Technical rules

- One static website, with no server, accounts or paid services.
- Photos and recordings never leave the phone.
- Vite and TypeScript in strict mode, without a UI framework.
- Support Chrome on Android and Safari on iPhone. A missing feature gets a fallback and a spoken message.
- AI runs on single photos, one model at a time. The item model loads only when the user asks for an item.
- Keep the first download under 75 MB.
- Chirps, speech, beeps and vibration take turns. Nothing plays while the microphone is listening for an echo.
- Check the license of every library and model, and add it to `CREDITS.md` on the same day.

## Working rules

- The `main` branch always runs. Every change reaches it through a pull request.
- The reviewer tries each pull request on a phone before approving it.
- Stay on your own side, camera or sound. Do not wait for the other side: use the fake room until the real code is ready.
- Tell the other person before changing a shared type.
- Write unit tests for the echo, fusion and map math. Test everything else on a real phone.
- If you are stuck for 30 minutes, tell the other person and use the fallback.
- No new features after 6:00 PM on December 26.

## GenHacks rules

- All code is new. Do not reuse code from a project that started before November 1, 2026.
- List every library, model and AI tool on the Devpost page.
- Aim to submit by 10:00 PM on December 26. The final deadline is 6:00 AM on December 27, Philippine time.

## A task is done when

1. It works on both demo phones, or its fallback does.
2. It can be used with eyes closed.
3. A refused permission or failed download gives a spoken message.
4. The other person has tried it.
