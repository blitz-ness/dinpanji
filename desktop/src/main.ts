import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { createMergeableStore } from 'tinybase/mergeable-store';

import {
  appKind,
  computerAppId,
  normaliseWorkHours,
  tableToExtraWork,
  withExtraWork,
  workUseByDay,
  type AppKind,
  type AppSpan,
} from '@/core/balance/work';
import { computerUseByDay } from '@/core/computer/computer';
import { dayKey } from '@/core/dates';
import type { TimeSpan } from '@/core/health/health';
import { unlock, WrongPassphraseError, type Keyring } from '@/sync/crypto';
import { createDriveTransport } from '@/sync/drive';
import { createSyncEngine } from '@/sync/engine';

import { APPS_TABLE, appKinds, createCompanion, watchedApps, type RoundResult } from './companion';
import { minutesText, t } from './strings';

/** How often minutes are shared with the phone. */
const SYNC_MS = 15 * 60_000;
const REFRESH_MS = 60_000;

interface Tracking {
  measuredFrom: number;
  spans: TimeSpan[];
  pausedUntil: number;
  idleKnown: boolean;
  appsOn: boolean;
  apps: AppSpan[];
  /** False on a desktop that hides which app is in front. */
  appsKnown: boolean;
  /** Minutes of use without a break before a reminder; 0 is off. */
  breakAfter: number;
}

interface SeenApp {
  name: string;
  minutes: number;
}

interface Device {
  id: string;
  name: string;
}

type SyncState =
  | { kind: 'off' }
  | { kind: 'notConfigured' }
  | { kind: 'signedOut'; note?: string }
  | { kind: 'signingIn' }
  | { kind: 'locked'; wrong?: boolean }
  | { kind: 'syncing'; email: string }
  | { kind: 'ready'; email: string; at?: number; devices?: number; error?: boolean };

const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const app = document.getElementById('app')!;

