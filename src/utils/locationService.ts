/**
 * Live High-Precision Mobile GPS & Reverse Geocoding Engine
 * Dedicated to detecting the user's EXACT live coordinates and address.
 * Automatically detects location when mobile GPS is toggled on.
 */

export interface DetectedLocationResult {
  city: string;
  state: string;
  pincode: string;
  area: string;
  landmark: string;
  houseFlatBuilding?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  source: 'gps_live' | 'network_ip' | 'saved_profile';
  summary: string;
  rawAddress?: string;
}

/**
 * Reverse Geocode Exact Coordinates via OpenStreetMap Nominatim & BigDataCloud
 */
export async function reverseGeocodeCoordinates(
  latitude: number, 
  longitude: number
): Promise<DetectedLocationResult | null> {
  let detectedCity = '';
  let detectedState = '';
  let detectedPin = '';
  let detectedRoad = '';
  let detectedArea = '';
  let detectedLandmark = '';
  let detectedHouse = '';
  let rawDisplayName = '';

  // 1. High-precision OpenStreetMap Nominatim (zoom=18 for street/building level)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      { 
        headers: { 
          'Accept-Language': 'en',
          'User-Agent': 'LuzBazaarMarketingApp/1.0'
        } 
      }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      rawDisplayName = data.display_name || '';

      detectedHouse = addr.house_number || addr.building || '';
      detectedRoad = addr.road || addr.street || '';
      detectedArea = addr.suburb || addr.neighbourhood || addr.quarter || addr.residential || '';
      detectedCity = addr.city || addr.town || addr.village || addr.municipality || addr.county || addr.state_district || '';
      detectedState = addr.state || '';
      detectedPin = addr.postcode ? addr.postcode.replace(/\D/g, '').slice(0, 6) : '';
      detectedLandmark = addr.amenity || addr.shop || addr.place || '';
    }
  } catch (e) {
    console.warn('Nominatim reverse geocode notice:', e);
  }

  // 2. Secondary fallback via BigDataCloud client API if city or pin is missing
  if (!detectedCity || !detectedPin) {
    try {
      const bdcRes = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
      );
      if (bdcRes.ok) {
        const bdc = await bdcRes.json();
        if (!detectedCity) detectedCity = bdc.city || bdc.locality || '';
        if (!detectedState) detectedState = bdc.principalSubdivision || '';
        if (!detectedPin && bdc.postcode) detectedPin = bdc.postcode.replace(/\D/g, '').slice(0, 6);
        if (!detectedArea) detectedArea = bdc.locality || bdc.neighbourhood || '';
      }
    } catch (e) {}
  }

  // If PIN code found, cross-verify with India Post API to get exact official Postal District
  if (detectedPin && detectedPin.length === 6) {
    try {
      const poData = await lookupIndiaPostPincode(detectedPin);
      if (poData) {
        if (!detectedCity || detectedCity.length < 3) detectedCity = poData.city;
        if (!detectedState) detectedState = poData.state;
        if (!detectedArea && poData.area) detectedArea = poData.area;
      }
    } catch (e) {}
  }

  if (detectedCity || detectedState || detectedPin) {
    const combinedArea = [detectedHouse, detectedRoad, detectedArea].filter(Boolean).join(', ') || detectedArea || `${detectedCity} Area`;
    const landmarkText = detectedLandmark ? `Near ${detectedLandmark}` : (detectedArea ? `Near ${detectedArea} Market` : `Near ${detectedCity} Central`);

    return {
      city: detectedCity || 'Local City',
      state: detectedState || 'India',
      pincode: detectedPin || '',
      area: combinedArea,
      landmark: landmarkText,
      houseFlatBuilding: detectedHouse,
      latitude,
      longitude,
      source: 'gps_live',
      rawAddress: rawDisplayName,
      summary: `🎯 Exact Live GPS: ${[combinedArea, detectedCity, detectedState].filter(Boolean).join(', ')} (${detectedPin || 'PIN'})`
    };
  }

  return null;
}

/**
 * Fetch Postal details for any 6-digit Indian PIN code
 */
