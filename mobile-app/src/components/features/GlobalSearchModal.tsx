import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { useProfile } from '../../contexts/ProfileContext';
import { FeatureButton, FeatureModalProps, FeatureModalShell } from './FeatureModalShell';
import { getCachedMessages, getCachedMilestones } from '../../services/StorageService';
import { syncSupabaseMessages, syncSupabaseMilestones } from '../../services/SupabaseService';
import {
  getMoviesState,
  getSpecialPlacesState,
} from '../../services/CoupleSyncService';
import { getAllFirstTimes } from '../../services/feature/firstTimesService';
import { getGratitudeEntries } from '../../services/feature/gratitudeService';
import {
  GlobalSearchDataset,
  GlobalSearchItem,
  listRecentCoupleMemories,
  runGlobalCoupleSearch,
  SearchResultKind,
} from '../../services/feature/globalSearchService';

const RECENT_SEARCHES_KEY = '@kmrg_recent_global_searches_v1';
const QUICK_SUGGESTIONS = ['Aniversario', 'Viaje', 'Cena', 'Playa', 'Amor'];

const FILTERS: Array<{ key: SearchResultKind | 'all'; label: string }> = [
  { key: 'all', label: 'Todo' },
  { key: 'letter', label: 'Cartas' },
  { key: 'milestone', label: 'Álbum' },
  { key: 'movie', label: 'Cine' },
  { key: 'dream', label: 'Sueños' },
  { key: 'place', label: 'Lugares' },
  { key: 'first_time', label: 'Primeras Veces' },
  { key: 'gratitude', label: 'Gratitud' },
];

const KIND_ICON: Record<SearchResultKind, string> = {
  letter: 'mail-outline',
  milestone: 'images-outline',
  movie: 'film-outline',
  dream: 'sparkles-outline',
  place: 'location-outline',
  first_time: 'ribbon-outline',
  gratitude: 'heart-outline',
};

