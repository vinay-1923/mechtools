import * as Location from 'expo-location';

export class LocationPermissionError extends Error {
  constructor() {
    super('Location permission is required for this action. Please enable it in Settings.');
    this.name = 'LocationPermissionError';
  }
}

/** Requests foreground location permission (if not already granted) and returns the current position. */
export async function getCurrentPoint(): Promise<{ lat: number; lng: number }> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new LocationPermissionError();
  }
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}