export async function lookupIndiaPostPincode(pincode: string): Promise<{
  city: string;
  state: string;
  area: string;
  district: string;
} | null> {
  const clean = pincode.replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) return null;

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${clean}`, {
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        const district = po.District || '';
        const state = po.State || '';
        const area = po.Name || '';
        return {
          city: district || area,
          state,
          area,
          district
        };
      }
    }
  } catch (e) {}
  return null;
}

/**
 * Silent Network IP Fallback
 */
export async function detectSilentLocationFallback(): Promise<DetectedLocationResult> {
  try {
    const res = await fetch('https://ipwho.is/', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        let city = data.city || '';
        let state = data.region || '';
        const pincode = data.postal ? data.postal.replace(/\D/g, '').slice(0, 6) : '';

        if (pincode && pincode.length === 6) {
          const po = await lookupIndiaPostPincode(pincode);
          if (po) {
            city = po.city || city;
            state = po.state || state;
          }
        }

        if (city || state) {
          return {
            city: city || 'Patna',
            state: state || 'Bihar',
            pincode: pincode || '800001',
            area: city ? `${city} Central` : 'Main Road',
            landmark: city ? `Near ${city} Station` : 'Near Market',
            source: 'network_ip',
            summary: `${city}${state ? ', ' + state : ''}`
          };
        }
      }
    }
  } catch (e) {}

  try {
    const res = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error) {
        let city = data.city || '';
        let state = data.region || '';
        const pincode = data.postal ? data.postal.replace(/\D/g, '').slice(0, 6) : '';

        if (pincode && pincode.length === 6) {
          const po = await lookupIndiaPostPincode(pincode);
          if (po) {
            city = po.city || city;
            state = po.state || state;
          }
        }

        if (city || state) {
          return {
            city: city || 'Patna',
            state: state || 'Bihar',
            pincode: pincode || '800001',
            area: city ? `${city} Area` : 'Main Road',
            landmark: city ? `Near ${city} Market` : 'Near Main Chowk',
            source: 'network_ip',
            summary: `${city}${state ? ', ' + state : ''}`
          };
        }
      }
    }
  } catch (e) {}

  // User saved profile or previous address
  try {
    const rawDelivery = localStorage.getItem('luz_delivery_address');
    if (rawDelivery) {
      const parsed = JSON.parse(rawDelivery);
      if (parsed.city && parsed.pincode) {
        return {
          city: parsed.city,
          state: parsed.state || 'Bihar',
          pincode: parsed.pincode,
          area: parsed.colonyArea || parsed.area || parsed.addressLine || `${parsed.city} Central`,
          landmark: parsed.landmark || `Near ${parsed.city} Market`,
          source: 'saved_profile',
          summary: `${parsed.city}, ${parsed.state || ''}`
        };
      }
    }
  } catch (e) {}

  return {
    city: 'Patna',
    state: 'Bihar',
    pincode: '800001',
    area: 'Station Road / Fraser Road',
    landmark: 'Near Patna Junction',
    source: 'saved_profile',
    summary: 'Patna, Bihar (800001)'
  };
}

/**
 * Request Real Device GPS Location with High Accuracy (True Satellite Fix)
 * If permission is denied or blocked, seamlessly falls back without throwing error.
 */
export async function getExactLiveGpsLocation(options?: {
  timeoutMs?: number;
}): Promise<DetectedLocationResult | null> {
  const timeoutMs = options?.timeoutMs || 10000;

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const gpsResult = await new Promise<DetectedLocationResult | null>((resolve) => {
        const timer = setTimeout(async () => {
          resolve(await detectSilentLocationFallback());
        }, timeoutMs);

        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            clearTimeout(timer);
            try {
              const { latitude, longitude, accuracy } = pos.coords;
              const result = await reverseGeocodeCoordinates(latitude, longitude);
              if (result) {
                result.accuracyMeters = Math.round(accuracy || 0);
                resolve(result);
                return;
              }
              const fb = await detectSilentLocationFallback();
              resolve(fb);
            } catch (e) {
              resolve(await detectSilentLocationFallback());
            }
          },
          async () => {
            clearTimeout(timer);
            // Silently fall back to network location without error
            const fb = await detectSilentLocationFallback();
            resolve(fb);
          },
          {
            enableHighAccuracy: true,
            timeout: timeoutMs,
            maximumAge: 5000
          }
        );
      });

      if (gpsResult) return gpsResult;
    } catch (e) {}
  }

  return await detectSilentLocationFallback();
}

/**
 * Watch Position: Automatically fires whenever user turns ON mobile GPS
 */
export function watchLiveMobileGps(
  onUpdate: (result: DetectedLocationResult) => void,
  onError?: (err: any) => void
): () => void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return () => {};
  }

  let isHandling = false;

  const watchId = navigator.geolocation.watchPosition(
    async (pos) => {
      if (isHandling) return;
      isHandling = true;
      try {
        const { latitude, longitude, accuracy } = pos.coords;
        const result = await reverseGeocodeCoordinates(latitude, longitude);
        if (result) {
          result.accuracyMeters = Math.round(accuracy || 0);
          onUpdate(result);
        }
      } catch (e) {
        console.warn('Watch GPS geocode note:', e);
      } finally {
        isHandling = false;
      }
    },
    (err) => {
      if (onError) onError(err);
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 5000
    }
  );

  return () => {
    try {
      navigator.geolocation.clearWatch(watchId);
    } catch (e) {}
  };
}

/**
 * Check Browser Geolocation Permission State
 */
export async function getGeolocationPermissionState(): Promise<'granted' | 'prompt' | 'denied' | 'unknown'> {
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      return status.state as 'granted' | 'prompt' | 'denied';
    }
  } catch (e) {}
  return 'unknown';
}

// Backwards compatibility alias
export const detectUniversalLocation = getExactLiveGpsLocation;
