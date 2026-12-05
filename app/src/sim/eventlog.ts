import { openDB, type IDBPDatabase } from 'idb';
import type { SimEvent } from './types';

/** Append-only event store: IndexedDB when available, in-memory otherwise. */
export interface EventLog {
  all(): Promise<SimEvent[]>;
  append(e: SimEvent): Promise<SimEvent>;
  clear(): Promise<void>;
  readonly persistent: boolean;
}

class MemoryLog implements EventLog {
  persistent = false;
  private events: SimEvent[] = [];
  async all() {
    return [...this.events];
  }
  async append(e: SimEvent) {
    const ev = { ...e, seq: this.events.length + 1 };
    this.events.push(ev);
    return ev;
  }
  async clear() {
    this.events = [];
  }
}

class IdbLog implements EventLog {
  persistent = true;
  constructor(private db: IDBPDatabase) {}
  async all() {
    return (await this.db.getAll('events')) as SimEvent[];
  }
  async append(e: SimEvent) {
    const seq = (await this.db.add('events', e)) as number;
    return { ...e, seq };
  }
  async clear() {
    await this.db.clear('events');
  }
}

export async function openEventLog(): Promise<EventLog> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('no idb');
    const db = await Promise.race([
      openDB('railhop-launch-sim', 1, {
        upgrade(d) {
          d.createObjectStore('events', { keyPath: 'seq', autoIncrement: true });
        },
      }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('idb timeout')), 2500)),
    ]);
    return new IdbLog(db);
  } catch {
    return new MemoryLog();
  }
}
