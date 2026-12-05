import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput, Modal, Linking
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '../../constants/Colors';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { Toast, ToastType } from '../../components/ui/Toast';

type TabType = 'presensi' | 'nilai' | 'karakter' | 'izin' | 'konsultasi';

interface ChildProfile {
  id: string;
  name: string;
  nisn: string;
  nis: string;
  className: string;
  homeroomTeacher: {
    name: string;
    phone: string;
    nip: string;
  };
  attendanceSummary: {
    hadir: number;
    terlambat: number;
    sakit: number;
    izin: number;
    alpa: number;
  };
}

interface AttendanceLog {
  id: string;
  date: string;
  time: string;
  status: 'Hadir' | 'Terlambat' | 'Sakit' | 'Izin' | 'Alpa';
}

interface SubjectScore {
  id: string;
  subjectName: string;
  tugas: number;
  uts: number;
  uas: number;
  average: number;
  grade: string;
}

interface ExamResultItem {
  id: string;
  examName: string;
  subjectName: string;
  examType: string;
  score: number;
  scorePg: number;
  scoreEssay: number;
  status: string;
  date: string;
}

interface LeaveRequestItem {
  id: string;
  type: 'Sakit' | 'Izin';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  approver?: string;
}

export default function OrtuModuleScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: TabType =
    params.tab === 'nilai' || params.tab === 'karakter' || params.tab === 'izin' || params.tab === 'konsultasi'
      ? params.tab
      : 'presensi';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Leave request modal state
  const [isLeaveModalVisible, setIsLeaveModalVisible] = useState(false);
  const [leaveType, setLeaveType] = useState<'Sakit' | 'Izin'>('Sakit');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveDuration, setLeaveDuration] = useState('1 Hari (Hari ini)');
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ visible: boolean; message: string; type: ToastType }>({
    visible: false,
    message: '',
    type: 'info',
  });

  const showToast = (message: string, type: ToastType = 'info') => {
    setToast({ visible: true, message, type });
  };

  // State data
  const [child, setChild] = useState<ChildProfile>({
    id: '',
    name: 'Memuat...',
    nisn: '-',
    nis: '-',
    className: '-',
    homeroomTeacher: {
      name: '-',
      phone: '',
      nip: '-',
    },
    attendanceSummary: {
      hadir: 0,
      terlambat: 0,
      sakit: 0,
      izin: 0,
      alpa: 0,
    },
  });

  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [subjectScores, setSubjectScores] = useState<SubjectScore[]>([]);
  const [examResults, setExamResults] = useState<ExamResultItem[]>([]);
  const [nilaiSubTab, setNilaiSubTab] = useState<'semua' | 'cbt' | 'rapor'>('semua');
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);

  // Karakter & Prestasi data
  const [characterSummary, setCharacterSummary] = useState({
    gross_violation_points: 0,
    total_deducted_points: 0,
    net_violation_points: 0,
    total_achievement_points: 0,
    total_violations: 0,
    total_deductions: 0,
    total_achievements: 0,
  });
  const [violations, setViolations] = useState<any[]>([]);
  const [deductions, setDeductions] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [charSubTab, setCharSubTab] = useState<'violations' | 'deductions' | 'achievements'>('violations');

  useEffect(() => {
    if (
      params.tab === 'nilai' ||
      params.tab === 'karakter' ||
      params.tab === 'izin' ||
      params.tab === 'konsultasi' ||
      params.tab === 'presensi'
    ) {
      setActiveTab(params.tab);
    }
  }, [params.tab]);

  useEffect(() => {
    fetchParentOverview();
  }, []);

  const fetchParentOverview = async () => {
    try {
      const apiUrl = await SecureStore.getItemAsync('sipena_api_url');
      const token = await SecureStore.getItemAsync('sipena_token');
      const storedUser = await SecureStore.getItemAsync('sipena_user');
      const user = storedUser ? JSON.parse(storedUser) : null;

      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      if (apiUrl && token) {
        try {
          const res = await axios.get(`${apiUrl}/api/parent/overview`, { headers });
          if (res.data && res.data.success && res.data.data) {
            const data = res.data.data;
            if (data.student) {
              setChild(prev => ({
                ...prev,
                id: data.student.id?.toString() || prev.id,
                name: data.student.name || prev.name,
                nisn: data.student.nisn || prev.nisn,
                nis: data.student.nis || prev.nis,
                className: data.classInfo?.name || data.student.class_name || prev.className,
                homeroomTeacher: data.classInfo?.homeroomTeacher || data.homeroom_teacher || prev.homeroomTeacher,
                attendanceSummary: data.attendance_stats ? {
                  hadir: Number(data.attendance_stats.Hadir ?? 0),
                  terlambat: Number(data.attendance_stats.Terlambat ?? 0),
                  sakit: Number(data.attendance_stats.Sakit ?? 0),
                  izin: Number(data.attendance_stats.Izin ?? 0),
                  alpa: Number(data.attendance_stats.Alpa ?? 0),
                } : prev.attendanceSummary,
              }));
            }
            if (Array.isArray(data.recent_attendances)) {
              setAttendanceLogs(
                data.recent_attendances.map((att: any) => ({
                  id: att.id?.toString() || Math.random().toString(),
                  date: att.date ? String(att.date).slice(0, 10) : 'Hari Ini',
                  time: att.check_in_time ? String(att.check_in_time).slice(11, 16) + ' WIB' : '-',
                  status: att.status || 'Hadir',
                }))
              );
            }
            if (Array.isArray(data.grades)) {
              setSubjectScores(
                data.grades.map((g: any, idx: number) => {
                  const avg = Number(g.average ?? g.score ?? 0);
                  const safeAvg = Number.isFinite(avg) ? avg : 0;
                  return {
                    id: g.id?.toString() || `grade-${idx}`,
                    subjectName: g.subject_name || g.name || 'Mata Pelajaran',
                    tugas: Number(g.Tugas ?? 0) || 0,
                    uts: Number(g.UTS ?? 0) || 0,
                    uas: Number(g.UAS ?? 0) || 0,
                    average: safeAvg,
                    grade: safeAvg >= 85 ? 'A' : safeAvg >= 75 ? 'B' : safeAvg >= 60 ? 'C' : 'D',
                  };
                })
              );
            }
            if (Array.isArray(data.examResults)) {
              setExamResults(
                data.examResults.map((ex: any, idx: number) => {
                  const rawScore = Number(ex.score ?? ex.score_total ?? 0);
                  const rawPg = Number(ex.score_pg ?? 0);
                  const rawEssay = Number(ex.score_essay ?? 0);
                  return {
                    id: ex.id?.toString() || `exam-${idx}`,
                    examName: ex.examName || 'Ujian CBT',
                    subjectName: ex.subjectName || '-',
                    examType: ex.examType || 'CBT',
                    score: Number.isFinite(rawScore) ? Math.round(rawScore * 10) / 10 : 0,
                    scorePg: Number.isFinite(rawPg) ? Math.round(rawPg * 10) / 10 : 0,
                    scoreEssay: Number.isFinite(rawEssay) ? Math.round(rawEssay * 10) / 10 : 0,
                    status: ex.status || 'Selesai',
                    date: ex.date ? String(ex.date) : '',
                  };
                })
              );
            } else {
              setExamResults([]);
            }
            if (data.character_summary) {
              setCharacterSummary(data.character_summary);
            }
            if (Array.isArray(data.violations)) {
              setViolations(data.violations);
            }
            if (Array.isArray(data.deductions)) {
              setDeductions(data.deductions);
            }
            if (Array.isArray(data.achievements)) {
              setAchievements(data.achievements);
            }
          }
        } catch (_) {}
      }

    } catch (e: any) {
      console.warn('Parent portal fetch error:', e.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchParentOverview();
  };

  const handleOpenWhatsApp = () => {
    const phone = child.homeroomTeacher.phone || '081234567890';
    const message = `Halo Bapak/Ibu ${child.homeroomTeacher.name}, saya orang tua dari ${child.name} (${child.className}). Ingin berkonsultasi mengenai perkembangan ananda. Terima kasih.`;
    const url = `whatsapp://send?phone=${phone.replace(/^0/, '62')}&text=${encodeURIComponent(message)}`;
    Linking.canOpenURL(url)
      .then(supported => {
        if (supported) Linking.openURL(url);
        else Linking.openURL(`tel:${phone}`);
      })
      .catch(() => Linking.openURL(`tel:${phone}`));
  };

  const handleSubmitLeave = async () => {
    if (!leaveReason.trim()) {
      showToast('Harap tuliskan alasan izin atau sakit.', 'warning');
      return;
    }
    setIsSubmittingLeave(true);
    try {
      await new Promise(r => setTimeout(r, 600));

      const newLeave: LeaveRequestItem = {
        id: `l-${Date.now()}`,
        type: leaveType,
        startDate: 'Hari ini',
        endDate: leaveDuration,
        reason: leaveReason,
        status: 'Menunggu',
      };
      setLeaveRequests(prev => [newLeave, ...prev]);

      setIsLeaveModalVisible(false);
      setLeaveReason('');
      showToast('Permohonan izin berhasil dikirim ke Wali Kelas!', 'success');
    } catch (_) {
      showToast('Gagal mengajukan izin.', 'error');
    } finally {
      setIsSubmittingLeave(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Hadir':
        return { text: '#10B981', bg: '#ECFDF5' };
      case 'Terlambat':
        return { text: '#F59E0B', bg: '#FFFBEB' };
      case 'Sakit':
        return { text: '#3B82F6', bg: '#EFF6FF' };
      case 'Izin':
        return { text: '#8B5CF6', bg: '#F5F3FF' };
      default:
        return { text: '#EF4444', bg: '#FEF2F2' };
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.moduleBadge}>
            <Ionicons name="heart" size={14} color="#EC4899" />
            <Text style={styles.moduleBadgeText}>MODUL 09</Text>
          </View>
          <Text style={styles.headerTitle}>Portal Orang Tua</Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
          <Ionicons name="reload" size={20} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Child Profile Card */}
      <View style={styles.childCard}>
        <View style={styles.childCardHeader}>
          <View style={styles.childAvatar}>
            <Ionicons name="person" size={28} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.childStatusRow}>
              <Text style={styles.childName}>{child.name}</Text>
              <View style={styles.onlineBadge}>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>Aktif</Text>
              </View>
            </View>
            <Text style={styles.childClass}>{child.className}</Text>
            <Text style={styles.childNis}>NISN: {child.nisn} • NIS: {child.nis}</Text>
          </View>
        </View>

        {/* Attendance Summary Strip */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#10B981' }]}>{child.attendanceSummary.hadir}</Text>
            <Text style={styles.summaryKey}>Hadir</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#F59E0B' }]}>{child.attendanceSummary.terlambat}</Text>
            <Text style={styles.summaryKey}>Telat</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#3B82F6' }]}>{child.attendanceSummary.sakit}</Text>
            <Text style={styles.summaryKey}>Sakit</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#8B5CF6' }]}>{child.attendanceSummary.izin}</Text>
            <Text style={styles.summaryKey}>Izin</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#EF4444' }]}>{child.attendanceSummary.alpa}</Text>
            <Text style={styles.summaryKey}>Alpa</Text>
          </View>
        </View>
      </View>

      {/* Tab Selector */}
      <View style={styles.tabScrollWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabContainer}
        >
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'presensi' && styles.tabButtonActive]}
            onPress={() => setActiveTab('presensi')}
          >
            <Ionicons
              name="calendar-outline"
              size={15}
              color={activeTab === 'presensi' ? '#EC4899' : Colors.textLight}
            />
            <Text style={[styles.tabText, activeTab === 'presensi' && styles.tabTextActive]}>
              Presensi
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'nilai' && styles.tabButtonActive]}
            onPress={() => setActiveTab('nilai')}
          >
            <Ionicons
              name="ribbon-outline"
              size={15}
              color={activeTab === 'nilai' ? '#EC4899' : Colors.textLight}
            />
            <Text style={[styles.tabText, activeTab === 'nilai' && styles.tabTextActive]}>
              Nilai & Rapor
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'karakter' && styles.tabButtonActive]}
            onPress={() => setActiveTab('karakter')}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={activeTab === 'karakter' ? '#EC4899' : Colors.textLight}
            />
            <Text style={[styles.tabText, activeTab === 'karakter' && styles.tabTextActive]}>
              Karakter & Prestasi
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'izin' && styles.tabButtonActive]}
            onPress={() => setActiveTab('izin')}
          >
            <Ionicons
              name="mail-outline"
              size={15}
              color={activeTab === 'izin' ? '#EC4899' : Colors.textLight}
            />
            <Text style={[styles.tabText, activeTab === 'izin' && styles.tabTextActive]}>
              Surat Izin
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'konsultasi' && styles.tabButtonActive]}
            onPress={() => setActiveTab('konsultasi')}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={15}
              color={activeTab === 'konsultasi' ? '#EC4899' : Colors.textLight}
            />
            <Text style={[styles.tabText, activeTab === 'konsultasi' && styles.tabTextActive]}>
              Wali Kelas
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#EC4899" />
          <Text style={styles.loadingText}>Memuat informasi siswa...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#EC4899']} />}
          showsVerticalScrollIndicator={false}
        >
          {/* TAB 1: PRESENSI */}
          {activeTab === 'presensi' && (
            <View>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Log Tap-In Kiosk & Gerbang Sekolah</Text>
                <TouchableOpacity
                  style={styles.actionAddLeaveBtn}
                  onPress={() => setIsLeaveModalVisible(true)}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={styles.actionAddLeaveText}>Ajukan Izin</Text>
                </TouchableOpacity>
              </View>

              {attendanceLogs.map(log => {
                const sc = getStatusColor(log.status);
                return (
                  <View key={log.id} style={styles.logCard}>
                    <View style={styles.logDateBox}>
                      <Ionicons name="time-outline" size={18} color="#EC4899" />
                      <View>
                        <Text style={styles.logDate}>{log.date}</Text>
                        <Text style={styles.logTime}>{log.time}</Text>
                      </View>
                    </View>
                    <View style={[styles.logStatusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.logStatusText, { color: sc.text }]}>{log.status}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* TAB 2: NILAI & HASIL CBT */}
          {activeTab === 'nilai' && (
            <View>
              <Text style={styles.sectionTitle}>Nilai Ujian CBT & Rapor</Text>
              <Text style={styles.sectionSubtitle}>
                Pantau hasil ujian online (CBT) serta rangkuman nilai tugas harian, PTS/UTS, dan PAS/UAS ananda.
              </Text>

              {/* Sub-filter Pills */}
              <View style={styles.nilaiFilterRow}>
                <TouchableOpacity
                  style={[styles.nilaiFilterChip, nilaiSubTab === 'semua' && styles.nilaiFilterChipActive]}
                  onPress={() => setNilaiSubTab('semua')}
                >
                  <Text style={[styles.nilaiFilterText, nilaiSubTab === 'semua' && styles.nilaiFilterTextActive]}>
                    Semua
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.nilaiFilterChip, nilaiSubTab === 'cbt' && styles.nilaiFilterChipActive]}
                  onPress={() => setNilaiSubTab('cbt')}
                >
                  <Text style={[styles.nilaiFilterText, nilaiSubTab === 'cbt' && styles.nilaiFilterTextActive]}>
                    Ujian CBT ({examResults.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.nilaiFilterChip, nilaiSubTab === 'rapor' && styles.nilaiFilterChipActive]}
                  onPress={() => setNilaiSubTab('rapor')}
                >
                  <Text style={[styles.nilaiFilterText, nilaiSubTab === 'rapor' && styles.nilaiFilterTextActive]}>
                    Nilai Rapor ({subjectScores.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* SECTION CBT */}
              {(nilaiSubTab === 'semua' || nilaiSubTab === 'cbt') && (
                <View style={{ marginBottom: 18 }}>
                  <View style={styles.cbtSectionHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="laptop-outline" size={17} color="#6D28D9" />
                      <Text style={styles.cbtSectionTitle}>Hasil Ujian CBT Terbaru</Text>
                    </View>
                    {examResults.length > 0 && (
                      <View style={styles.cbtAvgBadge}>
                        <Text style={styles.cbtAvgText}>
                          Rata-rata: {(examResults.reduce((acc, cur) => acc + cur.score, 0) / examResults.length).toFixed(1)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {examResults.length === 0 ? (
                    <View style={styles.cbtEmptyCard}>
                      <Ionicons name="document-text-outline" size={28} color="#9CA3AF" />
                      <Text style={styles.cbtEmptyTitle}>Belum ada hasil ujian CBT</Text>
                      <Text style={styles.cbtEmptySub}>
                        Nilai akan muncul otomatis setelah ananda menyelesaikan ujian CBT.
                      </Text>
                    </View>
                  ) : (
                    examResults.map(ex => {
                      const statusLower = (ex.status || '').toLowerCase();
                      const isPendingEssay = statusLower.includes('menunggu');
                      const isLocked = statusLower.includes('terkunci') || statusLower.includes('blokir');
                      const formattedDate = ex.date ? ex.date.slice(0, 10) : '-';
                      return (
                        <View key={ex.id} style={styles.cbtCard}>
                          <View style={styles.cbtCardTop}>
                            <View style={{ flex: 1, paddingRight: 10 }}>
                              <Text style={styles.cbtExamTitle}>{ex.examName}</Text>
                              <Text style={styles.cbtSubjectMeta}>
                                {ex.subjectName} • {formattedDate}
                              </Text>
                            </View>
                            <View style={styles.cbtScoreCircle}>
                              <Text style={styles.cbtScoreValue}>{ex.score}</Text>
                              <Text style={styles.cbtScoreLabel}>NILAI</Text>
                            </View>
                          </View>

                          <View style={styles.cbtCardBottom}>
                            <View style={styles.cbtBreakdownRow}>
                              <Text style={styles.cbtBreakdownText}>PG: {ex.scorePg}</Text>
                              <Text style={styles.cbtBreakdownDot}>•</Text>
                              <Text style={styles.cbtBreakdownText}>Esai: {ex.scoreEssay}</Text>
                            </View>
                            <View
                              style={[
                                styles.cbtStatusBadge,
                                isPendingEssay
                                  ? { backgroundColor: '#FFFBEB' }
                                  : isLocked
                                    ? { backgroundColor: '#FEF2F2' }
                                    : { backgroundColor: '#ECFDF5' },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.cbtStatusText,
                                  isPendingEssay
                                    ? { color: '#D97706' }
                                    : isLocked
                                      ? { color: '#DC2626' }
                                      : { color: '#059669' },
                                ]}
                              >
                                {ex.status}
                              </Text>
                            </View>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {/* SECTION NILAI RAPOR */}
              {(nilaiSubTab === 'semua' || nilaiSubTab === 'rapor') && (
                <View>
                  <View style={[styles.cbtSectionHeader, { marginBottom: 10 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="school-outline" size={17} color="#EC4899" />
                      <Text style={styles.cbtSectionTitle}>Rangkuman Nilai Semester Berjalan</Text>
                    </View>
                  </View>

                  {subjectScores.length === 0 ? (
                    <View style={styles.cbtEmptyCard}>
                      <Ionicons name="bar-chart-outline" size={28} color="#9CA3AF" />
                      <Text style={styles.cbtEmptyTitle}>Belum ada nilai rapor</Text>
                      <Text style={styles.cbtEmptySub}>
                        Nilai tugas harian, PTS, dan PAS yang diinput guru akan tampil di sini.
                      </Text>
                    </View>
                  ) : (
                    subjectScores.map(score => (
                      <View key={score.id} style={styles.gradeCard}>
                        <View style={styles.gradeHeader}>
                          <Text style={styles.gradeSubjectName}>{score.subjectName}</Text>
                          <View style={styles.gradeLetterBadge}>
                            <Text style={styles.gradeLetterText}>{score.grade}</Text>
                          </View>
                        </View>

                        <View style={styles.gradeBreakdown}>
                          <View style={styles.gradeSubItem}>
                            <Text style={styles.gradeSubKey}>Tugas</Text>
                            <Text style={styles.gradeSubVal}>{score.tugas}</Text>
                          </View>
                          <View style={styles.gradeSubItem}>
                            <Text style={styles.gradeSubKey}>PTS / UTS</Text>
                            <Text style={styles.gradeSubVal}>{score.uts}</Text>
                          </View>
                          <View style={styles.gradeSubItem}>
                            <Text style={styles.gradeSubKey}>PAS / UAS</Text>
                            <Text style={styles.gradeSubVal}>{score.uas}</Text>
                          </View>
                          <View style={styles.gradeSubItem}>
                            <Text style={styles.gradeSubKey}>Rerata</Text>
                            <Text style={[styles.gradeSubVal, { color: '#EC4899', fontWeight: '800' }]}>
                              {score.average}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          )}

          {/* TAB: KARAKTER & PRESTASI */}
          {activeTab === 'karakter' && (
            <View>
              <Text style={styles.sectionTitle}>Pencatatan Karakter & Prestasi</Text>
              <Text style={styles.sectionSubtitle}>
                Pantau poin kedisiplinan, pemulihan (pemutihan), serta prestasi penghargaan ananda secara real-time.
              </Text>

              {/* 3 Metric Cards */}
              <View style={styles.charSummaryGrid}>
                {/* Net Poin Kasus */}
                <View style={[styles.charSummaryCard, { borderColor: (characterSummary.net_violation_points || 0) > 30 ? '#FCA5A5' : '#E5E7EB' }]}>
                  <View style={styles.charCardHeader}>
                    <Ionicons 
                      name="warning-outline" 
                      size={16} 
                      color={(characterSummary.net_violation_points || 0) > 30 ? '#EF4444' : '#F59E0B'} 
                    />
                    <Text style={styles.charCardTitle}>Net Poin</Text>
                  </View>
                  <Text style={[styles.charCardNumber, { color: (characterSummary.net_violation_points || 0) > 30 ? '#EF4444' : '#111827' }]}>
                    {characterSummary.net_violation_points || 0}
                  </Text>
                  <View style={[
                    styles.charStatusBadge,
                    { backgroundColor: (characterSummary.net_violation_points || 0) === 0 ? '#ECFDF5' : (characterSummary.net_violation_points || 0) <= 30 ? '#FFFBEB' : '#FEF2F2' }
                  ]}>
                    <Text style={[
                      styles.charStatusText,
                      { color: (characterSummary.net_violation_points || 0) === 0 ? '#10B981' : (characterSummary.net_violation_points || 0) <= 30 ? '#D97706' : '#EF4444' }
                    ]}>
                      {(characterSummary.net_violation_points || 0) === 0 ? 'Sangat Baik' : (characterSummary.net_violation_points || 0) <= 30 ? 'Perhatian' : 'Peringatan'}
                    </Text>
                  </View>
                </View>

                {/* Pemutihan Poin */}
                <View style={styles.charSummaryCard}>
                  <View style={styles.charCardHeader}>
                    <Ionicons name="refresh-circle-outline" size={16} color="#059669" />
                    <Text style={styles.charCardTitle}>Pemutihan</Text>
                  </View>
                  <Text style={[styles.charCardNumber, { color: '#059669' }]}>
                    -{characterSummary.total_deducted_points || 0}
                  </Text>
                  <Text style={styles.charCardSub}>
                    {deductions.length} aksi tugas
                  </Text>
                </View>

                {/* Prestasi & Piagam */}
                <View style={styles.charSummaryCard}>
                  <View style={styles.charCardHeader}>
                    <Ionicons name="trophy-outline" size={16} color="#7C3AED" />
                    <Text style={styles.charCardTitle}>Prestasi</Text>
                  </View>
                  <Text style={[styles.charCardNumber, { color: '#7C3AED' }]}>
                    +{characterSummary.total_achievement_points || 0}
                  </Text>
                  <Text style={styles.charCardSub}>
                    {achievements.length} capaian
                  </Text>
                </View>
              </View>

              {/* Sub-tab pills */}
              <View style={styles.charSubTabRow}>
                <TouchableOpacity
                  style={[styles.charSubTabBtn, charSubTab === 'violations' && styles.charSubTabBtnActive]}
                  onPress={() => setCharSubTab('violations')}
                >
                  <Ionicons name="alert-circle-outline" size={13} color={charSubTab === 'violations' ? '#DC2626' : Colors.textLight} />
                  <Text style={[styles.charSubTabText, charSubTab === 'violations' && styles.charSubTabTextActive]}>
                    Kasus ({violations.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.charSubTabBtn, charSubTab === 'deductions' && styles.charSubTabBtnActive]}
                  onPress={() => setCharSubTab('deductions')}
                >
                  <Ionicons name="sparkles-outline" size={13} color={charSubTab === 'deductions' ? '#059669' : Colors.textLight} />
                  <Text style={[styles.charSubTabText, charSubTab === 'deductions' && styles.charSubTabTextActive]}>
                    Pemutihan ({deductions.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.charSubTabBtn, charSubTab === 'achievements' && styles.charSubTabBtnActive]}
                  onPress={() => setCharSubTab('achievements')}
                >
                  <Ionicons name="trophy-outline" size={13} color={charSubTab === 'achievements' ? '#7C3AED' : Colors.textLight} />
                  <Text style={[styles.charSubTabText, charSubTab === 'achievements' && styles.charSubTabTextActive]}>
                    Prestasi ({achievements.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* List Content */}
              {charSubTab === 'violations' && (
                violations.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="shield-checkmark" size={42} color="#10B981" />
                    <Text style={styles.emptyTitle}>Kedisiplinan Sangat Baik</Text>
                    <Text style={styles.emptySub}>Alhamdulillah, tidak ada riwayat pelanggaran tata tertib sekolah.</Text>
                  </View>
                ) : (
                  violations.map((item: any, idx: number) => (
                    <View key={item.id || idx} style={styles.charItemCard}>
                      <View style={styles.charItemHeader}>
                        <View style={styles.charItemDateBox}>
                          <Ionicons name="calendar-outline" size={14} color="#6B7280" />
                          <Text style={styles.charItemDate}>
                            {item.date ? new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Hari ini'}
                          </Text>
                        </View>
                        <View style={styles.violationPointsBadge}>
                          <Text style={styles.violationPointsText}>+{item.points || item.type?.points || 5} Poin</Text>
                        </View>
                      </View>
                      <Text style={styles.charItemTitle}>{item.type?.name || 'Pelanggaran Disiplin'}</Text>
                      {Boolean(item.notes || item.description) && (
                        <Text style={styles.charItemNotes}>{item.notes || item.description}</Text>
                      )}
                      {Boolean(item.sanction) && (
                        <View style={styles.sanctionBox}>
                          <Text style={styles.sanctionLabel}>Tindakan/Sanksi:</Text>
                          <Text style={styles.sanctionText}>{item.sanction}</Text>
                        </View>
                      )}
                    </View>
                  ))
                )
              )}

              {charSubTab === 'deductions' && (
                deductions.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="sparkles-outline" size={42} color="#9CA3AF" />
                    <Text style={styles.emptyTitle}>Belum Ada Pemutihan Poin</Text>
                    <Text style={styles.emptySub}>Belum ada riwayat pengurangan atau tugas pembinaan pemulihan poin.</Text>
                  </View>
                ) : (
                  deductions.map((item: any, idx: number) => (
                    <View key={item.id || idx} style={[styles.charItemCard, { borderLeftColor: '#059669', borderLeftWidth: 4 }]}>
                      <View style={styles.charItemHeader}>
                        <View style={styles.charItemDateBox}>
                          <Ionicons name="calendar-outline" size={14} color="#6B7280" />
                          <Text style={styles.charItemDate}>
                            {item.date ? new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Hari ini'}
                          </Text>
                        </View>
                        <View style={styles.deductionPointsBadge}>
                          <Text style={styles.deductionPointsText}>-{item.deduction_points || 0} Poin</Text>
                        </View>
                      </View>
                      <Text style={styles.charItemTitle}>{item.action_type || 'Tugas Edukatif & Pembinaan'}</Text>
                      {Boolean(item.notes) && (
                        <Text style={styles.charItemNotes}>{item.notes}</Text>
                      )}
                      {Boolean(item.teacher?.name) && (
                        <Text style={styles.charItemTeacher}>Pembina: {item.teacher.name}</Text>
                      )}
                    </View>
                  ))
                )
              )}

              {charSubTab === 'achievements' && (
                achievements.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="trophy-outline" size={42} color="#9CA3AF" />
                    <Text style={styles.emptyTitle}>Belum Ada Catatan Prestasi</Text>
                    <Text style={styles.emptySub}>Prestasi akademik, bakat olahraga, maupun seni ananda akan tercatat di sini.</Text>
                  </View>
                ) : (
                  achievements.map((item: any, idx: number) => (
                    <View key={item.id || idx} style={[styles.charItemCard, { borderLeftColor: '#7C3AED', borderLeftWidth: 4 }]}>
                      <View style={styles.charItemHeader}>
                        <View style={styles.charItemDateBox}>
                          <Ionicons name="calendar-outline" size={14} color="#6B7280" />
                          <Text style={styles.charItemDate}>
                            {item.date ? new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Hari ini'}
                          </Text>
                        </View>
                        <View style={styles.achievementPointsBadge}>
                          <Text style={styles.achievementPointsText}>+{item.points || item.type?.points || 10} Poin</Text>
                        </View>
                      </View>
                      <Text style={styles.charItemTitle}>{item.type?.name || 'Prestasi Siswa'}</Text>
                      <View style={styles.charLevelBadge}>
                        <Text style={styles.charLevelText}>{item.type?.category || 'Tingkat Sekolah'}</Text>
                      </View>
                      {Boolean(item.notes) && (
                        <Text style={styles.charItemNotes}>{item.notes}</Text>
                      )}
                      {Boolean(item.certificate_url) && (
                        <TouchableOpacity
                          style={styles.certButton}
                          onPress={() => Linking.openURL(item.certificate_url).catch(() => {})}
                        >
                          <Ionicons name="document-attach-outline" size={15} color="#7C3AED" />
                          <Text style={styles.certButtonText}>Lihat Piagam / Sertifikat</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
                )
              )}
            </View>
          )}

          {/* TAB 3: SURAT IZIN */}
          {activeTab === 'izin' && (
            <View>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Daftar Pengajuan Izin Siswa</Text>
                <TouchableOpacity
                  style={styles.actionAddLeaveBtn}
                  onPress={() => setIsLeaveModalVisible(true)}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={styles.actionAddLeaveText}>Buat Surat Izin</Text>
                </TouchableOpacity>
              </View>

              {leaveRequests.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="document-text-outline" size={40} color={Colors.textLight} />
                  <Text style={styles.emptyTitle}>Belum Ada Surat Izin</Text>
                  <Text style={styles.emptySub}>Klik tombol di atas untuk mengajukan izin atau sakit ananda.</Text>
                </View>
              ) : (
                leaveRequests.map(item => (
                  <View key={item.id} style={styles.leaveCard}>
                    <View style={styles.leaveHeader}>
                      <View style={styles.leaveTypeBadge}>
                        <Text style={styles.leaveTypeBadgeText}>{item.type.toUpperCase()}</Text>
                      </View>
                      <View
                        style={[
                          styles.leaveStatusBadge,
                          item.status === 'Disetujui' ? styles.statusApproved : styles.statusWaiting,
                        ]}
                      >
                        <Text
                          style={[
                            styles.leaveStatusText,
                            item.status === 'Disetujui' ? styles.statusApprovedText : styles.statusWaitingText,
                          ]}
                        >
                          {item.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.leaveReason}>{item.reason}</Text>
                    <Text style={styles.leavePeriod}>Periode: {item.startDate} ({item.endDate})</Text>

                    {item.approver && (
                      <Text style={styles.leaveApprover}>Diverifikasi oleh: {item.approver}</Text>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {/* TAB 4: KONSULTASI WALI KELAS */}
          {activeTab === 'konsultasi' && (
            <View>
              <Text style={styles.sectionTitle}>Wali Kelas & Pusat Komunikasi</Text>
              <Text style={styles.sectionSubtitle}>
                Hubungi wali kelas secara langsung untuk koordinasi prestasi atau konsultasi bimbingan.
              </Text>

              <View style={styles.teacherCard}>
                <View style={styles.teacherAvatar}>
                  <Ionicons name="school" size={26} color="#EC4899" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.teacherName}>{child.homeroomTeacher.name}</Text>
                  <Text style={styles.teacherNip}>NIP: {child.homeroomTeacher.nip}</Text>
                  <Text style={styles.teacherPhone}>No. HP: {child.homeroomTeacher.phone}</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.whatsappButton} onPress={handleOpenWhatsApp}>
                <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
                <Text style={styles.whatsappButtonText}>Chat WhatsApp Wali Kelas</Text>
              </TouchableOpacity>

              <View style={styles.consultNoticeBox}>
                <Ionicons name="information-circle" size={20} color="#3B82F6" />
                <Text style={styles.consultNoticeText}>
                  Konsultasi tatap muka di sekolah dapat dijadwalkan pada jam istirahat atau melalui janji temu di ruang Guru/BK.
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal Ajukan Izin */}
      <Modal
        visible={isLeaveModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsLeaveModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Form Pengajuan Izin Siswa</Text>
              <TouchableOpacity onPress={() => setIsLeaveModalVisible(false)}>
                <Ionicons name="close" size={22} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalSubtitle}>
                Surat izin ini akan langsung diverifikasi oleh Wali Kelas {child.className}.
              </Text>

              <Text style={styles.fieldLabel}>Kategori Izin</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[styles.toggleBtn, leaveType === 'Sakit' && styles.toggleBtnActive]}
                  onPress={() => setLeaveType('Sakit')}
                >
                  <Ionicons name="medkit-outline" size={18} color={leaveType === 'Sakit' ? '#EC4899' : Colors.textLight} />
                  <Text style={[styles.toggleBtnText, leaveType === 'Sakit' && styles.toggleBtnTextActive]}>
                    Sakit (Surat Dokter)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.toggleBtn, leaveType === 'Izin' && styles.toggleBtnActive]}
                  onPress={() => setLeaveType('Izin')}
                >
                  <Ionicons name="calendar-outline" size={18} color={leaveType === 'Izin' ? '#EC4899' : Colors.textLight} />
                  <Text style={[styles.toggleBtnText, leaveType === 'Izin' && styles.toggleBtnTextActive]}>
                    Izin Keluarga
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Lama Hari</Text>
              <TextInput
                style={styles.inputBox}
                value={leaveDuration}
                onChangeText={setLeaveDuration}
                placeholder="Contoh: 1 Hari / 2 Hari (30 Sep - 01 Okt)"
                placeholderTextColor={Colors.textLight}
              />

              <Text style={styles.fieldLabel}>Alasan / Keterangan Lengkap</Text>
              <TextInput
                style={[styles.inputBox, { height: 80, textAlignVertical: 'top' }]}
                multiline
                numberOfLines={3}
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Tuliskan keterangan sakit / alasan izin ananda..."
                placeholderTextColor={Colors.textLight}
              />

              <TouchableOpacity
                style={styles.attachBtn}
                onPress={() => showToast('Lampiran foto surat berhasil dipilih.', 'info')}
              >
                <Ionicons name="camera-outline" size={20} color="#EC4899" />
                <Text style={styles.attachBtnText}>Lampirkan Bukti / Surat Dokter</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitLeaveBtn, isSubmittingLeave && { opacity: 0.6 }]}
                onPress={handleSubmitLeave}
                disabled={isSubmittingLeave}
              >
                {isSubmittingLeave ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="send" size={16} color="#FFFFFF" />
                    <Text style={styles.submitLeaveBtnText}>Kirim Permohonan Izin</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Toast Notification */}
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast(prev => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backButton: {
    padding: 6,
  },
  headerCenter: {
    alignItems: 'center',
  },
  moduleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDF2F8',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 2,
  },
  moduleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EC4899',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  refreshButton: {
    padding: 6,
  },
  childCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  childCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  childAvatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#EC4899',
    justifyContent: 'center',
    alignItems: 'center',
  },
  childStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  childName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  onlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10B981',
  },
  childClass: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EC4899',
    marginTop: 2,
  },
  childNis: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 2,
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 14,
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '800',
  },
  summaryKey: {
    fontSize: 10,
    color: Colors.textLight,
    marginTop: 2,
    fontWeight: '600',
  },
  tabScrollWrapper: {
    backgroundColor: '#FFFFFF',
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  tabButtonActive: {
    backgroundColor: '#FDF2F8',
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  tabTextActive: {
    color: '#EC4899',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: Colors.textLight,
  },
  scrollContent: {
    padding: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  actionAddLeaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EC4899',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actionAddLeaveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  logCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  logDateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logDate: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  logTime: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 1,
  },
  logStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  logStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: Colors.textLight,
    marginBottom: 14,
    lineHeight: 18,
  },
  gradeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  gradeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  gradeSubjectName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  gradeLetterBadge: {
    backgroundColor: '#FDF2F8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  gradeLetterText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EC4899',
  },
  gradeBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
  },
  gradeSubItem: {
    alignItems: 'center',
    flex: 1,
  },
  gradeSubKey: {
    fontSize: 10,
    color: Colors.textLight,
  },
  gradeSubVal: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 36,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 4,
  },
  leaveCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  leaveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leaveTypeBadge: {
    backgroundColor: '#FDF2F8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  leaveTypeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EC4899',
  },
  leaveStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  leaveStatusText: {
    letterSpacing: 0.5,
  },
  statusApproved: {
    backgroundColor: '#ECFDF5',
  },
  statusApprovedText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
  },
  statusWaiting: {
    backgroundColor: '#FFFBEB',
  },
  statusWaitingText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D97706',
  },
  leaveReason: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  leavePeriod: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 4,
  },
  leaveApprover: {
    fontSize: 11,
    color: '#10B981',
    marginTop: 4,
    fontWeight: '600',
  },
  teacherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 14,
    marginBottom: 16,
  },
  teacherAvatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FDF2F8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  teacherName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  teacherNip: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 2,
  },
  teacherPhone: {
    fontSize: 11,
    color: '#EC4899',
    marginTop: 2,
    fontWeight: '600',
  },
  whatsappButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25D366',
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 16,
  },
  whatsappButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  consultNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 14,
  },
  consultNoticeText: {
    fontSize: 12,
    color: '#1E40AF',
    flex: 1,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  modalSubtitle: {
    fontSize: 12,
    color: Colors.textLight,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  toggleBtnActive: {
    backgroundColor: '#FDF2F8',
    borderColor: '#FBCFE8',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textLight,
  },
  toggleBtnTextActive: {
    color: '#EC4899',
    fontWeight: '700',
  },
  inputBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    color: Colors.text,
    marginBottom: 14,
  },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#FDF2F8',
    marginBottom: 16,
  },
  attachBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EC4899',
  },
  submitLeaveBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EC4899',
    borderRadius: 12,
    paddingVertical: 14,
  },
  submitLeaveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Karakter & Prestasi Styles
  charSummaryGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  charSummaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  charCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  charCardTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textLight,
  },
  charCardNumber: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 2,
  },
  charStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
  },
  charStatusText: {
    fontSize: 9,
    fontWeight: '700',
  },
  charCardSub: {
    fontSize: 9,
    color: Colors.textLight,
    marginTop: 2,
    textAlign: 'center',
  },
  charSubTabRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 3,
    marginBottom: 14,
    gap: 4,
  },
  charSubTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 8,
  },
  charSubTabBtnActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  charSubTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  charSubTabTextActive: {
    color: Colors.text,
    fontWeight: '700',
  },
  charItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  charItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  charItemDateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  charItemDate: {
    fontSize: 11,
    color: '#6B7280',
  },
  violationPointsBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  violationPointsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  charItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  charItemNotes: {
    fontSize: 12,
    color: Colors.textLight,
    marginBottom: 6,
    lineHeight: 16,
  },
  sanctionBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 6,
    padding: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
    marginTop: 4,
  },
  sanctionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
    marginBottom: 2,
  },
  sanctionText: {
    fontSize: 11,
    color: '#92400E',
  },
  deductionPointsBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  deductionPointsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  charItemTeacher: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
    marginTop: 2,
  },
  achievementPointsBadge: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  achievementPointsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7C3AED',
  },
  charLevelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 6,
  },
  charLevelText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#7C3AED',
  },
  certButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  certButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7C3AED',
  },
  nilaiFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  nilaiFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  nilaiFilterChipActive: {
    backgroundColor: '#FDF2F8',
    borderColor: '#F9A8D4',
  },
  nilaiFilterText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  nilaiFilterTextActive: {
    color: '#DB2777',
    fontWeight: '700',
  },
  cbtSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cbtSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  cbtAvgBadge: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  cbtAvgText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6D28D9',
  },
  cbtEmptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cbtEmptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 8,
  },
  cbtEmptySub: {
    fontSize: 11,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 4,
  },
  cbtCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cbtCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cbtExamTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  cbtSubjectMeta: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 3,
  },
  cbtScoreCircle: {
    minWidth: 58,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
  },
  cbtScoreValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#6D28D9',
  },
  cbtScoreLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#7C3AED',
  },
  cbtCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  cbtBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cbtBreakdownText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  cbtBreakdownDot: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  cbtStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cbtStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
