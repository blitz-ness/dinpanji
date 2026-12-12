import type { RemoteFile, SyncTransport } from './transport';

/**
 * A shared folder kept in memory, standing in for Google Drive in tests.
 * Several devices can be given transports onto the same folder.
 */
export class MemoryFolder {
  private files = new Map<string, { name: string; body: string; version: number }>();
  private nextId = 1;

  transport(): SyncTransport {
    return {
      list: () => Promise.resolve(this.list()),
      read: (id) => {
        const file = this.files.get(id);
        return file ? Promise.resolve(file.body) : Promise.reject(new Error(`no file ${id}`));
      },
      create: (name, body) => {
        const id = `f${this.nextId++}`;
        this.files.set(id, { name, body, version: 1 });
        return Promise.resolve({ id, name, version: '1' });
      },
      update: (id, body) => {
        const file = this.files.get(id);
        if (!file) return Promise.reject(new Error(`no file ${id}`));
        file.body = body;
        file.version += 1;
        return Promise.resolve({ id, name: file.name, version: String(file.version) });
      },
    };
  }

  list(): RemoteFile[] {
    return [...this.files].map(([id, file]) => ({ id, name: file.name, version: String(file.version) }));
  }

  /** Puts a file in place directly, for tests that need a damaged or foreign file. */
  put(name: string, body: string): string {
    const id = `f${this.nextId++}`;
    this.files.set(id, { name, body, version: 1 });
    return id;
  }
}