let tracking: Tracking = {
  measuredFrom: Date.now(),
  spans: [],
  pausedUntil: 0,
  idleKnown: true,
  appsOn: false,
  apps: [],
  appsKnown: true,
  breakAfter: 0,
};
let seen: SeenApp[] = [];
/** The synced store: the phone's settings arrive in it, and this computer's minutes leave in it. */
const store = createMergeableStore();
let device: Device = { id: '', name: '' };
let sync: SyncState = { kind: 'off' };
let autostart = false;
let companion: ReturnType<typeof createCompanion> | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string | boolean> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node: HTMLElementTagNameMap[K] = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function timeText(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function todayNumbers() {
  const today = dayKey(new Date());
  return computerUseByDay(tracking.spans, [today], tracking.measuredFrom).get(today)!;
}

function stat(label: string, value: string) {
  return el('div', { className: 'stat' }, el('span', { className: 'label' }, label), el('strong', {}, value));
}

function render() {
  const now = Date.now();
  const use = todayNumbers();
  const paused = tracking.pausedUntil > now;

  const header = el('header', {}, el('h1', {}, t('title')), el('p', { className: 'muted' }, t('subtitle')));

  const stats = el(
    'section',
    { className: 'card' },
    stat(t('today'), minutesText(use.active)),
    stat(t('lateNight'), use.late < 0 ? t('notMeasured') : minutesText(use.late)),
    stat(t('stretch'), minutesText(use.stretch)),
  );
  if (!tracking.idleKnown) stats.append(el('p', { className: 'warn' }, t('idleUnknown')));
  stats.append(el('p', { className: 'muted small' }, t('privacy')));

  const pauseButton = el('button', { type: 'button', className: 'quiet' }, paused ? t('resume') : t('pauseHour'));
  pauseButton.addEventListener('click', async () => {
    await invoke('pause_tracking', { minutes: paused ? 0 : 60 });
    await refresh();
  });
  const startBox = el('input', { type: 'checkbox', checked: autostart, id: 'autostart' });
  startBox.addEventListener('change', async () => {
    if (startBox.checked) await enable();
    else await disable();
    autostart = await isEnabled();
    render();
  });
  const controls = el(
    'section',
    { className: 'row' },
    pauseButton,
    el('label', { className: 'check', htmlFor: 'autostart' }, startBox, t('startWithComputer')),
  );
  if (paused) controls.prepend(el('p', { className: 'muted small full' }, t('paused', { time: timeText(tracking.pausedUntil) })));

  app.replaceChildren(header, stats, controls, renderBreaks(), renderWork(), renderSync());
}

/** The reminder choices the computer side accepts, in minutes; 0 is off. */
const BREAK_CHOICES = [0, 60, 75, 90];

/** Sends the reminder setting with its words in this window's language. */
function saveBreaks(minutes: number) {
  const time = minutesText(minutes);
  return invoke('set_breaks', { minutes, title: t('breakNotifyTitle'), body: t('breakNotifyBody', { time }) });
}

function renderBreaks(): HTMLElement {
  const select = el('select', { id: 'breaks' });
  for (const m of BREAK_CHOICES)
    select.append(
      el(
        'option',
        { value: String(m), selected: m === tracking.breakAfter },
        m ? t('breakAfter', { time: minutesText(m) }) : t('breakOff'),
      ),
    );
  select.addEventListener('change', async () => {
    await saveBreaks(Number(select.value));
    await refresh();
  });
  return el(
    'section',
    { className: 'card' },
    el('h2', {}, t('breakTitle')),
    el('label', { className: 'app', htmlFor: 'breaks' }, el('span', {}, t('breakRemind')), select),
    el('p', { className: 'muted small' }, t('breakNote')),
  );
}

const KINDS: AppKind[] = ['work', 'both', 'personal'];

function renderWork(): HTMLElement {
  const card = el('section', { className: 'card' }, el('h2', {}, t('workTitle')));
  const box = el('input', { type: 'checkbox', checked: tracking.appsOn, id: 'apps' });
  box.addEventListener('change', async () => {
    await invoke('set_apps_on', { on: box.checked });
    if (box.checked) await invoke('set_watched_apps', { names: watchedApps(store) });
    await refresh();
    void syncRound();
  });
  card.append(
    el('label', { className: 'check', htmlFor: 'apps' }, box, t('workSwitch')),
    el('p', { className: 'muted small' }, t('workPrivacy')),
  );
  if (!tracking.appsKnown) card.append(el('p', { className: 'warn' }, t('workUnknown')));
  if (!tracking.appsOn) return card;

  const kinds = appKinds(store);
  const today = dayKey(new Date());
  const spans = tracking.apps.map((s) => ({ ...s, app: computerAppId(s.app) }));
  const use = workUseByDay(
    spans,
    kinds,
    withExtraWork(normaliseWorkHours(store.getValue('workHours')), tableToExtraWork(store.getTable('extraWork'))),
    [today],
  ).get(today)!;
  card.append(stat(t('workToday'), minutesText(use.work + use.mixed)));
  if (seen.length === 0) {
    card.append(el('p', { className: 'muted small' }, t('workNoneSeen')));
    return card;
  }
  card.append(el('p', { className: 'muted small' }, t('workChoose')));
  const list = el('div', { className: 'apps' });
  for (const a of seen) {
    const id = computerAppId(a.name);
    const select = el('select', { id: `app-${id}` });
    const current = appKind(id, kinds) ?? 'personal';
    for (const k of KINDS) select.append(el('option', { value: k, selected: k === current }, t(`kind_${k}`)));
    select.addEventListener('change', async () => {
      store.setRow(APPS_TABLE, id, { kind: select.value, label: a.name });
      await invoke('set_watched_apps', { names: watchedApps(store) });
      render();
      void syncRound();
    });
    list.append(el('label', { className: 'app', htmlFor: `app-${id}` }, el('span', {}, `${a.name} · ${minutesText(a.minutes)}`), select));
  }
  card.append(list);
  return card;
}

function renderSync(): HTMLElement {
  const card = el('section', { className: 'card' }, el('h2', {}, t('syncTitle')));
  switch (sync.kind) {
    case 'off':
      break;
    case 'notConfigured':
      card.append(el('p', { className: 'muted' }, t('notConfigured')));
      break;
    case 'signedOut': {
      if (sync.note) card.append(el('p', { className: 'warn' }, sync.note));
      const button = el('button', { type: 'button' }, t('connect'));
      button.addEventListener('click', signIn);
      card.append(el('p', { className: 'muted' }, t('syncIntro')), button);
      break;
    }
    case 'signingIn':
      card.append(el('p', { className: 'muted' }, t('connecting')));
      break;
    case 'locked': {
      const input = el('input', { type: 'password', autocomplete: 'current-password', placeholder: t('passphrase'), id: 'passphrase' });
      const form = el(
        'form',
        {},
        el('label', { htmlFor: 'passphrase', className: 'sr' }, t('passphrase')),
        input,
        el('button', { type: 'submit' }, t('unlock')),
      );
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        void unlockWith(input.value);
      });
      card.append(el('p', {}, el('strong', {}, t('lockedTitle'))), el('p', { className: 'muted' }, t('lockedIntro')), form);
      if (sync.wrong) card.append(el('p', { className: 'warn' }, t('wrongPassphrase')));
      break;
    }
    case 'syncing':
    case 'ready': {
      card.append(el('p', {}, sync.email ? t('signedInAs', { email: sync.email }) : t('signedIn')));
      if (sync.kind === 'syncing') card.append(el('p', { className: 'muted' }, t('syncing')));
      else if (sync.error) card.append(el('p', { className: 'warn' }, t('syncError')));
      else if (sync.at)
        card.append(el('p', { className: 'muted' }, t('lastSync', { time: timeText(sync.at), devices: sync.devices ?? 1 })));
      const out = el('button', { type: 'button', className: 'quiet' }, t('signOut'));
      out.addEventListener('click', signOut);
      card.append(out);
      break;
    }
  }
  return card;
}

