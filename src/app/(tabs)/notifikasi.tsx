import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../../constants/Colors';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';

type FilterType = 'all' | 'presensi' | 'nilai' | 'spp' | 'pengumuman' | 'maintenance';

interface NotificationItem {
  id: string;
  type: 'presensi' | 'nilai' | 'spp' | 'pengumuman' | 'maintenance';
  title: string;
  body: string;
  time: string;
  isRead: boolean;
  path?: string;
  targetLabel?: string;
  category?: string;
  isPinned?: boolean;
  author?: string;
}

export default function NotifikasiScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<NotificationItem | null>(null);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const apiUrl = await SecureStore.getItemAsync('sipena_api_url');
      const token = await SecureStore.getItemAsync('sipena_token');
      if (apiUrl && token) {
        const headers = { Authorization: `Bearer ${token}` };
        try {
          const [resAnnouncements, resNotifications] = await Promise.allSettled([
            axios.get(`${apiUrl}/api/announcements`, { headers }),
            axios.get(`${apiUrl}/api/notifications`, { headers }),
          ]);

          const allItems: NotificationItem[] = [];

          if (resNotifications.status === 'fulfilled' && resNotifications.value.data?.success && Array.isArray(resNotifications.value.data.data)) {
            const notifItems = resNotifications.value.data.data.map((item: any, idx: number) => {
              const upperType = String(item.type || '').toUpperCase();
              const isMaint = upperType === 'MAINTENANCE';
              const isBday = upperType === 'BIRTHDAY';
              const isIncident = upperType.startsWith('BK_INCIDENT');
              return {
                id: item.id?.toString() || `notif-${idx}`,
                type: (isMaint ? 'maintenance' : isBday ? 'ulangtahun' : isIncident ? 'aduan' : 'pengumuman') as any,
                title: item.title || (isMaint ? 'Pengingat Maintenance' : isBday ? 'Selamat Ulang Tahun!' : isIncident ? 'Aduan Kejadian BK' : 'Pemberitahuan'),
                body: item.message || item.body || '',
                time: item.created_at ? new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : 'Hari ini',
                isRead: Boolean(item.is_read),
                path: item.path || '',
              };
            });
            allItems.push(...notifItems);
          }

          if (resAnnouncements.status === 'fulfilled' && resAnnouncements.value.data?.success && Array.isArray(resAnnouncements.value.data.data)) {
            const annItems = resAnnouncements.value.data.data.map((item: any, idx: number) => ({
              id: `ann-${item.id?.toString() || idx}`,
              type: 'pengumuman' as const,
              title: item.title || 'Pengumuman Sekolah',
              body: item.content || item.description || '',
              time: item.published_at || item.created_at
                ? new Date(item.published_at || item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                : 'Hari ini',
              isRead: false,
              path: '',
              targetLabel: item.target_label || '',
              category: item.category || 'umum',
              isPinned: Boolean(item.is_pinned),
              author: item.created_by_name || 'Admin Sekolah',
            }));
            allItems.unshift(...annItems);
          }

          setNotifications(allItems);
        } catch (_) {
          setNotifications([]);
        }
      }
    } catch (e: any) {
      console.warn('Failed to load notifications:', e.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const handlePressItem = (id: string) => {
    const item = notifications.find(n => n.id === id);
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, isRead: true } : n))
    );

    if (item?.type === 'maintenance' || item?.path?.includes('assets')) {
      router.push('/modules/sarpras');
    } else if ((item?.type as any) === 'aduan' || item?.path?.includes('bk-incidents') || item?.path?.includes('tab=incidents')) {
      router.push('/modules/bk?tab=aduan' as any);
    } else if ((item?.type as any) === 'ulangtahun') {
      router.push('/(tabs)');
    } else if (item?.id?.startsWith('ann-') || item?.type === 'pengumuman') {
      setSelectedAnnouncement(item);
    }
  };

  const filteredList = notifications.filter(n => {
    if (activeFilter === 'all') return true;
    return n.type === activeFilter;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getTypeStyle = (type: string) => {
    switch (type) {
      case 'presensi':
        return { icon: 'time' as const, color: '#10B981', bg: '#ECFDF5' };
      case 'nilai':
        return { icon: 'ribbon' as const, color: '#3B82F6', bg: '#EFF6FF' };
      case 'spp':
      case 'keuangan':
        return { icon: 'card' as const, color: '#EF4444', bg: '#FEF2F2' };
      case 'maintenance':
        return { icon: 'construct' as const, color: '#EA580C', bg: '#FFF7ED' };
      case 'ulangtahun':
        return { icon: 'gift' as const, color: '#D97706', bg: '#FEF3C7' };
      case 'aduan':
        return { icon: 'shield' as const, color: '#E11D48', bg: '#FFE4E6' };
      default:
        return { icon: 'megaphone' as const, color: '#F59E0B', bg: '#FFFBEB' };
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSubtitle}>Pusat Notifikasi & Info</Text>
          <View style={styles.titleRow}>
            <Text style={styles.headerTitle}>Notifikasi</Text>
            {unreadCount > 0 && (
              <View style={styles.unreadCountBadge}>
                <Text style={styles.unreadCountText}>{unreadCount} Baru</Text>
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity style={styles.markReadBtn} onPress={handleMarkAllRead}>
          <Ionicons name="checkmark-done" size={16} color="#0B8A7D" />
          <Text style={styles.markReadBtnText}>Tandai Dibaca</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterBarWrapper}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.filterBarContent}
        >
          {[
            { id: 'all', label: 'Semua' },
            { id: 'presensi', label: 'Presensi' },
            { id: 'nilai', label: 'Nilai & Tugas' },
            { id: 'spp', label: 'SPP / Keuangan' },
            { id: 'pengumuman', label: 'Pengumuman' },
            { id: 'maintenance', label: 'Pemeliharaan' },
          ].map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.filterPill, activeFilter === tab.id && styles.filterPillActive]}
              onPress={() => setActiveFilter(tab.id as FilterType)}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterPillText, activeFilter === tab.id && styles.filterPillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* List */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#0B8A7D']} />}
        showsVerticalScrollIndicator={false}
      >
        {filteredList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="notifications-off-outline" size={48} color={Colors.textLight} />
            <Text style={styles.emptyTitle}>Tidak Ada Notifikasi</Text>
            <Text style={styles.emptySub}>Semua pemberitahuan telah Anda baca.</Text>
          </View>
        ) : (
          filteredList.map(item => {
            const styleInfo = getTypeStyle(item.type);
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.notifCard, !item.isRead && styles.notifCardUnread]}
                onPress={() => handlePressItem(item.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.notifIconWrapper, { backgroundColor: styleInfo.bg }]}>
                  <Ionicons name={styleInfo.icon} size={20} color={styleInfo.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.notifTopRow}>
                    <Text style={styles.notifTitle}>
                      {item.isPinned ? '📌 ' : ''}{item.title}
                    </Text>
                    {!item.isRead && <View style={styles.unreadDot} />}
                  </View>
                  {!!item.targetLabel && (
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#0B8A7D', marginTop: 2 }}>
                      Sasaran: {item.targetLabel}
                    </Text>
                  )}
                  <Text style={styles.notifBody} numberOfLines={3}>{item.body}</Text>
                  <Text style={styles.notifTime}>{item.time}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Modal Detail Pengumuman */}
      <Modal
        visible={Boolean(selectedAnnouncement)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedAnnouncement(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, maxHeight: '80%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="megaphone" size={18} color="#D97706" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#D97706', textTransform: 'uppercase' }}>
                  Pengumuman
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedAnnouncement(null)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 16, fontWeight: '800', color: '#1E293B', marginBottom: 6 }}>
              {selectedAnnouncement?.title}
            </Text>

            {!!selectedAnnouncement?.targetLabel && (
              <View style={{ alignSelf: 'flex-start', backgroundColor: '#E6F4F1', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginBottom: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0B8A7D' }}>
                  {selectedAnnouncement.targetLabel}
                </Text>
              </View>
            )}

            <ScrollView style={{ maxHeight: 320, marginBottom: 14 }}>
              <Text style={{ fontSize: 13, color: '#334155', lineHeight: 20 }}>
                {selectedAnnouncement?.body}
              </Text>
            </ScrollView>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10 }}>
              <Text style={{ fontSize: 11, color: '#94A3B8' }}>
                {selectedAnnouncement?.author ? `${selectedAnnouncement.author} • ` : ''}{selectedAnnouncement?.time}
              </Text>
              <TouchableOpacity
                onPress={() => setSelectedAnnouncement(null)}
                style={{ backgroundColor: '#0B8A7D', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  headerSubtitle: {
    fontSize: 11,
    color: '#0B8A7D',
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  unreadCountBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  unreadCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  markReadBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0B8A7D',
  },
  filterBarWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  filterBarContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    flexDirection: 'row',
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#0B8A7D',
    borderColor: '#0B8A7D',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.textLight,
    marginTop: 4,
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  notifCardUnread: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  notifIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0B8A7D',
    marginLeft: 6,
  },
  notifBody: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 4,
    lineHeight: 18,
  },
  notifTime: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 6,
  },
});
