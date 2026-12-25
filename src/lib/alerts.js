let ctx = null;

// Browsers only allow sound after the user has interacted with the page.
export function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume();
}

export function chime() {
  if (!ctx) return;
  [0, 0.22, 0.44].forEach((delay, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + delay;
    osc.frequency.value = [660, 880, 990][i];
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  });
}

export const notificationState = () =>
  'Notification' in window ? Notification.permission : 'unsupported';

export async function notify(title, body, tag) {
  if (notificationState() !== 'granted') return;
  const options = { body, tag, icon: './icons/icon-192.png' };
  try {
    // Android only allows notifications through a service worker.
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    /* the in-app alert still shows */
  }
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
