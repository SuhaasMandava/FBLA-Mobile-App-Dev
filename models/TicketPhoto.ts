/**
 * The rules for a ticket's photo (a boarding pass, a QR code): which files are accepted,
 * how large, and where they are kept. Pure data: no React, no network, no device APIs.
 * Photos are shrunk after picking and saved inside Firestore, whose documents hold at most 1 MiB.
 */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** The longest side of a saved photo, in pixels. Keeps boarding passes and QR codes readable. */
export const PHOTO_MAX_EDGE = 1200;

/** A shrunk photo must fit in one Firestore document (1 MiB) once written as base64 (a third larger). */
export const MAX_STORED_PHOTO_BYTES = 700 * 1024;

/** A photo chosen on this phone and checked, ready to upload. */
export interface PickedPhoto {
  /** Where to preview it from. */
  uri: string;
  base64: string;
  mimeType: string;
  extension: string;
}

/** What saving a ticket should do to its photo. */
export type PhotoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; photo: PickedPhoto };

export function decodeBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** How many bytes a base64 string holds, without decoding it. */
export function byteLength(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/**
 * The picture type, read from the file's first bytes. A picker's reported type can describe
 * the original file rather than the data it hands over, so the data decides.
 */
function sniff(base64: string): { mimeType: string; extension: string } | null {
  let head: string;
  try {
    head = atob(base64.slice(0, 16));
  } catch {
    return null;
  }
  if (head.startsWith('\xff\xd8\xff')) return { mimeType: 'image/jpeg', extension: 'jpg' };
  if (head.startsWith('\x89PNG')) return { mimeType: 'image/png', extension: 'png' };
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return { mimeType: 'image/webp', extension: 'webp' };
  if (head.slice(4, 8) === 'ftyp' && /^(heic|heix|heif|mif1)/.test(head.slice(8, 12))) {
    return { mimeType: 'image/heic', extension: 'heic' };
  }
  return null;
}

/** Check what the photo picker returned: some data, a supported picture, not too large. */
export function checkPhoto(asset: {
  uri: string;
  base64?: string | null;
}): { ok: true; photo: PickedPhoto } | { ok: false; error: string } {
  if (!asset.base64) return { ok: false, error: "Couldn't read that picture. Try another one." };
  const type = sniff(asset.base64);
  if (!type) return { ok: false, error: 'Choose a picture (JPEG, PNG, WebP or HEIC).' };
  if (byteLength(asset.base64) > MAX_PHOTO_BYTES) {
    return { ok: false, error: 'That picture is over 5 MB. A screenshot of the ticket is usually much smaller.' };
  }
  return { ok: true, photo: { uri: asset.uri, base64: asset.base64, ...type } };
}

/** `<trip>/<ticket>/<file>`. The file id (the name without its extension) is the photo's Firestore document id. */
export function photoPath(tripId: string, ticketId: string, fileId: string, extension: string): string {
  return `${tripId}/${ticketId}/${fileId}.${extension}`;
}

/** The Firestore document id of the photo at this path. */
export function photoIdFromPath(path: string): string {
  const file = path.split('/').pop() ?? '';
  const dot = file.lastIndexOf('.');
  return dot > 0 ? file.slice(0, dot) : file;
}
