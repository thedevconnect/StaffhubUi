import { Injectable } from '@angular/core';

export interface AddressSuggestion {
  primaryText: string;
  secondaryText: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
}

@Injectable({
  providedIn: 'root',
})
export class AddressAutocompleteService {
  async search(query: string, signal?: AbortSignal): Promise<AddressSuggestion[]> {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 3) return [];

    // Try Photon first (designed for fast search-as-you-type autocomplete), fallback to Nominatim
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6`;
      const res = await fetch(photonUrl, { signal });
      if (res.ok) {
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const mapped = features
          .map((f: any): AddressSuggestion | null => {
            const coords = f?.geometry?.coordinates;
            const props = f?.properties || {};
            if (!Array.isArray(coords) || coords.length < 2) return null;
            const lon = Number(coords[0]);
            const lat = Number(coords[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

            const parts = [
              props.name,
              props.housenumber && props.street ? `${props.housenumber} ${props.street}` : props.street,
              props.district || props.suburb || props.locality,
              props.city || props.town || props.village,
              props.state,
              props.postcode,
              props.country,
            ].filter((p, idx, arr) => Boolean(p) && arr.indexOf(p) === idx);

            if (parts.length === 0) return null;
            const primaryText = String(parts[0]);
            const secondaryText = parts.slice(1).join(', ');
            const fullAddress = parts.join(', ');
            return { primaryText, secondaryText, fullAddress, latitude: lat, longitude: lon };
          })
          .filter((item: AddressSuggestion | null): item is AddressSuggestion => item !== null);

        if (mapped.length > 0) return mapped;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
    }

    // Fallback to OpenStreetMap Nominatim
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(trimmed)}`;
    const nomRes = await fetch(nomUrl, { signal });
    if (!nomRes.ok) return [];
    const nomData = await nomRes.json();
    if (!Array.isArray(nomData)) return [];

    return nomData
      .map((item: any): AddressSuggestion | null => {
        const lat = parseFloat(item?.lat);
        const lon = parseFloat(item?.lon);
        const displayName = String(item?.display_name || '').trim();
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || !displayName) return null;
        const segments = displayName.split(',').map((s) => s.trim()).filter(Boolean);
        return {
          primaryText: segments[0] || displayName,
          secondaryText: segments.slice(1).join(', '),
          fullAddress: displayName,
          latitude: lat,
          longitude: lon,
        };
      })
      .filter((item: AddressSuggestion | null): item is AddressSuggestion => item !== null);
  }
}