export const GlobalSearchModal: React.FC<FeatureModalProps> = ({ visible, onClose }) => {
  const { colors, primaryColor } = useTheme();
  const { profile } = useProfile();
  const activeProfile = profile || 'Karla';

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchResultKind | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dataset, setDataset] = useState<GlobalSearchDataset | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedItem, setSelectedItem] = useState<GlobalSearchItem | null>(null);

  const loadDataset = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      let [messages, milestones, moviesState, placesState, firstTimes, gratitude] =
        await Promise.all([
          getCachedMessages().catch(() => []),
          getCachedMilestones().catch(() => []),
          getMoviesState().catch(() => ({ movies: [], bucketList: [], foodOptions: [] })),
          getSpecialPlacesState().catch(() => ({ places: [] })),
          getAllFirstTimes().catch(() => []),
          getGratitudeEntries().catch(() => []),
        ]);

      // Si la caché local estaba vacía, sincronizar desde Supabase para mostrar recuerdos reales
      if (messages.length === 0 || milestones.length === 0) {
        const [syncedMsgs, syncedMs] = await Promise.all([
          messages.length === 0 ? syncSupabaseMessages(activeProfile).catch(() => []) : Promise.resolve(messages),
          milestones.length === 0 ? syncSupabaseMilestones().catch(() => []) : Promise.resolve(milestones),
        ]);
        if (syncedMsgs.length > 0) messages = syncedMsgs;
        if (syncedMs.length > 0) milestones = syncedMs;
      }

      setDataset({
        currentProfile: activeProfile,
        messages,
        milestones,
        movies: moviesState.movies,
        bucketList: moviesState.bucketList,
        places: placesState.places,
        firstTimes,
        gratitudeEntries: gratitude,
      });
    } catch {
      setLoadError('No pudimos cargar tus recuerdos locales. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [activeProfile]);

  useEffect(() => {
    if (!visible) return;
    setSelectedItem(null);
    void loadDataset();
    void AsyncStorage.getItem(RECENT_SEARCHES_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((s): s is string => typeof s === 'string').slice(0, 5));
        }
      })
      .catch(() => undefined);
  }, [visible, loadDataset]);

  const recordSearchTerm = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      void AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const results: GlobalSearchItem[] = useMemo(() => {
    if (!dataset) return [];
    if (query.trim().length < 2) {
      return listRecentCoupleMemories(dataset, filter);
    }
    return runGlobalCoupleSearch(query, dataset, filter);
  }, [query, dataset, filter]);

  return (
    <FeatureModalShell
      visible={visible}
      onClose={onClose}
      title="Buscador de Recuerdos"
      subtitle="Cartas, fotos, películas, lugares, sueños y gratitud"
      icon="search"
    >
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setSelectedItem(null);
          }}
          onSubmitEditing={() => recordSearchTerm(query)}
          returnKeyType="search"
          placeholder="Buscar por palabra, título o fecha..."
          placeholderTextColor={colors.textMuted}
          autoFocus
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              setQuery('');
              setSelectedItem(null);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar por ${f.label}`}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? primaryColor : colors.surfaceAlt,
                  borderColor: active ? primaryColor : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#ffffff' : colors.textSecondary },
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Vista expandida al tocar un resultado (H7: acción útil y real) */}
      {selectedItem ? (
        <View
          style={[
            styles.detailCard,
            { backgroundColor: colors.surface, borderColor: `${primaryColor}55` },
          ]}
        >
          <View style={styles.detailHeader}>
            <View style={[styles.badge, { backgroundColor: `${primaryColor}18` }]}>
              <Text style={[styles.badgeText, { color: primaryColor }]}>
                {selectedItem.badge}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setSelectedItem(null)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Cerrar vista previa"
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {selectedItem.imageUrl ? (
            <Image
              source={{ uri: selectedItem.imageUrl }}
              style={styles.detailImage}
              resizeMode="cover"
            />
          ) : null}
          <Text style={[styles.detailTitle, { color: colors.text }]}>{selectedItem.title}</Text>
          {selectedItem.date ? (
            <Text style={[styles.resultDate, { color: colors.textMuted }]}>
              {selectedItem.date}
            </Text>
          ) : null}
          <Text style={[styles.detailBody, { color: colors.textSecondary }]}>
            {selectedItem.subtitle}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={primaryColor} />
          <Text style={[styles.hintText, { color: colors.textMuted }]}>
            Cargando sus recuerdos...
          </Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerBox}>
          <Ionicons name="alert-circle" size={28} color={colors.danger} />
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>{loadError}</Text>
          <FeatureButton
            label="Reintentar"
            icon="refresh"
            variant="ghost"
            onPress={() => void loadDataset()}
          />
        </View>
      ) : query.trim().length < 2 && results.length === 0 ? (
        <View style={styles.suggestionsWrap}>
          {/* Reconocimiento antes que recuerdo (H6): búsquedas recientes y sugerencias */}
          {recentSearches.length > 0 ? (
            <View style={styles.suggestionGroup}>
              <Text style={[styles.sectionKicker, { color: colors.textMuted }]}>
                BÚSQUEDAS RECIENTES
              </Text>
              <View style={styles.suggestionChips}>
                {recentSearches.map((term) => (
                  <TouchableOpacity
                    key={term}
                    onPress={() => setQuery(term)}
                    accessibilityRole="button"
                    accessibilityLabel={`Buscar ${term}`}
                    style={[
                      styles.suggestionPill,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                    <Text style={[styles.suggestionText, { color: colors.text }]}>{term}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.suggestionGroup}>
            <Text style={[styles.sectionKicker, { color: colors.textMuted }]}>
              IDEAS PARA BUSCAR
            </Text>
            <View style={styles.suggestionChips}>
              {QUICK_SUGGESTIONS.map((term) => (
                <TouchableOpacity
                  key={term}
                  onPress={() => {
                    setQuery(term);
                    recordSearchTerm(term);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Buscar ${term}`}
                  style={[
                    styles.suggestionPill,
                    { backgroundColor: `${primaryColor}12`, borderColor: `${primaryColor}35` },
                  ]}
                >
                  <Ionicons name="sparkles-outline" size={13} color={primaryColor} />
                  <Text style={[styles.suggestionText, { color: primaryColor }]}>{term}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Text style={[styles.privacyNote, { color: colors.textMuted }]}>
            Privacidad garantizada: las cartas futuras selladas nunca aparecen en resultados.
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.centerBox}>
          <Ionicons name="search-outline" size={28} color={colors.textMuted} />
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>
            No encontramos coincidencias para "{query.trim()}".
          </Text>
          {filter !== 'all' ? (
            <FeatureButton
              label="Buscar en todas las categorías"
              variant="ghost"
              onPress={() => setFilter('all')}
            />
          ) : null}
        </View>
      ) : (
        <View style={styles.resultsList}>
          <Text style={[styles.countText, { color: colors.textMuted }]}>
            {query.trim().length < 2
              ? `Recuerdos recientes (${results.length}) · toca para ver`
              : `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'} · toca para ver`}
          </Text>
          {results.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.78}
              onPress={() => {
                recordSearchTerm(query);
                setSelectedItem(item);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${item.badge}: ${item.title}`}
              style={[
                styles.resultCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.resultThumb} />
              ) : (
                <View style={[styles.resultIconBox, { backgroundColor: `${primaryColor}16` }]}>
                  <Ionicons
                    name={KIND_ICON[item.kind] as any}
                    size={18}
                    color={primaryColor}
                  />
                </View>
              )}
              <View style={styles.resultBody}>
                <View style={styles.resultHeader}>
                  <Text
                    style={[styles.resultTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: `${primaryColor}18` }]}>
                    <Text style={[styles.badgeText, { color: primaryColor }]}>
                      {item.badge}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[styles.resultSubtitle, { color: colors.textSecondary }]}
                  numberOfLines={2}
                >
                  {item.subtitle}
                </Text>
                {item.date ? (
                  <Text style={[styles.resultDate, { color: colors.textMuted }]}>
                    {item.date}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </FeatureModalShell>
  );
};

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 14,
    gap: 8,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
  },
  detailTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  detailBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  suggestionsWrap: {
    gap: 16,
    paddingVertical: 12,
  },
  suggestionGroup: {
    gap: 8,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  suggestionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  suggestionText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 10,
  },
  hintText: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  privacyNote: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 8,
  },
  resultsList: {
    gap: 10,
    paddingBottom: 24,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  resultThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  resultIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBody: {
    flex: 1,
    gap: 3,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  resultSubtitle: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  resultDate: {
    fontSize: 11,
    fontWeight: '600',
  },
});
