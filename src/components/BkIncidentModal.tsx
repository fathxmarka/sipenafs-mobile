import React, { useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import Colors from '../constants/Colors';

const INCIDENT_CATEGORIES = [
  'Perundungan Fisik',
  'Perundungan Verbal / Ejekan',
  'Cyberbullying',
  'Pemalakan / Ancaman',
  'Kekerasan / Lainnya',
];

interface BkIncidentModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (message: string, created?: any) => void;
}

export function BkIncidentModal({ visible, onClose, onSuccess }: BkIncidentModalProps) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [reporterRole, setReporterRole] = useState<'korban' | 'saksi'>('korban');
  const [urgency, setUrgency] = useState<'normal' | 'darurat'>('normal');
  const [category, setCategory] = useState<string>('Perundungan Verbal / Ejekan');
  const [location, setLocation] = useState('');
  const [incidentTime, setIncidentTime] = useState('');
  const [reportedParties, setReportedParties] = useState('');
  const [chronology, setChronology] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setReporterRole('korban');
    setUrgency('normal');
    setCategory('Perundungan Verbal / Ejekan');
    setLocation('');
    setIncidentTime('');
    setReportedParties('');
    setChronology('');
    setIsAnonymous(true);
    setPhotoBase64(null);
    setIsCameraOpen(false);
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsCameraOpen(false);
    onClose();
  };

  const handleOpenCamera = async () => {
    setErrorMsg(null);
    if (!permission?.granted) {
      const granted = await requestPermission();
      if (!granted.granted) {
        setErrorMsg('Izin kamera dibutuhkan untuk mengambil foto bukti pendukung.');
        return;
      }
    }
    setIsCameraOpen(true);
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current || isTakingPhoto) return;
    setIsTakingPhoto(true);
    try {
      const result = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.4,
      });
      if (!result?.base64) {
        setErrorMsg('Gagal memproses foto kamera.');
        return;
      }
      const estimatedBytes = Math.ceil((result.base64.length * 3) / 4);
      if (estimatedBytes > 5 * 1024 * 1024) {
        setErrorMsg('Ukuran foto melebihi batas maksimal 5 MB.');
        return;
      }
      setPhotoBase64(`data:image/jpeg;base64,${result.base64}`);
      setIsCameraOpen(false);
    } catch {
      setErrorMsg('Kamera gagal mengambil gambar.');
    } finally {
      setIsTakingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (location.trim().length < 2) {
      setErrorMsg('Lokasi kejadian wajib diisi.');
      return;
    }
    if (chronology.trim().length < 10) {
      setErrorMsg('Ceritakan kronologi kejadian minimal 10 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const apiUrl = await SecureStore.getItemAsync('sipena_api_url');
      const token = await SecureStore.getItemAsync('sipena_token');
      if (!apiUrl || !token) {
        setErrorMsg('Sesi login tidak ditemukan. Silakan login ulang.');
        return;
      }

      const payload: Record<string, any> = {
        reporter_role: reporterRole,
        urgency,
        category,
        location: location.trim(),
        incident_time: incidentTime.trim() || null,
        reported_parties: reportedParties.trim() || null,
        chronology: chronology.trim(),
        is_anonymous: isAnonymous,
      };
      if (photoBase64) {
        payload.attachment_base64 = photoBase64;
      }

      const res = await axios.post(`${apiUrl}/api/bk/incidents`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const msg = res.data?.message || 'Laporan berhasil dikirim secara aman ke Guru BK.';
      const created = res.data?.data;
      resetForm();
      onClose();
      if (onSuccess) onSuccess(msg, created);
    } catch (err: any) {
      const serverMsg = err?.response?.data?.message || 'Gagal mengirim laporan. Periksa koneksi internet Anda.';
      setErrorMsg(serverMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.shieldIcon}>
                <Ionicons name="shield-checkmark" size={20} color="#E11D48" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Lapor Kejadian / Perundungan</Text>
                <Text style={styles.subtitle}>Kanal Aman Langsung ke Guru BK & TPPK</Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          {isCameraOpen ? (
            <View style={styles.cameraContainer}>
              <CameraView ref={cameraRef} style={styles.cameraView} facing="back" />
              <View style={styles.cameraActions}>
                <TouchableOpacity
                  style={[styles.camBtn, { backgroundColor: '#64748B' }]}
                  onPress={() => setIsCameraOpen(false)}
                >
                  <Ionicons name="arrow-back" size={18} color="#FFF" />
                  <Text style={styles.camBtnText}>Kembali</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.camBtn, { backgroundColor: '#E11D48', flex: 1 }]}
                  onPress={handleCapturePhoto}
                  disabled={isTakingPhoto}
                >
                  {isTakingPhoto ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="camera" size={18} color="#FFF" />
                      <Text style={styles.camBtnText}>Ambil Foto Bukti</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}
            >
              {errorMsg && (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color="#B91C1C" />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              {/* Peran Pelapor */}
              <Text style={styles.label}>Posisi Pelapor</Text>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.choiceBtn, reporterRole === 'korban' && styles.choiceBtnActiveRose]}
                  onPress={() => setReporterRole('korban')}
                >
                  <Text style={[styles.choiceText, reporterRole === 'korban' && styles.choiceTextActiveRose]}>
                    Saya Mengalami
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.choiceBtn, reporterRole === 'saksi' && styles.choiceBtnActiveRose]}
                  onPress={() => setReporterRole('saksi')}
                >
                  <Text style={[styles.choiceText, reporterRole === 'saksi' && styles.choiceTextActiveRose]}>
                    Saya Melihat (Saksi)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Urgensi */}
              <Text style={styles.label}>Tingkat Urgensi</Text>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.choiceBtn, urgency === 'normal' && styles.choiceBtnActiveSlate]}
                  onPress={() => setUrgency('normal')}
                >
                  <Text style={[styles.choiceText, urgency === 'normal' && styles.choiceTextActiveSlate]}>
                    Standar
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.choiceBtn, urgency === 'darurat' && styles.choiceBtnActiveRed]}
                  onPress={() => setUrgency('darurat')}
                >
                  <Ionicons
                    name="warning"
                    size={14}
                    color={urgency === 'darurat' ? '#FFFFFF' : '#DC2626'}
                  />
                  <Text style={[styles.choiceText, urgency === 'darurat' && styles.choiceTextActiveRed]}>
                    Darurat / Segera
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Kategori */}
              <Text style={styles.label}>Kategori Kejadian</Text>
              <View style={styles.chipWrap}>
                {INCIDENT_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Lokasi Kejadian *</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Koridor Kelas XI / Lapangan Basket"
                placeholderTextColor="#94A3B8"
                value={location}
                onChangeText={setLocation}
              />

              <Text style={styles.label}>Perkiraan Waktu (Opsional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Istirahat ke-2 sekitar jam 12.15 WIB"
                placeholderTextColor="#94A3B8"
                value={incidentTime}
                onChangeText={setIncidentTime}
              />

              <Text style={styles.label}>Pihak / Terlapor (Opsional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Nama / kelas / ciri pihak terlibat jika diketahui"
                placeholderTextColor="#94A3B8"
                value={reportedParties}
                onChangeText={setReportedParties}
              />

              <Text style={styles.label}>Kronologi Kejadian * (min. 10 karakter)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                numberOfLines={4}
                placeholder="Ceritakan kronologi singkat apa yang terjadi..."
                placeholderTextColor="#94A3B8"
                value={chronology}
                onChangeText={setChronology}
              />

              {/* Foto Bukti Kamera */}
              <Text style={styles.label}>Foto Bukti Pendukung (Opsional, Maks 5 MB)</Text>
              {photoBase64 ? (
                <View style={styles.photoPreviewRow}>
                  <Image source={{ uri: photoBase64 }} style={styles.photoThumb} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>Foto Bukti Terlampir</Text>
                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                      Hanya dapat dilihat oleh Guru BK & TPPK
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setPhotoBase64(null)} style={styles.removePhotoBtn}>
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.photoBtn} onPress={handleOpenCamera}>
                  <Ionicons name="camera-outline" size={18} color="#475569" />
                  <Text style={styles.photoBtnText}>Ambil Foto Bukti dengan Kamera</Text>
                </TouchableOpacity>
              )}

              {/* Anonim Switch */}
              <View style={styles.anonCard}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="lock-closed" size={14} color="#0F766E" />
                    <Text style={styles.anonTitle}>Sembunyikan Identitas Saya (Anonim)</Text>
                  </View>
                  <Text style={styles.anonDesc}>
                    Nama dan kelas Anda dirahasiakan dari tampilan BK standar. Anda tetap bisa memantau balasan BK di akun Anda.
                  </Text>
                </View>
                <Switch
                  value={isAnonymous}
                  onValueChange={setIsAnonymous}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <TouchableOpacity
                style={[styles.submitBtn, isSubmitting && { opacity: 0.65 }]}
                onPress={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="send" size={16} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Kirim Laporan Aman Sekarang</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  shieldIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFE4E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  choiceBtnActiveRose: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FB7185',
  },
  choiceBtnActiveSlate: {
    backgroundColor: '#E2E8F0',
    borderColor: '#475569',
  },
  choiceBtnActiveRed: {
    backgroundColor: '#DC2626',
    borderColor: '#B91C1C',
  },
  choiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  choiceTextActiveRose: {
    color: '#BE123C',
  },
  choiceTextActiveSlate: {
    color: '#0F172A',
  },
  choiceTextActiveRed: {
    color: '#FFFFFF',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  catChipActive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#F43F5E',
  },
  catChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  catChipTextActive: {
    color: '#BE123C',
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  textArea: {
    height: 92,
    textAlignVertical: 'top',
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
  },
  photoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 8,
  },
  photoThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  removePhotoBtn: {
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
  },
  anonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  anonTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
  anonDesc: {
    fontSize: 11,
    color: '#115E59',
    marginTop: 3,
    lineHeight: 15,
  },
  submitBtn: {
    marginTop: 16,
    backgroundColor: '#E11D48',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cameraContainer: {
    padding: 16,
  },
  cameraView: {
    width: '100%',
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
  },
  cameraActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  camBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  camBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
