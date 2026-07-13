import type { ExpoConfig } from 'expo/config';

// EXPO_PUBLIC_* env vars are automatically inlined by Expo's bundler, but we
// also mirror the value into `extra` so it is reachable via expo-constants
// even in contexts where the EXPO_PUBLIC_ inlining doesn't apply (e.g. some
// native builds). Default is localhost, which works for the iOS simulator
// and web. Physical devices / Android emulators need the host machine's LAN
// IP — see README.md.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const config: ExpoConfig = {
  name: 'MECHTOOLS Field Sales',
  slug: 'mechtools-mobile',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: 'mechtools',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.mechforce.mechtools',
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'MECHTOOLS uses your location to track duty hours and record customer visit check-ins.',
      NSCameraUsageDescription: 'MECHTOOLS uses the camera to attach visit and document photos.',
      NSPhotoLibraryUsageDescription:
        'MECHTOOLS lets you attach photos from your library to visits and documents.',
    },
  },
  android: {
    package: 'com.mechforce.mechtools',
    adaptiveIcon: {
      backgroundColor: '#0F172A',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA'],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'MECHTOOLS uses your location to track duty hours and record customer visit check-ins.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'MECHTOOLS lets you attach photos from your library.',
        cameraPermission: 'MECHTOOLS uses the camera to attach visit and document photos.',
      },
    ],
  ],
  extra: {
    apiUrl,
  },
};

export default config;
