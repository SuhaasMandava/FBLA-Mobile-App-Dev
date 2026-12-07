import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { byteLength, checkPhoto, MAX_STORED_PHOTO_BYTES, PHOTO_MAX_EDGE, PickedPhoto } from '../models/TicketPhoto';
import { UserFacingError } from './errors';

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // Enough to keep a QR code sharp while keeping uploads small.
  quality: 0.7,
  base64: true,
  // Ask iOS for a widely readable format (JPEG) rather than the original HEIC.
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

/** Tries from sharpest to smallest until the photo fits in one database document. */
const SHRINK_STEPS: [edge: number, compress: number][] = [
  [PHOTO_MAX_EDGE, 0.6],
  [900, 0.5],
  [700, 0.4],
];

/** Shrink a photo to a JPEG small enough to save with the trip, so everyone on it can see it. */
async function shrink(photo: PickedPhoto): Promise<PickedPhoto> {
  for (const [edge, compress] of SHRINK_STEPS) {
    const image = await ImageManipulator.manipulate(photo.uri, { maxWidth: edge, maxHeight: edge }).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (saved.base64 && byteLength(saved.base64) <= MAX_STORED_PHOTO_BYTES) {
      return { uri: saved.uri, base64: saved.base64, mimeType: 'image/jpeg', extension: 'jpg' };
    }
  }
  throw new UserFacingError('That picture is too detailed to save. A screenshot of the ticket usually works.');
}

/** Null when the person closed the picker without choosing. */
async function read(result: ImagePicker.ImagePickerResult): Promise<PickedPhoto | null> {
  if (result.canceled) return null;
  const checked = checkPhoto(result.assets[0]);
  if (!checked.ok) throw new UserFacingError(checked.error);
  return shrink(checked.photo);
}

export const PhotoPickerService = {
  /** Browsers only offer the file chooser. */
  canTakePhoto: Platform.OS !== 'web',

  /** Pick from the phone's photos. The system picker needs no permission. */
  async choose(): Promise<PickedPhoto | null> {
    try {
      return await read(await ImagePicker.launchImageLibraryAsync(OPTIONS));
    } catch (e) {
      if (e instanceof UserFacingError) throw e;
      console.warn('Opening the photo library failed', e);
      throw new UserFacingError("Couldn't open your photos. Try again.");
    }
  },

  /** Photograph a paper ticket. */
  async take(): Promise<PickedPhoto | null> {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        throw new UserFacingError("TripPal can't use the camera. Allow it in your phone's Settings, or choose a photo instead.");
      }
      return await read(await ImagePicker.launchCameraAsync(OPTIONS));
    } catch (e) {
      if (e instanceof UserFacingError) throw e;
      console.warn('Opening the camera failed', e);
      throw new UserFacingError("Couldn't open the camera. Try choosing a photo instead.");
    }
  },
};
