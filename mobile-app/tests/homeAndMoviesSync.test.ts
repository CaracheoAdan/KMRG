import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_HOME_STATE,
  DEFAULT_MOVIES_STATE,
  DEFAULT_PLACES_STATE,
  mergeHomeStates,
  mergeMoviesStates,
  mergeSpecialPlaces,
  saveHomeState,
  getHomeState,
  saveMoviesState,
  getMoviesState,
} from '../src/services/CoupleSyncService';

describe('Sincronización de Hoy, Películas, Mascota y Lugares', () => {
  beforeEach(() => {
    global.__kmrgTestEnv.reset();
  });

  it('Home: preserva estados de ánimo, razones, notas rápidas y accesorio Taparrabos de mascota', async () => {
    const base = {
      ...DEFAULT_HOME_STATE,
      couplePet: {
        ...DEFAULT_HOME_STATE.couplePet!,
        name: 'Panzón',
        heartsFedTotal: 15,
        accessory: 'loincloth' as const,
      },
      moods: {
        ...DEFAULT_HOME_STATE.moods,
        Karla: { feeling: 'enamorado', emoji: '🥰', status: 'Te extraño', updatedAt: '2026-11-17T10:00:00.000Z' },
        Javier: { feeling: 'feliz', emoji: '😊', status: 'Pensando en ti', updatedAt: '2026-11-17T09:00:00.000Z' },
      },
      loveReasons: [
        { id: 'lr_1', author: 'Karla' as const, text: 'Tu sonrisa' },
      ],
      quickNotes: [
        { id: 'qn_1', sender: 'Karla' as const, text: 'Hola amor', createdAt: '2026-11-17T10:00:00.000Z' },
      ],
    };

    const incoming = {
      ...DEFAULT_HOME_STATE,
      couplePet: {
        ...DEFAULT_HOME_STATE.couplePet!,
        name: 'Panzón',
        heartsFedTotal: 18,
        accessory: 'loincloth' as const,
      },
      moods: {
        ...DEFAULT_HOME_STATE.moods,
        Karla: { feeling: 'tranquilo', emoji: '😌', status: 'Viejo', updatedAt: '2026-11-17T08:00:00.000Z' },
        Javier: { feeling: 'emocionado', emoji: '🤩', status: 'Listo para verte', updatedAt: '2026-11-17T11:00:00.000Z' },
      },
      loveReasons: [
        { id: 'lr_2', author: 'Javier' as const, text: 'Tu abrazo' },
      ],
      quickNotes: [
        { id: 'qn_2', sender: 'Javier' as const, text: 'Te amo', createdAt: '2026-11-17T11:00:00.000Z' },
      ],
    };

    const merged = mergeHomeStates(base, incoming);
    assert.equal(merged.moods.Karla.feeling, 'enamorado');
    assert.equal(merged.moods.Javier.feeling, 'emocionado');
    assert.equal(merged.couplePet?.accessory, 'loincloth');
    assert.equal(merged.couplePet?.heartsFedTotal, 18);
    assert.equal(merged.loveReasons.length, 2);
    assert.equal(merged.quickNotes?.length, 2);

    await saveHomeState('Javier', merged);
    const loaded = await getHomeState();
    assert.equal(loaded.couplePet?.accessory, 'loincloth');
    assert.equal(loaded.loveReasons.length, 2);
  });

  it('Películas y Sueños: respeta elementos eliminados (deletedIds)', async () => {
    const initial = {
      ...DEFAULT_MOVIES_STATE,
      movies: [
        {
          id: 'mov_1',
          title: 'Interestelar',
          genre: 'Ciencia Ficción',
          watched: true,
          addedBy: 'Javier' as const,
        },
        {
          id: 'mov_2',
          title: 'Up',
          genre: 'Animación',
          watched: false,
          addedBy: 'Karla' as const,
        },
      ],
    };

    await saveMoviesState('Karla', initial);

    const afterDelete = {
      ...initial,
      movies: [initial.movies[0]],
    };
    await saveMoviesState('Karla', afterDelete);

    const mergedWithStale = mergeMoviesStates(
      { ...afterDelete, deletedIds: ['mov_2'] },
      initial
    );
    assert.equal(mergedWithStale.movies.length, 1);
    assert.equal(mergedWithStale.movies[0].id, 'mov_1');

    const loaded = await getMoviesState();
    assert.equal(loaded.movies.length, 1);
    assert.equal(loaded.movies[0].id, 'mov_1');
  });

  it('Lugares especiales: preserva favoritos y evita que revivan lugares borrados', () => {
    const placeA = {
      ...DEFAULT_PLACES_STATE.places[0],
      id: 'pl_1',
      title: 'Café bonito',
      favorite: false,
    };
    const placeB = {
      ...DEFAULT_PLACES_STATE.places[0],
      id: 'pl_2',
      title: 'Parque',
      favorite: false,
    };

    const merged = mergeSpecialPlaces(
      { places: [placeA], deletedIds: ['pl_2'] },
      { places: [{ ...placeA, favorite: true }, placeB], deletedIds: [] }
    );
    assert.equal(merged.places.length, 1);
    assert.equal(merged.places[0].favorite, true);
  });
});
