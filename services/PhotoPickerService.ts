import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { checkPhoto, PickedPhoto } from '../models/TicketPhoto';
import { UserFacingError } from './errors';

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // Enough to keep a QR code sharp while keeping uploads small.
  quality: 0.7,
  base64: true,
  // Ask iOS for a widely readable format (JPEG) rather than the original HEIC.
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

/** Null when the person closed the picker without choosing. */
function read(result: ImagePicker.ImagePickerResult): PickedPhoto | null {
  if (result.canceled) return null;
  const checked = checkPhoto(result.assets[0]);
  if (!checked.ok) throw new UserFacingError(checked.error);
  return checked.photo;
}

export const PhotoPickerService = {
  /** Browsers only offer the file chooser. */
  canTakePhoto: Platform.OS !== 'web',

  /** Pick from the phone's photos. The system picker needs no permission. */
  async choose(): Promise<PickedPhoto | null> {
    try {
      return read(await ImagePicker.launchImageLibraryAsync(OPTIONS));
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
        throw new UserFacingError("TripHub can't use the camera. Allow it in your phone's Settings, or choose a photo instead.");
      }
      return read(await ImagePicker.launchCameraAsync(OPTIONS));
    } catch (e) {
      if (e instanceof UserFacingError) throw e;
      console.warn('Opening the camera failed', e);
      throw new UserFacingError("Couldn't open the camera. Try choosing a photo instead.");
    }
  },
};
