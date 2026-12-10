// Varsler på låst skjerm i nettversjonen (web push). Se push.ts for forklaring av tilstandene.
// Abonnementet lagres i teams/{team}/pushSubs/{uid}. Varseltjenesten (push/) sender varslene.
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { auth } from './auth';
import { db } from './firebaseApp';
import { DEFAULT_CHAT_PREF, toChatPref, type ChatPref } from './chatPref';
import type { ChatNotify, PushEvent, PushState } from './push';

export type { ChatNotify, ChatPref, PushEvent, PushState } from './push';

const PUSH_URL = (process.env.EXPO_PUBLIC_PUSH_URL ?? '').replace(/\/+$/, '');

function supported(): boolean {
  return (
    !!PUSH_URL &&
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function isIosBrowserTab(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

const subRef = (team: string, uid: string) => doc(db, 'teams', team, 'pushSubs', uid);

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return withTimeout(navigator.serviceWorker.ready);
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Gir opp etter en stund, så knappen ikke spinner for alltid hvis nettleseren henger. */
function withTimeout<T>(promise: Promise<T>, ms = 20000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('tidsavbrudd')), ms)),
  ]);
}

async function subscribe(reg: ServiceWorkerRegistration): Promise<PushSubscription> {
  const res = await fetch(`${PUSH_URL}/vapid`);
  if (!res.ok) throw new Error('vapid');
  const { publicKey } = (await res.json()) as { publicKey: string };
  return withTimeout(
    reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }),
  );
}

/** Lagrer abonnementet, men bare hvis det er nytt (aldri en skriving per oppstart). */
async function save(team: string, uid: string, sub: PushSubscription) {
  const keys = sub.toJSON().keys ?? {};
  const current = await getDoc(subRef(team, uid)).catch(() => null);
  if (current?.exists() && current.data().endpoint === sub.endpoint) return;
  // merge: valget for chatvarsel (`chat`) beholdes når abonnementet fornyes.
  await setDoc(
    subRef(team, uid),
    {
      endpoint: sub.endpoint,
      p256dh: keys.p256dh ?? '',
      auth: keys.auth ?? '',
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getPushState(): Promise<PushState> {
  if (isIosBrowserTab() && PUSH_URL) return 'needs_homescreen';
  if (!supported()) return 'unavailable';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

/** Må kalles direkte fra et trykk (iPhone krever det for å spørre om lov). */
export async function enablePush(team: string, uid: string): Promise<PushState> {
  if (!supported()) return getPushState();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await subscribe(reg));
  await save(team, uid, sub);
  return 'on';
}

export async function disablePush(team: string, uid: string): Promise<void> {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  await sub?.unsubscribe().catch(() => {});
  await deleteDoc(subRef(team, uid)).catch(() => {});
}

let syncedFor: string | null = null;

/** Ved oppstart: har man sagt ja før, sørg for at abonnementet finnes og er lagret. */
export async function syncPush(team: string, uid: string): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  if (syncedFor === `${team}/${uid}`) return;
  syncedFor = `${team}/${uid}`;
  try {
    const reg = await registration();
    const sub = (await reg.pushManager.getSubscription()) ?? (await subscribe(reg));
    await save(team, uid, sub);
  } catch {
    // Ikke kritisk: varsel i åpen app virker uansett.
  }
}

function post(body: Record<string, unknown>): void {
  if (!PUSH_URL) return;
  const user = auth?.currentUser;
  if (!user) return;
  user
    .getIdToken()
    .then((token) =>
      fetch(`${PUSH_URL}/notify`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    )
    .catch(() => {});
}

/** Ber varseltjenesten sende varsel om en ny forespørsel eller et «Jeg kommer». */
export function notifyPush(team: string, id: string, event: PushEvent): void {
  post({ team, id, event });
}

/** Ber varseltjenesten varsle teamet om en ny chatmelding eller et nytt fravær. */
export function notifyChat(team: string, n: ChatNotify): void {
  post({ team, event: 'chat', ...n });
}

/** Ny kollega venter på godkjenning: varsle admin (én gang per økt). */
let newMemberSent = false;
export function notifyNewMember(team: string): void {
  if (newMemberSent) return;
  newMemberSent = true;
  post({ team, event: 'medlem' });
}

/** Mitt valg for chatvarsel (lagret sammen med abonnementet). null = varsler er av. */
export async function getChatPref(team: string, uid: string): Promise<ChatPref | null> {
  const snap = await getDoc(subRef(team, uid)).catch(() => null);
  if (!snap?.exists()) return null;
  return toChatPref(snap.data().chat ?? DEFAULT_CHAT_PREF);
}

export async function setChatPref(team: string, uid: string, chat: ChatPref): Promise<void> {
  await updateDoc(subRef(team, uid), { chat, updatedAt: serverTimestamp() });
}
