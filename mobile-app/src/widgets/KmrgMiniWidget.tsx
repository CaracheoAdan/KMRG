import React from 'react';
import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';
import {
  KmrgWidgetData,
  computeTimeTogether,
  getWidgetPalette,
  getFlameSvg,
  getPochitoPeekingSvg,
  isMilestone,
} from './types';

export const KmrgMiniWidget: React.FC<KmrgWidgetData> = ({
  daysTogether,
  anniversaryDate,
  accentColor,
  themeMaterial,
  isDark,
  streakActive,
  hasNewHeart,
  heartSender,
  petAccessory,
  partnerMoodEmoji,
}) => {
  const { totalDays, breakdown } = computeTimeTogether(anniversaryDate, daysTogether);
  const palette = getWidgetPalette(accentColor, themeMaterial || 'clasico', isDark === true);
  const milestone = isMilestone(totalDays);
  const isFlameActive = streakActive !== false;
  const flameSvg = getFlameSvg(isFlameActive, milestone ? 27 : 23);
  const flameTextColor = isFlameActive ? palette.flameActive : palette.flameInactive;
  const pochitoSvg = getPochitoPeekingSvg(palette.accentHex, milestone, 120, 44, petAccessory || 'none');

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundGradient: {
          from: palette.beamFrom,
          to: palette.beamTo,
          orientation: 'TOP_BOTTOM',
        },
        borderColor: palette.outerBorder,
        borderWidth: palette.outerBorderWidth,
        borderRadius: 26,
        paddingHorizontal: 8,
        paddingTop: 8,
        paddingBottom: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_APP"
    >
      {/* 1. Marca KMRG + emoción actual de la pareja */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text={partnerMoodEmoji?.trim() ? `KMRG · ${partnerMoodEmoji.trim()}` : 'KMRG'}
          style={{
            fontSize: 9.5,
            fontWeight: '800',
            color: palette.textSecondary,
            letterSpacing: 1.8,
          }}
        />
      </FlexWidget>

      {/* 2. Protagonista: Racha + Días juntos */}
      <FlexWidget
        style={{
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SvgWidget
            svg={flameSvg}
            style={{
              width: milestone ? 27 : 23,
              height: milestone ? 27 : 23,
              marginRight: 4,
            }}
          />
          <TextWidget
            text={`${totalDays}`}
            style={{
              fontSize: milestone ? 34 : 31,
              fontWeight: '900',
              color: flameTextColor,
              textAlign: 'center',
            }}
          />
        </FlexWidget>

        <TextWidget
          text="días juntos"
          style={{
            fontSize: 9.5,
            fontWeight: '700',
            color: palette.textSecondary,
            textAlign: 'center',
            marginTop: 1,
          }}
        />

        {/* Chip de desglose o hito */}
        <FlexWidget
          style={{
            backgroundColor: milestone ? 'rgba(245, 158, 11, 0.24)' : palette.chipBg,
            borderColor: milestone ? '#F59E0B' : palette.chipBorder,
            borderWidth: 0.8,
            borderRadius: 12,
            paddingHorizontal: 8,
            paddingVertical: 2,
            marginTop: 4,
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={milestone ? `¡${totalDays} días!` : breakdown}
            style={{
              fontSize: 8.5,
              fontWeight: '800',
              color: milestone
                ? palette.isLightSurface
                  ? '#b45309'
                  : '#FDE047'
                : palette.accentLight,
              textAlign: 'center',
            }}
            maxLines={1}
            truncate="END"
          />
        </FlexWidget>

        {hasNewHeart && (
          <FlexWidget
            style={{
              backgroundColor: palette.accentHex,
              borderRadius: 9,
              paddingHorizontal: 7,
              paddingVertical: 2,
              marginTop: 3,
            }}
          >
            <TextWidget
              text={`💓 ${heartSender || 'Latido'}`}
              style={{
                fontSize: 8,
                fontWeight: '800',
                color: '#ffffff',
              }}
              maxLines={1}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* 3. Base: Pochito asomándose desde el borde inferior */}
      <FlexWidget
        style={{
          width: 'match_parent',
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <SvgWidget
          svg={pochitoSvg}
          style={{
            width: 120,
            height: 44,
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
};
