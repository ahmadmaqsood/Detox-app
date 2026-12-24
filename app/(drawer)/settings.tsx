import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlatformSymbol } from '@/components/PlatformSymbol';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useNavigation, useRouter } from 'expo-router';
import { type DrawerNavigationProp } from '@react-navigation/drawer';
import { useCallback, useEffect, useState } from 'react';

import { getCurrentFirebaseUser, signOutUser } from '@/lib/firebase';
import { softDeleteUserAccount } from '@/lib/firestoreDatabase';
import { getNotificationsEnabled, setNotificationsEnabled } from '@/lib/notificationPrefs';
import { rescheduleSmartNotifications } from '@/lib/smartNotifications';
import {
  DEFAULT_SUPPORT_CONTACT,
  formatPhoneDisplay,
  getSupportContact,
  saveSupportContact,
} from '@/lib/urgeSupportService';
import type { UrgeSupportContact } from '@/lib/types';
import { useAppTheme } from '@/theme';
import { useAppearance } from '@/store/AppearanceContext';
import { spacing, radius } from '@/theme/spacing';
import { Card } from '@/components/Card';
import { Body, Caption, Heading } from '@/components/Typography';

interface SettingsRow {
  label: string;
  icon: { ios: string; android: string; web: string };
  type: 'chevron' | 'toggle';
  value?: boolean;
  destructive?: boolean;
}

const SECTIONS: { title: string; rows: SettingsRow[] }[] = [
  {
    title: 'Account',
    rows: [
      { label: 'Log out', icon: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }, type: 'chevron' },
      { label: 'Delete Account', icon: { ios: 'trash.fill', android: 'delete-forever', web: 'delete' }, type: 'chevron', destructive: true },
    ],
  },
  {
    title: 'Appearance',
    rows: [],
  },
  {
    title: 'General',
    rows: [
      { label: 'Haptic Feedback', icon: { ios: 'hand.tap.fill', android: 'touch_app', web: 'touch_app' }, type: 'toggle', value: true },
      { label: 'Default Mode', icon: { ios: 'house.fill', android: 'home', web: 'home' }, type: 'chevron' },
    ],
  },
  {
    title: 'Data',
    rows: [
      { label: 'Export Data', icon: { ios: 'square.and.arrow.up.fill', android: 'upload', web: 'upload' }, type: 'chevron' },
      { label: 'Reset All Data', icon: { ios: 'trash.fill', android: 'delete', web: 'delete' }, type: 'chevron' },
    ],
  },
  {
    title: 'About',
    rows: [
      { label: 'Privacy Policy', icon: { ios: 'lock.fill', android: 'lock', web: 'lock' }, type: 'chevron' },
      { label: 'Version', icon: { ios: 'info.circle.fill', android: 'info', web: 'info' }, type: 'chevron' },
    ],
  },
];

