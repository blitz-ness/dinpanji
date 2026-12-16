import { describe, expect, it, vi } from 'vitest';

import { createDriveTransport, DriveError } from './drive';

interface Call {
  url: string;
  method: string;
  body?: string;
  auth: string | null;
}

/** A tiny fake of the parts of the Drive API the app uses. */
function fakeDrive() {
  const files = new Map<string, { name: string; body: string; version: number; folder: boolean; createdTime: string }>();
  const calls: Call[] = [];
  let next = 1;
  let failNext: number | undefined;
  const fetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const headers = new Headers(init.headers);
    calls.push({ url, method, body: init.body as string | undefined, auth: headers.get('Authorization') });
    if (failNext) {
      const status = failNext;
      failNext = undefined;
      return new Response(JSON.stringify({ error: { message: 'nope' } }), { status, statusText: 'Bad' });
    }
    const parsed = new URL(url);
    const json = (value: unknown) => new Response(JSON.stringify(value));
    if (method === 'GET' && parsed.pathname === '/drive/v3/files') {
      const q = parsed.searchParams.get('q') ?? '';
      const wantFolders = q.startsWith("mimeType='");
      const all = [...files].filter(([, f]) => f.folder === wantFolders);
      // Return one file per page to exercise paging.
      const start = Number(parsed.searchParams.get('pageToken') ?? 0);
      const page = all.slice(start, start + 1);
      return json({
        files: page.map(([id, f]) => ({ id, name: f.name, version: String(f.version), createdTime: f.createdTime })),
        nextPageToken: start + 1 < all.length ? String(start + 1) : undefined,
      });
    }
    if (method === 'POST' && parsed.pathname === '/drive/v3/files') {
      const id = `folder${next++}`;
      files.set(id, { name: 'Dinpanji', body: '', version: 1, folder: true, createdTime: `2026-01-0${next}` });
      return json({ id });
    }
    if (method === 'GET' && parsed.pathname.startsWith('/drive/v3/files/')) {
      const file = files.get(decodeURIComponent(parsed.pathname.split('/').pop() ?? ''));
      return new Response(file?.body ?? '');
    }
    if (method === 'POST' && parsed.pathname === '/upload/drive/v3/files') {
      const body = String(init.body);
      const meta = JSON.parse(body.split('\r\n\r\n')[1]?.split('\r\n')[0] ?? '{}') as { name: string };
      const content = body.split('\r\n\r\n')[2]?.split('\r\n--')[0] ?? '';
      const id = `file${next++}`;
      files.set(id, { name: meta.name, body: content, version: 1, folder: false, createdTime: '' });
      return json({ id, name: meta.name, version: '1' });
    }
    if (method === 'PATCH') {
      const id = decodeURIComponent(parsed.pathname.split('/').pop() ?? '');
      const file = files.get(id);
      if (!file) return new Response('{}', { status: 404 });
      file.body = String(init.body);
      file.version += 1;
      return json({ id, name: file.name, version: String(file.version) });
    }
    return new Response('{}', { status: 400 });
  });
  return {
    fetch,
    calls,
    files,
    fail: (status: number) => {
      failNext = status;
    },
  };
}

describe('Drive transport', () => {
  it('creates the folder once, then writes, lists, reads and updates files', async () => {
    const drive = fakeDrive();
    const transport = createDriveTransport({ getToken: () => Promise.resolve('tok'), fetch: drive.fetch });
    const created = await transport.create('dinpanji-device-a.json', '{"x":1}');
    await transport.create('dinpanji-device-b.json', '{"y":2}');
    expect(drive.calls.filter((c) => c.method === 'POST' && c.url.startsWith('https://www.googleapis.com/drive/v3/files?'))).toHaveLength(
      1,
    );
    expect(drive.calls.every((c) => c.auth === 'Bearer tok')).toBe(true);
    const listed = await transport.list();
    expect(listed.map((f) => f.name).sort()).toEqual(['dinpanji-device-a.json', 'dinpanji-device-b.json']);
    expect(await transport.read(created.id)).toBe('{"x":1}');
    const updated = await transport.update(created.id, '{"x":2}');
    expect(updated.version).toBe('2');
    expect(await transport.read(created.id)).toBe('{"x":2}');
  });

  it('uses the oldest existing folder', async () => {
    const drive = fakeDrive();
    drive.files.set('late', { name: 'Dinpanji', body: '', version: 1, folder: true, createdTime: '2026-05-01' });
    drive.files.set('early', { name: 'Dinpanji', body: '', version: 1, folder: true, createdTime: '2026-01-01' });
    const transport = createDriveTransport({ getToken: () => Promise.resolve('tok'), fetch: drive.fetch });
    await transport.create('dinpanji-device-a.json', '{}');
    const upload = drive.calls.find((c) => c.url.includes('/upload/'));
    expect(upload?.body).toContain('"parents":["early"]');
  });

  it('reports Drive errors with their status', async () => {
    const drive = fakeDrive();
    const transport = createDriveTransport({ getToken: () => Promise.resolve('tok'), fetch: drive.fetch });
    drive.fail(401);
    const error = await transport.list().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DriveError);
    expect((error as DriveError).needsSignIn).toBe(true);
    expect((error as DriveError).message).toContain('nope');
    drive.fail(500);
    const other = (await transport.list().catch((e: unknown) => e)) as DriveError;
    expect(other.needsSignIn).toBe(false);
  });

  it('copes with an error body that is not JSON', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response('oops', { status: 502, statusText: 'Bad Gateway' })));
    const transport = createDriveTransport({ getToken: () => Promise.resolve('t'), fetch });
    await expect(transport.read('x')).rejects.toThrow('Bad Gateway');
  });
});
