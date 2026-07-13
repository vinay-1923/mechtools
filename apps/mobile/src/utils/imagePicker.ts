import * as ImagePicker from 'expo-image-picker';

export interface PickedFile {
  uri: string;
  fileName: string;
  mimeType: string;
}

function toPickedFile(asset: ImagePicker.ImagePickerAsset, fallbackName: string): PickedFile {
  const uriParts = asset.uri.split('.');
  const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1] : 'jpg';
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? `${fallbackName}.${ext}`,
    mimeType: asset.mimeType ?? `image/${ext === 'jpg' ? 'jpeg' : ext}`,
  };
}

/** Opens the photo library and returns the picked image, or null if cancelled. */
export async function pickImageFromLibrary(fallbackName = 'photo'): Promise<PickedFile | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Photo library permission is required to attach a photo.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return toPickedFile(result.assets[0], fallbackName);
}

/** Opens the camera and returns the captured image, or null if cancelled. */
export async function captureImageFromCamera(fallbackName = 'photo'): Promise<PickedFile | null> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Camera permission is required to take a photo.');
  }
  const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
  if (result.canceled || result.assets.length === 0) return null;
  return toPickedFile(result.assets[0], fallbackName);
}
