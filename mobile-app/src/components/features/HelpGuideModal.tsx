import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { FeatureCard, FeatureModalProps, FeatureModalShell } from './FeatureModalShell';

interface GuideTopic {
  id: string;
  title: string;
  icon: string;
  summary: string;
  steps: string[];
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'letters',
    title: 'Cartas programadas y privacidad',
    icon: 'lock-closed-outline',
    summary: 'Las cartas con fecha futura permanecen selladas hasta el día exacto.',
    steps: [
      'Usa la pestaña Escribir para programar una carta para hoy o una fecha especial.',
      'Tu pareja no podrá leer el contenido ni encontrarla en el buscador hasta que llegue la fecha.',
      'Cuando se desbloquea, aparece automáticamente en Hoy y envía una notificación.',
    ],
  },
  {
    id: 'offline',
    title: 'Uso sin internet y sincronización',
    icon: 'cloud-upload-outline',
    summary: 'Todo se guarda primero en tu teléfono y se sincroniza al recuperar señal.',
    steps: [
      'Si guardas algo sin conexión, verás un pequeño aviso en la barra superior.',
      'Al volver a tener internet (o al tocar el aviso), tus cambios pendientes se suben automáticamente.',
      'Tus cambios y los de tu pareja se combinan sin borrar el progreso del otro.',
    ],
  },
  {
    id: 'movies',
    title: 'Match de Películas y Ruleta',
    icon: 'film-outline',
    summary: 'Elijan qué ver esta noche sin indecisión.',
    steps: [
      'En la pestaña Cine, toca el botón Match para votar Sí o Paso en sus películas pendientes.',
      'Si te equivocas de botón, puedes tocar Deshacer para corregir tu último voto.',
      'Cuando ambos votan Sí en la misma película, la app celebra el Match al instante.',
    ],
  },
  {
    id: 'pochito',
    title: 'Pochito, rachas y logros',
    icon: 'trophy',
    summary: 'Cada actividad en pareja suma experiencia y desbloquea recompensas.',
    steps: [
      'Alimenta a Pochito en Hoy, mantén viva su racha diaria y juega en la pestaña Juegos.',
      'Consulta tu nivel y logros acumulados desde Logros de Pochito en el menú lateral.',
    ],
  },
  {
    id: 'backup',
    title: 'Respaldos protegidos con contraseña',
    icon: 'shield-checkmark',
    summary: 'Lleva una copia privada de sus recuerdos cuando cambies de teléfono.',
    steps: [
      'Abre Respaldo y Datos en el menú lateral y activa la protección con contraseña.',
      'Guarda el archivo en tu nube personal; nadie podrá leerlo sin tu contraseña.',
      'Para restaurar, elige el archivo, ingresa tu contraseña y confirma el resumen.',
    ],
  },
];

export const HelpGuideModal: React.FC<FeatureModalProps> = ({ visible, onClose }) => {
  const { colors, primaryColor } = useTheme();
  const [expandedId, setExpandedId] = useState<string>(GUIDE_TOPICS[0].id);

  return (
    <FeatureModalShell
      visible={visible}
      onClose={onClose}
      title="Guía Rápida de KMRG"
      subtitle="Consejos y respuestas breves para sacarle provecho"
      icon="help-circle"
    >
      {GUIDE_TOPICS.map((topic) => {
        const isOpen = expandedId === topic.id;
        return (
          <FeatureCard key={topic.id}>
            <TouchableOpacity
              onPress={() => setExpandedId(isOpen ? '' : topic.id)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`${topic.title}. ${isOpen ? 'Contraer' : 'Expandir'}`}
              style={styles.topicHeader}
            >
              <View style={[styles.iconWrap, { backgroundColor: `${primaryColor}16` }]}>
                <Ionicons name={topic.icon as any} size={18} color={primaryColor} />
              </View>
              <View style={styles.topicTextCol}>
                <Text style={[styles.topicTitle, { color: colors.text }]}>{topic.title}</Text>
                <Text style={[styles.topicSummary, { color: colors.textSecondary }]}>
                  {topic.summary}
                </Text>
              </View>
              <Ionicons
                name={isOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            {isOpen ? (
              <View style={[styles.stepsBox, { borderTopColor: colors.border }]}>
                {topic.steps.map((step, idx) => (
                  <View key={idx} style={styles.stepRow}>
                    <View style={[styles.stepDot, { backgroundColor: primaryColor }]} />
                    <Text style={[styles.stepText, { color: colors.textSecondary }]}>
                      {step}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </FeatureCard>
        );
      })}
    </FeatureModalShell>
  );
};

const styles = StyleSheet.create({
  topicHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicTextCol: {
    flex: 1,
    gap: 2,
  },
  topicTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  topicSummary: {
    fontSize: 12,
    lineHeight: 17,
  },
  stepsBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
