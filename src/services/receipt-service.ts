import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface SavedReceiptResult {
  uri: string;
  fileName: string;
  sizeBytes: number | null;
}

const RECEIPT_MAX_WIDTH = 1080;
const RECEIPT_JPEG_QUALITY = 0.7;

function getReceiptsDirectory(): Directory {
  const dir = new Directory(Paths.document, 'receipts');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function buildReceiptFileName(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 8);
  return `rcp_${y}${m}${d}_${rand}.jpg`;
}

/**
 * Compresses any picked/captured image to max width 1080px, JPEG quality 0.7,
 * and saves it permanently into local app storage (`Paths.document/receipts/`).
 */
export async function compressAndSaveReceipt(
  sourceUri: string,
  sourceWidth?: number
): Promise<SavedReceiptResult> {
  const actions: ImageManipulator.Action[] = [];
  if (!sourceWidth || sourceWidth > RECEIPT_MAX_WIDTH) {
    actions.push({ resize: { width: RECEIPT_MAX_WIDTH } });
  }

  const manipulated = await ImageManipulator.manipulateAsync(sourceUri, actions, {
    compress: RECEIPT_JPEG_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  const receiptsDir = getReceiptsDirectory();
  const fileName = buildReceiptFileName();
  const destFile = new File(receiptsDir, fileName);
  const srcFile = new File(manipulated.uri);

  srcFile.copy(destFile);

  let sizeBytes: number | null = null;
  try {
    sizeBytes = typeof destFile.size === 'number' ? destFile.size : null;
  } catch {
    sizeBytes = null;
  }

  // Clean up temporary cache file from ImageManipulator
  try {
    if (srcFile.exists && srcFile.uri !== destFile.uri) {
      srcFile.delete();
    }
  } catch {
    // Ignore cache cleanup errors
  }

  return {
    uri: destFile.uri,
    fileName,
    sizeBytes,
  };
}

export async function pickReceiptFromCamera(): Promise<SavedReceiptResult | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Izin kamera diperlukan untuk memotret foto struk.');
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  return compressAndSaveReceipt(asset.uri, asset.width);
}

export async function pickReceiptFromGallery(): Promise<SavedReceiptResult | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Izin galeri diperlukan untuk memilih foto struk.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  return compressAndSaveReceipt(asset.uri, asset.width);
}

/**
 * Deletes a stored receipt image file from local app storage.
 * Mandatory per AGENTS.md whenever a receipt is replaced or a transaction is deleted.
 */
export function deleteReceiptFile(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore missing/invalid URI during cleanup
  }
}

export function getReceiptDisplayMeta(uri: string): { fileName: string; sizeLabel: string } {
  const parts = uri.split('/');
  const fileName = parts[parts.length - 1] || 'struk.jpg';
  try {
    const file = new File(uri);
    if (file.exists && typeof file.size === 'number' && file.size > 0) {
      const kb = Math.max(1, Math.round(file.size / 1024));
      return { fileName, sizeLabel: `${kb} KB • Terkompresi` };
    }
  } catch {
    // Fall back to static label
  }
  return { fileName, sizeLabel: 'Terkompresi lokal' };
}
