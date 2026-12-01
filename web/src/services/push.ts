import * as api from './api';
import { isStandalone } from '../components/onboarding/InstallGate';

export type PushSupport =
  | 'unsupported' // this browser cannot do push at all
  | 'needs-install' // iPhone: only works from the home screen app
  | 'blocked' // the person said no in the browser settings
  | 'server-off' // the server has no keys yet
  | 'ready';

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export async function getPushSupport(): Promise<PushSupport> {
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  try {
    const config = await api.getPushConfig();
    if (!config.enabled) return 'server-off';
  } catch {
    return 'server-off';
  }
  return 'ready';
}

/** Asks permission and registers this phone. Must be called from a tap. */
export async function enablePush(): Promise<void> {
  const config = await api.getPushConfig();
  if (!config.enabled) throw new Error('Notifications are not set up on the server yet.');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications were not allowed. You can change this in your phone settings.');

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    });
  }
  await api.subscribePush(subscription.toJSON());
}

export async function disablePush(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await api.unsubscribePush(subscription.endpoint).catch(() => {});
    await subscription.unsubscribe();
  }
}
