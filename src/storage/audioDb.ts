/**
 * Minimal IndexedDB store for user-imported local offline audio files.
 * Keeps audio blobs persistently on-device so imported tracks remain playable
 * offline across browser reloads without any network or backend.
 */

const DB_NAME = 'focus_offline_audio_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export interface StoredLocalAudio {
  id: string;
  title: string;
  artist: string;
  mimeType: string;
  durationSeconds: number;
  addedAt: number;
  liked: boolean;
  blob: Blob;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open audio DB'));
    req.onblocked = () => reject(new Error('Audio DB blocked'));
  });
}

export async function saveLocalAudio(record: StoredLocalAudio): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save local audio'));
    };
  });
}

export async function listLocalAudio(): Promise<StoredLocalAudio[]> {
  try {
    const db = await openAudioDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        const rawRows = Array.isArray(req.result) ? (req.result as StoredLocalAudio[]) : [];
        // v1.0.5: skip malformed/corrupted rows instead of crashing player.
        const rows = rawRows
          .filter((r) => Boolean(r && typeof r === 'object' && typeof r.id === 'string' && r.blob && typeof r.blob === 'object'))
          .map((r) => ({
            ...r,
            title: typeof r.title === 'string' && r.title ? r.title : 'Offline Track',
            artist: typeof r.artist === 'string' && r.artist ? r.artist : 'Local File',
            durationSeconds: Number.isFinite(r.durationSeconds) && r.durationSeconds > 0 ? r.durationSeconds : 180,
            addedAt: Number.isFinite(r.addedAt) ? r.addedAt : 0,
            liked: Boolean(r.liked),
          }));
        rows.sort((a, b) => a.addedAt - b.addedAt);
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to list local audio'));
      };
    });
  } catch {
    return [];
  }
}

export async function updateLocalAudioLiked(id: string, liked: boolean): Promise<void> {
  try {
    const db = await openAudioDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const row = getReq.result as StoredLocalAudio | undefined;
        if (row) {
          row.liked = liked;
          store.put(row);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage error
  }
}

export async function deleteLocalAudio(id: string): Promise<void> {
  try {
    const db = await openAudioDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage error
  }
}

/**
 * Inspects an audio File/Blob locally to read its real duration in seconds.
 */
export function probeAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const el = new Audio();
    el.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(url);
      el.removeAttribute('src');
    };
    const timer = window.setTimeout(() => { cleanup(); resolve(0); }, 5000);
    el.onloadedmetadata = () => { window.clearTimeout(timer);
      const d = Number.isFinite(el.duration) && el.duration > 0 ? Math.floor(el.duration) : 0;
      cleanup();
      resolve(d);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };
    el.src = url;
  });
}
