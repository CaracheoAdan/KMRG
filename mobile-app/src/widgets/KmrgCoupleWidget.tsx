import React from 'react';
import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';
import {
  KmrgWidgetData,
  computeTimeTogether,
  formatNextEvent,
  getWidgetPalette,
  getFlameSvg,
  getPochitoPeekingSvg,
  isMilestone,
  ENVELOPE_WHITE_SVG,
  HEART_WHITE_SVG,
  BRUSH_WHITE_SVG,
} from './types';

function colorizeSvg(svg: string, color: string): string {
  return svg.replace(/#ffffff/gi, color);
}

export const KmrgCoupleWidget: React.FC<KmrgWidgetData> = ({
  daysTogether,
  anniversaryDate,
  noteText,
  noteSender,
  nextEventTitle,
  nextEventDate,
  accentColor,
  themeMaterial,
  isDark,
  streakActive,
  hasNewHeart,
  heartSender,
  isDoodleNote,
  petAccessory,
  partnerName,
  partnerMoodEmoji,
  partnerMoodLabel,
}) => {
  const { totalDays } = computeTimeTogether(anniversaryDate, daysTogether);
  const palette = getWidgetPalette(accentColor, themeMaterial || 'clasico', isDark === true);
  const milestone = isMilestone(totalDays);
  const isFlameActive = streakActive !== false;
  const flameSvg = getFlameSvg(isFlameActive, 19);
  const flameTextColor = isFlameActive ? palette.flameActive : palette.flameInactive;
  const cleanNote = noteText?.trim() || '';
  const displaySender = noteSender?.trim() || partnerName?.trim() || 'Tu amor';
  const hasNote = cleanNote.length > 0;
  const nextEvent = formatNextEvent(nextEventTitle, nextEventDate);
  const hasPartnerMood = Boolean(partnerMoodEmoji?.trim() && partnerMoodLabel?.trim());

  const iconTint = palette.isLightSurface ? palette.accentHex : '#ffffff';
  const noteIconSvg = colorizeSvg(isDoodleNote ? BRUSH_WHITE_SVG : ENVELOPE_WHITE_SVG, iconTint);
  const heartActionIconSvg = colorizeSvg(
    HEART_WHITE_SVG,
    hasNewHeart ? '#ffffff' : palette.isLightSurface ? palette.accentHex : '#ffffff'
  );

  // Pochito asomándose discretamente en la esquina inferior izquierda con su accesorio real
  const pochitoSvg = getPochitoPeekingSvg(palette.accentHex, milestone, 82, 34, petAccessory || 'none');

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
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 6,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_APP"
      clickActionData={{ feature: isDoodleNote ? 'napkin_doodle' : 'home' }}
    >
      {/* 1. Fila superior: Llama + días a la izquierda, Estado de pareja (o KMRG) a la derecha */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <SvgWidget svg={flameSvg} style={{ width: 19, height: 19, marginRight: 4 }} />
          <TextWidget
            text={`${totalDays}`}
            style={{
              fontSize: 18.5,
              fontWeight: '900',
              color: flameTextColor,
            }}
          />
          <TextWidget
            text=" días"
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: palette.textSecondary,
            }}
          />
          {milestone && (
            <FlexWidget
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.24)',
                borderColor: '#F59E0B',
                borderWidth: 0.8,
                borderRadius: 8,
                paddingHorizontal: 5,
                paddingVertical: 1,
                marginLeft: 5,
              }}
            >
              <TextWidget
                text="¡Hito!"
                style={{
                  fontSize: 8.5,
                  fontWeight: '800',
                  color: palette.isLightSurface ? '#b45309' : '#FDE047',
                }}
              />
            </FlexWidget>
          )}
        </FlexWidget>

        {hasPartnerMood ? (
          <FlexWidget
            style={{
              backgroundColor: palette.chipBg,
              borderColor: palette.chipBorder,
              borderWidth: 0.8,
              borderRadius: 11,
              paddingHorizontal: 8,
              paddingVertical: 2.5,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <TextWidget
              text={`${partnerMoodEmoji} ${partnerMoodLabel}`}
              style={{
                fontSize: 9.5,
                fontWeight: '800',
                color: palette.accentLight,
              }}
              maxLines={1}
              truncate="END"
            />
          </FlexWidget>
        ) : (
          <TextWidget
            text="KMRG"
            style={{
              fontSize: 10.5,
              fontWeight: '800',
              color: palette.textSecondary,
              letterSpacing: 2,
            }}
          />
        )}
      </FlexWidget>

      {/* 2. Centro: Tarjeta de la notita + próxima cita */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flex: 1,
          backgroundColor: palette.cardBg,
          borderColor: palette.cardBorder,
          borderWidth: 1,
          borderRadius: 16,
          paddingHorizontal: 11,
          paddingVertical: 7,
          marginVertical: 5,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SvgWidget svg={noteIconSvg} style={{ width: 11.5, height: 11.5, marginRight: 4 }} />
            <TextWidget
              text={isDoodleNote ? 'Notita dibujada 🎨' : 'Notita de hoy'}
              style={{
                fontSize: 9.5,
                fontWeight: '800',
                color: palette.accentLight,
                letterSpacing: 0.4,
              }}
            />
          </FlexWidget>

          {hasNote && (
            <TextWidget
              text={isDoodleNote ? `Por ${displaySender}` : `De ${displaySender}`}
              style={{
                fontSize: 9,
                fontWeight: '700',
                color: palette.textSecondary,
              }}
              maxLines={1}
            />
          )}
        </FlexWidget>

        <TextWidget
          text={
            isDoodleNote
              ? `“${cleanNote.replace(/^🎨\s*/, '')}” · Toca para ver`
              : hasNote
              ? `“${cleanNote}”`
              : '“Aún no hay notita de hoy. Escríbele algo bonito”'
          }
          style={{
            fontSize: 13.5,
            fontFamily: 'serif',
            fontStyle: 'italic',
            fontWeight: hasNote ? '500' : '400',
            color: hasNote ? palette.textPrimary : palette.textSecondary,
            lineHeight: 17,
          }}
          maxLines={nextEvent.hasEvent ? 2 : 3}
          truncate="END"
        />

        {nextEvent.hasEvent ? (
          <FlexWidget
            style={{
              width: 'match_parent',
              backgroundColor: palette.chipBg,
              borderRadius: 8,
              paddingHorizontal: 7,
              paddingVertical: 2.5,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <TextWidget
              text={`📅 ${nextEvent.text}`}
              style={{
                fontSize: 9,
                fontWeight: '700',
                color: palette.accentLight,
              }}
              maxLines={1}
              truncate="END"
            />
          </FlexWidget>
        ) : !hasNote ? (
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              justifyContent: 'flex-end',
            }}
          >
            <TextWidget
              text="Escribir notita →"
              style={{
                fontSize: 9.5,
                fontWeight: '700',
                color: palette.accentLight,
              }}
            />
          </FlexWidget>
        ) : (
          <FlexWidget style={{ height: 1 }} />
        )}
      </FlexWidget>

      {/* 3. Pie: Pochito asomándose a la izquierda y botón de Latido a la derecha */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          height: 34,
        }}
      >
        <FlexWidget
          style={{
            alignItems: 'flex-start',
            justifyContent: 'flex-end',
          }}
        >
          <SvgWidget
            svg={pochitoSvg}
            style={{
              width: 82,
              height: 34,
            }}
          />
        </FlexWidget>

        {hasNewHeart ? (
          <FlexWidget
            style={{
              backgroundColor: palette.accentHex,
              borderRadius: 12,
              paddingHorizontal: 9,
              paddingVertical: 4,
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 2,
            }}
            clickAction="SEND_HEART"
            clickActionData={{ action: 'SEND_HEART' }}
          >
            <SvgWidget svg={heartActionIconSvg} style={{ width: 10, height: 10, marginRight: 4 }} />
            <TextWidget
              text={`¡Latido de ${heartSender || 'tu amor'}!`}
              style={{
                fontSize: 9,
                fontWeight: '800',
                color: '#ffffff',
              }}
            />
          </FlexWidget>
        ) : (
          <FlexWidget
            style={{
              backgroundColor: palette.chipBg,
              borderColor: palette.chipBorder,
              borderWidth: 0.9,
              borderRadius: 12,
              paddingHorizontal: 9,
              paddingVertical: 4,
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 2,
            }}
            clickAction="SEND_HEART"
            clickActionData={{ action: 'SEND_HEART' }}
          >
            <SvgWidget svg={heartActionIconSvg} style={{ width: 10, height: 10, marginRight: 4 }} />
            <TextWidget
              text="Enviar latido"
              style={{
                fontSize: 9.5,
                fontWeight: '800',
                color: palette.accentLight,
              }}
            />
          </FlexWidget>
        )}
      </FlexWidget>
    </FlexWidget>
  );
};