export default function SettingsScreen() {
  const t = useAppTheme();
  const { scheme, setScheme, toggleScheme } = useAppearance();
  const isDark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const router = useRouter();
  const [notificationsOn, setNotificationsOn] = useState(true);
  const [supportContact, setSupportContact] = useState<UrgeSupportContact>(DEFAULT_SUPPORT_CONTACT);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactNameDraft, setContactNameDraft] = useState(DEFAULT_SUPPORT_CONTACT.name);
  const [contactPhoneDraft, setContactPhoneDraft] = useState(DEFAULT_SUPPORT_CONTACT.phone);

  const loadNotif = useCallback(async () => {
    const [nOn, sc] = await Promise.all([
      getNotificationsEnabled(),
      getSupportContact(),
    ]);
    setNotificationsOn(nOn);
    setSupportContact(sc);
  }, []);

  useEffect(() => {
    loadNotif();
  }, [loadNotif]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.openDrawer();
          }}
          hitSlop={12}
        >
          <PlatformSymbol ios="line.3.horizontal" material="menu" tintColor={t.textPrimary} size={22} />
        </Pressable>
        <Heading variant="title3">Settings</Heading>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {SECTIONS.map((section, si) => (
          <Animated.View
            key={section.title}
            entering={FadeInDown.delay(si * 80).springify().damping(18)}
          >
            <Caption
              variant="caption1"
              color={t.textMuted}
              style={styles.sectionTitle}
            >
              {section.title.toUpperCase()}
            </Caption>
            <Card>
              {section.title === 'Appearance' && (
                <View style={{ gap: spacing.sm }}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      toggleScheme();
                    }}
                    style={styles.row}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: t.accent + '12' }]}>
                      <PlatformSymbol
                        ios={isDark ? "moon.fill" : "sun.max.fill"}
                        material={isDark ? "nights-stay" : "weather-sunny"}
                        tintColor={t.accent}
                        size={16}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Body variant="bodyMedium">Dark Mode</Body>
                      <Caption variant="caption2" color={t.textMuted}>
                        {isDark ? "Dark theme active" : "Light theme active"}
                      </Caption>
                    </View>
                    <Switch
                      value={isDark}
                      onValueChange={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toggleScheme();
                      }}
                      trackColor={{ false: t.border, true: t.accent + '60' }}
                      thumbColor={isDark ? t.accent : t.textMuted}
                    />
                  </Pressable>

                  <View style={[styles.themePillsRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
                    <Pressable
                      onPress={() => {
                        if (isDark) {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          setScheme('light');
                        }
                      }}
                      style={[
                        styles.themePillBtn,
                        {
                          backgroundColor: !isDark ? t.accent + '18' : t.cardElevated,
                          borderColor: !isDark ? t.accent : t.border,
                        },
                      ]}
                    >
                      <PlatformSymbol
                        ios="sun.max.fill"
                        material="weather-sunny"
                        tintColor={!isDark ? t.accent : t.textMuted}
                        size={16}
                      />
                      <Body
                        variant="subhead"
                        style={{
                          fontWeight: !isDark ? '700' : '500',
                          color: !isDark ? t.accent : t.textSecondary,
                        }}
                      >
                        Light
                      </Body>
                      {!isDark && (
                        <PlatformSymbol
                          ios="checkmark"
                          material="check"
                          tintColor={t.accent}
                          size={14}
                        />
                      )}
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        if (!isDark) {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          setScheme('dark');
                        }
                      }}
                      style={[
                        styles.themePillBtn,
                        {
                          backgroundColor: isDark ? t.accent + '18' : t.cardElevated,
                          borderColor: isDark ? t.accent : t.border,
                        },
                      ]}
                    >
                      <PlatformSymbol
                        ios="moon.fill"
                        material="nights-stay"
                        tintColor={isDark ? t.accent : t.textMuted}
                        size={16}
                      />
                      <Body
                        variant="subhead"
                        style={{
                          fontWeight: isDark ? '700' : '500',
                          color: isDark ? t.accent : t.textSecondary,
                        }}
                      >
                        Dark
                      </Body>
                      {isDark && (
                        <PlatformSymbol
                          ios="checkmark"
                          material="check"
                          tintColor={t.accent}
                          size={14}
                        />
                      )}
                    </Pressable>
                  </View>
                </View>
              )}

              {section.title === 'General' && (
                <>
                  <Pressable
                    style={[styles.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: t.accent + '12' }]}>
                      <PlatformSymbol ios="bell.fill" material="notifications" tintColor={t.accent} size={16} />
                    </View>
                    <Body variant="bodyMedium" style={{ flex: 1 }}>
                      Notifications
                    </Body>
                    <Switch
                      value={notificationsOn}
                      onValueChange={async (v) => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setNotificationsOn(v);
                        await setNotificationsEnabled(v);
                        await rescheduleSmartNotifications();
                      }}
                      trackColor={{ false: t.border, true: t.accent + '60' }}
                      thumbColor={notificationsOn ? t.accent : t.textMuted}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setContactNameDraft(supportContact.name);
                      setContactPhoneDraft(supportContact.phone);
                      setContactModalOpen(true);
                    }}
                    style={[styles.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: t.accent + '12' }]}>
                      <PlatformSymbol ios="phone.fill" material="call" tintColor={t.accent} size={16} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Body variant="bodyMedium">Support Contact</Body>
                      <Caption variant="caption2" color={t.textMuted}>
                        {supportContact.name} · {formatPhoneDisplay(supportContact.phone)}
                      </Caption>
                    </View>
                    <PlatformSymbol ios="chevron.right" material="chevron_right" tintColor={t.textMuted} size={14} />
                  </Pressable>
                </>
              )}

              {section.rows.map((row, ri) => (
                <Pressable
                  key={row.label}
                  onPress={
                    section.title === 'Account' && row.label === 'Log out'
                      ? () => {
                          Alert.alert('Log out', 'Sign out of your account on this device?', [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Log out',
                              style: 'destructive',
                              onPress: async () => {
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                                await signOutUser();
                                router.replace('/login');
                              },
                            },
                          ]);
                        }
                      : section.title === 'Account' && row.label === 'Delete Account'
                      ? () => {
                          Alert.alert(
                            'Delete Account',
                            'Are you sure you want to delete your account? Your account will be marked as deleted and deactivated. To log in again later, an admin must approve your reactivation.',
                            [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Delete Account',
                                style: 'destructive',
                                onPress: async () => {
                                  try {
                                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                                    const user = getCurrentFirebaseUser();
                                    if (user) {
                                      await softDeleteUserAccount(user.uid);
                                    }
                                    await signOutUser();
                                    router.replace('/login');
                                    Alert.alert(
                                      'Account Deactivated',
                                      'Your account has been deactivated. Contact admin if you need reactivation.'
                                    );
                                  } catch (e) {
                                    console.error('Failed to soft delete account:', e);
                                    Alert.alert('Error', 'Could not deactivate account. Please try again.');
                                  }
                                },
                              },
                            ]
                          );
                        }
                      : undefined
                  }
                  style={[
                    styles.row,
                    (ri > 0 || section.title === 'General') && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: t.border,
                    },
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: (row.destructive ? t.warning : t.accent) + '12' }]}>
                    <PlatformSymbol ios={row.icon.ios} material={row.icon.android} tintColor={row.destructive ? t.warning : t.accent} size={16} />
                  </View>
                  <Body variant="bodyMedium" style={[{ flex: 1 }, row.destructive && { color: t.warning }]}>
                    {row.label}
                  </Body>
                  {row.type === 'toggle' ? (
                    <Switch
                      value={row.value}
                      trackColor={{ false: t.border, true: t.accent + '60' }}
                      thumbColor={row.value ? t.accent : t.textMuted}
                    />
                  ) : (
                    <PlatformSymbol ios="chevron.right" material="chevron_right" tintColor={t.textMuted} size={14} />
                  )}
                </Pressable>
              ))}
            </Card>
          </Animated.View>
        ))}
      </ScrollView>

      {/* Support Contact Edit Modal */}
      <Modal
        visible={contactModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setContactModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: t.card, borderColor: t.border }]}>
            <Heading variant="title3">Support Contact</Heading>
            <Caption variant="caption1" color={t.textMuted}>
              Urge Mode dials this person automatically when you tap Call.
            </Caption>
            <View style={{ gap: spacing.xs }}>
              <Caption variant="caption2" color={t.textSecondary}>Name</Caption>
              <TextInput
                value={contactNameDraft}
                onChangeText={setContactNameDraft}
                placeholder="Ramzan"
                placeholderTextColor={t.textMuted}
                style={[styles.modalInput, { backgroundColor: t.background, color: t.textPrimary, borderColor: t.border }]}
              />
            </View>
            <View style={{ gap: spacing.xs }}>
              <Caption variant="caption2" color={t.textSecondary}>Phone Number</Caption>
              <TextInput
                value={contactPhoneDraft}
                onChangeText={setContactPhoneDraft}
                placeholder="03217275747"
                placeholderTextColor={t.textMuted}
                keyboardType="phone-pad"
                style={[styles.modalInput, { backgroundColor: t.background, color: t.textPrimary, borderColor: t.border }]}
              />
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setContactModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: t.cardElevated }]}
              >
                <Body variant="subhead" color={t.textPrimary}>Cancel</Body>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const saved = await saveSupportContact({
                    name: contactNameDraft,
                    phone: contactPhoneDraft,
                  });
                  setSupportContact(saved);
                  setContactModalOpen(false);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                }}
                style={[styles.modalBtn, { backgroundColor: t.accent }]}
              >
                <Body variant="subhead" color={t.textInverse} style={{ fontWeight: '700' }}>
                  Save
                </Body>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing['5xl'],
    gap: spacing.xl,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
    fontWeight: '600',
    letterSpacing: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themePillsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  themePillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
