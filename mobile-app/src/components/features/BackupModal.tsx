import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { useProfile } from '../../contexts/ProfileContext';
import { formatDisplayDate } from '../../services/StorageService';
import {
  FeatureButton,
  FeatureCard,
  FeatureModalProps,
  FeatureModalShell,
} from './FeatureModalShell';
import {
  applyBackupRestore,
  BackupPreviewSummary,
  decryptAndValidateBackup,
  exportBackupFile,
  getLastBackupAt,
  getLocalStorageStats,
  pickBackupFileForRestore,
} from '../../services/feature/backupService';
import type { EncryptedBackupEnvelope } from '../../services/feature/backupCrypto';

export const BackupModal: React.FC<FeatureModalProps> = ({ visible, onClose }) => {
  const { colors, primaryColor } = useTheme();
  const { profile } = useProfile();

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalKeys: 0,
    messagesCount: 0,
    milestonesCount: 0,
    v2RecordsCount: 0,
  });
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BackupPreviewSummary | null>(null);
  const [encryptEnabled, setEncryptEnabled] = useState(true);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [pendingEncrypted, setPendingEncrypted] = useState<{
    fileName: string;
    envelope: EncryptedBackupEnvelope;
  } | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadInfo = useCallback(async () => {
    const [last, currentStats] = await Promise.all([
      getLastBackupAt(),
      getLocalStorageStats(),
    ]);
    setLastBackupAt(last);
    setStats(currentStats);
  }, []);

  useEffect(() => {
    if (visible) {
      setPreview(null);
      setPendingEncrypted(null);
      setRestorePassphrase('');
      setFeedback(null);
      void loadInfo();
    }
  }, [visible, loadInfo]);

  const handleExport = async () => {
    if (busy) return;
    if (encryptEnabled && exportPassphrase.trim().length < 4) {
      setFeedback({
        kind: 'error',
        text: 'Ingresa una contraseña de al menos 4 caracteres para cifrar el respaldo (o desactiva el cifrado).',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await exportBackupFile(
        profile,
        encryptEnabled ? exportPassphrase.trim() : undefined,
      );
      setLastBackupAt(res.exportedAt);
      await loadInfo();
      const skippedNote =
        res.skippedKeys.length > 0
          ? ` (Se omitieron ${res.skippedKeys.length} cachés >2MB que ya viven en Supabase).`
          : '';
      setFeedback({
        kind: 'success',
        text: res.encrypted
          ? `Respaldo cifrado generado (${res.fileName}) con ${res.totalKeys} registros protegidos.${skippedNote}`
          : `Respaldo generado (${res.fileName}) con ${res.totalKeys} registros guardados.${skippedNote}`,
      });
    } catch (err: any) {
      setFeedback({
        kind: 'error',
        text: err?.message || 'No se pudo exportar el respaldo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePickRestoreFile = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    setPendingEncrypted(null);
    setRestorePassphrase('');
    try {
      const picked = await pickBackupFileForRestore();
      if (!picked) return;
      if (picked.kind === 'encrypted') {
        setPreview(null);
        setPendingEncrypted({ fileName: picked.fileName, envelope: picked.envelope });
      } else {
        setPreview(picked.summary);
      }
    } catch (err: any) {
      setPreview(null);
      setFeedback({
        kind: 'error',
        text: err?.message || 'No se pudo leer el archivo seleccionado.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockEncryptedBackup = () => {
    if (!pendingEncrypted || busy) return;
    setFeedback(null);
    try {
      const summary = decryptAndValidateBackup(
        pendingEncrypted.envelope,
        restorePassphrase,
        pendingEncrypted.fileName,
      );
      setPendingEncrypted(null);
      setRestorePassphrase('');
      setPreview(summary);
    } catch (err: any) {
      setFeedback({
        kind: 'error',
        text: err?.message || 'Contraseña incorrecta o archivo dañado.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!preview || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await applyBackupRestore(preview.payload);
      setLastBackupAt(res.backupAt);
      setPreview(null);
      await loadInfo();
      setFeedback({
        kind: 'success',
        text: `¡Restauración completada! Se restauraron ${res.restoredKeys} elementos en este dispositivo.`,
      });
    } catch (err: any) {
      setFeedback({
        kind: 'error',
        text: err?.message || 'Ocurrió un error al restaurar los datos.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FeatureModalShell
      visible={visible}
      onClose={onClose}
      title="Respaldo y Restauración"
      subtitle="Guarda una copia segura de sus cartas, recuerdos y metas"
      icon="cloud-download-outline"
    >
      {/* Resumen del estado actual */}
      <FeatureCard>
        <View style={styles.headerRow}>
          <View style={[styles.iconWrap, { backgroundColor: `${primaryColor}18` }]}>
            <Ionicons name="archive-outline" size={22} color={primaryColor} />
          </View>
          <View style={styles.headerTextCol}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Datos guardados en este teléfono
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              {lastBackupAt
                ? `Último respaldo: ${formatDisplayDate(lastBackupAt)}`
                : 'Aún no has exportado un respaldo local'}
            </Text>
          </View>
        </View>

        <View style={[styles.statsGrid, { borderTopColor: colors.border }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: primaryColor }]}>{stats.messagesCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Cartas</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: primaryColor }]}>{stats.milestonesCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Recuerdos</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: primaryColor }]}>{stats.v2RecordsCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Actividades</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: primaryColor }]}>{stats.totalKeys}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Elementos</Text>
          </View>
        </View>
      </FeatureCard>

      {/* Mensaje de estado */}
      {feedback ? (
        <FeatureCard
          style={{
            borderColor: feedback.kind === 'success' ? colors.success : colors.danger,
          }}
        >
          <View style={styles.feedbackRow}>
            <Ionicons
              name={
                feedback.kind === 'success' ? 'checkmark-circle' : 'alert-circle'
              }
              size={20}
              color={feedback.kind === 'success' ? colors.success : colors.danger}
            />
            <Text style={[styles.feedbackText, { color: colors.text }]}>{feedback.text}</Text>
          </View>
        </FeatureCard>
      ) : null}

      {/* Exportar */}
      <FeatureCard>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Exportar copia de seguridad</Text>
        <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
          Genera un archivo de respaldo con todas sus cartas, recuerdos y actividades guardadas
          en este teléfono (sin incluir tu huella o Face ID) para guardarlo de forma segura.
        </Text>

        <View style={[styles.switchRow, { borderColor: colors.border }]}>
          <View style={styles.switchTextCol}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>
              Proteger con contraseña (cifrado)
            </Text>
            <Text style={[styles.switchHint, { color: colors.textMuted }]}>
              Recomendado para proteger sus cartas y recuerdos
            </Text>
          </View>
          <Switch
            value={encryptEnabled}
            onValueChange={setEncryptEnabled}
            trackColor={{ false: colors.border, true: `${primaryColor}88` }}
            thumbColor={encryptEnabled ? primaryColor : colors.textMuted}
          />
        </View>

        {encryptEnabled ? (
          <>
            <TextInput
              value={exportPassphrase}
              onChangeText={setExportPassphrase}
              placeholder="Contraseña secreta (mín. 4 caracteres)"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              style={[
                styles.passInput,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                  marginBottom: 4,
                },
              ]}
            />
            <Text
              style={[
                styles.switchHint,
                {
                  color:
                    exportPassphrase.trim().length >= 4 ? colors.success : colors.textMuted,
                  marginBottom: 12,
                },
              ]}
            >
              {exportPassphrase.trim().length >= 4
                ? 'Contraseña lista para proteger tu respaldo'
                : `Faltan ${Math.max(0, 4 - exportPassphrase.trim().length)} caracteres para habilitar la exportación`}
            </Text>
          </>
        ) : null}

        <FeatureButton
          label={
            busy
              ? 'Procesando...'
              : encryptEnabled
                ? 'Exportar respaldo protegido'
                : 'Exportar archivo de respaldo'
          }
          icon={encryptEnabled ? 'lock-closed-outline' : 'share-outline'}
          onPress={() => void handleExport()}
          disabled={busy || (encryptEnabled && exportPassphrase.trim().length < 4)}
        />
      </FeatureCard>

      {/* Restaurar */}
      <FeatureCard>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Restaurar desde un archivo</Text>
        <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
          Selecciona tu archivo de respaldo previamente guardado (normal o protegido con contraseña).
          Podrás revisar el resumen antes de aplicar cualquier cambio.
        </Text>

        {pendingEncrypted ? (
          <View
            style={[
              styles.previewBox,
              { backgroundColor: colors.surfaceAlt, borderColor: primaryColor },
            ]}
          >
            <Text style={[styles.previewTitle, { color: colors.text }]}>
              Respaldo cifrado detectado
            </Text>
            <Text style={[styles.previewItem, { color: colors.textSecondary }]}>
              Archivo: <Text style={styles.bold}>{pendingEncrypted.fileName}</Text>
            </Text>
            <TextInput
              value={restorePassphrase}
              onChangeText={setRestorePassphrase}
              placeholder="Ingresa la contraseña del respaldo"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              style={[
                styles.passInput,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  marginTop: 6,
                },
              ]}
            />
            <View style={styles.previewActions}>
              <FeatureButton
                label="Cancelar"
                variant="ghost"
                onPress={() => {
                  setPendingEncrypted(null);
                  setRestorePassphrase('');
                }}
                disabled={busy}
                style={styles.flexBtn}
              />
              <FeatureButton
                label="Desbloquear"
                icon="lock-open-outline"
                onPress={handleUnlockEncryptedBackup}
                disabled={busy}
                style={styles.flexBtn}
              />
            </View>
          </View>
        ) : !preview ? (
          <FeatureButton
            label="Seleccionar archivo de respaldo"
            icon="folder-open-outline"
            variant="ghost"
            onPress={() => void handlePickRestoreFile()}
            disabled={busy}
          />
        ) : (
          <View
            style={[
              styles.previewBox,
              { backgroundColor: colors.surfaceAlt, borderColor: primaryColor },
            ]}
          >
            <Text style={[styles.previewTitle, { color: colors.text }]}>
              Confirmar restauración
            </Text>
            <Text style={[styles.previewItem, { color: colors.textSecondary }]}>
              • Archivo: <Text style={styles.bold}>{preview.fileName}</Text>
            </Text>
            <Text style={[styles.previewItem, { color: colors.textSecondary }]}>
              • Fecha del respaldo:{' '}
              <Text style={styles.bold}>{formatDisplayDate(preview.exportedAt)}</Text>
            </Text>
            {preview.profile ? (
              <Text style={[styles.previewItem, { color: colors.textSecondary }]}>
                • Perfil original: <Text style={styles.bold}>{preview.profile}</Text>
              </Text>
            ) : null}
            <Text style={[styles.previewItem, { color: colors.textSecondary }]}>
              • Contenido: <Text style={styles.bold}>{preview.totalKeys}</Text> elementos (
              {preview.messagesCount} cartas, {preview.milestonesCount} recuerdos,{' '}
              {preview.v2RecordsCount} actividades)
            </Text>
            <Text style={[styles.previewItem, { color: colors.warning, fontWeight: '600' }]}>
              • Nota: Esto reemplazará los datos locales actuales de este dispositivo.
            </Text>

            <View style={styles.previewActions}>
              <FeatureButton
                label="Cancelar"
                variant="ghost"
                onPress={() => setPreview(null)}
                disabled={busy}
                style={styles.flexBtn}
              />
              <FeatureButton
                label="Restaurar ahora"
                icon="checkmark-circle-outline"
                onPress={() => void handleConfirmRestore()}
                disabled={busy}
                style={styles.flexBtn}
              />
            </View>
          </View>
        )}
      </FeatureCard>
    </FeatureModalShell>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  mono: {
    fontWeight: '700',
  },
  previewBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  previewItem: {
    fontSize: 12,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  flexBtn: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  switchTextCol: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  switchHint: {
    fontSize: 11,
    marginTop: 2,
  },
  passInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
});
