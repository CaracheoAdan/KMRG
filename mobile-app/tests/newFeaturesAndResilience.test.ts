import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  decryptBackupEnvelope,
  encryptBackupString,
  isEncryptedBackupEnvelope,
} from '../src/services/feature/backupCrypto';
import {
  formatCoupleInviteCode,
  isSupabaseAuthEnabled,
  isValidAuthCallbackUrl,
  resolveCoupleRole,
} from '../src/services/SupabaseAuthService';
import {
  detectSongProvider,
  isValidSongUrl,
} from '../src/services/feature/songPreviewService';
import { KeyedAsyncMutex } from '../src/utils/asyncMutex';
import {
  enqueueSyncMutation,
  flushSyncOutbox,
  getSyncOutbox,
  removeSyncMutation,
  subscribeSyncOutbox,
} from '../src/services/SyncOutboxService';
import {
  buildOnThisDayMemories,
  getOnThisDayLabel,
} from '../src/services/feature/onThisDayService';
import { runGlobalCoupleSearch } from '../src/services/feature/globalSearchService';
import {
  castMovieMatchVote,
  createEmptyMovieMatchSession,
  getMatchedMovies,
  getUnvotedPendingMovies,
  isInstantMovieMatch,
  mergeMovieMatchSessions,
  undoMovieMatchVote,
} from '../src/services/feature/movieMatchLogic';
import { computePochitoProgression } from '../src/services/feature/pochitoProgression';
import {
  getDreamVisual,
  getMovieNumericAvg,
  optimizePosterUrl,
} from '../src/services/movieCatalogService';
import {
  computeHasMyTurnInGames,
  computeHasUnreadTodayLetter,
} from '../src/services/feature/tabIndicatorsLogic';
import {
  DEFAULT_GAMES_STATE,
  DEFAULT_MOVIES_STATE,
  mergeMoviesStates,
} from '../src/services/CoupleSyncService';
import type { MovieItem } from '../src/types';

