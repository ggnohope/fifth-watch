import { useSyncExternalStore } from 'react';
import type { BotLevel, SettingsJ, StateMsg } from './types';

/** The socket to the server and what it last said. Reconnects by itself and sits back down with a stored token. */
interface Store {
  connected: boolean;
  state: StateMsg | null;
  /** When state came in, for counting down room.left. */
  at: number;
  error: { code: string; id: number } | null;
  /** The seat was opened in another tab or on another device: this page stopped reconnecting. */
  replaced: boolean;
}

const TOKENS_KEY = 'fw.tokens', NAME_KEY = 'fw.name';
let store: Store = { connected: false, state: null, at: 0, error: null, replaced: false };
const listeners = new Set<() => void>();
let ws: WebSocket | null = null;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let errorSeq = 0;
/** When the server was last heard from (pongs included) and when the current socket was opened. */
let lastHeard = 0;
let openedAt = 0;
const PING_MS = 20000;
/** Two pings without an answer: the link is dead even if the browser still says open. */
const SILENT_MS = 45000;

function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
}

// ---------------------------------------------------------------- what this device remembers

function tokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveToken(code: string, token: string | null) {
  const all = tokens();
  if (token) all[code] = token;
  else delete all[code];
  try {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

function rememberName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* storage unavailable */
  }
}

export function roomFromUrl(): string | null {
  return new URLSearchParams(location.search).get('room')?.toUpperCase() || null;
}

/** Whether this device already has a seat in that room, so opening the page sits it straight back down. */
export const hasSeat = (code: string) => Boolean(tokens()[code]);

function setUrlRoom(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

// ---------------------------------------------------------------- the socket

export function connect() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws = sock;
  openedAt = Date.now();
  // Every handler checks it is still the current socket: one given up on may still fire late.
  sock.onopen = () => {
    if (ws !== sock) return;
    retry = 0;
    lastHeard = Date.now();
    set({ connected: true });
    rejoin();
  };
  sock.onmessage = (ev) => {
    if (ws !== sock) return;
    lastHeard = Date.now();
    receive(sock, JSON.parse(ev.data));
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    set({ connected: false });
    if (store.replaced) return;
    retryTimer = setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}

function receive(sock: WebSocket, msg: { t: string; code?: string; token?: string }) {
  switch (msg.t) {
    case 'joined':
      saveToken(msg.code!, msg.token!);
      setUrlRoom(msg.code!);
      break;
    case 'state':
      set({ state: msg as unknown as StateMsg, at: Date.now() });
      break;
    case 'replaced':
      // Another tab or device has the seat now. Close this socket ourselves: a proxy can keep it open
      // well after the server let go, and anything sent on it would make us take the seat back.
      set({ replaced: true });
      sock.close();
      break;
    case 'kicked':
      dropRoom('kicked');
      break;
    case 'error':
      refused(msg.code!);
      break;
  }
}

function refused(code: string) {
  if (code === 'not_joined') {
    rejoin(); // the server lost track of this socket (a restart, a race with a reconnect): sit down again
    return;
  }
  const lost = code === 'no_room' || code === 'room_broken' || code === 'kicked';
  if (store.state && lost) {
    dropRoom(code === 'no_room' ? 'room_gone' : code);
    return;
  }
  const room = roomFromUrl();
  if (room && !store.state && (lost || code === 'game_started' || code === 'room_full')) saveToken(room, null);
  set({ error: { code, id: ++errorSeq } });
}

/** Sits back down at the table in the address bar on a fresh socket. */
function rejoin() {
  if (store.replaced) return; // the seat is in another tab until the player presses Play here
  const code = roomFromUrl(), token = code ? tokens()[code] : null;
  if (code && token) send({ t: 'join', code, token });
}

/** Leaves the table on this page only (the server already let us go) and says why. */
function dropRoom(reason: string) {
  const code = store.state?.room.code ?? roomFromUrl();
  if (code) saveToken(code, null);
  setUrlRoom(null);
  set({ state: null, error: { code: reason, id: ++errorSeq } });
}

/** Drops the current socket, even one the browser still thinks is open, and connects again at once. */
function reconnectNow() {
  if (store.replaced) return;
  const old = ws;
  ws = null;
  if (old) {
    old.onopen = old.onmessage = old.onclose = null;
    try { old.close(); } catch { /* already closed */ }
  }
  retry = 0;
  if (store.connected) set({ connected: false });
  connect();
}

/** This page takes the seat back from the other tab or device. */
export function playHere() {
  set({ replaced: false });
  reconnectNow();
}

/**
 * Back on the page (from another app, the lock screen, a train tunnel): a phone often keeps a dead
 * socket that still says open, so ask the server and reconnect unless it answers quickly.
 */
function checkLink() {
  if (store.replaced) return;
  if (!ws || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
    reconnectNow();
    return;
  }
  if (ws.readyState !== WebSocket.OPEN) return;
  const asked = Date.now();
  send({ t: 'ping' });
  setTimeout(() => {
    if (ws && ws.readyState === WebSocket.OPEN && lastHeard < asked) reconnectNow();
  }, 4000);
}

setInterval(() => send({ t: 'ping' }), PING_MS);
setInterval(() => {
  if (!ws) return;
  const now = Date.now();
  if (ws.readyState === WebSocket.OPEN && now - lastHeard > SILENT_MS) reconnectNow();
  else if (ws.readyState === WebSocket.CONNECTING && now - openedAt > 10000) reconnectNow();
}, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkLink(); });
window.addEventListener('online', checkLink);
window.addEventListener('pageshow', (e) => { if (e.persisted) checkLink(); });

// ---------------------------------------------------------------- what the page can say

function send(msg: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

/** Answers the task the game asks of this seat (docs/contract.md, Actions). */
export const act = (a: Record<string, unknown>) => send({ t: 'act', a });
export const chat = (text: string) => send({ t: 'chat', text });
/** A ready-made phrase, perhaps about a player. */
export const sayPhrase = (id: string, about?: number) => send({ t: 'chat', say: id, ...(about == null ? {} : { seat: about }) });

export function createRoom(name: string) {
  rememberName(name);
  send({ t: 'create', name });
}
export function joinRoom(code: string, name: string) {
  rememberName(name);
  const c = code.trim().toUpperCase();
  send({ t: 'join', code: c, name, token: tokens()[c] });
}
export function leaveRoom() {
  const { room, game } = store.state ?? {};
  send({ t: 'leave' });
  // A seat in a running game stays ours, so the room link leads back to it.
  if (room && !game) saveToken(room.code, null);
  setUrlRoom(null);
  set({ state: null });
}

// The host's buttons; the server refuses them from anybody else.
export const setSettings = (settings: SettingsJ) => send({ t: 'settings', settings });
export const addBot = (level: BotLevel = 'normal') => send({ t: 'addBot', level });
export const setBotLevel = (seat: number, level: BotLevel) => send({ t: 'botLevel', seat, level });
export const kickPlayer = (seat: number) => send({ t: 'kick', seat });
export const startGame = () => send({ t: 'start' });
export const restartGame = () => send({ t: 'restart' });

export function useStore(): Store {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => store);
}
