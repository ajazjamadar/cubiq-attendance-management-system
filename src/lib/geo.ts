import type { CheckInValidationResult, SiteLocation } from '@/types';

export const MAX_GEOFENCE_METERS = 100;
const MAX_READING_AGE_MS = 60_000;

export interface GpsReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

export function effectiveRadius(radius: number): number {
  return Number.isFinite(radius) && radius > 0 ? Math.min(radius, MAX_GEOFENCE_METERS) : 0;
}

function validPoint(lat: number, lng: number) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180;
}

/**
 * Calculates the great-circle distance between two points on the Earth's surface
 * using the Haversine formula.
 *
 * @param lat1 Latitude of point 1 in degrees
 * @param lon1 Longitude of point 1 in degrees
 * @param lat2 Latitude of point 2 in degrees
 * @param lon2 Longitude of point 2 in degrees
 * @returns Distance in meters
 */
export function calculateDistanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's mean radius in meters
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const lat1Rad = toRadians(lat1);
  const lat2Rad = toRadians(lat2);

  const haversine =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1Rad) * Math.cos(lat2Rad);

  const a = Math.min(1, Math.max(0, haversine));
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Validates if a user's current GPS position is within the allowed radius of a site location.
 */
export function validateGeofence(
  userLat: number,
  userLon: number,
  siteLat: number,
  siteLon: number,
  allowedRadiusMeters: number
): CheckInValidationResult {
  const radius = effectiveRadius(allowedRadiusMeters);
  if (!radius || !validPoint(siteLat, siteLon) || !validPoint(userLat, userLon)) {
    return {
      isValid: false, distanceMeters: NaN, allowedRadiusMeters: radius,
      message: !radius || !validPoint(siteLat, siteLon)
        ? 'Ask an administrator to check the work site coordinates and radius.'
        : 'Location unavailable. Allow precise location access and try again.',
    };
  }
  const measured = calculateDistanceInMeters(userLat, userLon, siteLat, siteLon);
  // Allow only floating-point error from subtracting coordinates at the exact boundary.
  const distanceMeters = Math.abs(measured - radius) < 1e-8 ? radius : measured;
  const isValid = distanceMeters <= radius;
  return {
    isValid, distanceMeters, allowedRadiusMeters: radius,
    message: isValid
      ? `Inside the work site boundary (${formatDistance(distanceMeters)}).`
      : `Outside the work site boundary. Your location is ${formatDistance(distanceMeters)} from the site centre. Move within ${radius} m and retry.`,
  };
}

export function validateAttendancePosition(
  reading: GpsReading | undefined,
  site: Pick<SiteLocation, 'latitude' | 'longitude' | 'radius'>,
  now = Date.now()
): CheckInValidationResult {
  const result = validateGeofence(
    reading?.latitude ?? NaN, reading?.longitude ?? NaN, site.latitude, site.longitude, site.radius
  );
  if (!result.isValid || !reading) return result;
  if (!Number.isFinite(reading.timestamp) || Math.abs(now - reading.timestamp) > MAX_READING_AGE_MS) {
    return { ...result, isValid: false, message: 'A fresh location is required. Check your device clock and try again.' };
  }
  if (!Number.isFinite(reading.accuracy) || reading.accuracy <= 0 || reading.accuracy > result.allowedRadiusMeters) {
    return { ...result, isValid: false, message: 'GPS accuracy is too low. Enable precise location, move outdoors and try again.' };
  }
  return result;
}

/**
 * Formats distance nicely (e.g. "85 m" or "1.2 km")
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.ceil(meters * 10) / 10} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Formats coordinates for display
 */
export function formatCoordinates(lat: number, lon: number): string {
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}
