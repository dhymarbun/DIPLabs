import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  BULK_TEMPLATES,
  commitRows,
  generateTemplateCsv,
  parseAndValidate,
  validateRow,
} from '../../services/sprint4/bulkImport';
import type {
  BulkImportResult,
  BulkImportRow,
  BulkImportType,
} from '../../types/sprint4';
import { useTheme } from '../../context/ThemeContext';
import {
  pressedFeedback,
  radius,
  ThemeColors,
  triggerErrorVibrate,
} from '../../theme/tokens';
import { StatusPill, type PillTone } from '../shared/StatusPill';

type BulkImportModalProps = {
  visible: boolean;
  type: BulkImportType;
  uploaderId: string;
  defaultLaboratoryId?: string;
  defaultLaboratoryName?: string;
  onClose: () => void;
  onCommitted?: (result: BulkImportResult) => void;
};

const TITLES: Record<BulkImportType, string> = {
  laboratory: 'Bulk Insert Laboratorium (Per Mata Kuliah)',
  praktikan: 'Bulk Insert Praktikan ke Laboratorium',
  asprak: 'Bulk Insert Asprak ke Laboratorium',
};

function rowStatusTone(status: BulkImportRow['status']): PillTone {
  if (status === 'completed' || status === 'accepted') return 'success';
  if (status === 'rejected') return 'danger';
  return 'warning';
}

function rowStatusLabel(status: BulkImportRow['status']): string {
  if (status === 'completed') return 'Tersimpan';
  if (status === 'accepted') return 'Diterima';
  if (status === 'rejected') return 'Ditolak';
  return 'Siap Tinjau';
}

