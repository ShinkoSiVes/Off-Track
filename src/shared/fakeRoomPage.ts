import { fakeChair, fakeRoomDots } from './fakeRoom';
import type { Dot } from './types';

const speakButton = document.querySelector<HTMLButtonElement>('#speak')!;
const statusText = document.querySelector<HTMLParagraphElement>('#status')!;

const directions = [
  { name: 'Ahead', heading: 0 },
  { name: 'Right', heading: 90 },
  { name: 'Behind', heading: 180 },
  { name: 'Left', heading: 270 },
];

const distanceTo = ({ position: { x, z } }: Pick<Dot, 'position'>) => Math.hypot(x, z);

/** Heading 0 is forward and increases clockwise. */
const headingTo = ({ position: { x, z } }: Pick<Dot, 'position'>) =>
  ((Math.atan2(x, z) * 180) / Math.PI + 360) % 360;

/** Only for this page. The real version belongs in src/map. */
function nearestDot(heading: number): Dot | null {
  let nearest: Dot | null = null;
  for (const dot of fakeRoomDots) {
    const turn = Math.abs(((headingTo(dot) - heading + 540) % 360) - 180);
    if (turn <= 15 && (!nearest || distanceTo(dot) < distanceTo(nearest))) nearest = dot;
  }
  return nearest;
}

function describeRoom(): string {
  const surfaces = directions.map(({ name, heading }) => {
    const dot = nearestDot(heading);
    if (!dot) return `${name}: nothing detected.`;
    const estimate = dot.quality === 'estimated' ? 'about ' : '';
    return `${name}: ${estimate}${distanceTo(dot).toFixed(1)} meters.`;
  });
  const chair =
    `The ${fakeChair.label} is about ${distanceTo(fakeChair).toFixed(1)} meters, ` +
    `${Math.round(headingTo(fakeChair))} degrees to the right. This is an estimate.`;
  return ['This is a made-up room, not yours.', ...surfaces, chair].join(' ');
}

speakButton.addEventListener('click', () => {
  const message = describeRoom();
  statusText.textContent = message;
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(message));
  }
});
