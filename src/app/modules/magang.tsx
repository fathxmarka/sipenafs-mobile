import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Image,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import Colors from '../../constants/Colors';
import { Toast, ToastType } from '../../components/ui/Toast';

type MagangTab = 'ringkasan' | 'jurnal' | 'presensi' | 'kunjungan';

export default function MagangModuleScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const cameraRef = useRef<CameraView | null>(null);
  const [camPermission, requestCamPermission] = useCameraPermissions();

  const [activeTab, setActiveTab] = useState<MagangTab>('ringkasan');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStudentOrParent, setIsStudentOrParent] = useState(false);
  const [apiUrl, setApiUrl] = useState('');

  const [overview, setOverview] = useState<any>({});
  const [placements, setPlacements] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [attendances, setAttendances] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);

  // Clock attendance state
  const [isClocking, setIsClocking] = useState(false);

  // Journal form modal
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [journalTitle, setJournalTitle] = useState('');
  const [journalTag, setJournalTag] = useState('');
  const [journalDesc, setJournalDesc] = useState('');
  const [journalPhoto, setJournalPhoto] = useState<string | null>(null);
  const [isJournalCameraOpen, setIsJournalCameraOpen] = useState(false);
  const [isSubmittingJournal, setIsSubmittingJournal] = useState(false);

  // Revision modal (guru/pengelola)
  const [revisionJournal, setRevisionJournal] = useState<any>(null);
  const [revisionNote, setRevisionNote] = useState('');

  // Monitoring visit modal (guru/pengelola)
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [visitPlacementId, setVisitPlacementId] = useState('');
  const [visitType, setVisitType] = useState('Kunjungan Lapangan');
  const [visitSummary, setVisitSummary] = useState('');
  const [isSubmittingVisit, setIsSubmittingVisit] = useState(false);

  const [toast, setToast] = useState<{ visible: boolean; message: string; type: ToastType }>({
    visible: false,
    message: '',
    type: 'info',
  });

  const showToast = (message: string, type: ToastType = 'info') => {
    setToast({ visible: true, message, type });
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const storedUser = await SecureStore.getItemAsync('sipena_user');
      if (storedUser) {
        const u = JSON.parse(storedUser);
        const r = String(u.role || '').toLowerCase();
        const isStu = r.includes('siswa') || r.includes('student') || r.includes('ortu') || r.includes('parent') || Boolean(u.student_id && !u.teacher_id);
        setIsStudentOrParent(isStu);
      }

      const url = (await SecureStore.getItemAsync('sipena_api_url')) || '';
      const token = (await SecureStore.getItemAsync('sipena_token')) || '';
      setApiUrl(url);
      if (!url || !token) return;

      const headers = { Authorization: `Bearer ${token}` };
      const [resOv, resPl, resJr, resAtt, resVis] = await Promise.allSettled([
        axios.get(`${url}/api/internships/overview`, { headers }),
        axios.get(`${url}/api/internships/placements`, { headers }),
        axios.get(`${url}/api/internships/journals`, { headers }),
        axios.get(`${url}/api/internships/attendance`, { headers }),
        axios.get(`${url}/api/internships/visits`, { headers }),
      ]);

      if (resOv.status === 'fulfilled' && resOv.value.data?.success) setOverview(resOv.value.data.data || {});
      if (resPl.status === 'fulfilled' && resPl.value.data?.success) setPlacements(resPl.value.data.data || []);
      if (resJr.status === 'fulfilled' && resJr.value.data?.success) setJournals(resJr.value.data.data || []);
      if (resAtt.status === 'fulfilled' && resAtt.value.data?.success) setAttendances(resAtt.value.data.data || []);
      if (resVis.status === 'fulfilled' && resVis.value.data?.success) setVisits(resVis.value.data.data || []);
    } catch (err: any) {
      console.warn('[Magang] Load error:', err?.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const activePlacement = placements.find((p) => p.status === 'Aktif') || placements[0] || null;

  const handleClockAttendance = async (action: 'check-in' | 'check-out') => {
    if (!activePlacement) {
      showToast('Anda belum terdaftar di penempatan magang aktif.', 'warning');
      return;
    }
    setIsClocking(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      const locPerm = await Location.requestForegroundPermissionsAsync();
      if (locPerm.status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      }

      const token = await SecureStore.getItemAsync('sipena_token');
      const res = await axios.post(
        `${apiUrl}/api/internships/attendance/clock`,
        {
          placement_id: activePlacement.id,
          action,
          latitude: lat,
          longitude: lng,
          status: 'Hadir',
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast(res.data?.message || 'Presensi magang berhasil dicatat!', 'success');
      loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal mencatat presensi magang.', 'error');
    } finally {
      setIsClocking(false);
    }
  };

  const handleOpenJournalCamera = async () => {
    if (!camPermission?.granted) {
      const res = await requestCamPermission();
      if (!res.granted) {
        showToast('Izin kamera dibutuhkan untuk mengambil foto bukti kegiatan.', 'warning');
        return;
      }
    }
    setIsJournalCameraOpen(true);
  };

  const handleCaptureJournalPhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const pic = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.4 });
      if (pic?.base64) {
        setJournalPhoto(`data:image/jpeg;base64,${pic.base64}`);
      }
      setIsJournalCameraOpen(false);
    } catch {
      showToast('Gagal mengambil foto kamera.', 'error');
    }
  };

  const handleSubmitJournal = async () => {
    if (!activePlacement) return;
    if (!journalTitle.trim() || journalDesc.trim().length < 5) {
      showToast('Judul dan uraian kegiatan (min. 5 karakter) wajib diisi.', 'warning');
      return;
    }
    setIsSubmittingJournal(true);
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      const res = await axios.post(
        `${apiUrl}/api/internships/journals`,
        {
          placement_id: activePlacement.id,
          activity_title: journalTitle.trim(),
          activity_description: journalDesc.trim(),
          competency_tag: journalTag.trim() || null,
          attachment_base64: journalPhoto,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast(res.data?.message || 'Jurnal kegiatan tersimpan.', 'success');
      setJournalModalOpen(false);
      setJournalTitle('');
      setJournalTag('');
      setJournalDesc('');
      setJournalPhoto(null);
      loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal mengirim jurnal kegiatan.', 'error');
    } finally {
      setIsSubmittingJournal(false);
    }
  };

  const handleReviewJournal = async (journalId: string, status: 'Disetujui' | 'Revisi', feedback = '') => {
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      await axios.put(
        `${apiUrl}/api/internships/journals/${journalId}/review`,
        { teacher_status: status, teacher_feedback: feedback },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast(`Jurnal ${status.toLowerCase()}.`, 'success');
      setRevisionJournal(null);
      setRevisionNote('');
      loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal memperbarui status jurnal.', 'error');
    }
  };

  const handleSubmitVisit = async () => {
    if (!visitPlacementId || !visitSummary.trim()) {
      showToast('Pilih siswa dan isi ringkasan kunjungan.', 'warning');
      return;
    }
    setIsSubmittingVisit(true);
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      const res = await axios.post(
        `${apiUrl}/api/internships/visits`,
        {
          placement_id: visitPlacementId,
          visit_type: visitType,
          summary: visitSummary.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast(res.data?.message || 'Kunjungan berhasil dicatat.', 'success');
      setVisitModalOpen(false);
      setVisitSummary('');
      loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Gagal menyimpan kunjungan.', 'error');
    } finally {
      setIsSubmittingVisit(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <View style={styles.badge}>
            <Ionicons name="briefcase" size={12} color="#0F766E" />
            <Text style={styles.badgeText}>PROGRAM MAGANG</Text>
          </View>
          <Text style={styles.headerTitle}>Magang / PKL Terpadu</Text>
        </View>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            setIsRefreshing(true);
            loadData();
          }}
        >
          <Ionicons name="reload" size={20} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {[
          { id: 'ringkasan', label: 'Penempatan' },
          { id: 'jurnal', label: `Jurnal (${journals.length})` },
          { id: 'presensi', label: `Presensi (${attendances.length})` },
          { id: 'kunjungan', label: `Kunjungan (${visits.length})` },
        ].map((t) => (
          <TouchableOpacity
            key={t.id}
            style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]}
            onPress={() => setActiveTab(t.id as MagangTab)}
          >
            <Text style={[styles.tabText, activeTab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#0F766E" />
          <Text style={styles.mutedText}>Memuat data Program Magang...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 36 }}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { setIsRefreshing(true); loadData(); }} colors={['#0F766E']} />}
        >
          {activeTab === 'ringkasan' && (
            <View style={{ gap: 12 }}>
              {!isStudentOrParent && (
                <View style={styles.kpiRow}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.active_placements ?? 0}</Text>
                    <Text style={styles.kpiLbl}>Aktif Magang</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.today_checked_in ?? 0}</Text>
                    <Text style={styles.kpiLbl}>Hadir Hari Ini</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={[styles.kpiVal, { color: '#D97706' }]}>{overview.pending_journals ?? 0}</Text>
                    <Text style={styles.kpiLbl}>Jurnal Pending</Text>
                  </View>
                </View>
              )}

              {isStudentOrParent && activePlacement && (
                <View style={styles.heroCard}>
                  <Text style={styles.heroLabel}>{activePlacement.program_name} • {activePlacement.status}</Text>
                  <Text style={styles.heroTitle}>{activePlacement.partner?.name || 'Mitra Magang'}</Text>
                  <Text style={styles.heroSub}>{activePlacement.partner?.address || 'Alamat belum tersedia'}</Text>
                  <Text style={styles.heroSub}>Pembimbing Sekolah: {activePlacement.supervisor_teacher_name || '-'}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <TouchableOpacity
                      style={[styles.clockBtn, { backgroundColor: '#FFFFFF' }]}
                      disabled={isClocking}
                      onPress={() => handleClockAttendance('check-in')}
                    >
                      <Ionicons name="location" size={15} color="#0F766E" />
                      <Text style={{ color: '#0F766E', fontSize: 12, fontWeight: '800' }}>Absen Masuk</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.clockBtn, { backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' }]}
                      disabled={isClocking}
                      onPress={() => handleClockAttendance('check-out')}
                    >
                      <Ionicons name="log-out-outline" size={15} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>Absen Pulang</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {placements.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="briefcase-outline" size={38} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Belum Ada Penempatan Magang</Text>
                  <Text style={styles.mutedText}>Data penempatan mitra magang akan tampil di sini.</Text>
                </View>
              ) : (
                placements.map((pl) => (
                  <View key={pl.id} style={styles.card}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.cardTitle}>{pl.student_name}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{pl.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.cardSub}>{pl.partner?.name || '-'} ({pl.role_or_division || 'Peserta'})</Text>
                    <Text style={styles.cardMeta}>Pembimbing: {pl.supervisor_teacher_name || '-'} • Mitra: {pl.dudi_mentor_name || '-'}</Text>
                    {pl.evaluation && (
                      <View style={styles.evalBox}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#065F46' }}>
                          Nilai Akhir: {pl.evaluation.final_score ?? '-'} ({pl.evaluation.predicate || '-'})
                          {pl.evaluation.certificate_number ? ` • No: ${pl.evaluation.certificate_number}` : ''}
                        </Text>
                      </View>
                    )}
                    {!isStudentOrParent && (
                      <TouchableOpacity
                        style={styles.secondaryBtn}
                        onPress={() => {
                          setVisitPlacementId(pl.id);
                          setVisitModalOpen(true);
                        }}
                      >
                        <Ionicons name="clipboard-outline" size={14} color="#0F766E" />
                        <Text style={styles.secondaryBtnText}>Catat Kunjungan Pembimbing</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'jurnal' && (
            <View style={{ gap: 10 }}>
              {isStudentOrParent && activePlacement && (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setJournalModalOpen(true)}>
                  <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Isi Logbook / Jurnal Hari Ini</Text>
                </TouchableOpacity>
              )}
              {journals.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>Belum Ada Jurnal Kegiatan</Text>
                </View>
              ) : (
                journals.map((j) => (
                  <View key={j.id} style={styles.card}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.cardMeta}>
                        {new Date(j.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} • {j.student_name}
                      </Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{j.teacher_status}</Text>
                      </View>
                    </View>
                    <Text style={styles.cardTitle}>{j.activity_title}</Text>
                    <Text style={styles.cardBody}>{j.activity_description}</Text>
                    {j.attachment_url && (
                      <TouchableOpacity
                        onPress={() => {
                          const u = j.attachment_url.startsWith('http') ? j.attachment_url : `${apiUrl}${j.attachment_url}`;
                          Linking.openURL(u);
                        }}
                        style={{ marginTop: 6 }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#2563EB' }}>Lihat Foto Dokumentasi</Text>
                      </TouchableOpacity>
                    )}
                    {j.teacher_feedback && (
                      <View style={styles.feedbackBox}>
                        <Text style={{ fontSize: 11, color: '#0F766E' }}>Catatan Guru: {j.teacher_feedback}</Text>
                      </View>
                    )}
                    {!isStudentOrParent && (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <TouchableOpacity
                          style={[styles.actionMiniBtn, { backgroundColor: '#059669' }]}
                          onPress={() => handleReviewJournal(j.id, 'Disetujui')}
                        >
                          <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>Setujui</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionMiniBtn, { backgroundColor: '#FFF1F2', borderWidth: 1, borderColor: '#FECDD3' }]}
                          onPress={() => {
                            setRevisionJournal(j);
                            setRevisionNote(j.teacher_feedback || '');
                          }}
                        >
                          <Text style={{ color: '#BE123C', fontSize: 11, fontWeight: '700' }}>Minta Revisi</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'presensi' && (
            <View style={{ gap: 10 }}>
              {attendances.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>Belum Ada Catatan Presensi Magang</Text>
                </View>
              ) : (
                attendances.map((a) => (
                  <View key={a.id} style={styles.card}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={styles.cardTitle}>{a.student_name}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: a.is_within_radius ? '#059669' : '#DC2626' }}>
                        {a.status}{a.distance_meters_in !== null ? ` (${a.distance_meters_in} m)` : ''}
                      </Text>
                    </View>
                    <Text style={styles.cardMeta}>
                      {new Date(a.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} • {a.partner_name}
                    </Text>
                    <Text style={styles.cardSub}>Masuk: {a.check_in_time || '-'} • Pulang: {a.check_out_time || '-'}</Text>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'kunjungan' && (
            <View style={{ gap: 10 }}>
              {!isStudentOrParent && placements.length > 0 && (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    setVisitPlacementId(placements[0].id);
                    setVisitModalOpen(true);
                  }}
                >
                  <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Catat Kunjungan Baru</Text>
                </TouchableOpacity>
              )}
              {visits.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>Belum Ada Catatan Kunjungan</Text>
                </View>
              ) : (
                visits.map((v) => (
                  <View key={v.id} style={styles.card}>
                    <Text style={styles.cardMeta}>
                      {new Date(v.visit_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} • {v.visit_type}
                    </Text>
                    <Text style={styles.cardTitle}>{v.student_name} — {v.partner_name}</Text>
                    <Text style={styles.cardBody}>{v.summary}</Text>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal Tambah Jurnal Siswa */}
      <Modal visible={journalModalOpen} transparent animationType="slide" onRequestClose={() => setJournalModalOpen(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Logbook / Jurnal Harian</Text>
              <TouchableOpacity onPress={() => { setIsJournalCameraOpen(false); setJournalModalOpen(false); }}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {isJournalCameraOpen ? (
              <View style={{ padding: 16 }}>
                <CameraView ref={cameraRef} style={{ height: 280, borderRadius: 14, overflow: 'hidden' }} facing="back" />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.actionMiniBtn, { backgroundColor: '#64748B', paddingVertical: 12 }]} onPress={() => setIsJournalCameraOpen(false)}>
                    <Text style={{ color: '#FFF', fontWeight: '700' }}>Kembali</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.actionMiniBtn, { flex: 1, backgroundColor: '#0F766E', paddingVertical: 12 }]} onPress={handleCaptureJournalPhoto}>
                    <Text style={{ color: '#FFF', fontWeight: '700' }}>Ambil Foto Dokumentasi</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
                <TextInput style={styles.input} placeholder="Judul Kegiatan Hari Ini *" placeholderTextColor="#94A3B8" value={journalTitle} onChangeText={setJournalTitle} />
                <TextInput style={styles.input} placeholder="Divisi / Kompetensi (Opsional)" placeholderTextColor="#94A3B8" value={journalTag} onChangeText={setJournalTag} />
                <TextInput
                  style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Uraian kegiatan & hasil kerja (min. 5 karakter) *"
                  placeholderTextColor="#94A3B8"
                  value={journalDesc}
                  onChangeText={setJournalDesc}
                />
                {journalPhoto ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Image source={{ uri: journalPhoto }} style={{ width: 48, height: 48, borderRadius: 8 }} />
                    <Text style={{ flex: 1, fontSize: 12, fontWeight: '600' }}>Foto terlampir</Text>
                    <TouchableOpacity onPress={() => setJournalPhoto(null)}><Text style={{ color: '#DC2626', fontWeight: '700', fontSize: 12 }}>Hapus</Text></TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.secondaryBtn} onPress={handleOpenJournalCamera}>
                    <Ionicons name="camera-outline" size={16} color="#0F766E" />
                    <Text style={styles.secondaryBtnText}>Foto Dokumentasi Kamera</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.primaryBtn} disabled={isSubmittingJournal} onPress={handleSubmitJournal}>
                  {isSubmittingJournal ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryBtnText}>Simpan Jurnal</Text>}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Catatan Revisi */}
      <Modal visible={Boolean(revisionJournal)} transparent animationType="slide" onRequestClose={() => setRevisionJournal(null)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8, padding: 16, gap: 10 }]}>
            <Text style={styles.modalTitle}>Catatan Revisi Jurnal</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              multiline
              placeholder="Tuliskan hal yang perlu diperbaiki siswa..."
              value={revisionNote}
              onChangeText={setRevisionNote}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => setRevisionJournal(null)}>
                <Text style={styles.secondaryBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={() => handleReviewJournal(revisionJournal.id, 'Revisi', revisionNote)}>
                <Text style={styles.primaryBtnText}>Kirim Revisi</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Kunjungan Pembimbing */}
      <Modal visible={visitModalOpen} transparent animationType="slide" onRequestClose={() => setVisitModalOpen(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8, padding: 16, gap: 10 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Catat Kunjungan / Monitoring</Text>
              <TouchableOpacity onPress={() => setVisitModalOpen(false)}><Ionicons name="close" size={22} color="#64748B" /></TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['Kunjungan Lapangan', 'Monitoring Daring'].map((vt) => (
                <TouchableOpacity
                  key={vt}
                  style={[styles.secondaryBtn, { flex: 1 }, visitType === vt && { backgroundColor: '#CCFBF1' }]}
                  onPress={() => setVisitType(vt)}
                >
                  <Text style={styles.secondaryBtnText}>{vt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 88, textAlignVertical: 'top' }]}
              multiline
              placeholder="Ringkasan hasil monitoring siswa di lokasi mitra..."
              value={visitSummary}
              onChangeText={setVisitSummary}
            />
            <TouchableOpacity style={styles.primaryBtn} disabled={isSubmittingVisit} onPress={handleSubmitVisit}>
              {isSubmittingVisit ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryBtnText}>Simpan Kunjungan</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Toast visible={toast.visible} message={toast.message} type={toast.type} onDismiss={() => setToast((p) => ({ ...p, visible: false }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  iconBtn: { padding: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDFA', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginBottom: 2 },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
  headerTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  tabBar: { flexDirection: 'row', backgroundColor: '#FFF', padding: 8, gap: 6, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: '#F1F5F9' },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFF' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  mutedText: { fontSize: 12, color: '#64748B' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' },
  kpiVal: { fontSize: 18, fontWeight: '900', color: '#0F766E' },
  kpiLbl: { fontSize: 10, color: '#64748B', fontWeight: '600', marginTop: 2 },
  heroCard: { backgroundColor: '#0F766E', borderRadius: 16, padding: 16 },
  heroLabel: { fontSize: 10, fontWeight: '800', color: '#99F6E4', textTransform: 'uppercase' },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#FFF', marginTop: 4 },
  heroSub: { fontSize: 11, color: '#CCFBF1', marginTop: 2 },
  clockBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  card: { backgroundColor: '#FFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 12, fontWeight: '600', color: '#334155' },
  cardMeta: { fontSize: 11, color: '#64748B' },
  cardBody: { fontSize: 12, color: '#1E293B', lineHeight: 17, marginTop: 2 },
  statusPill: { backgroundColor: '#F0FDFA', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#99F6E4' },
  statusPillText: { fontSize: 10, fontWeight: '700', color: '#0F766E' },
  evalBox: { marginTop: 6, backgroundColor: '#ECFDF5', padding: 8, borderRadius: 8 },
  feedbackBox: { marginTop: 6, backgroundColor: '#F0FDFA', padding: 8, borderRadius: 8 },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 6 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#334155' },
  primaryBtn: { backgroundColor: '#0F766E', borderRadius: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  secondaryBtn: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 },
  secondaryBtnText: { color: '#0F766E', fontSize: 11, fontWeight: '700' },
  actionMiniBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
});