export function BulkImportModal({
  visible,
  type,
  uploaderId,
  defaultLaboratoryId,
  defaultLaboratoryName,
  onClose,
  onCommitted,
}: BulkImportModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [csvText, setCsvText] = useState<string>('');
  const [rows, setRows] = useState<BulkImportRow[]>([]);
  const [editingRowNumber, setEditingRowNumber] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const buildInitialTemplate = () => {
    const raw = generateTemplateCsv(type);
    if (defaultLaboratoryId && type !== 'laboratory') {
      return raw.replace('LAB_ID', defaultLaboratoryId);
    }
    return raw;
  };

  useEffect(() => {
    if (!visible) return;
    setCsvText(buildInitialTemplate());
    setRows([]);
    setEditingRowNumber(null);
    setEditDraft({});
    setResult(null);
    setMessage(null);
  }, [visible, type, defaultLaboratoryId]);

  const handleDownloadTemplate = async () => {
    const template = buildInitialTemplate();
    setCsvText(template);
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `template-${type}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        setMessage(`Template template-${type}.csv berhasil diunduh.`);
      } else {
        await Share.share({
          title: `Template Bulk Insert ${type}`,
          message: template,
        });
        setMessage('Template CSV siap disimpan/dibagikan dan sudah dimuat ke editor.');
      }
    } catch {
      setMessage('Template CSV sudah dimuat ke kotak teks di bawah.');
    }
  };

  const handleParse = () => {
    const parsed = parseAndValidate(type, csvText);
    if (parsed.length === 0) {
      triggerErrorVibrate();
      setMessage('CSV kosong atau tidak memiliki baris data di bawah header.');
      setRows([]);
      return;
    }
    const hydrated = parsed.map((row) => {
      if (type !== 'laboratory' && defaultLaboratoryId && !row.normalized.laboratoryId) {
        const patchedRaw = { ...row.raw, laboratoryId: defaultLaboratoryId };
        return validateRow(type, patchedRaw, row.rowNumber);
      }
      return row;
    });
    setRows(hydrated);
    setResult(null);
    setMessage(`${hydrated.length} baris berhasil diparse. Tinjau sebelum commit.`);
  };

  const toggleRowDecision = (rowNumber: number, nextStatus: 'accepted' | 'rejected') => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.rowNumber !== rowNumber) return row;
        if (nextStatus === 'accepted' && row.errors.length > 0) {
          return row;
        }
        return { ...row, status: nextStatus };
      })
    );
  };

  const startEditRow = (row: BulkImportRow) => {
    setEditingRowNumber(row.rowNumber);
    setEditDraft({ ...row.raw, ...row.normalized });
  };

  const saveEditRow = (rowNumber: number) => {
    const revalidated = validateRow(type, editDraft, rowNumber);
    setRows((prev) =>
      prev.map((row) =>
        row.rowNumber === rowNumber
          ? {
              ...revalidated,
              status: revalidated.errors.length === 0 ? 'accepted' : 'rejected',
            }
          : row
      )
    );
    setEditingRowNumber(null);
    setEditDraft({});
  };

  const handleCommit = async (onlyRejectedRetry = false) => {
    const targets = onlyRejectedRetry
      ? rows.filter((r) => r.status !== 'completed')
      : rows.filter((r) => r.status !== 'completed');

    if (targets.length === 0) {
      triggerErrorVibrate();
      setMessage('Tidak ada baris yang perlu disimpan.');
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const prepared = targets.map((r) =>
        r.status === 'pending' && r.errors.length === 0
          ? { ...r, status: 'accepted' as const }
          : r
      );
      const commitRes = await commitRows(type, prepared, {
        uploaderId,
        laboratoryId: defaultLaboratoryId,
      });

      const updatedByRow = new Map<number, BulkImportRow>();
      commitRes.rows.forEach((r) => updatedByRow.set(r.rowNumber, r));
      setRows((prev) => prev.map((r) => updatedByRow.get(r.rowNumber) ?? r));
      setResult(commitRes);
      setMessage(
        `Selesai: ${commitRes.committed} baris berhasil disimpan, ${commitRes.rejected} baris ditolak.`
      );
      onCommitted?.(commitRes);
    } catch (error) {
      triggerErrorVibrate();
      setMessage(
        error instanceof Error ? error.message : 'Gagal menjalankan bulk insert.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fields = BULK_TEMPLATES[type];
  const rejectedCount = rows.filter((r) => r.status === 'rejected').length;
  const readyCount = rows.filter(
    (r) => (r.status === 'pending' || r.status === 'accepted') && r.errors.length === 0
  ).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{TITLES[type]}</Text>
              {defaultLaboratoryName ? (
                <Text style={styles.subtitle}>Target Lab: {defaultLaboratoryName}</Text>
              ) : (
                <Text style={styles.subtitle}>
                  Header wajib: {fields.join(', ')}
                </Text>
              )}
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && pressedFeedback,
              ]}
            >
              <Text style={styles.closeText}>Tutup</Text>
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <View style={styles.actionRow}>
              <Pressable
                onPress={handleDownloadTemplate}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && pressedFeedback,
                ]}
              >
                <Text style={styles.secondaryText}>Unduh Template CSV</Text>
              </Pressable>
              <Pressable
                onPress={handleParse}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && pressedFeedback,
                ]}
              >
                <Text style={styles.primaryText}>Validasi & Pratinjau</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Konten CSV (Tempel atau ubah langsung)</Text>
            <TextInput
              value={csvText}
              onChangeText={setCsvText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={fields.join(',')}
              placeholderTextColor={colors.muted}
              style={styles.csvInput}
            />

            {message ? (
              <View style={styles.messageBox}>
                <Text style={styles.messageText}>{message}</Text>
              </View>
            ) : null}

            {rows.length > 0 ? (
              <View style={styles.previewSection}>
                <Text style={styles.sectionTitle}>
                  Pratinjau Baris ({rows.length}) — Siap: {readyCount} · Ditolak: {rejectedCount}
                </Text>

                {rows.map((row) => {
                  const isEditing = editingRowNumber === row.rowNumber;
                  return (
                    <View key={row.rowNumber} style={styles.rowCard}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>Baris #{row.rowNumber}</Text>
                        <StatusPill
                          label={rowStatusLabel(row.status)}
                          tone={rowStatusTone(row.status)}
                        />
                      </View>

                      {isEditing ? (
                        <View style={styles.editForm}>
                          {fields.map((field) => (
                            <View key={field} style={styles.editField}>
                              <Text style={styles.editLabel}>{field}</Text>
                              <TextInput
                                value={editDraft[field] ?? ''}
                                onChangeText={(val) =>
                                  setEditDraft((prev) => ({ ...prev, [field]: val }))
                                }
                                autoCapitalize="none"
                                style={styles.editInput}
                              />
                            </View>
                          ))}
                          <View style={styles.rowActions}>
                            <Pressable
                              onPress={() => saveEditRow(row.rowNumber)}
                              style={styles.smallPrimaryBtn}
                            >
                              <Text style={styles.smallPrimaryText}>Simpan Baris</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setEditingRowNumber(null)}
                              style={styles.smallSecondaryBtn}
                            >
                              <Text style={styles.smallSecondaryText}>Batal</Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.rowSummary}>
                            {fields
                              .map((f) => `${f}: ${row.normalized[f] || '-'}`)
                              .join(' · ')}
                          </Text>
                          {row.errors.length > 0 ? (
                            <Text style={styles.errorText}>
                              Error: {row.errors.join(' ')}
                            </Text>
                          ) : null}
                          {row.status !== 'completed' ? (
                            <View style={styles.rowActions}>
                              <Pressable
                                disabled={row.errors.length > 0}
                                onPress={() => toggleRowDecision(row.rowNumber, 'accepted')}
                                style={[
                                  styles.smallSuccessBtn,
                                  row.errors.length > 0 && styles.disabledBtn,
                                ]}
                              >
                                <Text style={styles.smallSuccessText}>Terima</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => toggleRowDecision(row.rowNumber, 'rejected')}
                                style={styles.smallDangerBtn}
                              >
                                <Text style={styles.smallDangerText}>Tolak</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => startEditRow(row)}
                                style={styles.smallSecondaryBtn}
                              >
                                <Text style={styles.smallSecondaryText}>Ubah / Lengkapi</Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
            ) : null}

            {rows.length > 0 ? (
              <View style={styles.commitRow}>
                <Pressable
                  disabled={submitting || readyCount === 0}
                  onPress={() => handleCommit(false)}
                  style={[
                    styles.commitBtn,
                    (submitting || readyCount === 0) && styles.disabledBtn,
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.ink} />
                  ) : (
                    <Text style={styles.primaryText}>
                      Commit {readyCount} Baris Valid
                    </Text>
                  )}
                </Pressable>
                {result && rejectedCount > 0 ? (
                  <Pressable
                    disabled={submitting}
                    onPress={() => handleCommit(true)}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryText}>Ulangi Baris Ditolak</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(35, 36, 32, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: colors.sage,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  closeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
  },
  body: {
    gap: 12,
    paddingBottom: 24,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.yellow,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  primaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.sage,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  csvInput: {
    minHeight: 110,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    fontSize: 12,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  messageBox: {
    backgroundColor: colors.yellowSoft,
    borderRadius: radius.md,
    padding: 12,
  },
  messageText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
  },
  previewSection: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  rowCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    gap: 8,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  rowSummary: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.dangerInk,
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  smallSuccessBtn: {
    backgroundColor: colors.success,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  smallSuccessText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.successInk,
  },
  smallDangerBtn: {
    backgroundColor: colors.rose,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  smallDangerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dangerInk,
  },
  smallPrimaryBtn: {
    backgroundColor: colors.yellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  smallPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  smallSecondaryBtn: {
    backgroundColor: colors.sage,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  smallSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
  },
  editForm: {
    gap: 8,
  },
  editField: {
    gap: 4,
  },
  editLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.muted,
  },
  editInput: {
    backgroundColor: colors.canvas,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: colors.ink,
  },
  commitRow: {
    gap: 8,
    marginTop: 4,
  },
  commitBtn: {
    backgroundColor: colors.yellow,
    paddingVertical: 13,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
});
