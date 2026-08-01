import type { NoteRecord } from "./types";

const DB_NAME = "master-notes";
const DB_VERSION = 1;
const NOTES = "notes";
const SETTINGS = "settings";

type SettingRow = { key: string; value: unknown };

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
}

export function openMasterNotesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(NOTES)) {
        const notes = db.createObjectStore(NOTES, { keyPath: "id" });
        notes.createIndex("updatedAt", "updatedAt");
        notes.createIndex("deletedAt", "deletedAt");
        notes.createIndex("archived", "archived");
        notes.createIndex("pinned", "pinned");
      }
      if (!db.objectStoreNames.contains(SETTINGS)) {
        db.createObjectStore(SETTINGS, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open local notes database."));
    request.onblocked = () => reject(new Error("Close other Master Notes tabs, then try again."));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openMasterNotesDb();
  try {
    return await requestValue(action(db.transaction(storeName, mode).objectStore(storeName)));
  } finally {
    db.close();
  }
}

export const notesDb = {
  all: () => withStore<NoteRecord[]>(NOTES, "readonly", store => store.getAll()),
  put: (note: NoteRecord) => withStore<IDBValidKey>(NOTES, "readwrite", store => store.put(note)),
  remove: (id: string) => withStore<undefined>(NOTES, "readwrite", store => store.delete(id)),
  clear: () => withStore<undefined>(NOTES, "readwrite", store => store.clear()),
  setting: async <T>(key: string, fallback: T): Promise<T> => {
    const row = await withStore<SettingRow | undefined>(SETTINGS, "readonly", store => store.get(key));
    return (row?.value as T | undefined) ?? fallback;
  },
  setSetting: (key: string, value: unknown) =>
    withStore<IDBValidKey>(SETTINGS, "readwrite", store => store.put({ key, value })),
  allSettings: async (): Promise<Record<string, unknown>> => {
    const rows = await withStore<SettingRow[]>(SETTINGS, "readonly", store => store.getAll());
    return Object.fromEntries(rows.map(row => [row.key, row.value]));
  },
  replaceAll: async (notes: NoteRecord[]) => {
    const db = await openMasterNotesDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(NOTES, "readwrite");
      const store = transaction.objectStore(NOTES);
      store.clear();
      notes.forEach(note => store.put(note));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Unable to replace local notes."));
      transaction.onabort = () => reject(transaction.error || new Error("Local restore was cancelled."));
    });
    db.close();
  },
};
