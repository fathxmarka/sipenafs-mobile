import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  Platform, ActivityIndicator, Modal, Linking, Alert, AppState
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '../../constants/Colors';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { useRouter, useFocusEffect } from 'expo-router';
import { StudentFaceModal } from '../../components/StudentFaceModal';
import { BkIncidentModal } from '../../components/BkIncidentModal';
import { Toast, ToastType } from '../../components/ui/Toast';
import BirthdaySection from '../../components/BirthdaySection';

type RoleViewType = 'auto' | 'admin' | 'guru' | 'siswa' | 'ortu';

const MENU_ITEMS: Array<{
  id: string;
  title: string;
  icon: any;
  type: string;
  color: string;
  bg: string;
  route?: string;
  allowedRoles?: string[];
  active?: boolean;
  disabled?: boolean;
}> = [
  { id: '1', title: 'Pengaturan\nSistem', icon: 'shield-checkmark-outline', type: 'Ionicons', color: '#0B8A7D', bg: '#E6F4F1', route: '/modules/system', allowedRoles: ['admin', 'kepala sekolah', 'wakil kepala sekolah', 'operator'], active: true },
  { id: '2', title: 'Kesiswaan', icon: 'people-outline', type: 'Ionicons', color: '#10B981', bg: '#ECFDF5', route: '/modules/kesiswaan', allowedRoles: ['admin', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'operator', 'kesiswaan'], active: true },
  { id: '3', title: 'SDM & Guru', icon: 'person-outline', type: 'Ionicons', color: '#3B82F6', bg: '#EFF6FF', route: '/modules/sdm', allowedRoles: ['admin', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah'], active: true },
  { id: '4', title: 'Kurikulum &\nJadwal', icon: 'calendar-outline', type: 'Ionicons', color: '#F59E0B', bg: '#FFFBEB', route: '/modules/kurikulum', allowedRoles: ['admin', 'guru', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'siswa', 'orang tua', 'ortu'], active: true },
  { id: '5', title: 'Presensi &\nDisiplin', icon: 'clipboard-outline', type: 'Ionicons', color: '#F97316', bg: '#FFF7ED', route: '/modules/presensi', allowedRoles: ['admin', 'guru', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'siswa', 'orang tua', 'ortu'], active: true },
  { id: '6', title: 'E-Rapor', icon: 'school-outline', type: 'Ionicons', color: '#0EA5E9', bg: '#F0F9FF', route: '/modules/erapor', allowedRoles: ['admin', 'wali kelas', 'kepala sekolah', 'wakil kepala sekolah', 'kurikulum'], active: true },
  { id: '7', title: 'Billing &\nSPP', icon: 'card-outline', type: 'Ionicons', color: '#EF4444', bg: '#FEF2F2', route: '/modules/billing', allowedRoles: ['admin', 'tata usaha', 'operator', 'kepala sekolah', 'siswa', 'orang tua', 'ortu'], active: true },
  { id: '8', title: 'E-Learning &\nE-Library', icon: 'book-outline', type: 'Ionicons', color: '#6366F1', bg: '#EEF2FF', route: '/modules/elearning', allowedRoles: ['admin', 'guru', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'siswa', 'orang tua', 'ortu'], active: true },
  { id: '9', title: 'Portal\nOrang Tua', icon: 'heart-outline', type: 'Ionicons', color: '#EC4899', bg: '#FDF2F8', route: '/modules/ortu', allowedRoles: ['admin', 'orang tua', 'ortu'], active: true },
  { id: '10', title: 'Sarana &\nPrasarana', icon: 'cube-outline', type: 'Ionicons', color: '#0284C7', bg: '#F0F9FF', route: '/modules/sarpras', allowedRoles: ['admin', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'operator', 'guru', 'siswa'], active: true },
  { id: '11', title: 'E-Voting &\nPemilu', icon: 'checkbox-outline', type: 'Ionicons', color: '#D946EF', bg: '#FDF4FF', route: '/modules/voting', allowedRoles: ['admin', 'guru', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'siswa'], active: true },
  { id: '12', title: 'Modul BK', icon: 'chatbubbles-outline', type: 'Ionicons', color: '#EAB308', bg: '#FEFCE8', route: '/modules/bk', allowedRoles: ['admin', 'guru bk', 'bk', 'guru', 'wali kelas', 'kepala sekolah', 'siswa', 'student', 'orang tua', 'ortu'], active: true },
  { id: '13', title: 'WA Broadcast', icon: 'megaphone-outline', type: 'Ionicons', color: '#22C55E', bg: '#F0FDF4', route: '/modules/broadcast', allowedRoles: ['admin', 'kepala sekolah', 'operator', 'tata usaha', 'guru'], active: true },
  { id: '14', title: 'Administrasi\nSurat', icon: 'document-text-outline', type: 'Ionicons', color: '#6366F1', bg: '#EEF2FF', route: '/modules/surat', allowedRoles: ['admin', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'operator', 'guru'], active: true },
  { id: '15', title: 'Perangkat\nAjar AI', icon: 'sparkles-outline', type: 'Ionicons', color: '#0EA5E9', bg: '#F0F9FF', route: '/modules/perangkat-ai', allowedRoles: ['admin', 'guru', 'kepala sekolah', 'wakil kepala sekolah', 'kurikulum'], active: true },
  { id: '16', title: 'CBT &\nUjian Online', icon: 'desktop-outline', type: 'Ionicons', color: '#8B5CF6', bg: '#F5F3FF', route: '/modules/cbt', allowedRoles: ['admin', 'guru', 'siswa', 'kepala sekolah', 'operator'], active: true },
  { id: '17', title: 'Program\nMagang', icon: 'briefcase-outline', type: 'Ionicons', color: '#0F766E', bg: '#F0FDFA', route: '/modules/magang', allowedRoles: ['admin', 'guru', 'tata usaha', 'kepala sekolah', 'wakil kepala sekolah', 'operator', 'siswa', 'student', 'orang tua', 'ortu'], active: true },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [userData, setUserData] = useState<any>(null);
  const [schoolName, setSchoolName] = useState<string>('Memuat Sekolah...');
  const currentYear = new Date().getFullYear();

  const [stats, setStats] = useState({
    siswa: 0,
    guru: 0,
    kelas: 0,
    kehadiran: '100%',
  });

  const [mgmtStats, setMgmtStats] = useState<any>(null);
  const [assetStats, setAssetStats] = useState<any>(null);
  const [bantuanStats, setBantuanStats] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [noticeModule, setNoticeModule] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [todaySchedules, setTodaySchedules] = useState<any[]>([]);
  const [studentPendingTasks, setStudentPendingTasks] = useState<any[]>([]);
  const [apiUrl, setApiUrl] = useState<string>('');
  const [imgError, setImgError] = useState(false);
  const [selectedExecDetail, setSelectedExecDetail] = useState<any>(null);
  const [showExecModal, setShowExecModal] = useState(false);
  const [studentAttStatus, setStudentAttStatus] = useState<any>(null);
  const [isStudentPjj, setIsStudentPjj] = useState(false);
  const [studentClassName, setStudentClassName] = useState<string>('');
  const [isStudentFaceModalOpen, setIsStudentFaceModalOpen] = useState(false);
  const [isBkIncidentModalOpen, setIsBkIncidentModalOpen] = useState(false);
  const [studentModalMode, setStudentModalMode] = useState<'attendance' | 'register'>('attendance');
  const [studentAttAction, setStudentAttAction] = useState<'check-in' | 'check-out'>('check-in');
  const [schoolLocation, setSchoolLocation] = useState<any>(null);
  const [isFaceRegistered, setIsFaceRegistered] = useState(false);
  const [birthdayRefreshKey, setBirthdayRefreshKey] = useState(0);
  const [toast, setToast] = useState<{ visible: boolean; message: string; type: ToastType }>({
    visible: false,
    message: '',
    type: 'info',
  });

  const isHandling401Ref = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        loadData();
      }
    });
    return () => sub.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    try {
      // 1. Ambil Data dari SecureStore (Hasil Login)
      const storedUser = await SecureStore.getItemAsync('sipena_user');
      const storedSchool = await SecureStore.getItemAsync('sipena_school_name');
      const apiUrlStored = await SecureStore.getItemAsync('sipena_api_url');
      const token = await SecureStore.getItemAsync('sipena_token');

      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        if ((parsed.role === 'student' || parsed.role === 'siswa') && !parsed.nisn && parsed.username) {
          parsed.nisn = parsed.username;
        }
        setUserData(parsed);
        if (parsed.class_name) setStudentClassName(parsed.class_name);
        if (parsed.has_face_id || parsed.face_descriptor) {
          setIsFaceRegistered(true);
        }
      }
      if (storedSchool) setSchoolName(storedSchool);
      if (apiUrlStored) setApiUrl(apiUrlStored);
      setBirthdayRefreshKey((k) => k + 1);

      const apiUrl = apiUrlStored;

      if (apiUrl && token) {
        try {
          const resNotif = await axios.get(`${apiUrl}/api/announcements`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (resNotif.data && resNotif.data.success && Array.isArray(resNotif.data.data)) {
            setNotifications(resNotif.data.data.slice(0, 3).map((item: any, idx: number) => ({
              id: item.id?.toString() || idx.toString(),
              title: item.is_pinned ? `📌 ${item.title || 'Pengumuman Sekolah'}` : (item.title || 'Pengumuman Sekolah'),
              time: item.target_label
                ? `${item.target_label} • ${item.published_at || item.created_at ? new Date(item.published_at || item.created_at).toLocaleDateString('id-ID') : 'Baru saja'}`
                : (item.created_at ? new Date(item.created_at).toLocaleDateString('id-ID') : 'Baru saja'),
              type: 'success',
              icon: 'megaphone-outline',
            })));
          }
        } catch (_) {}
      }

      // 2. Ambil Statistik dari Server berdasarkan Role
      if (apiUrl && token && storedUser) {
        const userObj = JSON.parse(storedUser);
        const headers = { Authorization: `Bearer ${token}` };
        const roleStr = (userObj.role || '').toLowerCase();

        if (roleStr.includes('admin') || roleStr.includes('operator') || roleStr.includes('kepala')) {
          try {
            const [resMgmt, resStudents, resClasses] = await Promise.allSettled([
              axios.get(`${apiUrl}/api/dashboard/management`, { headers }),
              axios.get(`${apiUrl}/api/students?perPage=1`, { headers }),
              axios.get(`${apiUrl}/api/classes`, { headers }),
            ]);

            if (resMgmt.status === 'fulfilled' && resMgmt.value.data?.data) {
              const mData = resMgmt.value.data.data;
              setMgmtStats(mData);
              setStats(prev => ({
                ...prev,
                siswa: mData.totalStudents ?? prev.siswa,
                guru: mData.hr?.teachers ?? mData.hr?.total ?? prev.guru,
                kelas: mData.totalClasses ?? prev.kelas,
                kehadiran: '96%',
              }));
            }
            if (resStudents.status === 'fulfilled' && resStudents.value.data?.total) {
              setStats(prev => ({ ...prev, siswa: resStudents.value.data.total }));
            }
            if (resClasses.status === 'fulfilled') {
              const totalClasses = resClasses.value.data?.total ?? (Array.isArray(resClasses.value.data?.data) ? resClasses.value.data.data.length : null);
              if (totalClasses) {
                setStats(prev => ({ ...prev, kelas: totalClasses }));
              }
            }

            try {
              const [resAssets, resBantuan] = await Promise.allSettled([
                axios.get(`${apiUrl}/api/assets/stats`, { headers }),
                axios.get(`${apiUrl}/api/dashboard/prioritas-bantuan`, { headers }),
              ]);
              if (resAssets.status === 'fulfilled' && resAssets.value.data?.success) {
                setAssetStats(resAssets.value.data.data);
              }
              if (resBantuan.status === 'fulfilled' && resBantuan.value.data?.success) {
                setBantuanStats(resBantuan.value.data.data);
              }
            } catch (_) {}
          } catch (e: any) {
            console.warn('Fetch management stats error:', e.message);
          }
        } else if (roleStr.includes('guru')) {
          try {
            const [resDash, resSched] = await Promise.allSettled([
              axios.get(`${apiUrl}/api/dashboard/teacher`, { headers }),
              axios.get(`${apiUrl}/api/schedules`, { headers })
            ]);
            
            if (resDash.status === 'fulfilled' && resDash.value.data && resDash.value.data.success) {
              const tData = resDash.value.data.data;
              setStats({
                siswa: tData.totalStudents || 142,
                kelas: tData.totalClasses || 4,
                guru: 1,
                kehadiran: '100%',
              });
            }
            
            if (resSched.status === 'fulfilled' && resSched.value.data?.data) {
              let scheds = resSched.value.data.data;
              if (userObj.teacher_id) {
                scheds = scheds.filter((s: any) => String(s.teacher_id) === String(userObj.teacher_id));
              }
              // Simulasi ambil jadwal hari Senin/hari ini (misal hari ini Senin = 'Senin')
              const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
              const currentDay = days[new Date().getDay()];
              
              // Filter by today, or fallback to any day if testing, let's just use currentDay
              let today = scheds.filter((s: any) => s.day_of_week === currentDay);
              
              // If empty (weekend testing etc), fallback to Senin
              if (today.length === 0) {
                 today = scheds.filter((s: any) => s.day_of_week === 'Senin');
              }
              
              // Sort by start_time
              today.sort((a: any, b: any) => (a.start_time || '').localeCompare(b.start_time || ''));
              setTodaySchedules(today.slice(0, 3)); // show max 3 on dashboard
            }
          } catch (e) {
            console.warn('Fetch teacher stats error:', e);
          }
        } else if (roleStr.includes('siswa') || roleStr.includes('student')) {
          try {
            const [resAtt, resMe, resSched, resAssign] = await Promise.allSettled([
              axios.get(`${apiUrl}/api/student-attendance/status`, { headers }),
              axios.get(`${apiUrl}/api/students/me`, { headers }),
              axios.get(`${apiUrl}/api/schedules`, { headers }),
              axios.get(`${apiUrl}/api/lms/student/assignments`, { headers }),
            ]);

            let resolvedClassId: string | null = userObj?.class_id ? String(userObj.class_id) : null;

            if (resAtt.status === 'fulfilled' && resAtt.value.data?.success) {
              const attData = resAtt.value.data;
              setStudentAttStatus(attData.data || null);
              setIsStudentPjj(Boolean(attData.is_pjj));
              if (attData.class_id) resolvedClassId = String(attData.class_id);
              if (attData.class_name) {
                setStudentClassName(attData.class_name);
                setUserData((prev: any) => prev ? ({ ...prev, class_name: attData.class_name }) : prev);
              }
              if (attData.school) setSchoolLocation(attData.school);
            }

            if (resMe.status === 'fulfilled' && resMe.value.data) {
              const studentData = resMe.value.data.data || resMe.value.data;
              const hasFace = Boolean(studentData?.face_descriptor || studentData?.has_face_id);
              setIsFaceRegistered(hasFace);
              const freshClassId = studentData.class_id || studentData.class?.id || studentData.enrollments?.[0]?.class_id;
              if (freshClassId) resolvedClassId = String(freshClassId);
              const freshClass = studentData.class_name || 
                                 studentData.class?.name || 
                                 (studentData.enrollments && studentData.enrollments[0]?.class?.name);
              if (freshClass) setStudentClassName(freshClass);
              setUserData((prev: any) => {
                // Jangan simpan string 2.6 KB face_descriptor ke Android SecureStore (limit 2048 byte!)
                const { face_descriptor: _omitFaceDesc, ...safeStudent } = studentData || {};
                const updated = {
                  ...prev,
                  ...safeStudent,
                  has_face_id: hasFace,
                  nisn: safeStudent.nisn || prev?.nisn || prev?.username,
                  class_id: freshClassId || prev?.class_id,
                  class_name: freshClass || prev?.class_name,
                };
                SecureStore.setItemAsync('sipena_user', JSON.stringify(updated)).catch(() => {});
                return updated;
              });
            } else if (resMe.status === 'rejected' && resMe.reason?.response?.status === 401) {
              // Sesi siswa berakhir karena baru login di perangkat lain (Web) -> arahkan login ulang bersih
              if (!isHandling401Ref.current) {
                isHandling401Ref.current = true;
                await SecureStore.deleteItemAsync('sipena_token').catch(() => {});
                Alert.alert(
                  'Sesi Login Berakhir',
                  'Akun Anda baru saja masuk di perangkat lain (Web/HP lain). Silakan login kembali untuk menyinkronkan data Face ID & ujian.',
                  [{ text: 'Login Ulang', onPress: () => { isHandling401Ref.current = false; router.replace('/login'); } }],
                  { cancelable: false }
                );
              }
              return;
            }

            if (resSched.status === 'fulfilled' && Array.isArray(resSched.value.data?.data)) {
              const allSched = resSched.value.data.data;
              const classSched = resolvedClassId
                ? allSched.filter((s: any) => String(s.class_id) === String(resolvedClassId))
                : allSched;
              const jsDay = new Date().getDay();
              const todayDow = jsDay === 0 ? 7 : jsDay;
              const todayFiltered = classSched
                .filter((s: any) => Number(s.day_of_week) === todayDow)
                .sort((a: any, b: any) => String(a.start_time || '').localeCompare(String(b.start_time || '')));
              setTodaySchedules(todayFiltered.slice(0, 3));
            } else {
              setTodaySchedules([]);
            }

            if (resAssign.status === 'fulfilled' && Array.isArray(resAssign.value.data?.data)) {
              const pending = resAssign.value.data.data.filter((a: any) => a.myStatus !== 'submitted' && a.is_active !== false);
              setStudentPendingTasks(pending.slice(0, 3));
            } else {
              setStudentPendingTasks([]);
            }
          } catch (e: any) {
            console.warn('Fetch student attendance error:', e.message);
          }
        }
      }
    } catch (error) {
      console.warn('Gagal memuat data dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getPhotoUrl = (photoPath?: string) => {
    if (!photoPath) return null;
    if (photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
      return photoPath;
    }
    const cleanBase = (apiUrl || '').replace(/\/+$/, '');
    const cleanPath = photoPath.startsWith('/') ? photoPath : `/${photoPath}`;
    return cleanBase ? `${cleanBase}${cleanPath}` : null;
  };

  const getInitials = (name?: string) => {
    if (!name) return 'SP';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
  };

  const renderUserAvatar = (
    size = 46,
    borderColor = '#FFFFFF',
    fallbackIcon: any = 'person-outline',
    bgColor = Colors.primary
  ) => {
    const photo = userData?.photo || userData?.photo_url || userData?.avatar;
    const photoUrl = getPhotoUrl(photo);

    if (photoUrl && !imgError) {
      return (
        <View style={[styles.avatarContainer, { width: size, height: size, borderRadius: size / 2, borderColor, borderWidth: 2 }]}>
          <Image
            source={{ uri: photoUrl }}
            style={{ width: '100%', height: '100%', borderRadius: size / 2 }}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        </View>
      );
    }

    if (userData?.name) {
      return (
        <View style={[styles.avatarContainer, { width: size, height: size, borderRadius: size / 2, backgroundColor: bgColor, borderColor, borderWidth: 2 }]}>
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: Math.max(11, Math.round(size * 0.36)) }}>
            {getInitials(userData.name)}
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.avatarContainer, { width: size, height: size, borderRadius: size / 2, backgroundColor: '#F1F5F9', borderColor, borderWidth: 2 }]}>
        <Ionicons name={fallbackIcon} size={Math.round(size * 0.5)} color={bgColor} />
      </View>
    );
  };

  const openExecDetail = async (type: 'retirement' | 'mutation' | 'sarpras' | 'bantuan') => {
    if (type === 'retirement') {
      const existingRetirees = mgmtStats?.retirement?.retirees || null;
      setSelectedExecDetail({
        type: 'retirement',
        title: 'Waspada Pensiun (Purna Tugas)',
        subtitle: `Proyeksi batas usia pensiun GTK tahun ${currentYear} & 5 tahun ke depan`,
        badge: 'Manajemen Kepegawaian',
        badgeColor: '#F57C00',
        statNumber: mgmtStats?.retirement?.thisYear ?? 0,
        statUnit: `Pegawai Purna Tugas Tahun ${currentYear}`,
        description: 'Menampilkan data tenaga pendidik dan kependidikan yang memasuki batas usia pensiun (BUP). Segera siapkan usulan formasi baru atau rekrutmen pengganti ke dinas terkait.',
        highlights: [
          { label: 'Batas Usia Pensiun Guru', value: `${mgmtStats?.retirement?.settings?.teacher ?? 60} Tahun` },
          { label: 'Batas Usia Pensiun Staf', value: `${mgmtStats?.retirement?.settings?.staff ?? 58} Tahun` },
          { label: 'Total Guru Aktif', value: `${mgmtStats?.hr?.teachers ?? stats.guru} Guru`, color: '#0B8A7D' },
          { label: 'Total Staf / Tendik', value: `${mgmtStats?.hr?.staff ?? 0} Staf`, color: '#3B82F6' },
        ],
        retirees: existingRetirees,
        loadingRetirees: !existingRetirees,
        actionTitle: 'Buka Modul SDM & Pensiun',
        actionRoute: '/modules/sdm?tab=retirement'
      });
      setShowExecModal(true);

      // Pastikan daftar nama pegawai yang akan pensiun dimuat lengkap
      try {
        const storedApiUrl = await SecureStore.getItemAsync('sipena_api_url') || apiUrl;
        const storedToken = await SecureStore.getItemAsync('sipena_token');
        if (storedApiUrl && storedToken) {
          const res = await axios.get(`${storedApiUrl}/api/retirement?year=${currentYear}`, {
            headers: { Authorization: `Bearer ${storedToken}` }
          });
          if (res.data?.details) {
            const list = res.data.details;
            setSelectedExecDetail((prev: any) => {
              if (!prev || prev.type !== 'retirement') return prev;
              return {
                ...prev,
                retirees: list,
                loadingRetirees: false,
                statNumber: list.length !== undefined ? list.length : prev.statNumber,
              };
            });
            setMgmtStats((prev: any) => {
              if (!prev) return prev;
              return {
                ...prev,
                retirement: {
                  ...prev.retirement,
                  retirees: list,
                  thisYear: list.length !== undefined ? list.length : prev.retirement?.thisYear
                }
              };
            });
          }
        }
      } catch (err) {
        console.warn('Gagal memuat detail nama pensiun:', err);
        setSelectedExecDetail((prev: any) => {
          if (!prev || prev.type !== 'retirement') return prev;
          return { ...prev, loadingRetirees: false };
        });
      }
      return;
    } else if (type === 'mutation') {
      setSelectedExecDetail({
        type: 'mutation',
        title: 'Mutasi Siswa & Pegawai',
        subtitle: 'Status usulan perpindahan masuk dan keluar sekolah',
        badge: 'Verifikasi Berkas',
        badgeColor: '#1976D2',
        statNumber: mgmtStats?.mutations?.pending ?? 0,
        statUnit: 'Permohonan Menunggu',
        description: 'Daftar permohonan mutasi peserta didik atau pegawai yang sedang menunggu validasi pimpinan dan sinkronisasi data ke dinas pendidikan.',
        highlights: [
          { label: 'Status Menunggu Persetujuan', value: `${mgmtStats?.mutations?.pending ?? 0} Berkas`, color: '#EF4444' },
          { label: 'Verifikasi Kelengkapan', value: 'Surat Rekomendasi, Rapor, Buku Induk' },
          { label: 'Integrasi Dapodik', value: 'Tersinkronisasi Otomatis', color: '#10B981' }
        ],
        actionTitle: 'Buka Modul Kesiswaan',
        actionRoute: '/modules/kesiswaan'
      });
    } else if (type === 'sarpras') {
      setSelectedExecDetail({
        type: 'sarpras',
        title: 'Inventaris Sarana & Prasarana',
        subtitle: 'Rekapitulasi fasilitas, ruangan, dan perlengkapan sekolah',
        badge: 'Inventarisasi Aset',
        badgeColor: '#00796B',
        statNumber: assetStats?.total_assets !== undefined ? assetStats.total_assets : 0,
        statUnit: 'Total Aset Terdaftar',
        description: 'Pemantauan kondisi sarpras sekolah untuk menjamin standar kenyamanan dan keamanan ruang belajar siswa serta laboratorium.',
        highlights: [
          { label: 'Kondisi Baik', value: `${assetStats?.good_condition ?? assetStats?.total_assets ?? 0} Unit`, color: '#10B981' },
          { label: 'Kondisi Rusak / Perlu Servis', value: `${assetStats?.damaged_condition ?? 0} Unit`, color: '#F59E0B' },
          { 
            label: 'Estimasi Nilai Perolehan', 
            value: assetStats?.total_purchase_price 
              ? `Rp ${Number(assetStats.total_purchase_price).toLocaleString('id-ID')}` 
              : 'Rp 0',
            color: '#0B8A7D'
          }
        ],
        actionTitle: 'Buka Modul Sarpras & Perpus',
        actionRoute: '/modules/sarpras'
      });
    } else if (type === 'bantuan') {
      setSelectedExecDetail({
        type: 'bantuan',
        title: 'Prioritas Bantuan Pendidikan',
        subtitle: 'Penerima manfaat PIP, KIP, dan program afirmasi siswa',
        badge: 'Afirmasi Pendidikan',
        badgeColor: '#7C3AED',
        statNumber: bantuanStats?.total_prioritas ?? bantuanStats?.total_pip ?? 0,
        statUnit: 'Siswa Penerima Bantuan',
        description: 'Pendataan terpadu penerima bantuan Program Indonesia Pintar (PIP) dan afirmasi ekonomi guna mencegah putus sekolah.',
        highlights: [
          { label: 'Penerima PIP Aktif', value: `${bantuanStats?.total_pip ?? 0} Siswa`, color: '#7C3AED' },
          { label: 'Pemegang KIP', value: `${bantuanStats?.total_kip ?? 0} Siswa`, color: '#2563EB' },
          { label: 'Validasi DTKS & Dapodik', value: 'Terverifikasi Sekolah', color: '#10B981' }
        ],
        actionTitle: 'Buka Modul Kesiswaan',
        actionRoute: '/modules/kesiswaan'
      });
    }
    setShowExecModal(true);
  };

  const renderIcon = (type: string, name: any, color: string) => {
    if (type === 'Ionicons') return <Ionicons name={name} size={24} color={color} />;
    if (type === 'MaterialCommunityIcons') return <MaterialCommunityIcons name={name} size={24} color={color} />;
    return <Feather name={name} size={24} color={color} />;
  };

  // Determine effective role strictly from logged in user profile (never default to admin)
  const detectedRole = (userData?.role || '').toLowerCase();
  const isStudentOrParent =
    detectedRole.includes('siswa') ||
    detectedRole.includes('student') ||
    detectedRole.includes('orang tua') ||
    detectedRole.includes('parent') ||
    detectedRole.includes('wali') ||
    detectedRole.includes('ortu') ||
    (Boolean(userData?.student_id) && !userData?.teacher_id);

  let effectiveRole: 'admin' | 'guru' | 'siswa' | 'ortu' = 'siswa';

  if (isStudentOrParent) {
    effectiveRole = (detectedRole.includes('orang tua') || detectedRole.includes('parent') || detectedRole.includes('wali') || detectedRole.includes('ortu')) ? 'ortu' : 'siswa';
  } else if (detectedRole.includes('guru') || detectedRole.includes('teacher')) {
    effectiveRole = 'guru';
  } else if (
    detectedRole.includes('admin') ||
    detectedRole.includes('operator') ||
    detectedRole.includes('kepala') ||
    detectedRole.includes('tata usaha')
  ) {
    effectiveRole = 'admin';
  } else {
    effectiveRole = 'siswa';
  }

  const canOpenSystemSettings =
    !isStudentOrParent &&
    (detectedRole.includes('admin') ||
     detectedRole.includes('operator') ||
     detectedRole.includes('kepala sekolah') ||
     detectedRole.includes('wakil kepala'));

  // Deteksi peran & tugas tambahan Guru / Tenaga Pendidik
  const userJabatan = (userData?.jabatan || '').toLowerCase();
  const userCapabilities: string[] = Array.isArray(userData?.capabilities)
    ? userData.capabilities.map((c: any) => String(c).toLowerCase())
    : [];

  const isBkUser = Boolean(
    userData?.is_bk ||
    userJabatan.includes('bk') ||
    userJabatan.includes('konseling') ||
    userCapabilities.includes('bk')
  );

  const isWaliKelas = Boolean(
    userData?.is_walikelas ||
    userJabatan.includes('wali kelas') ||
    userCapabilities.includes('walikelas') ||
    userCapabilities.includes('wali_kelas')
  );

  const isKesiswaan = Boolean(
    userJabatan.includes('kesiswaan') ||
    userCapabilities.includes('kesiswaan')
  );

  const isKurikulum = Boolean(
    userJabatan.includes('kurikulum') ||
    userCapabilities.includes('kurikulum')
  );

  const isPimpinan = Boolean(
    userJabatan.includes('kepala sekolah') ||
    userJabatan.includes('wakil kepala') ||
    userJabatan.includes('wakasek') ||
    userJabatan.includes('pimpinan') ||
    detectedRole.includes('kepala')
  );

  // Filter Menu Berdasarkan Hak Akses & Role Pengguna
  const filteredMenus = MENU_ITEMS.filter(item => {
    // Admin / Operator / Superadmin selalu memiliki akses penuh ke semua modul (kecuali akun siswa/orang tua)
    if (!isStudentOrParent && (effectiveRole === 'admin' || detectedRole.includes('admin') || detectedRole.includes('operator'))) {
      return true;
    }

    // Role Siswa
    if (effectiveRole === 'siswa') {
      return item.allowedRoles?.some(r => ['siswa', 'student'].includes(r.toLowerCase())) ?? false;
    }

    // Role Orang Tua
    if (effectiveRole === 'ortu') {
      return item.id === '9' || (item.allowedRoles && item.allowedRoles.some(r => ['ortu', 'orang tua', 'parent', 'wali'].includes(r.toLowerCase())));
    }

    // Role Guru: Pembatasan ketat sesuai peran & tugas (Guru biasa tidak boleh lihat Kesiswaan, SDM, E-Rapor, Modul BK)
    if (effectiveRole === 'guru') {
      // 1. Kesiswaan (id: 2) -> HANYA untuk Wakasek Kesiswaan / Pimpinan
      if (item.id === '2') {
        return isPimpinan || isKesiswaan;
      }

      // 2. SDM & Guru (id: 3) -> HANYA untuk Pimpinan / Kepala Sekolah
      if (item.id === '3') {
        return isPimpinan;
      }

      // 3. E-Rapor (id: 6) -> HANYA untuk Wali Kelas, Kurikulum, atau Pimpinan
      if (item.id === '6') {
        return isWaliKelas || isKurikulum || isPimpinan;
      }

      // 4. Modul BK & Kedisiplinan (id: 12) -> Untuk Guru BK, Wali Kelas, atau Pimpinan
      if (item.id === '12') {
        return isBkUser || isWaliKelas || isPimpinan;
      }

      // 5. Pengaturan Sistem (id: 1) -> HANYA Pimpinan
      if (item.id === '1') {
        return isPimpinan;
      }

      // 6. WA Broadcast (id: 13) -> HANYA Pimpinan atau Humas
      if (item.id === '13') {
        return isPimpinan || userJabatan.includes('humas') || userCapabilities.includes('humas') || userJabatan.includes('kesiswaan');
      }

      // Modul KBM reguler lainnya (Kurikulum, Presensi, LMS, Sarpras, Voting, Administrasi Surat)
      return item.allowedRoles?.some(r => r.toLowerCase() === 'guru') ?? false;
    }

    return false;
  });

  const handleOpenModule = (item: any) => {
    if (item.active === false || item.disabled) {
      setNoticeModule(`${(item.title || '').replace(/^\d+\.\s*/, '').replace('\n', ' ')} saat ini sedang dinonaktifkan atau dalam pemeliharaan.`);
      return;
    }
    if (item.route) {
      router.push(item.route as any);
    } else {
      setNoticeModule((item.title || '').replace(/^\d+\.\s*/, '').replace('\n', ' '));
    }
  };

  const handleOpenWhatsAppHomeroom = () => {
    const phone = '6281234567890';
    const message = `Halo Bapak/Ibu Wali Kelas, saya orang tua dari ${userData?.student_name || 'Ahmad Fauzan'}. Ingin berkonsultasi mengenai ananda. Terima kasih.`;
    Linking.openURL(`whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`).catch(() => {
      Linking.openURL(`tel:081234567890`);
    });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.brandTitle}>SIPENAFS</Text>
          <View style={styles.schoolSelector}>
            <Text style={styles.schoolName}>{schoolName}</Text>
            <Feather name="chevron-down" size={14} color={Colors.secondary} style={{ marginLeft: 4 }} />
          </View>
        </View>
        <View style={styles.headerRight}>
          {canOpenSystemSettings && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => router.push('/modules/system' as any)}
              activeOpacity={0.7}
            >
              <Feather name="settings" size={20} color={Colors.secondary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push('/(tabs)/notifikasi' as any)}
          >
            <Feather name="bell" size={20} color={Colors.secondary} />
            <View style={styles.notificationDot} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerAvatarBtn}
            onPress={() => router.push('/(tabs)/profil' as any)}
            activeOpacity={0.8}
          >
            {renderUserAvatar(34, Colors.primary, 'person-outline', Colors.primary)}
            <View style={styles.headerOnlineBadge} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Banner Peringatan Ganti Password Default (Khusus Guru / Siswa, Tidak Ditampilkan ke Admin) */}
        {userData?.must_change_password && effectiveRole !== 'admin' && !detectedRole.includes('admin') && !detectedRole.includes('operator') && (
          <View style={{
            marginHorizontal: 16,
            marginTop: 8,
            marginBottom: 12,
            padding: 14,
            backgroundColor: '#FFFBEB',
            borderRadius: 14,
            borderWidth: 1,
            borderColor: '#FDE68A',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12
          }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="shield-half" size={22} color="#D97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#92400E' }}>Kata Sandi Masih Default</Text>
              <Text style={{ fontSize: 11, color: '#B45309', marginTop: 2 }}>
                Demi keamanan & privasi akun, harap segera perbarui kata sandi Anda.
              </Text>
            </View>
            <TouchableOpacity
              style={{
                backgroundColor: '#D97706',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 8
              }}
              onPress={() => router.push({ pathname: '/(tabs)/profil', params: { openChangePassword: '1' } } as any)}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>Ubah</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* Banner Notifikasi & Ucapan Ulang Tahun (Semua Guru, Siswa & Admin) */}
        {effectiveRole !== 'ortu' && Boolean(apiUrl) && (
          <BirthdaySection
            apiUrl={apiUrl}
            refreshKey={birthdayRefreshKey}
            onToast={(message, type) => setToast({ visible: true, message, type })}
          />
        )}
        {/* ======================================================== */}
        {/* ROLE 1: DASHBOARD GURU                                    */}
        {/* ======================================================== */}
        {effectiveRole === 'guru' && (
          <View style={styles.roleDashboardWrapper}>
            {/* Greeting Guru */}
            <View style={[styles.greetingSection, { backgroundColor: '#F0FDF4', marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#BBF7D0' }]}>
              <View style={styles.greetingLeft}>
                <Text style={[styles.greetingText, { color: '#16A34A', fontWeight: '700' }]}>Halo Guru Hebat 👋</Text>
                <Text style={styles.userName}>{userData?.name || 'Drs. Supriyanto, M.Pd'}</Text>
                <Text style={styles.userRole}>NIP: {userData?.nip || '-'} • {userData?.jabatan?.name || 'Guru'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profil' as any)}
                activeOpacity={0.8}
              >
                {renderUserAvatar(52, '#16A34A', 'school', '#16A34A')}
              </TouchableOpacity>
            </View>

            {/* Guru Stats Strip */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiRoleCard, { backgroundColor: '#F0FDF4' }]}>
                <Text style={[styles.kpiRoleVal, { color: '#16A34A' }]}>4 Kelas</Text>
                <Text style={styles.kpiRoleKey}>Total Rombel</Text>
              </View>
              <View style={[styles.kpiRoleCard, { backgroundColor: '#EFF6FF' }]}>
                <Text style={[styles.kpiRoleVal, { color: '#2563EB' }]}>24 JP</Text>
                <Text style={styles.kpiRoleKey}>Tatap Muka/Mgg</Text>
              </View>
              <View style={[styles.kpiRoleCard, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.kpiRoleVal, { color: '#D97706' }]}>2 Tugas</Text>
                <Text style={styles.kpiRoleKey}>Perlu Dinilai</Text>
              </View>
            </View>

            {/* Jadwal Mengajar Hari Ini */}
            <View style={styles.cardSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Jadwal Mengajar Hari Ini</Text>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>Aktif</Text>
                </View>
              </View>

              {todaySchedules.length === 0 ? (
                <Text style={{ textAlign: 'center', marginTop: 20, color: '#64748B', fontSize: 13 }}>Belum ada jadwal KBM hari ini.</Text>
              ) : (
                todaySchedules.map((sched: any, index: number) => {
                  const subjectName = sched.subject?.name || 'Mata Pelajaran';
                  const className = sched.class?.name || 'Kelas';
                  const isFilled = sched.is_filled;
                  const timeStr = `${(sched.start_time || '').substring(0,5)} - ${(sched.end_time || '').substring(0,5)} WIB`;
                  
                  return (
                    <View key={sched.id || index} style={[styles.classScheduleCard, index > 0 && { marginTop: 10 }]}>
                      <View style={styles.classSchedTop}>
                        <View style={[styles.classTimeBadge, { backgroundColor: '#EFF6FF' }]}>
                          <Ionicons name="time" size={12} color="#2563EB" />
                          <Text style={[styles.classTimeText, { color: '#2563EB' }]}>{timeStr}</Text>
                        </View>
                        <Text style={styles.roomTag}>{sched.room_name || '-'}</Text>
                      </View>

                      <Text style={styles.classSubject}>{subjectName}</Text>
                      <Text style={styles.classTarget}>{className} • {(sched.class?.students || []).length} Siswa</Text>

                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                        <TouchableOpacity
                          style={[styles.journalActionBtn, { flex: 1, marginTop: 0, backgroundColor: isFilled ? '#10B981' : '#2563EB' }]}
                          onPress={() => router.push({
                            pathname: '/modules/jurnal',
                            params: {
                              subject: subjectName,
                              class_name: className,
                              time: timeStr,
                              room: sched.room_name,
                              autoOpen: 'true'
                            }
                          } as any)}
                          activeOpacity={0.82}
                        >
                          <Ionicons name={isFilled ? "checkmark-circle-outline" : "create-outline"} size={16} color="#FFFFFF" />
                          <Text style={styles.journalActionBtnText}>{isFilled ? 'Sudah Diisi' : 'Isi Jurnal'}</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                          style={[styles.journalActionBtn, { flex: 1, marginTop: 0, backgroundColor: '#0EA5E9' }]}
                          onPress={() => router.push({
                            pathname: '/modules/perangkat-ai',
                            params: { mapel: subjectName }
                          } as any)}
                          activeOpacity={0.82}
                        >
                          <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                          <Text style={styles.journalActionBtnText}>Bahan Ajar AI</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Quick Actions Guru */}
            <View style={styles.cardSection}>
              <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Aksi Cepat Guru</Text>
              <View style={styles.quickActionGrid}>
                <TouchableOpacity
                  style={styles.qaItem}
                  onPress={() => router.push('/modules/jurnal' as any)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.qaIcon, { backgroundColor: '#FFFBEB' }]}>
                    <Ionicons name="calendar" size={20} color="#D97706" />
                  </View>
                  <Text style={styles.qaText}>Jurnal Guru</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.qaItem}
                  onPress={() => {
                    if (isWaliKelas || isKurikulum || isPimpinan || detectedRole.includes('admin')) {
                      router.push('/modules/erapor' as any);
                    } else {
                      router.push('/modules/elearning' as any);
                    }
                  }}
                >
                  <View style={[styles.qaIcon, { backgroundColor: '#F0F9FF' }]}>
                    <Ionicons name="school" size={20} color="#0284C7" />
                  </View>
                  <Text style={styles.qaText}>Input Nilai</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.qaItem}
                  onPress={() => router.push('/modules/presensi' as any)}
                >
                  <View style={[styles.qaIcon, { backgroundColor: '#FFF7ED' }]}>
                    <Ionicons name="scan" size={20} color="#EA580C" />
                  </View>
                  <Text style={styles.qaText}>Presensi Guru</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.qaItem}
                  onPress={() => router.push('/modules/elearning' as any)}
                >
                  <View style={[styles.qaIcon, { backgroundColor: '#EEF2FF' }]}>
                    <Ionicons name="book" size={20} color="#6366F1" />
                  </View>
                  <Text style={styles.qaText}>Tugas LMS</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* ROLE 2: DASHBOARD SISWA                                   */}
        {/* ======================================================== */}
        {effectiveRole === 'siswa' && (
          <View style={styles.roleDashboardWrapper}>
            {/* Greeting Siswa */}
            <View style={[styles.greetingSection, { backgroundColor: '#EFF6FF', marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#BFDBFE' }]}>
              <View style={styles.greetingLeft}>
                <Text style={[styles.greetingText, { color: '#2563EB', fontWeight: '700' }]}>Semangat Belajar, Juara! 🎓</Text>
                <Text style={styles.userName}>{userData?.name || 'Siswa'}</Text>
                <Text style={styles.userRole}>NISN: {userData?.nisn || userData?.username || '-'} • Kelas {studentClassName || userData?.class_name || userData?.class?.name || userData?.kelas || '-'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profil' as any)}
                activeOpacity={0.8}
              >
                {renderUserAvatar(52, '#2563EB', 'person', '#2563EB')}
              </TouchableOpacity>
            </View>

            {/* Banner Mode PJJ Siswa */}
            {isStudentPjj && (
              <View style={{ marginHorizontal: 16, marginTop: 12, padding: 14, backgroundColor: '#ECFDF5', borderRadius: 16, borderWidth: 1.5, borderColor: '#A7F3D0' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Ionicons name="home" size={16} color="#059669" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669', letterSpacing: 0.5 }}>
                    MODE PJJ AKTIF (BEBAS RADIUS)
                  </Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#065F46', marginBottom: 2 }}>
                  Kelas {studentClassName || userData?.class_name || 'Anda'} Hari Ini Pembelajaran Jarak Jauh
                </Text>
                <Text style={{ fontSize: 12, color: '#047857', lineHeight: 17 }}>
                  Anda dapat melakukan absensi mandiri dari rumah dengan verifikasi wajah tanpa batas jarak radius sekolah.
                </Text>
              </View>
            )}

            {/* Banner Kanal Lapor Aman & Anti-Perundungan (BK) */}
            <View
              style={{
                marginHorizontal: 16,
                marginTop: 12,
                padding: 14,
                backgroundColor: '#FFF1F2',
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: '#FECDD3',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Ionicons name="shield-checkmark" size={18} color="#E11D48" />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#9F1239' }}>
                    Kanal Lapor Aman & Anti-Perundungan
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push('/modules/bk?tab=aduan' as any)}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: '#FFE4E6' }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#BE123C' }}>Riwayat</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 12, color: '#881337', lineHeight: 17, marginBottom: 10 }}>
                Mengalami atau melihat perundungan, pemalakan, atau kekerasan? Laporkan langsung ke Guru BK & TPPK (bisa anonim).
              </Text>
              <TouchableOpacity
                onPress={() => setIsBkIncidentModalOpen(true)}
                activeOpacity={0.85}
                style={{
                  backgroundColor: '#E11D48',
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Ionicons name="send" size={14} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                  Lapor Kejadian / Perundungan Sekarang
                </Text>
              </TouchableOpacity>
            </View>

            {/* Banner Pendaftaran Wajah Siswa jika belum terdaftar */}
            {!isFaceRegistered && (
              <View style={styles.studentFaceRegisterAlert}>
                <View style={styles.studentFaceAlertLeft}>
                  <View style={styles.faceAlertIconCircle}>
                    <Ionicons name="scan-outline" size={24} color="#EA580C" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.faceAlertTitle}>Wajah Belum Terdaftar</Text>
                    <Text style={styles.faceAlertSubtitle}>
                      Daftarkan Face ID Anda untuk kemudahan absen masuk & pulang dengan scan biometrik di HP.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.faceAlertActionBtn}
                  onPress={() => {
                    setStudentModalMode('register');
                    setIsStudentFaceModalOpen(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera-outline" size={16} color="#FFF" />
                  <Text style={styles.faceAlertActionBtnText}>Daftar Face ID Sekarang</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Card Presensi Masuk & Pulang Siswa */}
            <View style={styles.cardSection}>
              <View style={[styles.studentAttModernCard, isStudentPjj && { borderColor: '#A7F3D0' }]}>
                {/* Header Card */}
                <View style={styles.studentAttHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.studentAttIconBadge, isStudentPjj ? { backgroundColor: '#DCFCE7' } : { backgroundColor: '#EFF6FF' }]}>
                      <Ionicons
                        name={isStudentPjj ? "home" : "school"}
                        size={18}
                        color={isStudentPjj ? "#059669" : "#2563EB"}
                      />
                    </View>
                    <View>
                      <Text style={styles.studentAttCardTitle}>Presensi Harian Siswa</Text>
                      <Text style={styles.studentAttCardSubtitle}>
                        {isStudentPjj ? 'Mode PJJ (Bebas Radius)' : 'Kamera Selfie & Geofence GPS'}
                      </Text>
                    </View>
                  </View>

                  {/* Face ID status chip */}
                  <TouchableOpacity
                    style={[
                      styles.faceStatusChip,
                      isFaceRegistered ? styles.faceStatusChipSuccess : styles.faceStatusChipWarn
                    ]}
                    onPress={() => {
                      setStudentModalMode('register');
                      setIsStudentFaceModalOpen(true);
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={isFaceRegistered ? "checkmark-circle" : "alert-circle"}
                      size={13}
                      color={isFaceRegistered ? "#059669" : "#D97706"}
                    />
                    <Text style={[
                      styles.faceStatusChipText,
                      isFaceRegistered ? { color: '#059669' } : { color: '#D97706' }
                    ]}>
                      {isFaceRegistered ? 'Face ID Aktif' : 'Belum Ada Face ID'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Jam Masuk vs Jam Pulang Grid */}
                <View style={styles.studentAttTimesGrid}>
                  {/* Blok Masuk */}
                  <View style={[
                    styles.studentAttTimeCol,
                    studentAttStatus?.check_in_time ? styles.studentAttColDone : styles.studentAttColPending
                  ]}>
                    <View style={styles.studentAttTimeColHeader}>
                      <Ionicons
                        name="log-in-outline"
                        size={16}
                        color={studentAttStatus?.check_in_time ? "#059669" : "#64748B"}
                      />
                      <Text style={[
                        styles.studentAttColLabel,
                        studentAttStatus?.check_in_time && { color: '#059669' }
                      ]}>
                        ABSEN MASUK
                      </Text>
                    </View>
                    <Text style={[
                      styles.studentAttTimeValue,
                      studentAttStatus?.check_in_time && { color: '#065F46' }
                    ]}>
                      {studentAttStatus?.check_in_time
                        ? new Date(studentAttStatus.check_in_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
                        : '-- : --'}
                    </Text>
                    <View style={[
                      styles.studentAttStatusBadge,
                      studentAttStatus?.check_in_time ? styles.statusBadgeSuccess : styles.statusBadgeDefault
                    ]}>
                      <Text style={[
                        styles.studentAttStatusBadgeText,
                        studentAttStatus?.check_in_time ? { color: '#059669' } : { color: '#64748B' }
                      ]}>
                        {studentAttStatus?.check_in_time ? (studentAttStatus.status || 'Hadir') : 'Belum Masuk'}
                      </Text>
                    </View>
                  </View>

                  {/* Divider */}
                  <View style={styles.studentAttDivider} />

                  {/* Blok Pulang */}
                  <View style={[
                    styles.studentAttTimeCol,
                    studentAttStatus?.check_out_time ? styles.studentAttColDone : styles.studentAttColPending
                  ]}>
                    <View style={styles.studentAttTimeColHeader}>
                      <Ionicons
                        name="log-out-outline"
                        size={16}
                        color={studentAttStatus?.check_out_time ? "#059669" : "#64748B"}
                      />
                      <Text style={[
                        styles.studentAttColLabel,
                        studentAttStatus?.check_out_time && { color: '#059669' }
                      ]}>
                        ABSEN PULANG
                      </Text>
                    </View>
                    <Text style={[
                      styles.studentAttTimeValue,
                      studentAttStatus?.check_out_time && { color: '#065F46' }
                    ]}>
                      {studentAttStatus?.check_out_time
                        ? new Date(studentAttStatus.check_out_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
                        : '-- : --'}
                    </Text>
                    <View style={[
                      styles.studentAttStatusBadge,
                      studentAttStatus?.check_out_time ? styles.statusBadgeSuccess : styles.statusBadgeDefault
                    ]}>
                      <Text style={[
                        styles.studentAttStatusBadgeText,
                        studentAttStatus?.check_out_time ? { color: '#059669' } : { color: '#64748B' }
                      ]}>
                        {studentAttStatus?.check_out_time ? 'Sudah Pulang' : (studentAttStatus?.check_in_time ? 'Belum Pulang' : '-')}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Tombol Aksi Utama */}
                <View style={styles.studentAttBtnWrapper}>
                  {!studentAttStatus?.check_in_time ? (
                    <TouchableOpacity
                      style={[styles.studentAttMainBtn, { backgroundColor: '#2563EB' }]}
                      onPress={() => {
                        if (!isFaceRegistered) {
                          setToast({
                            visible: true,
                            message: 'Silakan daftarkan Face ID terlebih dahulu sebelum absen masuk.',
                            type: 'warning'
                          });
                          setStudentModalMode('register');
                          setIsStudentFaceModalOpen(true);
                          return;
                        }
                        setStudentAttAction('check-in');
                        setStudentModalMode('attendance');
                        setIsStudentFaceModalOpen(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="camera" size={18} color="#FFF" />
                      <Text style={styles.studentAttMainBtnText}>Absen Masuk Sekarang</Text>
                    </TouchableOpacity>
                  ) : !studentAttStatus?.check_out_time ? (
                    <TouchableOpacity
                      style={[styles.studentAttMainBtn, { backgroundColor: '#EA580C' }]}
                      onPress={() => {
                        if (!isFaceRegistered) {
                          setToast({
                            visible: true,
                            message: 'Silakan daftarkan Face ID terlebih dahulu sebelum absen pulang.',
                            type: 'warning'
                          });
                          setStudentModalMode('register');
                          setIsStudentFaceModalOpen(true);
                          return;
                        }
                        setStudentAttAction('check-out');
                        setStudentModalMode('attendance');
                        setIsStudentFaceModalOpen(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="camera" size={18} color="#FFF" />
                      <Text style={styles.studentAttMainBtnText}>Absen Pulang Sekarang</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.studentAttCompletedBanner}>
                      <Ionicons name="checkmark-done-circle" size={20} color="#059669" />
                      <Text style={styles.studentAttCompletedText}>Presensi Hari Ini Telah Selesai</Text>
                    </View>
                  )}
                </View>

                {/* Link Riwayat */}
                <TouchableOpacity
                  style={styles.studentAttHistoryLink}
                  onPress={() => router.push('/modules/presensi' as any)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.studentAttHistoryLinkText}>Lihat Riwayat & Rekap Presensi Siswa</Text>
                  <Ionicons name="chevron-forward" size={14} color="#64748B" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Jadwal Pelajaran Hari Ini */}
            <View style={styles.cardSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Pelajaran Hari Ini</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/akademik' as any)}>
                  <Text style={styles.seeAllText}>Semua Hari {'>'}</Text>
                </TouchableOpacity>
              </View>

              {todaySchedules.length === 0 ? (
                <View style={{ paddingVertical: 14, alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, color: '#94A3B8' }}>Belum ada jadwal pelajaran hari ini</Text>
                </View>
              ) : (
                todaySchedules.map((sched: any, idx: number) => (
                  <View key={sched.id || idx} style={styles.scheduleItemStudent}>
                    <Text style={styles.schedTimeStudent}>
                      {(sched.start_time || '').slice(0, 5)} - {(sched.end_time || '').slice(0, 5)}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.schedSubjStudent}>{sched.subject?.name || 'Mata Pelajaran'}</Text>
                      <Text style={styles.schedTeachStudent}>
                        {sched.teacher?.name || 'Guru Pengampu'}{sched.room ? ` • ${sched.room}` : ''}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Tugas Mendatang */}
            <View style={styles.cardSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Tugas LMS Perlu Diselesaikan</Text>
                <TouchableOpacity onPress={() => router.push('/modules/elearning' as any)}>
                  <Text style={styles.seeAllText}>Buka LMS {'>'}</Text>
                </TouchableOpacity>
              </View>

              {studentPendingTasks.length === 0 ? (
                <View style={{ paddingVertical: 14, alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, color: '#94A3B8' }}>Tidak ada tugas aktif saat ini</Text>
                </View>
              ) : (
                studentPendingTasks.map((task: any, idx: number) => (
                  <View key={task.id || idx} style={styles.taskAlertCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.taskAlertTitle} numberOfLines={1}>{task.title}</Text>
                      <Text style={styles.taskAlertMeta} numberOfLines={1}>
                        {task.subject?.name || task.subject_name || 'Mata Pelajaran'} • Batas: {task.deadline_formatted || task.deadline || 'Lihat LMS'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.submitTaskQuickBtn}
                      onPress={() => router.push('/modules/elearning' as any)}
                    >
                      <Text style={styles.submitTaskQuickText}>Buka</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* ROLE 3: DASHBOARD ORANG TUA                               */}
        {/* ======================================================== */}
        {effectiveRole === 'ortu' && (
          <View style={styles.roleDashboardWrapper}>
            {/* Greeting Ortu */}
            <View style={[styles.greetingSection, { backgroundColor: '#FDF2F8', marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#FBCFE8' }]}>
              <View style={styles.greetingLeft}>
                <Text style={[styles.greetingText, { color: '#EC4899', fontWeight: '700' }]}>Selamat Datang Bapak/Ibu Wali 👨‍👩‍👧‍👦</Text>
                <Text style={styles.userName}>{userData?.name || 'Orang Tua / Wali'}</Text>
                <Text style={styles.userRole}>Wali Murid dari: {userData?.student_name || 'Ananda'}{userData?.class_name ? ` (${userData.class_name})` : ''}</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profil' as any)}
                activeOpacity={0.8}
              >
                {renderUserAvatar(52, '#EC4899', 'heart', '#EC4899')}
              </TouchableOpacity>
            </View>

            {/* Pantau Kehadiran Anak */}
            <View style={styles.cardSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Presensi Ananda Hari Ini</Text>
                <TouchableOpacity onPress={() => router.push('/modules/ortu' as any)}>
                  <Text style={[styles.seeAllText, { color: '#EC4899' }]}>Log Lengkap {'>'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.parentAttCard}>
                <View style={styles.parentAttIcon}>
                  <Ionicons name="checkmark-done" size={22} color="#10B981" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.parentAttTitle}>Ananda Telah Tiba di Sekolah</Text>
                  <Text style={styles.parentAttSub}>Terverifikasi di Pintu Kiosk jam 06:42 WIB</Text>
                  <Text style={styles.parentAttRecap}>Rekap Bulan Ini: 22 Hadir • 1 Sakit • 0 Alpa (96%)</Text>
                </View>
              </View>
            </View>

            {/* Status SPP & Keuangan */}
            <View style={styles.cardSection}>
              <View style={styles.parentFinanceCard}>
                <View>
                  <Text style={styles.parentFinLabel}>Tagihan SPP Bulan Oktober 2026</Text>
                  <Text style={styles.parentFinAmount}>Rp 250.000</Text>
                  <Text style={styles.parentFinDue}>Jatuh tempo: 10 Oktober 2026</Text>
                </View>
                <TouchableOpacity
                  style={styles.parentPayBtn}
                  onPress={() => router.push('/modules/billing' as any)}
                >
                  <Text style={styles.parentPayBtnText}>Bayar SPP</Text>
                  <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Fast Action Ortu */}
            <View style={styles.cardSection}>
              <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Komunikasi & Layanan</Text>
              <View style={styles.parentActionRow}>
                <TouchableOpacity
                  style={styles.parentActionItem}
                  onPress={handleOpenWhatsAppHomeroom}
                >
                  <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
                  <Text style={styles.parentActionText}>Chat Wali Kelas</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.parentActionItem}
                  onPress={() => router.push('/modules/ortu' as any)}
                >
                  <Ionicons name="mail" size={22} color="#EC4899" />
                  <Text style={styles.parentActionText}>Ajukan Izin/Sakit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.parentActionItem}
                  onPress={() => router.push({ pathname: '/modules/ortu', params: { tab: 'nilai' } } as any)}
                >
                  <Ionicons name="ribbon" size={22} color="#3B82F6" />
                  <Text style={styles.parentActionText}>Nilai & CBT</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* ROLE 4: DASHBOARD ADMIN & KEPALA SEKOLAH                  */}
        {/* ======================================================== */}
        {effectiveRole === 'admin' && (
          <View>
            {/* Greeting Admin */}
            <View style={styles.greetingSection}>
              <View style={styles.greetingLeft}>
                <Text style={styles.greetingText}>Selamat Datang Pimpinan 👋</Text>
                <Text style={styles.userName}>{userData?.name || 'Administrator'}</Text>
                <Text style={styles.userRole}>{userData?.jabatan || userData?.role || 'Administrator'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profil' as any)}
                activeOpacity={0.8}
              >
                {renderUserAvatar(52, Colors.primary, 'shield-checkmark', Colors.primary)}
              </TouchableOpacity>
            </View>

            {/* Stats Card */}
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <Ionicons name="people-outline" size={24} color="#FFF" />
                <Text style={styles.statValue}>{stats.siswa}</Text>
                <Text style={styles.statLabel}>Siswa</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="person-outline" size={24} color="#FFF" />
                <Text style={styles.statValue}>{stats.guru}</Text>
                <Text style={styles.statLabel}>Guru</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="google-classroom" size={24} color="#FFF" />
                <Text style={styles.statValue}>{stats.kelas}</Text>
                <Text style={styles.statLabel}>Kelas</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="checkmark-circle-outline" size={24} color="#FFF" />
                <Text style={styles.statValue}>{stats.kehadiran}</Text>
                <Text style={styles.statLabel}>Kehadiran</Text>
              </View>
            </View>

            {/* Executive Ringkasan */}
            <View style={styles.execSection}>
              <View style={[styles.sectionHeader, { paddingHorizontal: 20, marginBottom: 12 }]}>
                <Text style={styles.sectionTitle}>Ringkasan Eksekutif Pimpinan</Text>
                <Text style={{ fontSize: 11, color: Colors.primary, fontWeight: '700' }}>Ketuk untuk Detail</Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}>
                <TouchableOpacity
                  style={styles.execCard}
                  onPress={() => openExecDetail('retirement')}
                  activeOpacity={0.8}
                >
                  <View style={styles.execHeader}>
                    <Text style={styles.execTitle}>Waspada Pensiun</Text>
                    <View style={[styles.execIconBg, { backgroundColor: '#FFF3E0' }]}>
                      <Ionicons name="warning-outline" size={18} color="#F57C00" />
                    </View>
                  </View>
                  <Text style={styles.execValue}>{mgmtStats?.retirement?.thisYear ?? 0} <Text style={styles.execSubtitle}>Orang</Text></Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={styles.execSubDetail}>Purna tugas tahun ini</Text>
                    <Ionicons name="chevron-forward" size={12} color="#F57C00" />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.execCard}
                  onPress={() => openExecDetail('mutation')}
                  activeOpacity={0.8}
                >
                  <View style={styles.execHeader}>
                    <Text style={styles.execTitle}>Mutasi Siswa</Text>
                    <View style={[styles.execIconBg, { backgroundColor: '#E3F2FD' }]}>
                      <Ionicons name="swap-horizontal-outline" size={18} color="#1976D2" />
                    </View>
                  </View>
                  <Text style={styles.execValue}>{mgmtStats?.mutations?.pending ?? 0} <Text style={styles.execSubtitle}>Pending</Text></Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={styles.execSubDetail}>Menunggu persetujuan</Text>
                    <Ionicons name="chevron-forward" size={12} color="#1976D2" />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.execCard}
                  onPress={() => openExecDetail('sarpras')}
                  activeOpacity={0.8}
                >
                  <View style={styles.execHeader}>
                    <Text style={styles.execTitle}>Total Sarpras</Text>
                    <View style={[styles.execIconBg, { backgroundColor: '#E0F2F1' }]}>
                      <Ionicons name="checkmark-done-circle-outline" size={18} color="#00796B" />
                    </View>
                  </View>
                  <Text style={styles.execValue}>{assetStats?.total_assets !== undefined ? assetStats.total_assets : 0} <Text style={styles.execSubtitle}>Unit</Text></Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={styles.execSubDetail}>Terinventarisasi sistem</Text>
                    <Ionicons name="chevron-forward" size={12} color="#00796B" />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.execCard}
                  onPress={() => openExecDetail('bantuan')}
                  activeOpacity={0.8}
                >
                  <View style={styles.execHeader}>
                    <Text style={styles.execTitle}>Prioritas Bantuan</Text>
                    <View style={[styles.execIconBg, { backgroundColor: '#F3E8FF' }]}>
                      <Ionicons name="gift-outline" size={18} color="#7C3AED" />
                    </View>
                  </View>
                  <Text style={styles.execValue}>{(bantuanStats?.total_prioritas ?? bantuanStats?.total_pip ?? 0)} <Text style={styles.execSubtitle}>Siswa</Text></Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={styles.execSubDetail}>Penerima PIP / Afirmasi</Text>
                    <Ionicons name="chevron-forward" size={12} color="#7C3AED" />
                  </View>
                </TouchableOpacity>
              </ScrollView>
            </View>

            {/* ======================================================== */}
            {/* GRAFIK DASHBOARD PIMPINAN (SEPERTI DI WEB)                */}
            {/* ======================================================== */}
            <View style={styles.chartSection}>
              {/* Card 1: Proyeksi Pensiun 5 Tahun (Bar Chart) */}
              <View style={styles.chartCard}>
                <View style={styles.chartHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chartTitle}>Proyeksi Pensiun 5 Tahun</Text>
                    <Text style={styles.chartSubtitle}>Estimasi jumlah pegawai purna tugas per tahun</Text>
                  </View>
                  <View style={styles.intelligenceBadge}>
                    <Ionicons name="sparkles" size={12} color="#0B8A7D" />
                    <Text style={styles.intelligenceBadgeText}>Sipena Intelligence</Text>
                  </View>
                </View>

                {/* Bar Chart Bars */}
                <View style={styles.barChartContainer}>
                  {(() => {
                    const currentYear = new Date().getFullYear();
                    const projection = (mgmtStats?.retirement?.projection && Array.isArray(mgmtStats.retirement.projection) && mgmtStats.retirement.projection.length > 0)
                      ? mgmtStats.retirement.projection
                      : [
                          { year: currentYear, count: mgmtStats?.retirement?.thisYear ?? 0 },
                          { year: currentYear + 1, count: 0 },
                          { year: currentYear + 2, count: 1 },
                          { year: currentYear + 3, count: 0 },
                          { year: currentYear + 4, count: 2 },
                        ];
                    const maxVal = Math.max(...projection.map((p: any) => Number(p.count) || 0), 4);
                    const maxHeight = 100;

                    return projection.map((p: any, idx: number) => {
                      const isThisYear = p.year === currentYear;
                      const count = Number(p.count) || 0;
                      const height = Math.max(12, Math.round((count / maxVal) * maxHeight));

                      return (
                        <TouchableOpacity
                          key={p.year || idx}
                          style={styles.barCol}
                          onPress={() => openExecDetail('retirement')}
                          activeOpacity={0.7}
                        >
                          <Text style={[
                            styles.barCount,
                            isThisYear ? { color: '#0B8A7D', fontWeight: '800' } : (count > 0 ? { color: '#475569', fontWeight: '700' } : { color: '#CBD5E1' })
                          ]}>
                            {count}
                          </Text>
                          <View style={[
                            styles.barPillar,
                            { height },
                            isThisYear
                              ? { backgroundColor: '#0B8A7D', borderWidth: 1, borderColor: '#056359' }
                              : (count > 0 ? { backgroundColor: '#CBD5E1' } : { backgroundColor: '#F1F5F9' })
                          ]}>
                            {isThisYear && <View style={styles.barActiveIndicator} />}
                          </View>
                          <Text style={[
                            styles.barYear,
                            isThisYear ? { color: '#0B8A7D', fontWeight: '800' } : { color: '#94A3B8' }
                          ]}>
                            {p.year}
                          </Text>
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </View>
              </View>

              {/* Card 2: Sebaran Gender Pendidik & Tendik */}
              <View style={styles.chartCard}>
                <View style={styles.chartCardTitleRow}>
                  <View style={[styles.chartCardIconBg, { backgroundColor: '#EFF6FF' }]}>
                    <Ionicons name="bar-chart-outline" size={16} color="#2563EB" />
                  </View>
                  <Text style={styles.chartCardTitle}>Sebaran Gender Pendidik & Staf</Text>
                </View>

                {(() => {
                  const hrTotal = mgmtStats?.hr?.total || (stats.guru + (mgmtStats?.hr?.staff || 0)) || 1;
                  const maleCount = mgmtStats?.hr?.gender?.male ?? Math.round(hrTotal * 0.45);
                  const femaleCount = mgmtStats?.hr?.gender?.female ?? (hrTotal - maleCount);
                  const malePct = Math.min(100, Math.max(0, Math.round((maleCount / Math.max(1, hrTotal)) * 100)));
                  const femalePct = Math.max(0, 100 - malePct);

                  return (
                    <View style={{ gap: 14, marginTop: 12 }}>
                      {/* Laki-laki */}
                      <View>
                        <View style={styles.genderLabelRow}>
                          <View style={styles.genderDotLabel}>
                            <View style={[styles.genderDot, { backgroundColor: '#2563EB' }]} />
                            <Text style={styles.genderLabelText}>Laki-laki</Text>
                          </View>
                          <Text style={styles.genderValueText}>{maleCount} <Text style={{ fontSize: 11, color: '#94A3B8', fontWeight: '500' }}>({malePct}%)</Text></Text>
                        </View>
                        <View style={styles.genderTrack}>
                          <View style={[styles.genderFill, { width: `${malePct}%`, backgroundColor: '#2563EB' }]} />
                        </View>
                      </View>

                      {/* Perempuan */}
                      <View>
                        <View style={styles.genderLabelRow}>
                          <View style={styles.genderDotLabel}>
                            <View style={[styles.genderDot, { backgroundColor: '#EC4899' }]} />
                            <Text style={styles.genderLabelText}>Perempuan</Text>
                          </View>
                          <Text style={styles.genderValueText}>{femaleCount} <Text style={{ fontSize: 11, color: '#94A3B8', fontWeight: '500' }}>({femalePct}%)</Text></Text>
                        </View>
                        <View style={styles.genderTrack}>
                          <View style={[styles.genderFill, { width: `${femalePct}%`, backgroundColor: '#EC4899' }]} />
                        </View>
                      </View>
                    </View>
                  );
                })()}
              </View>

              {/* Card 3: Pengingat Pimpinan */}
              <View style={styles.execReminderCard}>
                <View style={styles.execReminderHeader}>
                  <View style={styles.execReminderIconBg}>
                    <Ionicons name="shield-checkmark" size={15} color="#D97706" />
                  </View>
                  <Text style={styles.execReminderTitle}>Pengingat Pimpinan</Text>
                </View>
                <View style={styles.execReminderList}>
                  <View style={styles.execReminderItem}>
                    <View style={styles.execReminderBullet}>
                      <Text style={styles.execReminderBulletText}>!</Text>
                    </View>
                    <Text style={styles.execReminderText}>
                      Segera tinjau <Text style={{ fontWeight: '800' }}>{mgmtStats?.mutations?.pending ?? 0} permintaan mutasi</Text> yang masuk.
                    </Text>
                  </View>
                  <View style={styles.execReminderItem}>
                    <View style={styles.execReminderBullet}>
                      <Text style={styles.execReminderBulletText}>!</Text>
                    </View>
                    <Text style={styles.execReminderText}>
                      <Text style={{ fontWeight: '800' }}>{mgmtStats?.retirement?.thisYear ?? 0} pegawai</Text> akan pensiun tahun ini, siapkan usulan pengganti.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* MODUL SIPENAFS                                            */}
        {/* ======================================================== */}
        <View style={styles.menuSection}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                {effectiveRole === 'admin' 
                  ? 'Modul SIPENAFS' 
                  : effectiveRole === 'siswa'
                  ? 'Modul Pembelajaran Siswa'
                  : effectiveRole === 'guru'
                  ? 'Modul Kerja Guru'
                  : 'Modul Portal Orang Tua'}
              </Text>
              <Text style={styles.sectionSubTitle}>
                {effectiveRole === 'admin'
                  ? 'Ekosistem Terintegrasi Seluruh Modul'
                  : effectiveRole === 'siswa'
                  ? 'Akses Layanan Akademik & Aktivitas Siswa'
                  : effectiveRole === 'guru'
                  ? 'Layanan Manajemen KBM & Akademik'
                  : 'Pantau Kehadiran & Akademik Ananda'}
              </Text>
            </View>
            <View style={styles.officialBadge}>
              <Ionicons name="grid-outline" size={12} color="#0B8A7D" />
              <Text style={styles.officialBadgeText}>
                {`${filteredMenus.length} Layanan`}
              </Text>
            </View>
          </View>

          <View style={styles.menuGrid}>
            {filteredMenus.map(item => {
              const isInactive = item.active === false || item.disabled;
              const displayTitle = (item.title || '').replace(/^\d+\.\s*/, '');
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.menuItem}
                  onPress={() => handleOpenModule(item)}
                  activeOpacity={isInactive ? 0.9 : 0.7}
                >
                  <View
                    style={[
                      styles.menuIconContainer,
                      { backgroundColor: isInactive ? '#F1F5F9' : item.bg },
                    ]}
                  >
                    {renderIcon(item.type, item.icon, isInactive ? '#94A3B8' : item.color)}
                  </View>
                  <Text
                    style={[styles.menuText, isInactive && styles.menuTextDisabled]}
                    numberOfLines={2}
                  >
                    {displayTitle}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Notifikasi Cepat */}
        <View style={styles.notificationSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Notifikasi Terbaru</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/notifikasi' as any)}>
              <Text style={styles.seeAllText}>Lihat Semua {'>'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.notificationList}>
            {notifications.length === 0 ? (
              <View style={[styles.notificationCard, { justifyContent: 'center', alignItems: 'center', paddingVertical: 18 }]}>
                <Ionicons name="notifications-outline" size={24} color="#94A3B8" />
                <Text style={{ fontSize: 13, color: '#94A3B8', marginTop: 6 }}>Belum ada pengumuman terbaru</Text>
              </View>
            ) : (
              notifications.map((notif: any) => (
                <TouchableOpacity
                  key={notif.id}
                  style={styles.notificationCard}
                  activeOpacity={0.75}
                  onPress={() => router.push('/(tabs)/notifikasi' as any)}
                >
                  <View style={styles.notifIconWrapper}>
                    <Ionicons
                      name={notif.icon as any}
                      size={22}
                      color="#0B8A7D"
                    />
                  </View>
                  <View style={styles.notifContent}>
                    <Text style={styles.notifTitle} numberOfLines={2}>{notif.title}</Text>
                    <Text style={styles.notifTime} numberOfLines={1}>{notif.time}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Executive Detail Modal */}
      <Modal
        visible={showExecModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExecModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContentCard}>
            {/* Modal Header */}
            <View style={styles.modalTopHeader}>
              <View style={[styles.modalBadge, { backgroundColor: (selectedExecDetail?.badgeColor || '#0B8A7D') + '18' }]}>
                <Text style={[styles.modalBadgeText, { color: selectedExecDetail?.badgeColor || '#0B8A7D' }]}>
                  {selectedExecDetail?.badge || 'Data Eksekutif'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setShowExecModal(false)}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Modal Title & Subtitle */}
            <Text style={styles.modalDetailTitle}>{selectedExecDetail?.title}</Text>
            <Text style={styles.modalDetailSubtitle}>{selectedExecDetail?.subtitle}</Text>

            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
              {/* Big Stat Box */}
              <View style={styles.modalStatBox}>
                <Text style={[styles.modalStatNumber, { color: selectedExecDetail?.badgeColor || Colors.primary }]}>
                  {selectedExecDetail?.statNumber}
                </Text>
                <Text style={styles.modalStatUnit}>{selectedExecDetail?.statUnit}</Text>
              </View>

              {/* DAFTAR NAMA PEGAWAI YANG AKAN PENSIUN (WASPADA PENSIUN) */}
              {selectedExecDetail?.type === 'retirement' && (
                <View style={styles.retireModalSection}>
                  <View style={styles.retireModalSectionHeader}>
                    <Ionicons name="people" size={16} color="#C2410C" />
                    <Text style={styles.retireModalSectionTitle}>
                      Daftar Pegawai Pensiun ({currentYear})
                    </Text>
                    {selectedExecDetail.retirees && selectedExecDetail.retirees.length > 0 && (
                      <View style={styles.retireCountBadge}>
                        <Text style={styles.retireCountBadgeText}>
                          {selectedExecDetail.retirees.length} Orang
                        </Text>
                      </View>
                    )}
                  </View>

                  {selectedExecDetail.loadingRetirees ? (
                    <View style={styles.retireLoadingBox}>
                      <ActivityIndicator size="small" color="#EA580C" />
                      <Text style={styles.retireLoadingText}>Memuat nama pegawai yang akan pensiun...</Text>
                    </View>
                  ) : selectedExecDetail.retirees && selectedExecDetail.retirees.length > 0 ? (
                    <View style={styles.retireListContainer}>
                      {selectedExecDetail.retirees.map((ret: any, rIdx: number) => {
                        const birthFormatted = ret.birth_date
                          ? new Date(ret.birth_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                          : '-';
                        const retireFormatted = ret.retire_date
                          ? new Date(ret.retire_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                          : '-';

                        return (
                          <View key={ret.id || rIdx} style={styles.retirePersonCard}>
                            <View style={styles.retirePersonHeader}>
                              <View style={styles.retirePersonAvatar}>
                                <Text style={styles.retirePersonAvatarText}>
                                  {(ret.name || 'P').charAt(0).toUpperCase()}
                                </Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.retirePersonName} numberOfLines={1}>
                                  {ret.name}
                                </Text>
                                <Text style={styles.retirePersonNip}>
                                  NIP: {ret.nip || '-'}
                                </Text>
                              </View>
                              <View style={styles.retireJabatanBadge}>
                                <Text style={styles.retireJabatanBadgeText}>{ret.jabatan || 'Guru'}</Text>
                              </View>
                            </View>

                            <View style={styles.retirePersonDetailsGrid}>
                              <View style={styles.retireDetailItem}>
                                <Text style={styles.retireDetailLabel}>Tgl Lahir</Text>
                                <Text style={styles.retireDetailVal}>{birthFormatted}</Text>
                              </View>
                              <View style={styles.retireDetailItem}>
                                <Text style={styles.retireDetailLabel}>BUP</Text>
                                <Text style={styles.retireDetailVal}>{ret.retire_age || 60} Thn</Text>
                              </View>
                              <View style={[styles.retireDetailItem, { flex: 1.4 }]}>
                                <Text style={styles.retireDetailLabel}>TMT Pensiun</Text>
                                <Text style={[styles.retireDetailVal, { color: '#DC2626', fontWeight: '800' }]}>
                                  {retireFormatted}
                                </Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <View style={styles.retireEmptyBox}>
                      <Ionicons name="checkmark-circle-outline" size={22} color="#059669" />
                      <Text style={styles.retireEmptyText}>Tidak ada pegawai yang memasuki BUP pada tahun {currentYear}.</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Description */}
              <Text style={styles.modalDetailDesc}>{selectedExecDetail?.description}</Text>

              {/* Highlight Metric Rows */}
              <View style={styles.modalHighlightCard}>
                {(selectedExecDetail?.highlights || []).map((h: any, idx: number) => (
                  <View
                    key={idx}
                    style={[
                      styles.modalHighlightRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: '#F1F5F9' }
                    ]}
                  >
                    <Text style={styles.modalHighlightKey}>{h.label}</Text>
                    <Text style={[styles.modalHighlightVal, h.color ? { color: h.color } : {}]}>
                      {h.value}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowExecModal(false)}
              >
                <Text style={styles.modalCancelBtnText}>Tutup</Text>
              </TouchableOpacity>
              {selectedExecDetail?.actionRoute && (
                <TouchableOpacity
                  style={[styles.modalConfirmBtn, { backgroundColor: selectedExecDetail.badgeColor || Colors.primary }]}
                  onPress={() => {
                    setShowExecModal(false);
                    router.push(selectedExecDetail.actionRoute as any);
                  }}
                >
                  <Text style={styles.modalConfirmBtnText}>{selectedExecDetail.actionTitle || 'Buka Modul'}</Text>
                  <Ionicons name="arrow-forward" size={14} color="#FFF" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Notice Modal */}
      <Modal visible={!!noticeModule} transparent animationType="fade">
        <View style={styles.noticeOverlay}>
          <View style={styles.noticeCard}>
            <View style={styles.noticeIconCircle}>
              <Feather name="clock" size={26} color="#D97706" />
            </View>
            <Text style={styles.noticeTitle}>Informasi Modul</Text>
            <Text style={styles.noticeSubtitle}>
              <Text style={{ fontWeight: '700', color: Colors.secondary }}>{noticeModule}</Text>
            </Text>
            <TouchableOpacity
              style={styles.noticeCloseBtn}
              onPress={() => setNoticeModule(null)}
              activeOpacity={0.8}
            >
              <Text style={styles.noticeCloseText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Student Face Attendance & Registration Modal */}
      <StudentFaceModal
        visible={isStudentFaceModalOpen}
        onClose={() => setIsStudentFaceModalOpen(false)}
        mode={studentModalMode}
        attendanceAction={studentAttAction}
        isPjj={isStudentPjj}
        schoolLocation={schoolLocation}
        studentName={userData?.name}
        onSuccess={() => {
          loadData();
          if (studentModalMode === 'register') {
            setIsFaceRegistered(true);
            setToast({
              visible: true,
              message: 'Face ID siswa berhasil didaftarkan!',
              type: 'success',
            });
          } else {
            setToast({
              visible: true,
              message: studentAttAction === 'check-in' 
                ? 'Presensi Masuk berhasil dicatat!' 
                : 'Presensi Pulang berhasil dicatat!',
              type: 'success',
            });
          }
        }}
      />

      <BkIncidentModal
        visible={isBkIncidentModalOpen}
        onClose={() => setIsBkIncidentModalOpen(false)}
        onSuccess={(msg) => {
          setToast({
            visible: true,
            message: msg,
            type: 'success',
          });
        }}
      />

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
    backgroundColor: '#FAFAFA',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  schoolSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  schoolName: {
    fontSize: 13,
    color: Colors.secondary,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  iconButton: {
    position: 'relative',
    padding: 4,
  },
  notificationDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.danger,
    borderWidth: 1,
    borderColor: '#FFF',
  },
  roleViewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F1F5F9',
    gap: 8,
  },
  roleViewLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rolePillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  rolePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  roleDashboardWrapper: {
    marginTop: 12,
  },
  greetingSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 16,
  },
  greetingLeft: {
    flex: 1,
  },
  greetingText: {
    fontSize: 14,
    color: Colors.secondary,
    marginBottom: 2,
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.secondary,
    marginBottom: 2,
  },
  userRole: {
    fontSize: 12,
    color: Colors.textLight,
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  kpiRoleCard: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    alignItems: 'center',
  },
  kpiRoleVal: {
    fontSize: 16,
    fontWeight: '800',
  },
  kpiRoleKey: {
    fontSize: 10,
    color: Colors.textLight,
    marginTop: 2,
  },
  cardSection: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.secondary,
  },
  sectionSubTitle: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 1,
  },
  seeAllText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10B981',
  },
  classScheduleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  classSchedTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  classTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  classTimeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0B8A7D',
  },
  roomTag: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  classSubject: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  classTarget: {
    fontSize: 12,
    color: Colors.textLight,
    marginTop: 2,
  },
  journalActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0B8A7D',
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 12,
  },
  journalActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quickActionGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  qaItem: {
    alignItems: 'center',
    flex: 1,
  },
  qaIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  qaText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.text,
  },
  studentAttendanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  attIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  attStatusTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  attStatusTime: {
    fontSize: 11,
    color: '#047857',
    marginTop: 2,
  },
  attStatusNote: {
    fontSize: 10,
    color: '#059669',
    marginTop: 2,
    fontWeight: '600',
  },
  attActionBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  attActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  studentFaceRegisterAlert: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    backgroundColor: '#FFF7ED',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    gap: 12,
  },
  studentFaceAlertLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  faceAlertIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFEDD5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceAlertTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#9A3412',
  },
  faceAlertSubtitle: {
    fontSize: 12,
    color: '#C2410C',
    marginTop: 2,
    lineHeight: 16,
  },
  faceAlertActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EA580C',
    paddingVertical: 10,
    borderRadius: 10,
  },
  faceAlertActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  studentAttModernCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  studentAttHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  studentAttIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  studentAttCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  studentAttCardSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  faceStatusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  faceStatusChipSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  faceStatusChipWarn: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  faceStatusChipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  studentAttTimesGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  studentAttTimeCol: {
    flex: 1,
    alignItems: 'center',
  },
  studentAttColDone: {},
  studentAttColPending: {},
  studentAttTimeColHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  studentAttColLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  studentAttTimeValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
  },
  studentAttStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusBadgeSuccess: {
    backgroundColor: '#D1FAE5',
  },
  statusBadgeDefault: {
    backgroundColor: '#E2E8F0',
  },
  studentAttStatusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  studentAttDivider: {
    width: 1,
    height: 48,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  studentAttBtnWrapper: {
    marginTop: 2,
  },
  studentAttMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  studentAttMainBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  studentAttCompletedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  studentAttCompletedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  studentAttHistoryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 4,
  },
  studentAttHistoryLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  scheduleItemStudent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  schedTimeStudent: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
  },
  schedSubjStudent: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  schedTeachStudent: {
    fontSize: 11,
    color: Colors.textLight,
  },
  taskAlertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  taskAlertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  taskAlertMeta: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 2,
  },
  submitTaskQuickBtn: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  submitTaskQuickText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  parentAttCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  parentAttIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  parentAttTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  parentAttSub: {
    fontSize: 11,
    color: '#10B981',
    marginTop: 2,
    fontWeight: '600',
  },
  parentAttRecap: {
    fontSize: 10,
    color: Colors.textLight,
    marginTop: 2,
  },
  parentFinanceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
  },
  parentFinLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  parentFinAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  parentFinDue: {
    fontSize: 10,
    color: '#FCA5A5',
    marginTop: 2,
  },
  parentPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  parentPayBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  parentActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  parentActionItem: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  parentActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    borderRadius: 16,
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 18,
    paddingHorizontal: 10,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  statLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  execSection: {
    marginTop: 20,
  },
  execCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 14,
    width: 155,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  execHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  execTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
  },
  execIconBg: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  execValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.secondary,
  },
  execSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.textLight,
  },
  execSubDetail: {
    fontSize: 10,
    color: Colors.textLight,
    marginTop: 4,
  },
  menuSection: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  officialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  officialBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0B8A7D',
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginTop: 12,
  },
  menuItem: {
    width: '25%',
    alignItems: 'center',
    marginBottom: 18,
    paddingHorizontal: 2,
  },
  menuIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  menuText: {
    fontSize: 11,
    textAlign: 'center',
    color: Colors.secondary,
    fontWeight: '600',
    lineHeight: 14,
  },
  menuTextDisabled: {
    color: '#94A3B8',
    fontWeight: '400',
  },
  notificationSection: {
    paddingHorizontal: 20,
    marginTop: 16,
  },
  notificationList: {
    marginTop: 10,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  notifIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notifContent: {
    flex: 1,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.secondary,
    marginBottom: 2,
  },
  notifTime: {
    fontSize: 11,
    color: Colors.textLight,
  },
  noticeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  noticeCard: {
    width: '100%',
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  noticeIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  noticeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
    marginBottom: 8,
  },
  noticeSubtitle: {
    fontSize: 13,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  noticeCloseBtn: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 10,
  },
  noticeCloseText: {
    color: Colors.secondary,
    fontWeight: '600',
    fontSize: 13,
  },
  headerAvatarBtn: {
    position: 'relative',
    marginLeft: 2,
  },
  headerOnlineBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  chartSection: {
    paddingHorizontal: 20,
    marginTop: 16,
    gap: 16,
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.secondary,
  },
  chartSubtitle: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 2,
  },
  intelligenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  intelligenceBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0B8A7D',
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingTop: 10,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barCount: {
    fontSize: 12,
    marginBottom: 6,
  },
  barPillar: {
    width: 32,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    position: 'relative',
  },
  barActiveIndicator: {
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0B8A7D',
  },
  barYear: {
    fontSize: 11,
    marginTop: 8,
    fontWeight: '600',
  },
  chartCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  chartCardIconBg: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.secondary,
  },
  genderLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  genderDotLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  genderDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  genderLabelText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondary,
  },
  genderValueText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.secondary,
  },
  genderTrack: {
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  genderFill: {
    height: '100%',
    borderRadius: 4,
  },
  execReminderCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  execReminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  execReminderIconBg: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  execReminderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  execReminderList: {
    gap: 8,
  },
  execReminderItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  execReminderBullet: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  execReminderBulletText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  execReminderText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContentCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalTopHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  modalBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalDetailTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.secondary,
    marginTop: 4,
  },
  modalDetailSubtitle: {
    fontSize: 12,
    color: Colors.textLight,
    marginTop: 2,
    marginBottom: 14,
  },
  modalStatBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalStatNumber: {
    fontSize: 32,
    fontWeight: '900',
  },
  modalStatUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textLight,
    marginTop: 2,
  },
  modalDetailDesc: {
    fontSize: 12,
    color: Colors.secondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  modalHighlightCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 18,
  },
  modalHighlightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  modalHighlightKey: {
    fontSize: 12,
    color: Colors.textLight,
  },
  modalHighlightVal: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.secondary,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.secondary,
  },
  modalConfirmBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  modalConfirmBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retireModalSection: {
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
    padding: 12,
    marginBottom: 14,
  },
  retireModalSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FFEDD5',
  },
  retireModalSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#C2410C',
    flex: 1,
    marginLeft: 6,
  },
  retireCountBadge: {
    backgroundColor: '#EA580C',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  retireCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  retireLoadingBox: {
    paddingVertical: 18,
    alignItems: 'center',
    gap: 8,
  },
  retireLoadingText: {
    fontSize: 12,
    color: '#9A3412',
    fontWeight: '600',
  },
  retireListContainer: {
    gap: 8,
  },
  retirePersonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDBA74',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  retirePersonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  retirePersonAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFEDD5',
    borderWidth: 1.5,
    borderColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retirePersonAvatarText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#EA580C',
  },
  retirePersonName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  retirePersonNip: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  retireJabatanBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  retireJabatanBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  retirePersonDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  retireDetailItem: {
    flex: 1,
  },
  retireDetailLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  retireDetailVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  retireEmptyBox: {
    paddingVertical: 14,
    alignItems: 'center',
    gap: 4,
  },
  retireEmptyText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
  },
});