describe('Nuevas funcionalidades, seguridad y resiliencia offline', () => {
  beforeEach(() => {
    global.__kmrgTestEnv.reset();
  });

  it('Respaldos cifrados: cifra y descifra JSON con acentos y emojis, y rechaza contraseña incorrecta o alteración', () => {
    const sample = JSON.stringify({
      app: 'KMRG',
      note: '¡Te amo muchísimo! 💖✨ Canción en París',
      items: [1, 2, 3],
    });

    const envelope = encryptBackupString(sample, 'clave-secreta-2026', 1500);
    assert.equal(isEncryptedBackupEnvelope(envelope), true);
    assert.equal(envelope.format, 'KMRG_ENC_V1');

    const restored = decryptBackupEnvelope(envelope, 'clave-secreta-2026');
    assert.equal(restored, sample);

    let wrongPassFailed = false;
    try {
      decryptBackupEnvelope(envelope, 'otra-clave');
    } catch (err: any) {
      wrongPassFailed = /Contraseña incorrecta/.test(String(err?.message || ''));
    }
    assert.equal(wrongPassFailed, true);

    const tampered = { ...envelope, mac: '0'.repeat(64) };
    let tamperedFailed = false;
    try {
      decryptBackupEnvelope(tampered, 'clave-secreta-2026');
    } catch (err: any) {
      tamperedFailed = /Contraseña incorrecta/.test(String(err?.message || ''));
    }
    assert.equal(tamperedFailed, true);
  });

  it('Outbox offline: deduplica por stateKey, incrementa revisión y drena correctamente al reconectar', async () => {
    const first = await enqueueSyncMutation('sync_home_state', 'Karla', { streakCount: 4 });
    assert.equal(first.revision, 1);

    const second = await enqueueSyncMutation('sync_home_state', 'Karla', { streakCount: 5 });
    assert.equal(second.revision, 2);

    await enqueueSyncMutation('sync_movies_state', 'Javier', { movies: [] });

    let queue = await getSyncOutbox();
    assert.equal(queue.length, 2);

    // Simular fallo parcial: solo sync_home_state pasa
    const partial = await flushSyncOutbox(async (item) => item.stateKey === 'sync_home_state');
    assert.equal(partial.flushed, 1);
    assert.equal(partial.remaining, 1);

    queue = await getSyncOutbox();
    assert.equal(queue.length, 1);
    assert.equal(queue[0].stateKey, 'sync_movies_state');
    assert.equal(queue[0].attempts, 1);

    await removeSyncMutation('sync_movies_state');
    assert.equal((await getSyncOutbox()).length, 0);
  });

  it('Un día como hoy: detecta hace 1 mes, 6 meses y 1 año y nunca filtra cartas futuras selladas', () => {
    assert.equal(getOnThisDayLabel('2025-11-23', '2026-11-23'), 'Hace 1 año');
    assert.equal(getOnThisDayLabel('2026-05-23', '2026-11-23'), 'Hace 6 meses');
    assert.equal(getOnThisDayLabel('2026-10-23', '2026-11-23'), 'Hace 1 mes');
    assert.equal(getOnThisDayLabel('2026-11-23', '2026-11-23'), null);
    assert.equal(getOnThisDayLabel('2027-11-23', '2026-11-23'), null);

    const memories = buildOnThisDayMemories({
      todayDate: '2026-11-23',
      currentProfile: 'Karla',
      messages: [
        {
          id: 'm1',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'Feliz aniversario mi amor',
          scheduled_date: '2025-11-23',
          theme_color: '#e63946',
          is_read: true,
          created_at: '2025-11-23T08:00:00Z',
        },
        {
          id: 'm_future',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'SECRETO DEL FUTURO',
          scheduled_date: '2027-11-23',
          theme_color: '#e63946',
          is_read: false,
          created_at: '2026-11-23T08:00:00Z',
        },
      ],
      milestones: [
        {
          id: 'ms1',
          author: 'Karla',
          title: 'Viaje a la playa',
          date: '2026-05-23',
          image_url: 'https://example.com/playa.jpg',
          created_at: '2026-05-23T10:00:00Z',
        },
      ],
    });

    assert.equal(memories.length, 2);
    assert.equal(memories[0].label, 'Hace 1 año');
    assert.equal(memories[1].label, 'Hace 6 meses');
    assert.equal(memories.some((m) => m.snippet.includes('SECRETO')), false);
  });

  it('Buscador global: encuentra por acentos/mayúsculas en múltiples fuentes y protege cartas futuras', () => {
    const results = runGlobalCoupleSearch('paris', {
      currentProfile: 'Karla',
      todayDate: '2026-11-23',
      messages: [
        {
          id: 'msg-past',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'Algún día iremos a París juntos',
          scheduled_date: '2026-10-01',
          theme_color: '#e63946',
          is_read: true,
          created_at: '2026-10-01T10:00:00Z',
        },
        {
          id: 'msg-future',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'Sorpresa de boletos a París',
          scheduled_date: '2026-12-25',
          theme_color: '#e63946',
          is_read: false,
          created_at: '2026-11-20T10:00:00Z',
        },
      ],
      bucketList: [
        {
          id: 'b1',
          title: 'Cenar frente a la torre en París',
          completed: false,
          addedBy: 'Karla',
        },
      ],
    });

    assert.equal(results.length, 2);
    assert.equal(results.some((r) => r.id === 'letter:msg-past'), true);
    assert.equal(results.some((r) => r.id === 'dream:b1'), true);
    assert.equal(results.some((r) => r.id === 'letter:msg-future'), false);
  });

  it('Match de Películas: detecta match instantáneo y fusiona votos concurrentes sin perder datos', () => {
    const movies: MovieItem[] = [
      { id: 'mov-1', title: 'About Time', genre: 'Romance', addedBy: 'Karla', watched: false },
      { id: 'mov-2', title: 'Interstellar', genre: 'Sci-Fi', addedBy: 'Javier', watched: false },
      { id: 'mov-3', title: 'La La Land', genre: 'Musical', addedBy: 'Karla', watched: true },
    ];

    const s0 = createEmptyMovieMatchSession();
    const sKarla = castMovieMatchVote(s0, 'Karla', 'mov-1', 'yes');
    const sJavier = castMovieMatchVote(s0, 'Javier', 'mov-1', 'yes');

    assert.equal(isInstantMovieMatch(sKarla, 'Javier', 'mov-1', 'yes'), true);
    assert.equal(isInstantMovieMatch(sKarla, 'Javier', 'mov-2', 'yes'), false);

    const mergedSession = mergeMovieMatchSessions(sKarla, sJavier)!;
    const matches = getMatchedMovies(movies, mergedSession);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].id, 'mov-1');

    const unvotedKarla = getUnvotedPendingMovies(movies, mergedSession, 'Karla');
    assert.deepEqual(
      unvotedKarla.map((m) => m.id),
      ['mov-2'],
    );

    const mergedMoviesState = mergeMoviesStates(
      { ...DEFAULT_MOVIES_STATE, movies, movieMatchSession: sKarla },
      { ...DEFAULT_MOVIES_STATE, movies, movieMatchSession: sJavier },
    );
    assert.equal(mergedMoviesState.movieMatchSession?.votesKarla['mov-1'], 'yes');
    assert.equal(mergedMoviesState.movieMatchSession?.votesJavier['mov-1'], 'yes');

    // Control y libertad (H3): deshacer voto elimina solo el voto del usuario activo
    const afterUndo = undoMovieMatchVote(mergedSession, 'Karla', 'mov-1');
    assert.equal(afterUndo.votesKarla['mov-1'], undefined);
    assert.equal(afterUndo.votesJavier['mov-1'], 'yes');
  });

  it('Visibilidad del estado (H1): subscribeSyncOutbox notifica cambios al encolar y limpiar', async () => {
    const observedCounts: number[] = [];
    const unsubscribe = subscribeSyncOutbox((c) => observedCounts.push(c));
    await enqueueSyncMutation('sync_home_state', 'Karla', { streakCount: 9 });
    await removeSyncMutation('sync_home_state');
    unsubscribe();

    assert.equal(observedCounts.includes(1), true);
    assert.equal(observedCounts[observedCounts.length - 1], 0);
  });

  it('Progresión de Pochito: calcula nivel, título y desbloquea logros con recompensas', () => {
    const summary = computePochitoProgression({
      daysTogether: 400,
      streakCount: 10,
      heartsFedTotal: 60,
      totalGamePoints: 25,
      watchedMoviesCount: 12,
      answeredQuestionsCount: 20,
    });

    assert.ok(summary.level >= 10);
    assert.equal(summary.unlockedAchievementsCount, 6);
    assert.equal(summary.recommendedAccessories.includes('crown'), true);
    assert.equal(summary.recommendedAccessories.includes('halo'), true);
  });

  it('Catálogo de Cine modular: optimiza URLs de pósters y clasifica sueños correctamente', () => {
    assert.equal(
      optimizePosterUrl('https://image.tmdb.org/t/p/original/abc123.jpg'),
      'https://image.tmdb.org/t/p/w185/abc123.jpg',
    );
    assert.equal(
      optimizePosterUrl('https://m.media-amazon.com/images/M/MV5B._V1_FMjpg_UX1000_.jpg'),
      'https://m.media-amazon.com/images/M/MV5B._V1_QL75_UX180_.jpg',
    );
    assert.equal(
      optimizePosterUrl('https://is1-ssl.mzstatic.com/image/thumb/Video211/v4/poster/100x100bb.jpg'),
      'https://is1-ssl.mzstatic.com/image/thumb/Video211/v4/poster/300x450bb.jpg',
    );
    assert.equal(getDreamVisual('Viaje a Japón juntos').label, 'Viaje');
    assert.equal(getDreamVisual('Cenar sushi en la terraza').label, 'Antojo');
    assert.equal(
      getMovieNumericAvg({
        id: 'm1',
        title: 'Test',
        genre: 'Drama',
        addedBy: 'Karla',
        watched: true,
        ratingKarla: 5,
        ratingJavier: 4,
      }),
      4.5,
    );
  });

  it('Indicadores UX de barra inferior: detecta turno activo en juegos y carta del día sin leer', () => {
    assert.equal(computeHasMyTurnInGames(DEFAULT_GAMES_STATE, 'Karla'), false);

    const activeTtt = {
      ...DEFAULT_GAMES_STATE,
      ticTacToe: {
        ...DEFAULT_GAMES_STATE.ticTacToe,
        board: ['Javier', null, null, null, null, null, null, null, null] as Array<'Javier' | 'Karla' | null>,
        turn: 'Karla' as const,
        winner: null,
      },
    };
    assert.equal(computeHasMyTurnInGames(activeTtt, 'Karla'), true);
    assert.equal(computeHasMyTurnInGames(activeTtt, 'Javier'), false);

    assert.equal(
      computeHasUnreadTodayLetter(
        {
          id: 'l1',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'Hola amor',
          scheduled_date: '2026-11-23',
          theme_color: '#e63946',
          is_read: false,
          created_at: '2026-11-23T08:00:00Z',
        },
        'Karla',
        '2026-11-23',
      ),
      true,
    );
    assert.equal(
      computeHasUnreadTodayLetter(
        {
          id: 'l2',
          sender: 'Javier',
          recipient: 'Karla',
          content: 'Futuro',
          scheduled_date: '2026-12-25',
          theme_color: '#e63946',
          is_read: false,
          created_at: '2026-11-23T08:00:00Z',
        },
        'Karla',
        '2026-11-23',
      ),
      false,
    );
  });

  it('Outbox concurrente: evita envíos duplicados y conserva mutaciones encoladas durante el flush', async () => {
    await enqueueSyncMutation('sync_home_state', 'Javier', { streakCount: 1 });
    let dispatchCount = 0;

    const p1 = flushSyncOutbox(async () => {
      dispatchCount += 1;
      // Mientras se envía la rev 1, llega una mutación nueva (rev 2)
      await enqueueSyncMutation('sync_home_state', 'Javier', { streakCount: 2 });
      return true;
    });
    const p2 = flushSyncOutbox(async () => {
      dispatchCount += 1;
      return true;
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(dispatchCount, 1);
    assert.equal(r1.flushed, 1);
    assert.equal(r2.flushed, 1);

    // La rev 2 que entró durante el flush debe seguir en la cola y no haberse perdido
    const remaining = await getSyncOutbox();
    assert.equal(remaining.length, 1);
    assert.equal((remaining[0].payload as any).streakCount, 2);

    // Limpiar la cola para dejar el entorno limpio
    await removeSyncMutation('sync_home_state');
  });

  it('Autenticación por correo y código de pareja: normaliza códigos KMRG-XXXX y habilita Auth por defecto', () => {
    assert.equal(formatCoupleInviteCode('4829'), 'KMRG-4829');
    assert.equal(formatCoupleInviteCode('kmrg4829'), 'KMRG-4829');
    assert.equal(formatCoupleInviteCode('  kmrg-9012  '), 'KMRG-9012');
    assert.equal(formatCoupleInviteCode(''), '');

    // Resolución de rol preservando datos existentes y permitiendo cualquier nombre de usuario
    assert.equal(
      resolveCoupleRole({
        userId: 'u-2',
        email: 'ana@correo.com',
        displayName: 'Ana',
        link: {
          id: 'link-1',
          invite_code: 'KMRG-1234',
          javier_user_id: 'u-1',
          javier_email: 'carlos@correo.com',
          karla_user_id: 'u-2',
          karla_email: 'ana@correo.com',
          status: 'connected',
          paired_at: '2026-12-09T00:00:00Z',
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
      }),
      'Karla',
    );
    assert.equal(resolveCoupleRole({ displayName: 'Karlita' }), 'Karla');
    assert.equal(resolveCoupleRole({ displayName: 'Javier' }), 'Javier');

    const prev = process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH;
    try {
      delete process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH;
      assert.equal(isSupabaseAuthEnabled(), true);
      process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH = 'false';
      assert.equal(isSupabaseAuthEnabled(), false);
      process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH = 'true';
      assert.equal(isSupabaseAuthEnabled(), true);
    } finally {
      if (prev === undefined) {
        delete process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH;
      } else {
        process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH = prev;
      }
    }
    // Validación estricta de callback PKCE y códigos largos de alta entropía
    assert.equal(formatCoupleInviteCode('kmrgab12cd34'), 'KMRG-AB12CD34');
    assert.equal(isValidAuthCallbackUrl('kmrg://auth-callback?code=abc123'), true);
    assert.equal(isValidAuthCallbackUrl('https://evil.example/auth-callback?code=abc123'), false);
    assert.equal(isValidAuthCallbackUrl('javascript:alert(1)//auth-callback'), false);
  });

  it('Seguridad de URLs de canciones y KeyedAsyncMutex contra condiciones de carrera', async () => {
    // Hostname estricto HTTPS (evita spoofing por query string o http://)
    assert.equal(isValidSongUrl('https://open.spotify.com/track/123'), true);
    assert.equal(isValidSongUrl('http://open.spotify.com/track/123'), false);
    assert.equal(isValidSongUrl('javascript:alert(1)'), false);
    assert.equal(detectSongProvider('https://open.spotify.com/track/123'), 'spotify');
    assert.equal(detectSongProvider('https://evil.example/phish?ref=spotify.com'), 'other');
    assert.equal(detectSongProvider('https://youtu.be/dQw4w9WgXcQ'), 'youtube');

    // Mutex serializa mutaciones concurrentes sobre la misma clave sin perder actualizaciones
    const mutex = new KeyedAsyncMutex();
    let counter = 0;
    await Promise.all(
      Array.from({ length: 10 }, () =>
        mutex.run('same-key', async () => {
          const snapshot = counter;
          await new Promise((r) => setTimeout(r, 2));
          counter = snapshot + 1;
        }),
      ),
    );
    assert.equal(counter, 10);
  });
});
