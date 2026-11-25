import React, { useEffect } from 'react';
import { BackHandler, View, StyleSheet } from 'react-native';
import { useProfile } from '../../contexts/ProfileContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useCoupleFeatures } from '../../contexts/CoupleFeaturesContext';
import type { UserProfile } from '../../types';

import { FeatureModalShell } from './FeatureModalShell';
import { DailyQuestionModal } from './DailyQuestionModal';
import { QuizModal } from './QuizModal';
import { GratitudeModal } from './GratitudeModal';
import { CoupleEventsModal } from './CoupleEventsModal';
import { ImportantDatesModal } from './ImportantDatesModal';
import { SavingsModal } from './SavingsModal';
import { SecuritySettingsModal } from './SecuritySettingsModal';
import { BackupModal } from './BackupModal';
import { CouponsModal } from './CouponsModal';
import { DateRouletteModal } from './DateRouletteModal';
import { FirstTimesModal } from './FirstTimesModal';
import { NapkinDoodleModal } from './NapkinDoodleModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { PochitoAchievementsModal } from './PochitoAchievementsModal';
import { HelpGuideModal } from './HelpGuideModal';
import { TodaySongWidget } from '../TodaySongWidget';
import { CoupleSidebarDrawer } from './CoupleSidebarDrawer';

/**
 * Host dedicado de overlays globales (Drawer + pila de features).
 * Desacopla el renderizado de los 16 modales respecto a `CoupleFeaturesContext`.
 */
export const FeatureModalHost: React.FC = () => {
  const { profile } = useProfile();
  const { primaryColor } = useTheme();
  const {
    activeFeature,
    goBackFeature,
    homeState,
    saveSong,
    isSidebarOpen,
    closeSidebar,
  } = useCoupleFeatures();

  const activeProfile: UserProfile = profile || 'Karla';

  // Soporte nativo de botón físico "Atrás" en Android para la pila de features y el Drawer
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeFeature) {
        goBackFeature();
        return true;
      }
      if (isSidebarOpen) {
        closeSidebar();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeFeature, goBackFeature, isSidebarOpen, closeSidebar]);

  return (
    <>
      <CoupleSidebarDrawer />

      {activeFeature === 'daily_question' && (
        <DailyQuestionModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'coupons' && (
        <CouponsModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'date_roulette' && (
        <DateRouletteModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'napkin_doodle' && (
        <NapkinDoodleModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'first_times' && (
        <FirstTimesModal visible onClose={goBackFeature} />
      )}

      {activeFeature === 'today_song' && (
        <FeatureModalShell
          visible
          onClose={goBackFeature}
          title="Canción del Día"
          subtitle="Nuestra melodía especial y dedicatoria"
          icon="musical-notes"
        >
          <View style={styles.widgetModalContent}>
            <TodaySongWidget
              song={homeState.todaySong}
              currentProfile={activeProfile}
              primaryColor={primaryColor}
              onSaveSong={saveSong}
            />
          </View>
        </FeatureModalShell>
      )}

      {activeFeature === 'quiz' && <QuizModal visible onClose={goBackFeature} />}
      {activeFeature === 'gratitude' && <GratitudeModal visible onClose={goBackFeature} />}
      {activeFeature === 'events' && <CoupleEventsModal visible onClose={goBackFeature} />}
      {activeFeature === 'important_dates' && (
        <ImportantDatesModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'savings' && <SavingsModal visible onClose={goBackFeature} />}
      {activeFeature === 'security' && <SecuritySettingsModal visible onClose={goBackFeature} />}
      {activeFeature === 'backup' && <BackupModal visible onClose={goBackFeature} />}
      {activeFeature === 'global_search' && <GlobalSearchModal visible onClose={goBackFeature} />}
      {activeFeature === 'pochito_achievements' && (
        <PochitoAchievementsModal visible onClose={goBackFeature} />
      )}
      {activeFeature === 'help_guide' && <HelpGuideModal visible onClose={goBackFeature} />}
    </>
  );
};

const styles = StyleSheet.create({
  widgetModalContent: {
    paddingBottom: 24,
  },
});
