const startButton = document.querySelector<HTMLButtonElement>('#start')!;
const statusText = document.querySelector<HTMLParagraphElement>('#status')!;

function checkPhone(): string {
  const missing: string[] = [];
  if (!navigator.mediaDevices) missing.push('camera and microphone');
  if (!('DeviceOrientationEvent' in window)) missing.push('motion sensors');
  if (!('gpu' in navigator)) missing.push('fast depth');
  if (!('vibrate' in navigator)) missing.push('vibration');

  if (missing.length === 0) return 'Off-Track is open. This browser has everything we need.';
  return `Off-Track is open. This browser is missing: ${missing.join(', ')}.`;
}

startButton.addEventListener('click', () => {
  const message = checkPhone();
  statusText.textContent = message;
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(message));
  }
});
