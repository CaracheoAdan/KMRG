import { SpecialPlace } from '../../types';
import { sanitizeInput } from '../../theme/designSystem';
import { DEFAULT_SPECIAL_PLACES } from './syncDefaults';

export interface SpecialPlacesState {
  places: SpecialPlace[];
  deletedIds?: string[];
}

export const DEFAULT_PLACES_STATE: SpecialPlacesState = {
  places: DEFAULT_SPECIAL_PLACES,
};

export function normalizePlacesState(state: SpecialPlacesState): SpecialPlacesState {
  const places = Array.isArray(state?.places)
    ? state.places.map((p) => ({
        ...p,
        title: sanitizeInput(p.title || 'Lugar Especial', 100),
        address: sanitizeInput(p.address || '', 160),
        notes: sanitizeInput(p.notes || '', 300),
      }))
    : DEFAULT_SPECIAL_PLACES;

  return {
    places,
    deletedIds: Array.isArray(state?.deletedIds) ? state.deletedIds : [],
  };
}

export function mergeSpecialPlaces(
  base: SpecialPlacesState,
  incoming: SpecialPlacesState,
): SpecialPlacesState {
  const normBase = normalizePlacesState(base);
  const normIncoming = normalizePlacesState(incoming);

  const placesMap = new Map<string, SpecialPlace>();
  normBase.places.forEach((p) => placesMap.set(p.id, p));
  normIncoming.places.forEach((p) => {
    if (placesMap.has(p.id)) {
      const existing = placesMap.get(p.id)!;
      placesMap.set(p.id, {
        ...existing,
        ...p,
        favorite: existing.favorite || p.favorite,
        imageUri: p.imageUri || existing.imageUri,
      });
    } else {
      placesMap.set(p.id, p);
    }
  });

  const deletedPlaces = new Set([
    ...(normBase.deletedIds || []),
    ...(normIncoming.deletedIds || []),
  ]);
  return {
    places: Array.from(placesMap.values()).filter((p) => !deletedPlaces.has(p.id)),
    deletedIds: Array.from(deletedPlaces).slice(-200),
  };
}
