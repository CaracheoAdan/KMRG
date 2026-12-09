import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { KmrgCoupleWidget } from './KmrgCoupleWidget';
import { KmrgMiniWidget } from './KmrgMiniWidget';
import { getStoredWidgetData, syncWidgetData } from '../services/WidgetSyncService';
import {
  checkMissedPartnerNotifications,
  sendPartnerPushNotification,
} from '../services/NotificationService';
import { sendSupabaseInteraction } from '../services/SupabaseService';
import { getCurrentProfile, toLocalDateString } from '../services/StorageService';
import { computeTimeTogether } from './types';
import { getFeelingLabel, PRESET_FEELINGS, resolveFeelingType } from '../components/MoodMascot';
import type { ThemeMaterialId } from '../theme/designSystem';
import type { UserProfile } from '../types';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetInfo, widgetAction } = props;
  // Esperar con límite de tiempo para que Android no mate la tarea headless antes de completar red
  try {
    await Promise.race([
      checkMissedPartnerNotifications(),
      new Promise((resolve) => setTimeout(resolve, 4500)),
    ]);
  } catch {
    // Continuar renderizando el widget si falla la red
  }
  const data = await getStoredWidgetData();

  // Sincronizar tema, material, modo claro/oscuro, fecha de aniversario, racha, próxima cita y estado de pareja
  try {
    const [rawHome, savedDark, savedMaterial, currentProf] = await Promise.all([
      AsyncStorage.getItem('@kmrg_couple_home_state_v2'),
      AsyncStorage.getItem('@kmrg_dark_mode'),
      AsyncStorage.getItem('@kmrg_theme_material'),
      getCurrentProfile(),
    ]);
    if (savedDark !== null) {
      data.isDark = savedDark === '1';
    }
    if (savedMaterial) {
      data.themeMaterial = savedMaterial as ThemeMaterialId;
    }
    if (rawHome) {
      const parsedHome = JSON.parse(rawHome);
      if (parsedHome?.anniversaryDate) {
        data.anniversaryDate = parsedHome.anniversaryDate;
      }
      if (parsedHome?.lastInteractionDate) {
        const todayStr = toLocalDateString(new Date());
        data.streakActive = parsedHome.lastInteractionDate === todayStr;
      }
      const nextEventTitle = parsedHome?.nextEventTitle || parsedHome?.nextEvent?.title;
      const nextEventDate = parsedHome?.nextEventDate || parsedHome?.nextEvent?.date;
      if (nextEventTitle && nextEventDate) {
        data.nextEventTitle = nextEventTitle;
        data.nextEventDate = nextEventDate;
      }
      const petAccessory = parsedHome?.couplePet?.accessory || parsedHome?.pet?.accessory;
      if (petAccessory) {
        data.petAccessory = petAccessory;
      }
      const partnerProfile: UserProfile = currentProf === 'Karla' ? 'Javier' : 'Karla';
      const partnerMood = parsedHome?.moods?.[partnerProfile];
      if (partnerMood) {
        const resolved = resolveFeelingType(partnerMood.feeling, partnerMood.emoji, partnerMood.status);
        const preset = PRESET_FEELINGS.find((f) => f.id === resolved);
        data.partnerName =
          parsedHome?.partnerProfiles?.[partnerProfile]?.displayName?.trim() ||
          (partnerProfile === 'Karla' ? 'Karlita' : 'Javier');
        data.partnerMoodEmoji = preset?.emoji || partnerMood.emoji || '😊';
        data.partnerMoodLabel = getFeelingLabel(resolved, partnerProfile);
      }
    }
  } catch {
    // Continuar con datos actuales del widget
  }

  // Recalcular días de relación dinámicamente con la fecha actual del dispositivo
  const { totalDays } = computeTimeTogether(data.anniversaryDate, data.daysTogether);
  if (data.daysTogether !== totalDays) {
    data.daysTogether = totalDays;
    try {
      await AsyncStorage.setItem('@kmrg_widget_data', JSON.stringify(data));
    } catch {}
  }

  const renderComponent = (overrideData = data) => {
    switch (widgetInfo.widgetName) {
      case 'KmrgMiniWidget':
        return <KmrgMiniWidget {...overrideData} />;
      case 'KmrgCoupleWidget':
      default:
        return <KmrgCoupleWidget {...overrideData} />;
    }
  };

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(renderComponent());
      break;

    case 'WIDGET_CLICK': {
      const clickAction = props.clickAction;
      const actionData = (props.clickActionData || {}) as Record<string, unknown>;

      if (clickAction === 'SEND_HEART' || actionData.action === 'SEND_HEART') {
        try {
          const profile: UserProfile = (await getCurrentProfile()) || 'Karla';
          const partner: UserProfile = profile === 'Karla' ? 'Javier' : 'Karla';
          let senderName = profile === 'Karla' ? 'Karlita' : 'Javier';
          try {
            const rawHomeForName = await AsyncStorage.getItem('@kmrg_couple_home_state_v2');
            if (rawHomeForName) {
              const parsed = JSON.parse(rawHomeForName);
              const customName = parsed?.partnerProfiles?.[profile]?.displayName?.trim();
              if (customName) senderName = customName;
            }
          } catch {}

          await sendSupabaseInteraction(profile, 'thinking_of_you', {
            fromWidget: true,
            sentAt: new Date().toISOString(),
          });

          await sendPartnerPushNotification(
            partner,
            `💓 ¡Latido de ${senderName}!`,
            `${senderName} está pensando en ti en este momento ❤️`,
            { type: 'THINKING_OF_YOU', sender: profile }
          );

          const updated = await syncWidgetData({
            daysTogether: totalDays,
            streakActive: true,
            hasNewHeart: false,
          });
          props.renderWidget(renderComponent(updated));
        } catch {
          props.renderWidget(renderComponent());
        }
        break;
      }

      if (actionData.feature) {
        try {
          await AsyncStorage.setItem(
            '@kmrg_pending_widget_feature',
            String(actionData.feature)
          );
        } catch {}
      }
      break;
    }

    case 'WIDGET_DELETED':
      break;

    default:
      break;
  }
}