async function refresh() {
  tracking = await invoke<Tracking>('tracking');
  seen = tracking.appsOn ? await invoke<SeenApp[]>('seen_apps') : [];
  render();
}

function transport() {
  return createDriveTransport({ getToken: () => invoke<string>('google_token'), fetch: (url, init) => tauriFetch(url, init) });
}

async function readKeyring(): Promise<Keyring | null> {
  const text = await invoke<string | null>('secret_get', { name: 'syncKeyring' });
  if (!text) return null;
  try {
    return JSON.parse(text) as Keyring;
  } catch {
    return null;
  }
}

async function startCompanion() {
  const email = (await invoke<string | null>('google_account')) ?? '';
  companion = createCompanion({
    store,
    device: device.id,
    name: device.name,
    transport: transport(),
    keyring: await readKeyring(),
    random,
    readTracking: () => invoke<Tracking>('tracking'),
    setWatched: (names) => invoke('set_watched_apps', { names }),
  });
  sync = { kind: 'ready', email };
  clearInterval(timer);
  timer = setInterval(() => void syncRound(), SYNC_MS);
  await syncRound();
}

async function syncRound() {
  if (!companion || (sync.kind !== 'ready' && sync.kind !== 'syncing')) return;
  const email = sync.email;
  sync = { kind: 'syncing', email };
  render();
  let result: RoundResult;
  try {
    result = await companion.round();
  } catch (error) {
    if (String(error).includes('sign_in_needed')) {
      stopCompanion();
      sync = { kind: 'signedOut', note: t('signInAgain') };
    } else {
      sync = { kind: 'ready', email, error: true };
    }
    render();
    return;
  }
  if (result.kind === 'locked') {
    stopCompanion();
    sync = { kind: 'locked' };
  } else {
    sync = { kind: 'ready', email, at: Date.now(), devices: result.devices };
  }
  render();
}

function stopCompanion() {
  clearInterval(timer);
  timer = undefined;
  companion = null;
}

async function unlockWith(passphrase: string) {
  if (!passphrase) return;
  try {
    const sealed = await createSyncEngine({ store: createMergeableStore(), device: device.id, transport: transport() }).sealedFiles();
    const keyring = await unlock(passphrase, sealed, random);
    await invoke('secret_set', { name: 'syncKeyring', value: JSON.stringify(keyring) });
    await startCompanion();
  } catch (error) {
    sync = { kind: 'locked', wrong: error instanceof WrongPassphraseError };
    render();
  }
}

async function signIn() {
  sync = { kind: 'signingIn' };
  render();
  try {
    await invoke('google_sign_in');
    await startCompanion();
  } catch {
    sync = { kind: 'signedOut' };
    render();
  }
}

async function signOut() {
  stopCompanion();
  await invoke('google_sign_out');
  sync = { kind: 'signedOut' };
  render();
}

async function main() {
  device = await invoke<Device>('device_info');
  autostart = await isEnabled().catch(() => false);
  await refresh();
  // The window's language may have changed since the reminder was set.
  if (tracking.breakAfter) await saveBreaks(tracking.breakAfter);
  if (!(await invoke<boolean>('google_configured'))) sync = { kind: 'notConfigured' };
  else if ((await invoke<string | null>('google_account')) === null) sync = { kind: 'signedOut' };
  else await startCompanion();
  render();
  setInterval(() => void refresh(), REFRESH_MS);
  await listen('tracking-changed', () => void refresh());
}

void main();
