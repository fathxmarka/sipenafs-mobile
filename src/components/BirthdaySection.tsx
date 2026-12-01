import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { io } from 'socket.io-client';
import { resolveCbtMediaUrl } from '../utils/cbtFormatter';
import { ToastType } from './ui/Toast';

interface BirthdaySectionProps {
  apiUrl: string;
  refreshKey?: number;
  onToast?: (message: string, type: ToastType) => void;
}

const REACTION_OPTIONS = [
  { emoji: '🎂', label: 'Kue' },
  { emoji: '🎉', label: 'Selamat' },
  { emoji: '🥳', label: 'Meriah' },
  { emoji: '🤲', label: 'Doa' },
  { emoji: '💐', label: 'Bunga' },
  { emoji: '❤️', label: 'Kasih' },
  { emoji: '🙏', label: 'Berkah' },
  { emoji: '✨', label: 'Harapan' },
];

const QUICK_WISH_TEMPLATES = [
  'Barakallahu fi umrik, semoga selalu sehat, bahagia, dan penuh keberkahan! 🤲🎂',
  'Selamat ulang tahun! Semoga panjang umur & makin sukses selalu! 🎉✨',
  'Selamat ulang tahun! Tetap semangat dan selalu menjadi inspirasi 🌟💐',
];

