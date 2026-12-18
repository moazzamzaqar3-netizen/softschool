import { SchoolDatabase } from '../types/school';

const DB_NAME = 'hnm_public_school_pro_idb';
const DB_VERSION = 1;
const STORE_NAME = 'school_state';
const RECORD_KEY = 'primary_database';

const LEGACY_LOCALSTORAGE_KEYS = [
  'hnm_public_school_erp_v1',
  'hnm_public_school_pro_v2',
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function loadDatabaseFromIndexedDb(): Promise<SchoolDatabase | null> {
  try {
    const db = await openDatabase();
    return await new Promise<SchoolDatabase | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        resolve((req.result as SchoolDatabase | undefined) ?? null);
      };
      req.onerror = () => reject(req.error ?? new Error('Read failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveDatabaseToIndexedDb(data: SchoolDatabase): Promise<boolean> {
  try {
    const db = await openDatabase();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, RECORD_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('Write failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

export function loadLegacyLocalStorageDatabase(): unknown | null {
  if (typeof window === 'undefined') return null;
  for (const key of LEGACY_LOCALSTORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // continue checking next key
    }
  }
  return null;
}

export interface StorageEstimateInfo {
  supported: boolean;
  indexedDbAvailable: boolean;
  usedBytes: number | null;
  quotaBytes: number | null;
}

export async function getStorageEstimateInfo(): Promise<StorageEstimateInfo> {
  const indexedDbAvailable = typeof window !== 'undefined' && 'indexedDB' in window;
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        supported: true,
        indexedDbAvailable,
        usedBytes: typeof est.usage === 'number' ? est.usage : null,
        quotaBytes: typeof est.quota === 'number' ? est.quota : null,
      };
    } catch {
      // fall through
    }
  }
  return {
    supported: false,
    indexedDbAvailable,
    usedBytes: null,
    quotaBytes: null,
  };
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'Not reported by browser';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
