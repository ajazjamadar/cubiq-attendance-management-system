import type { GpsReading } from './geo';

// Always request a new reading. The map preview is never proof of attendance.
export function getCurrentGpsReading(): Promise<GpsReading> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is unavailable. Open the secure site on a GPS-enabled device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => resolve({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        timestamp,
      }),
      error => reject(new Error(error.code === 1
        ? 'Allow precise location access in your browser settings and try again.'
        : 'Unable to get your location. Turn on GPS, move outdoors and try again.')),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  });
}

// The server determines whether this edit touches a live shift before writing.
// Historical payroll corrections do not need to request the device's position.
export async function saveWithLocation<T extends { success: boolean }>(
  save: (position?: GpsReading) => Promise<T>
) {
  try {
    const result = await save();
    if ('needsLocation' in result && result.needsLocation) return await save(await getCurrentGpsReading());
    return result;
  } catch (error) {
    return { success: false as const, error: error instanceof Error ? error.message : 'Unable to save attendance.' };
  }
}
