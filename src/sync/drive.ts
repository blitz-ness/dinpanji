import type { RemoteFile, SyncTransport } from './transport';

/** The only scope the app asks for: files this app created, nothing else in the person's Drive. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER_NAME = 'Dinpanji';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
/** Tags every sync file, so the app finds them even if someone renames or moves the folder. */
const TAG = "appProperties has { key='dinpanji' and value='sync' }";

export class DriveError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriveError';
  }

  /** The sign-in has expired or been revoked; the person needs to connect again. */
  get needsSignIn(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

interface Options {
  /** A current access token; refreshed by the caller when needed. */
  getToken: () => Promise<string>;
  fetch?: Fetch;
}

interface DriveFile {
  id: string;
  name: string;
  version?: string;
  createdTime?: string;
}

/** Google Drive as a sync folder, through the Drive REST API with plain fetch. */
export function createDriveTransport({ getToken, fetch: fetchFn = globalThis.fetch.bind(globalThis) }: Options): SyncTransport {
  let folderId: string | undefined;

  async function call(url: string, init: RequestInit = {}): Promise<Response> {
    const token = await getToken();
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    const response = await fetchFn(url, { ...init, headers });
    if (!response.ok) {
      let detail = response.statusText;
      try {
        const body = (await response.json()) as { error?: { message?: string } };
        detail = body.error?.message ?? detail;
      } catch {
        // Keep the status text.
      }
      throw new DriveError(response.status, `Drive ${response.status}: ${detail}`);
    }
    return response;
  }

  async function search(q: string, fields: string): Promise<DriveFile[]> {
    const found: DriveFile[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ q, fields: `nextPageToken,files(${fields})`, spaces: 'drive', pageSize: '1000' });
      if (pageToken) params.set('pageToken', pageToken);
      const page = (await (await call(`${API}/files?${params}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
      found.push(...(page.files ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return found;
  }

  async function folder(): Promise<string> {
    if (folderId) return folderId;
    const folders = await search(`mimeType='${FOLDER_TYPE}' and ${TAG} and trashed=false`, 'id,createdTime');
    // Two devices setting up at the same moment can make two folders; everyone settles on the oldest.
    folders.sort((a, b) => (a.createdTime ?? '').localeCompare(b.createdTime ?? ''));
    const existing = folders[0];
    if (existing) {
      folderId = existing.id;
      return folderId;
    }
    const created = (await (
      await call(`${API}/files?fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_TYPE, appProperties: { dinpanji: 'sync' } }),
      })
    ).json()) as DriveFile;
    folderId = created.id;
    return folderId;
  }

  function toRemote(file: DriveFile): RemoteFile {
    return { id: file.id, name: file.name, version: file.version ?? '' };
  }

  return {
    async list() {
      const files = await search(`mimeType!='${FOLDER_TYPE}' and ${TAG} and trashed=false`, 'id,name,version');
      return files.map(toRemote);
    },
    async read(id) {
      return (await call(`${API}/files/${encodeURIComponent(id)}?alt=media`)).text();
    },
    async create(name, body) {
      const parent = await folder();
      const boundary = `dinpanji${Math.random().toString(36).slice(2)}`;
      const metadata = { name, parents: [parent], mimeType: 'application/json', appProperties: { dinpanji: 'sync' } };
      const multipart =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
      const response = await call(`${UPLOAD}/files?uploadType=multipart&fields=id,name,version`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: multipart,
      });
      return toRemote((await response.json()) as DriveFile);
    },
    async update(id, body) {
      const response = await call(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id,name,version`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      return toRemote((await response.json()) as DriveFile);
    },
  };
}
