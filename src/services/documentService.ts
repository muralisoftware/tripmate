import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { getData, saveData, STORAGE_KEYS } from './storage';
import { LockerDocument } from '../types/document';

function getFileSystemModule(): any {
  try {
    return require('expo-file-system/legacy');
  } catch {
    return require('expo-file-system');
  }
}

function getLockerDir(fs: any): string {
  const base = fs.documentDirectory || fs.cacheDirectory || '';
  return `${base}tripmate_locker/`;
}

async function ensureLockerDir(fs: any): Promise<string> {
  const dir = getLockerDir(fs);
  if (!dir) return '';
  const info = await fs.getInfoAsync(dir);
  if (!info.exists) {
    await fs.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
}

/**
 * Copies a picked file into TripMate's private offline document directory
 * so it remains available offline even if the source file is removed.
 */
export async function importDocumentFile(
  sourceUri: string,
  originalName: string
): Promise<string> {
  if (Platform.OS === 'web' || !sourceUri) {
    return sourceUri;
  }

  const fs = getFileSystemModule();
  if (!fs || typeof fs.copyAsync !== 'function') {
    return sourceUri;
  }

  try {
    const dir = await ensureLockerDir(fs);
    if (!dir) return sourceUri;

    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const destUri = `${dir}${Date.now()}_${safeName}`;
    await fs.copyAsync({ from: sourceUri, to: destUri });
    return destUri;
  } catch (err) {
    console.warn('Could not copy file to locker directory, using source URI:', err);
    return sourceUri;
  }
}

export async function getDocuments(): Promise<LockerDocument[]> {
  return getData<LockerDocument[]>(STORAGE_KEYS.DOCUMENTS, []);
}

export async function getDocumentsByTrip(tripId: string): Promise<LockerDocument[]> {
  const all = await getDocuments();
  return all.filter((d) => d.tripId === tripId);
}

export async function addDocument(doc: LockerDocument): Promise<void> {
  const all = await getDocuments();
  await saveData(STORAGE_KEYS.DOCUMENTS, [doc, ...all]);
}

export async function updateDocument(updated: LockerDocument): Promise<void> {
  const all = await getDocuments();
  const next = all.map((d) => (d.id === updated.id ? updated : d));
  await saveData(STORAGE_KEYS.DOCUMENTS, next);
}

export async function deleteDocument(id: string): Promise<void> {
  const all = await getDocuments();
  const target = all.find((d) => d.id === id);

  if (target?.localUri && Platform.OS !== 'web') {
    try {
      const fs = getFileSystemModule();
      if (fs && typeof fs.deleteAsync === 'function' && target.localUri.includes('tripmate_locker')) {
        await fs.deleteAsync(target.localUri, { idempotent: true });
      }
    } catch (err) {
      console.warn('Failed to remove local locker file:', err);
    }
  }

  await saveData(
    STORAGE_KEYS.DOCUMENTS,
    all.filter((d) => d.id !== id)
  );
}

export async function shareOrOpenDocument(doc: LockerDocument): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && doc.localUri) {
      window.open(doc.localUri, '_blank');
    }
    return;
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(doc.localUri, {
    mimeType: doc.mimeType || undefined,
    dialogTitle: doc.title,
  });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