export default function BirthdaySection({ apiUrl, refreshKey = 0, onToast }: BirthdaySectionProps) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [myBirthday, setMyBirthday] = useState<any>(null);
  const [celebrants, setCelebrants] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, teachers: 0, students: 0, unwished: 0 });
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'teacher' | 'student'>('ALL');

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<any>(null);
  const [celebrantDetail, setCelebrantDetail] = useState<any>(null);
  const [wishes, setWishes] = useState<any[]>([]);
  const [wishesLoading, setWishesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [reaction, setReaction] = useState('🎂');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [backdropHeight, setBackdropHeight] = useState(0);
  const baseBackdropHeightRef = useRef(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e?.endCoordinates?.height || 280);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!modalVisible) {
      setKeyboardHeight(0);
      setBackdropHeight(0);
      baseBackdropHeightRef.current = 0;
    }
  }, [modalVisible]);

  const didOsShrinkModal =
    keyboardHeight > 0 &&
    baseBackdropHeightRef.current > 0 &&
    backdropHeight > 0 &&
    baseBackdropHeightRef.current - backdropHeight > keyboardHeight * 0.4;
  const androidManualKeyboardPadding =
    Platform.OS === 'android' && keyboardHeight > 0 && !didOsShrinkModal ? keyboardHeight : 0;

  const fetchTodayBirthdays = useCallback(async () => {
    if (!apiUrl) {
      setLoading(false);
      return;
    }
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await axios.get(`${apiUrl}/api/birthdays/today`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setMyBirthday(res.data.my_birthday || null);
        setCelebrants(Array.isArray(res.data.celebrants) ? res.data.celebrants : []);
        setCounts(res.data.counts || { total: 0, teachers: 0, students: 0, unwished: 0 });
      }
    } catch (err) {
      console.warn('Birthday fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    fetchTodayBirthdays();
  }, [fetchTodayBirthdays, refreshKey]);

  useEffect(() => {
    if (!apiUrl) return;
    let socket: any = null;
    let mounted = true;

    (async () => {
      try {
        const token = await SecureStore.getItemAsync('sipena_token');
        if (!token || !mounted) return;
        const baseSocket = apiUrl.replace(/\/api\/?$/, '');
        socket = io(baseSocket, {
          auth: { token },
          transports: ['websocket', 'polling'],
        });
        const reload = () => {
          if (mounted) fetchTodayBirthdays();
        };
        socket.on('birthday:celebrate', reload);
        socket.on('birthday:new_wish', reload);
        socket.on('birthday:wish_added', reload);
      } catch (_) {}
    })();

    return () => {
      mounted = false;
      if (socket) socket.disconnect();
    };
  }, [apiUrl, fetchTodayBirthdays]);

  const fetchWishesForTarget = async (type: string, id: string) => {
    if (!apiUrl) return;
    setWishesLoading(true);
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      if (!token) return;
      const res = await axios.get(`${apiUrl}/api/birthdays/${type}/${id}/wishes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setCelebrantDetail(res.data.celebrant || null);
        setWishes(Array.isArray(res.data.wishes) ? res.data.wishes : []);
      }
    } catch (err) {
      console.warn('Fetch birthday wishes error:', err);
    } finally {
      setWishesLoading(false);
    }
  };

  const openModalFor = (target: any) => {
    setSelectedTarget(target);
    setCelebrantDetail(null);
    setMessage('');
    setReaction('🎂');
    setModalVisible(true);
    fetchWishesForTarget(target.type, String(target.id));
  };

  const switchTarget = (target: any) => {
    setSelectedTarget(target);
    setCelebrantDetail(null);
    setMessage('');
    fetchWishesForTarget(target.type, String(target.id));
  };

  const handleSendWish = async () => {
    if (!selectedTarget || !apiUrl || sending) return;
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      onToast?.('Tuliskan ucapan atau doa minimal 3 karakter.', 'warning');
      return;
    }
    setSending(true);
    try {
      const token = await SecureStore.getItemAsync('sipena_token');
      const res = await axios.post(
        `${apiUrl}/api/birthdays/${selectedTarget.type}/${selectedTarget.id}/wishes`,
        { message: trimmed, reaction },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.success) {
        setMessage('');
        setWishes((prev) => [...prev, res.data.data]);
        setCelebrantDetail((prev: any) => (prev ? { ...prev, has_wished: true } : prev));
        setCelebrants((prev) =>
          prev.map((c) =>
            c.type === selectedTarget.type && String(c.id) === String(selectedTarget.id)
              ? { ...c, has_wished: true, wishes_count: (c.wishes_count || 0) + 1 }
              : c
          )
        );
        setCounts((prev) => ({ ...prev, unwished: Math.max(0, (prev.unwished || 0) - 1) }));
        onToast?.(res.data.message || 'Ucapan & doa berhasil dikirim!', 'success');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Gagal mengirim ucapan ulang tahun.';
      onToast?.(msg, err?.response?.status === 409 ? 'info' : 'error');
      if (err?.response?.status === 409) {
        fetchWishesForTarget(selectedTarget.type, String(selectedTarget.id));
      }
    } finally {
      setSending(false);
    }
  };

  if (loading || (!myBirthday && celebrants.length === 0)) {
    return null;
  }

  const allTargets = myBirthday ? [myBirthday, ...celebrants] : celebrants;
  const filteredCelebrants =
    roleFilter === 'ALL' ? celebrants : celebrants.filter((c) => c.type === roleFilter);

  const activeTarget = celebrantDetail || selectedTarget;
  const isSelf = Boolean(
    celebrantDetail?.is_self ||
      (myBirthday && selectedTarget && myBirthday.type === selectedTarget.type && String(myBirthday.id) === String(selectedTarget.id))
  );
  const hasWished = Boolean(celebrantDetail?.has_wished || selectedTarget?.has_wished);

  const renderAvatar = (photo: string | null | undefined, name: string, size = 44) => {
    const resolved = resolveCbtMediaUrl(photo, apiUrl);
    const initials = (name || 'U')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');

    if (resolved) {
      return (
        <Image
          source={{ uri: resolved }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: '#FFFFFF',
            backgroundColor: '#FEF3C7',
          }}
        />
      );
    }

    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#EA580C',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: '#FFFFFF',
        }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: Math.round(size * 0.36) }}>
          {initials || '🎂'}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* KARTU SPESIAL PENGGUNA YANG SEDANG ULANG TAHUN */}
      {myBirthday && (
        <View style={styles.myBirthdayCard}>
          <View style={styles.myBadgesRow}>
            <View style={styles.mySpecialPill}>
              <Ionicons name="sparkles" size={12} color="#FFFFFF" />
              <Text style={styles.mySpecialPillText}>HARI SPESIAL ANDA</Text>
            </View>
            <View style={styles.mySystemPill}>
              <Text style={styles.mySystemPillText}>Ucapan #1 dari Tim SIPENAFS</Text>
            </View>
          </View>

          <Text style={styles.myBirthdayTitle}>🎂 Selamat Ulang Tahun, {myBirthday.name}!</Text>

          {myBirthday.system_wish?.message && (
            <View style={styles.myPrayerBox}>
              <Text style={styles.myPrayerText}>“{myBirthday.system_wish.message}”</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.myViewWishesBtn}
            onPress={() => openModalFor(myBirthday)}
            activeOpacity={0.85}
          >
            <Ionicons name="chatbubble-ellipses" size={16} color="#0F766E" />
            <Text style={styles.myViewWishesText}>
              Lihat Semua Ucapan & Doa ({myBirthday.wishes_count || 1})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* KARTU HORIZONTAL WARGA SEKOLAH LAIN YANG ULANG TAHUN HARI INI */}
      {celebrants.length > 0 && (
        <View style={styles.listSectionCard}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={styles.cakeIconCircle}>
                <Ionicons name="gift" size={18} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.sectionTitle}>Ulang Tahun Hari Ini</Text>
                  <View style={styles.totalCountPill}>
                    <Text style={styles.totalCountText}>{counts.total} Orang</Text>
                  </View>
                  {counts.unwished > 0 && (
                    <View style={styles.unwishedPill}>
                      <Text style={styles.unwishedText}>{counts.unwished} Belum</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.sectionSubtitle}>
                  Tim SIPENAFS sudah mendoakan duluan. Yuk beri ucapan!
                </Text>
              </View>
            </View>
          </View>

          {counts.teachers > 0 && counts.students > 0 && (
            <View style={styles.filterRow}>
              {[
                { key: 'ALL', label: `Semua (${counts.total})` },
                { key: 'teacher', label: `Guru (${counts.teachers})` },
                { key: 'student', label: `Siswa (${counts.students})` },
              ].map((f) => (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.filterPill, roleFilter === f.key && styles.filterPillActive]}
                  onPress={() => setRoleFilter(f.key as any)}
                >
                  <Text style={[styles.filterText, roleFilter === f.key && styles.filterTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={filteredCelebrants}
            keyExtractor={(item) => `${item.type}-${item.id}`}
            contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.celebrantCard, item.has_wished && styles.celebrantCardWished]}
                onPress={() => openModalFor(item)}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {renderAvatar(item.photo, item.name, 42)}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.celebrantName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text
                      style={[
                        styles.celebrantSub,
                        { color: item.type === 'teacher' ? '#1D4ED8' : '#0F766E' },
                      ]}
                      numberOfLines={1}
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.wishBadgeBtn,
                    item.has_wished ? styles.wishBadgeBtnDone : styles.wishBadgeBtnPending,
                  ]}
                >
                  <Ionicons
                    name={item.has_wished ? 'checkmark-circle' : 'gift'}
                    size={13}
                    color={item.has_wished ? '#15803D' : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.wishBadgeText,
                      item.has_wished ? { color: '#15803D' } : { color: '#FFFFFF' },
                    ]}
                  >
                    {item.has_wished
                      ? `Terkirim (${item.wishes_count || 1})`
                      : `Beri Ucapan (${item.wishes_count || 1})`}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* MODAL / BOTTOM SHEET UCAPAN & DOA */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          onLayout={(ev) => {
            const h = ev.nativeEvent.layout.height;
            setBackdropHeight(h);
            if (keyboardHeight === 0 && h > baseBackdropHeightRef.current) {
              baseBackdropHeightRef.current = h;
            }
          }}
          style={[
            styles.modalBackdrop,
            {
              paddingTop: Math.max(insets.top, 20) + 12,
              paddingBottom: androidManualKeyboardPadding,
            },
          ]}
        >
          <View
            style={[
              styles.modalSheet,
              {
                maxHeight: keyboardHeight > 0 ? '100%' : '88%',
                paddingBottom:
                  keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 16) + 18,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🎂 Ucapan & Doa Ulang Tahun</Text>
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  setModalVisible(false);
                }}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            {/* SWITCHER KETIKA > 1 ORANG BERULANG TAHUN */}
            {allTargets.length > 1 && keyboardHeight === 0 && (
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                style={{ maxHeight: 42, marginBottom: 10 }}
                contentContainerStyle={{ gap: 8, alignItems: 'center' }}
              >
                {allTargets.map((item) => {
                  const active =
                    selectedTarget &&
                    item.type === selectedTarget.type &&
                    String(item.id) === String(selectedTarget.id);
                  return (
                    <TouchableOpacity
                      key={`sw-${item.type}-${item.id}`}
                      style={[styles.switchPill, active && styles.switchPillActive]}
                      onPress={() => switchTarget(item)}
                    >
                      <Text style={[styles.switchPillText, active && styles.switchPillTextActive]}>
                        {item.name}
                      </Text>
                      {item.has_wished && <Ionicons name="checkmark-circle" size={13} color="#10B981" />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* PROFIL TARGET */}
            {activeTarget && (
              <View style={[styles.modalProfileBox, keyboardHeight > 0 && { padding: 8, marginBottom: 6 }]}>
                {renderAvatar(activeTarget.photo, activeTarget.name, keyboardHeight > 0 ? 34 : 46)}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalProfileName, keyboardHeight > 0 && { fontSize: 13.5 }]} numberOfLines={1}>
                    {activeTarget.name}
                  </Text>
                  <Text style={[styles.modalProfileSub, keyboardHeight > 0 && { fontSize: 11 }]} numberOfLines={1}>
                    {activeTarget.subtitle} • {wishes.length} Ucapan & Doa
                  </Text>
                </View>
              </View>
            )}

            {/* DAFTAR UCAPAN (TIM SIPENAFS OTOMATIS #1) */}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={[
                styles.wishesScroll,
                keyboardHeight > 0 && { maxHeight: 130, marginBottom: 6 },
              ]}
              contentContainerStyle={{ gap: 10, paddingBottom: 10 }}
            >
              {wishesLoading ? (
                <ActivityIndicator size="small" color="#0D9488" style={{ marginVertical: 20 }} />
              ) : wishes.length === 0 ? (
                <Text style={{ textAlign: 'center', color: '#64748B', marginVertical: 20 }}>
                  Belum ada ucapan.
                </Text>
              ) : (
                wishes.map((w) => {
                  const isSystem = w.is_system || w.sender_type === 'system';
                  return (
                    <View
                      key={w.id}
                      style={[styles.wishItemCard, isSystem && styles.wishItemCardSystem]}
                    >
                      <View style={styles.wishItemHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                          {isSystem ? (
                            <View style={styles.systemIconCircle}>
                              <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                            </View>
                          ) : (
                            renderAvatar(w.sender_photo, w.sender_name, 30)
                          )}
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text
                                style={[
                                  styles.wishSenderName,
                                  isSystem && { color: '#0F766E' },
                                ]}
                              >
                                {w.sender_name}
                              </Text>
                              {isSystem && (
                                <View style={styles.systemAutoBadge}>
                                  <Text style={styles.systemAutoBadgeText}>Ucapan #1 Otomatis</Text>
                                </View>
                              )}
                            </View>
                            {!isSystem && w.sender_role_label && (
                              <Text style={styles.wishSenderRole}>{w.sender_role_label}</Text>
                            )}
                          </View>
                        </View>
                        <View style={styles.reactionPill}>
                          <Text style={{ fontSize: 16 }}>{w.reaction || '🎂'}</Text>
                        </View>
                      </View>
                      <Text style={[styles.wishMessageText, isSystem && { color: '#134E4A' }]}>
                        {w.message}
                      </Text>
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* INPUT FORM (HANYA 1 UCAPAN) */}
            {isSelf ? (
              <View style={styles.infoBanner}>
                <Ionicons name="happy-outline" size={18} color="#1D4ED8" />
                <Text style={styles.infoBannerText}>
                  Nikmati hari spesialmu! Semua ucapan & doa terbaik tersimpan di sini.
                </Text>
              </View>
            ) : hasWished ? (
              <View style={[styles.infoBanner, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                <Ionicons name="checkmark-circle" size={18} color="#15803D" />
                <Text style={[styles.infoBannerText, { color: '#15803D' }]}>
                  Anda sudah mengirim 1 ucapan ulang tahun untuk beliau tahun ini.
                </Text>
              </View>
            ) : (
              <View style={styles.composerBox}>
                <ScrollView
                  horizontal
                  keyboardShouldPersistTaps="handled"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 8 }}
                >
                  {REACTION_OPTIONS.map((r) => (
                    <TouchableOpacity
                      key={r.emoji}
                      style={[
                        styles.emojiSelectBtn,
                        reaction === r.emoji && styles.emojiSelectBtnActive,
                      ]}
                      onPress={() => setReaction(r.emoji)}
                    >
                      <Text style={{ fontSize: 16 }}>{r.emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <ScrollView
                  horizontal
                  keyboardShouldPersistTaps="handled"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 8 }}
                >
                  {QUICK_WISH_TEMPLATES.map((tpl, i) => (
                    <TouchableOpacity
                      key={i}
                      style={styles.templateBtn}
                      onPress={() => setMessage(tpl)}
                    >
                      <Text style={styles.templateBtnText} numberOfLines={1}>
                        {tpl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={message}
                    onChangeText={(txt) => setMessage(txt.slice(0, 600))}
                    placeholder="Tulis ucapan & doa terbaik (hanya 1x)..."
                    placeholderTextColor="#94A3B8"
                    multiline
                    maxLength={600}
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendBtn,
                      (sending || message.trim().length < 3) && { backgroundColor: '#CBD5E1' },
                    ]}
                    disabled={sending || message.trim().length < 3}
                    onPress={handleSendWish}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="send" size={18} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 14,
    gap: 12,
  },
  myBirthdayCard: {
    backgroundColor: '#0D9488',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0D9488',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  myBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  mySpecialPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mySpecialPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  mySystemPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mySystemPillText: {
    color: '#92400E',
    fontSize: 10,
    fontWeight: '800',
  },
  myBirthdayTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  myPrayerBox: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginBottom: 10,
  },
  myPrayerText: {
    color: '#F0FDFA',
    fontSize: 12.5,
    lineHeight: 19,
  },
  myViewWishesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderRadius: 12,
  },
  myViewWishesText: {
    color: '#0F766E',
    fontSize: 13,
    fontWeight: '800',
  },
  listSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    shadowColor: '#F59E0B',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cakeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  totalCountPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  totalCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
  },
  unwishedPill: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unwishedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C2410C',
  },
  sectionSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  filterPillActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  filterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterTextActive: {
    color: '#B45309',
  },
  celebrantCard: {
    width: 224,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFDF7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 10,
  },
  celebrantCardWished: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  celebrantName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  celebrantSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  wishBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  wishBadgeBtnPending: {
    backgroundColor: '#EA580C',
  },
  wishBadgeBtnDone: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  wishBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  switchPillActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  switchPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  switchPillTextActive: {
    fontWeight: '800',
    color: '#B45309',
  },
  modalProfileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 10,
  },
  modalProfileName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalProfileSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
    marginTop: 2,
  },
  wishesScroll: {
    flexShrink: 1,
    maxHeight: 280,
    marginBottom: 10,
  },
  wishItemCard: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  wishItemCardSystem: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#5EEAD4',
  },
  wishItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  systemIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishSenderName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  systemAutoBadge: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  systemAutoBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  wishSenderRole: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  reactionPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  wishMessageText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  composerBox: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
  },
  emojiSelectBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  emojiSelectBtnActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
  templateBtn: {
    maxWidth: 230,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  templateBtnText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 96,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
