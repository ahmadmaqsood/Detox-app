import { HabitIconView } from '@/components/HabitIconView';
import { HabitLoader } from '@/components/HabitLoader';
import {
  HABIT_ICON_OPTIONS,
} from '@/constants/habitIcons';
import { addHabit, getHabitById, updateHabit } from '@/lib/firestoreDatabase';
import { HABIT_SOURCE_LABEL, habitSource } from '@/lib/habitLink';
import { noticeSavedLater } from '@/lib/savedLater';
import type { HabitIcon, LifeArea, Mode, TimeSlot } from '@/lib/types';
import { parseHabitIcon } from '@/lib/types';
import { useMode } from '@/store/ModeContext';
import { useAppTheme } from '@/theme';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Design Theme Constants ─────────────────────────────────────

const BRAND_PURPLE = '#4F46E5';
const BRAND_PURPLE_LIGHT = '#EEF2FF';
const BRAND_PURPLE_BORDER = '#6366F1';

const PALETTE_COLORS = [
  '#10B981', // emerald green (default)
  '#0EA5E9', // teal/cyan
  '#3B82F6', // blue
  '#4F46E5', // indigo
  '#9333EA', // purple
  '#E11D48', // rose/pink
  '#EA580C', // orange-red
  '#D97706', // amber/gold
];

// Quick 5 icons shown on main screen
const QUICK_ICONS: { icon: HabitIcon; label: string }[] = [
  {
    icon: { ios: 'moon.stars.fill', android: 'mosque', web: 'mosque', library: 'MaterialCommunityIcons' },
    label: 'Mosque',
  },
  {
    icon: { ios: 'moon.fill', android: 'star-crescent', web: 'star-crescent', library: 'MaterialCommunityIcons' },
    label: 'Moon',
  },
  {
    icon: { ios: 'sunrise.fill', android: 'weather-sunset-up', web: 'weather-sunset-up', library: 'MaterialCommunityIcons' },
    label: 'Sunrise',
  },
  {
    icon: { ios: 'book.closed.fill', android: 'book-open-page-variant', web: 'book-open-page-variant', library: 'MaterialCommunityIcons' },
    label: 'Quran/Book',
  },
  {
    icon: { ios: 'figure.run', android: 'dumbbell', web: 'dumbbell', library: 'MaterialCommunityIcons' },
    label: 'Fitness',
  },
];

const MODE_OPTIONS: { label: string; value: Mode }[] = [
  { label: 'Home', value: 'home' },
  { label: 'Hostel', value: 'hostel' },
  { label: 'Office', value: 'office' },
  { label: 'Travel', value: 'travel' },
];

const TIME_SLOT_OPTIONS: { label: string; value: TimeSlot }[] = [
  { label: 'Morning', value: 'morning' },
  { label: 'Afternoon', value: 'afternoon' },
  { label: 'Evening', value: 'evening' },
  { label: 'Night', value: 'night' },
  { label: 'Anytime', value: 'anytime' },
];

const LIFE_AREA_ITEMS: { label: string; value: LifeArea; dotColor: string }[] = [
  { label: 'Spiritual', value: 'spiritual', dotColor: '#10B981' },
  { label: 'Physical', value: 'physical', dotColor: '#EA580C' },
  { label: 'Mental', value: 'mental', dotColor: '#8B5CF6' },
  { label: 'Work', value: 'work', dotColor: '#3B82F6' },
  { label: 'Walk', value: 'walk', dotColor: '#14B8A6' },
  { label: 'Learning', value: 'learning', dotColor: '#6366F1' },
  { label: 'Cold shower', value: 'cold_shower', dotColor: '#06B6D4' },
  { label: 'Reading', value: 'reading', dotColor: '#F59E0B' },
  { label: 'Meditation', value: 'meditation', dotColor: '#EC4899' },
  { label: 'Stretching', value: 'stretching', dotColor: '#10B981' },
  { label: 'Food', value: 'food', dotColor: '#F97316' },
];

const ANCHOR_SUGGESTIONS = [
  'After Fajr prayer',
  'After morning coffee',
  'After breakfast',
  'After Zuhr prayer',
  'After Isha prayer',
  'Before sleep',
];

type SubScreen = 'main' | 'iconPicker' | 'lifeArea' | 'routineAnchor' | 'difficultyTiers' | 'detoxProtocol';

function parseHabitIconSafe(raw: any): HabitIcon {
  if (!raw) return QUICK_ICONS[2].icon; // Sunrise
  if (typeof raw === 'object' && (raw.ios || raw.android)) return raw as HabitIcon;
  try {
    return parseHabitIcon(raw);
  } catch {
    return QUICK_ICONS[2].icon;
  }
}

export default function AddHabitScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const isDark = theme.background === '#0B0F14';
  const { mode: currentMode } = useMode();
  const params = useLocalSearchParams<{ mode?: string; editId?: string }>();
  const isEditing = Boolean(params.editId);
  const editHabitId = params.editId ? Number(params.editId) : null;

  // ─── Active Sub-Screen Navigation State ───────────────────────
  const [activeScreen, setActiveScreen] = useState<SubScreen>('main');

  // ─── Habit State ─────────────────────────────────────────────
  const [loadingHabit, setLoadingHabit] = useState(isEditing);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(PALETTE_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState<HabitIcon>(QUICK_ICONS[2].icon); // Default: Sunrise
  const initialMode: Mode =
    params.mode === 'home' || params.mode === 'hostel' || params.mode === 'office' || params.mode === 'travel'
      ? (params.mode as Mode)
      : currentMode;
  const [habitMode, setHabitMode] = useState<Mode>(initialMode);
  const [target, setTarget] = useState(1);
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('morning');

  // More options state
  const [lifeArea, setLifeArea] = useState<LifeArea>('mental');
  const [customLifeArea, setCustomLifeArea] = useState('');
  const [customLook, setCustomLook] = useState(!isEditing); // the preview shows the picked icon
  const [customAreaOpen, setCustomAreaOpen] = useState(false);
  const [stackAnchor, setStackAnchor] = useState('');
  const [useTiers, setUseTiers] = useState(false);
  const [minVersion, setMinVersion] = useState('');
  const [stdVersion, setStdVersion] = useState('');
  const [ambVersion, setAmbVersion] = useState('');
  const [detoxOnly, setDetoxOnly] = useState(false);

  // Sub-screen local search / filters
  const [iconSearchQuery, setIconSearchQuery] = useState('');
  const [iconCategoryFilter, setIconCategoryFilter] = useState<'all' | 'prayer' | 'learning' | 'fitness' | 'mind'>('all');

  const [saving, setSaving] = useState(false);
  const scrollYRef = useRef(0); // coming back from an option returns to the same spot
  const savingRef = useRef(false); // stops a double tap before the button is disabled

  // Colors adapted for current theme
  const bg = isDark ? '#0F172A' : '#F8FAFC';
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';
  const textMuted = isDark ? '#64748B' : '#94A3B8';
  const borderColor = isDark ? '#334155' : '#E2E8F0';
  const chipBg = isDark ? '#334155' : '#F1F5F9';

  // Android back button handling
  useEffect(() => {
    const onBackPress = () => {
      if (activeScreen !== 'main') {
        setActiveScreen('main');
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [activeScreen]);

  // Prepopulate if in editing mode
  useEffect(() => {
    if (!editHabitId) return;
    let active = true;
    (async () => {
      try {
        setLoadingHabit(true);
        const h = await getHabitById(editHabitId);
        if (!active) return;
        if (!h) {
          Alert.alert('Error', 'Habit not found');
          router.back();
          return;
        }
        setName(h.name);
        const parsedIcon = parseHabitIconSafe(h.icon);
        setSelectedIcon(parsedIcon);
        setSelectedColor(h.color || PALETTE_COLORS[0]);
        setCustomLook(Boolean(h.customLook));
        setHabitMode(h.mode || 'home');
        setLifeArea(h.lifeArea || 'mental');
        setCustomLifeArea(h.customLifeArea || '');
        setCustomAreaOpen(Boolean(h.customLifeArea));
        setTarget(h.targetPerDay ?? 1);
        setDetoxOnly(Boolean(h.detoxOnly));
        setTimeSlot(h.timeSlot || 'anytime');
        setStackAnchor(h.stackAnchorName || '');
        if (h.difficultyLevels) {
          setMinVersion(h.difficultyLevels.minimum || '');
          setStdVersion(h.difficultyLevels.standard || '');
          setAmbVersion(h.difficultyLevels.ambitious || '');
          if (h.difficultyLevels.minimum || h.difficultyLevels.standard || h.difficultyLevels.ambitious) {
            setUseTiers(true);
          }
        }
      } catch (err) {
        console.error('Failed to load habit for editing:', err);
        Alert.alert('Error', 'Could not load habit details.');
        router.back();
      } finally {
        if (active) setLoadingHabit(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editHabitId, router]);

  // Check if current icon matches one of the quick 5
  const isQuickIconActive = useCallback(
    (qIcon: HabitIcon) => {
      return (
        selectedIcon.android === qIcon.android &&
        selectedIcon.library === qIcon.library &&
        selectedIcon.ios === qIcon.ios
      );
    },
    [selectedIcon]
  );

  // Filtered icons for Icon Picker sub-screen
  const filteredIconOptions = useMemo(() => {
    let list = HABIT_ICON_OPTIONS;
    if (iconCategoryFilter === 'prayer') {
      list = list.filter((i) => i.category === 'prayer');
    } else if (iconCategoryFilter === 'learning') {
      list = list.filter((i) => i.category === 'learning');
    } else if (iconCategoryFilter === 'fitness') {
      list = list.filter((i) => i.category === 'fitness');
    } else if (iconCategoryFilter === 'mind') {
      list = list.filter((i) => i.category === 'rest' || i.category === 'detox');
    }

    if (iconSearchQuery.trim()) {
      const q = iconSearchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          i.icon.android.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [iconCategoryFilter, iconSearchQuery]);

  // Categorized icon groups for clean visual layout
  const categorizedIcons = useMemo(() => {
    const prayer = HABIT_ICON_OPTIONS.filter((i) => i.category === 'prayer');
    const study = HABIT_ICON_OPTIONS.filter((i) => i.category === 'learning');
    const fitness = HABIT_ICON_OPTIONS.filter((i) => i.category === 'fitness');
    const others = HABIT_ICON_OPTIONS.filter(
      (i) => i.category !== 'prayer' && i.category !== 'learning' && i.category !== 'fitness'
    );
    return { prayer, study, fitness, others };
  }, []);

  // Save handler
  const handleSave = async () => {
    if (!name.trim() || savingRef.current) return;
    savingRef.current = true;
    try {
      setSaving(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const diffLevels =
        useTiers && (minVersion.trim() || stdVersion.trim() || ambVersion.trim())
          ? {
              minimum: minVersion.trim() || undefined,
              standard: stdVersion.trim() || undefined,
              ambitious: ambVersion.trim() || undefined,
            }
          : undefined;

      const inferredAchievementCategory =
        lifeArea === 'spiritual'
          ? 'spiritual'
          : lifeArea === 'food'
            ? 'diet'
            : lifeArea === 'physical' || lifeArea === 'walk' || lifeArea === 'stretching'
              ? 'physical'
              : lifeArea === 'mental' || lifeArea === 'meditation' || lifeArea === 'reading' || lifeArea === 'learning'
                ? 'mental'
                : 'discipline';

      const payload = {
        name: name.trim(),
        icon: selectedIcon,
        color: selectedColor,
        customLook: customLook || undefined,
        mode: habitMode,
        lifeArea,
        customLifeArea: (customAreaOpen && customLifeArea.trim()) || undefined,
        achievementCategory: inferredAchievementCategory as
          | 'mental'
          | 'spiritual'
          | 'physical'
          | 'discipline'
          | 'gym'
          | 'diet',
        targetPerDay: target,
        detoxOnly,
        difficultyLevels: diffLevels,
        timeSlot,
        stackAnchorName: stackAnchor.trim() || undefined,
      };

      if (isEditing && editHabitId) {
        await updateHabit(editHabitId, payload);
      } else {
        await addHabit(payload);
      }
      router.back();
    } catch (err) {
      if (noticeSavedLater(err)) {
        router.back();
        return;
      }
      console.error(isEditing ? 'Failed to update habit:' : 'Failed to add habit:', err);
      Alert.alert(
        'Error',
        isEditing ? 'Could not save changes. Please try again.' : 'Could not create habit. Please try again.'
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Loading state
  if (isEditing && loadingHabit) {
    return (
      <View style={[styles.centered, { backgroundColor: bg }]}>
        <HabitLoader size={124} />
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SUB-SCREEN 1: CHOOSE ICON
  // ═══════════════════════════════════════════════════════════════
  if (activeScreen === 'iconPicker') {
    return (
      <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.subHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => setActiveScreen('main')}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.subHeaderTitle, { color: textPrimary }]}>Choose icon</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBarContainer}>
          <View style={[styles.searchBar, { backgroundColor: cardBg, borderColor }]}>
            <Ionicons name="search-outline" size={18} color={textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.searchInput, { color: textPrimary }]}
              placeholder="Search icons"
              placeholderTextColor={textMuted}
              value={iconSearchQuery}
              onChangeText={setIconSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>
        </View>

        {/* Category Filter Chips */}
        <View style={styles.categoryPillsRow}>
          {(['all', 'prayer', 'learning', 'fitness', 'mind'] as const).map((catKey) => {
            const active = iconCategoryFilter === catKey;
            const labels: Record<string, string> = {
              all: 'All',
              prayer: 'Prayer',
              learning: 'Study',
              fitness: 'Fitness',
              mind: 'Mind',
            };
            return (
              <Pressable
                key={catKey}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIconCategoryFilter(catKey);
                }}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? BRAND_PURPLE : cardBg,
                    borderColor: active ? BRAND_PURPLE : borderColor,
                  },
                ]}
              >
                <Text style={[styles.filterPillText, { color: active ? '#FFFFFF' : textSecondary }]}>
                  {labels[catKey]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Icon Grid List */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.iconPickerScroll, { paddingBottom: insets.bottom + 80 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {iconSearchQuery.trim() || iconCategoryFilter !== 'all' ? (
            <View style={styles.iconSection}>
              <View style={styles.iconSectionGrid}>
                {filteredIconOptions.map((item, idx) => {
                  const active =
                    selectedIcon.android === item.icon.android &&
                    selectedIcon.library === item.icon.library;
                  return (
                    <Pressable
                      key={item.label + idx}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedIcon(item.icon); setCustomLook(true);
                      }}
                      style={[
                        styles.iconPickerTile,
                        { backgroundColor: cardBg },
                        active && {
                          borderColor: selectedColor,
                          borderWidth: 2,
                          backgroundColor: selectedColor + '18',
                        },
                      ]}
                    >
                      <HabitIconView
                        icon={item.icon}
                        color={active ? selectedColor : textSecondary}
                        size={24}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <>
              {/* Prayer and Quran */}
              <View style={styles.iconSection}>
                <Text style={[styles.iconSectionLabel, { color: textSecondary }]}>Prayer and Quran</Text>
                <View style={styles.iconSectionGrid}>
                  {categorizedIcons.prayer.map((item, idx) => {
                    const active =
                      selectedIcon.android === item.icon.android &&
                      selectedIcon.library === item.icon.library;
                    return (
                      <Pressable
                        key={item.label + idx}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedIcon(item.icon); setCustomLook(true);
                        }}
                        style={[
                          styles.iconPickerTile,
                          { backgroundColor: cardBg },
                          active && {
                            borderColor: selectedColor,
                            borderWidth: 2,
                            backgroundColor: selectedColor + '18',
                          },
                        ]}
                      >
                        <HabitIconView
                          icon={item.icon}
                          color={active ? selectedColor : textSecondary}
                          size={24}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Study and skills */}
              <View style={styles.iconSection}>
                <Text style={[styles.iconSectionLabel, { color: textSecondary }]}>Study and skills</Text>
                <View style={styles.iconSectionGrid}>
                  {categorizedIcons.study.map((item, idx) => {
                    const active =
                      selectedIcon.android === item.icon.android &&
                      selectedIcon.library === item.icon.library;
                    return (
                      <Pressable
                        key={item.label + idx}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedIcon(item.icon); setCustomLook(true);
                        }}
                        style={[
                          styles.iconPickerTile,
                          { backgroundColor: cardBg },
                          active && {
                            borderColor: selectedColor,
                            borderWidth: 2,
                            backgroundColor: selectedColor + '18',
                          },
                        ]}
                      >
                        <HabitIconView
                          icon={item.icon}
                          color={active ? selectedColor : textSecondary}
                          size={24}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Fitness and health */}
              <View style={styles.iconSection}>
                <Text style={[styles.iconSectionLabel, { color: textSecondary }]}>Fitness and health</Text>
                <View style={styles.iconSectionGrid}>
                  {categorizedIcons.fitness.map((item, idx) => {
                    const active =
                      selectedIcon.android === item.icon.android &&
                      selectedIcon.library === item.icon.library;
                    return (
                      <Pressable
                        key={item.label + idx}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedIcon(item.icon); setCustomLook(true);
                        }}
                        style={[
                          styles.iconPickerTile,
                          { backgroundColor: cardBg },
                          active && {
                            borderColor: selectedColor,
                            borderWidth: 2,
                            backgroundColor: selectedColor + '18',
                          },
                        ]}
                      >
                        <HabitIconView
                          icon={item.icon}
                          color={active ? selectedColor : textSecondary}
                          size={24}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Other habits */}
              <View style={styles.iconSection}>
                <Text style={[styles.iconSectionLabel, { color: textSecondary }]}>Daily Life & Mind</Text>
                <View style={styles.iconSectionGrid}>
                  {categorizedIcons.others.map((item, idx) => {
                    const active =
                      selectedIcon.android === item.icon.android &&
                      selectedIcon.library === item.icon.library;
                    return (
                      <Pressable
                        key={item.label + idx}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedIcon(item.icon); setCustomLook(true);
                        }}
                        style={[
                          styles.iconPickerTile,
                          { backgroundColor: cardBg },
                          active && {
                            borderColor: selectedColor,
                            borderWidth: 2,
                            backgroundColor: selectedColor + '18',
                          },
                        ]}
                      >
                        <HabitIconView
                          icon={item.icon}
                          color={active ? selectedColor : textSecondary}
                          size={24}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom Pinned Action */}
        <View style={[styles.subBottomBar, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            style={[styles.primaryFullBtn, { backgroundColor: BRAND_PURPLE }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setActiveScreen('main');
            }}
          >
            <Text style={styles.primaryFullBtnText}>Use this icon</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SUB-SCREEN 2: LIFE AREA
  // ═══════════════════════════════════════════════════════════════
  if (activeScreen === 'lifeArea') {
    return (
      <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.subHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => setActiveScreen('main')}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.subHeaderTitle, { color: textPrimary }]}>Life area</Text>
        </View>

        <Text style={[styles.subScreenDescription, { color: textSecondary }]}>
          Group this habit under the part of life it supports.
        </Text>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
          contentContainerStyle={[styles.subScreenScroll, { paddingBottom: insets.bottom + 80 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.lifeAreaGrid}>
            {LIFE_AREA_ITEMS.map((item) => {
              const active = !customAreaOpen && lifeArea === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLifeArea(item.value);
                    setCustomAreaOpen(false);
                  }}
                  style={[
                    styles.lifeAreaCard,
                    { backgroundColor: cardBg, borderColor },
                    active && {
                      borderColor: BRAND_PURPLE_BORDER,
                      backgroundColor: isDark ? '#1E1B4B' : BRAND_PURPLE_LIGHT,
                    },
                  ]}
                >
                  <View style={[styles.lifeAreaDot, { backgroundColor: item.dotColor }]} />
                  <Text
                    style={[
                      styles.lifeAreaCardText,
                      { color: textPrimary },
                      active && { fontWeight: '700', color: BRAND_PURPLE },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {active && (
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={BRAND_PURPLE}
                      style={{ marginLeft: 'auto' }}
                    />
                  )}
                </Pressable>
              );
            })}

            {/* Custom option pill */}
            <Pressable
              onPress={() => {
                setCustomAreaOpen(true);
                setLifeArea('mental');
              }}
              style={[
                styles.lifeAreaCard,
                { backgroundColor: cardBg, borderColor, borderStyle: 'dashed' },
                customAreaOpen && { borderColor: BRAND_PURPLE_BORDER },
              ]}
            >
              <Ionicons name="add" size={18} color={textSecondary} style={{ marginRight: 6 }} />
              <Text style={[styles.lifeAreaCardText, { color: textSecondary }]}>
                {customLifeArea.trim() || 'Custom'}
              </Text>
            </Pressable>
          </View>

          {customAreaOpen && (
            <View
              style={[
                styles.anchorInputWrapper,
                { backgroundColor: cardBg, borderColor: BRAND_PURPLE_BORDER, marginTop: 16 },
              ]}
            >
              <TextInput
                style={[styles.anchorTextInput, { color: textPrimary }]}
                placeholder="Name your life area, e.g. Family"
                placeholderTextColor={textMuted}
                value={customLifeArea}
                onChangeText={setCustomLifeArea}
                maxLength={24}
                autoFocus
              />
            </View>
          )}
        </ScrollView>

        {/* Bottom Pinned Action */}
        <View style={[styles.subBottomBar, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            style={[styles.primaryFullBtn, { backgroundColor: BRAND_PURPLE }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setActiveScreen('main');
            }}
          >
            <Text style={styles.primaryFullBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SUB-SCREEN 3: ROUTINE ANCHOR
  // ═══════════════════════════════════════════════════════════════
  if (activeScreen === 'routineAnchor') {
    return (
      <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.subHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => setActiveScreen('main')}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.subHeaderTitle, { color: textPrimary }]}>Routine anchor</Text>
        </View>

        <Text style={[styles.subScreenDescription, { color: textSecondary }]}>
          Link this habit to something you already do every day, so it becomes automatic.
        </Text>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.subScreenScroll, { paddingBottom: insets.bottom + 80 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Text Input */}
          <View style={[styles.anchorInputWrapper, { backgroundColor: cardBg, borderColor: BRAND_PURPLE_BORDER }]}>
            <TextInput
              style={[styles.anchorTextInput, { color: textPrimary }]}
              placeholder="e.g. After Fajr prayer"
              placeholderTextColor={textMuted}
              value={stackAnchor}
              onChangeText={setStackAnchor}
            />
            {stackAnchor ? (
              <Pressable onPress={() => setStackAnchor('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* Suggestions List */}
          <Text style={[styles.sectionHeading, { color: textSecondary, marginTop: 24, marginBottom: 12 }]}>
            Suggestions
          </Text>

          <View style={[styles.suggestionsCard, { backgroundColor: cardBg, borderColor }]}>
            {ANCHOR_SUGGESTIONS.map((sug, idx) => {
              const active = stackAnchor.toLowerCase().trim() === sug.toLowerCase().trim();
              return (
                <Pressable
                  key={sug}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setStackAnchor(sug);
                  }}
                  style={[
                    styles.suggestionRow,
                    active && {
                      borderColor: BRAND_PURPLE_BORDER,
                      borderWidth: 1.5,
                      borderRadius: 14,
                      backgroundColor: isDark ? '#1E1B4B' : '#F5F3FF',
                    },
                    idx < ANCHOR_SUGGESTIONS.length - 1 && !active && { borderBottomColor: borderColor, borderBottomWidth: 1 },
                  ]}
                >
                  <View style={[styles.radioCircle, active && { borderColor: BRAND_PURPLE }]}>
                    {active && <View style={[styles.radioDot, { backgroundColor: BRAND_PURPLE }]} />}
                  </View>
                  <Text style={[styles.suggestionText, { color: textPrimary }, active && { fontWeight: '700' }]}>
                    {sug}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Live Routine Banner Card */}
          <View style={[styles.routineBanner, { backgroundColor: BRAND_PURPLE }]}>
            <Text style={styles.routineBannerLabel}>Your routine</Text>
            <Text style={styles.routineBannerFormula}>
              {stackAnchor.trim()
                ? `${stackAnchor.trim()}, I will do ${name.trim() || 'Fajr prayer'}.`
                : `After [anchor], I will do ${name.trim() || 'Fajr prayer'}.`}
            </Text>
          </View>
        </ScrollView>

        {/* Bottom Pinned Action */}
        <View style={[styles.subBottomBar, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            style={[styles.primaryFullBtn, { backgroundColor: BRAND_PURPLE }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setActiveScreen('main');
            }}
          >
            <Text style={styles.primaryFullBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SUB-SCREEN 4: DIFFICULTY TIERS
  // ═══════════════════════════════════════════════════════════════
  if (activeScreen === 'difficultyTiers') {
    return (
      <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.subHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => setActiveScreen('main')}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.subHeaderTitle, { color: textPrimary }]}>Difficulty tiers</Text>
        </View>

        <Text style={[styles.subScreenDescription, { color: textSecondary }]}>
          Scale the habit to your energy so one low day doesn't break your streak.
        </Text>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.subScreenScroll, { paddingBottom: insets.bottom + 80 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Toggle Card */}
          <View style={[styles.toggleCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleCardTitle, { color: textPrimary }]}>Use tiers</Text>
              <Text style={[styles.toggleCardSubtitle, { color: textMuted }]}>Pick a level each day</Text>
            </View>
            <Switch
              value={useTiers}
              onValueChange={(val) => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setUseTiers(val);
              }}
              trackColor={{ false: borderColor, true: BRAND_PURPLE }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* 3 Tiers Cards */}
          {/* Tier 1: MINIMUM */}
          <View style={[styles.tierCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={styles.tierCardHeader}>
              <View style={[styles.tierBadge, { backgroundColor: '#E0F2FE' }]}>
                <Text style={[styles.tierBadgeText, { color: '#0369A1' }]}>MINIMUM</Text>
              </View>
            </View>
            <Text style={[styles.tierCardSubtitle, { color: textSecondary }]}>For low-energy days</Text>
            <TextInput
              style={[styles.tierInput, { backgroundColor: bg, color: textPrimary, borderColor }]}
              placeholder="e.g. 5 min or 2 pages"
              placeholderTextColor={textMuted}
              value={minVersion}
              onChangeText={(txt) => {
                setMinVersion(txt);
                if (txt && !useTiers) setUseTiers(true);
              }}
            />
          </View>

          {/* Tier 2: STANDARD */}
          <View style={[styles.tierCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={styles.tierCardHeader}>
              <View style={[styles.tierBadge, { backgroundColor: '#DCFCE7' }]}>
                <Text style={[styles.tierBadgeText, { color: '#15803D' }]}>STANDARD</Text>
              </View>
            </View>
            <Text style={[styles.tierCardSubtitle, { color: textSecondary }]}>For regular days</Text>
            <TextInput
              style={[styles.tierInput, { backgroundColor: bg, color: textPrimary, borderColor }]}
              placeholder="e.g. 20 min or 10 pages"
              placeholderTextColor={textMuted}
              value={stdVersion}
              onChangeText={(txt) => {
                setStdVersion(txt);
                if (txt && !useTiers) setUseTiers(true);
              }}
            />
          </View>

          {/* Tier 3: AMBITIOUS */}
          <View style={[styles.tierCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={styles.tierCardHeader}>
              <View style={[styles.tierBadge, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.tierBadgeText, { color: '#B45309' }]}>AMBITIOUS</Text>
              </View>
            </View>
            <Text style={[styles.tierCardSubtitle, { color: textSecondary }]}>For peak-energy days</Text>
            <TextInput
              style={[styles.tierInput, { backgroundColor: bg, color: textPrimary, borderColor }]}
              placeholder="e.g. 45 min or 25 pages"
              placeholderTextColor={textMuted}
              value={ambVersion}
              onChangeText={(txt) => {
                setAmbVersion(txt);
                if (txt && !useTiers) setUseTiers(true);
              }}
            />
          </View>
        </ScrollView>

        {/* Bottom Pinned Action */}
        <View style={[styles.subBottomBar, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            style={[styles.primaryFullBtn, { backgroundColor: BRAND_PURPLE }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setActiveScreen('main');
            }}
          >
            <Text style={styles.primaryFullBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SUB-SCREEN 5: DETOX PROTOCOL
  // ═══════════════════════════════════════════════════════════════
  if (activeScreen === 'detoxProtocol') {
    return (
      <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.subHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => setActiveScreen('main')}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.subHeaderTitle, { color: textPrimary }]}>Detox protocol</Text>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.subScreenScroll, { paddingBottom: insets.bottom + 80 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Toggle Card */}
          <View style={[styles.toggleCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={[styles.optionIconContainer, { backgroundColor: '#F1F5F9', marginRight: 12 }]}>
              <Ionicons name="shield-outline" size={20} color={BRAND_PURPLE} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleCardTitle, { color: textPrimary }]}>Detox protocol task</Text>
              <Text style={[styles.toggleCardSubtitle, { color: textMuted }]}>Extra task for Detox days</Text>
            </View>
            <Switch
              value={detoxOnly}
              onValueChange={(val) => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setDetoxOnly(val);
              }}
              trackColor={{ false: borderColor, true: BRAND_PURPLE }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* How It Works */}
          <Text style={[styles.sectionHeading, { color: textSecondary, marginTop: 24, marginBottom: 12 }]}>
            How it works
          </Text>

          <View style={[styles.howItWorksCard, { backgroundColor: cardBg, borderColor }]}>
            {/* Step 1 */}
            <View style={styles.howItWorksRow}>
              <View style={[styles.stepNumberBadge, { backgroundColor: '#EFF6FF' }]}>
                <Text style={[styles.stepNumberText, { color: '#2563EB' }]}>1</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: textPrimary }]}>Hidden on normal days</Text>
                <Text style={[styles.stepDescription, { color: textMuted }]}>
                  It stays out of your list until Detox Mode starts.
                </Text>
              </View>
            </View>

            <View style={[styles.howItWorksDivider, { backgroundColor: borderColor }]} />

            {/* Step 2 */}
            <View style={styles.howItWorksRow}>
              <View style={[styles.stepNumberBadge, { backgroundColor: '#F5F3FF' }]}>
                <Text style={[styles.stepNumberText, { color: '#7C3AED' }]}>2</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: textPrimary }]}>Added on Detox days</Text>
                <Text style={[styles.stepDescription, { color: textMuted }]}>
                  It appears as an extra task on top of your usual habits.
                </Text>
              </View>
            </View>

            <View style={[styles.howItWorksDivider, { backgroundColor: borderColor }]} />

            {/* Step 3 */}
            <View style={styles.howItWorksRow}>
              <View style={[styles.stepNumberBadge, { backgroundColor: '#F0FDF4' }]}>
                <Text style={[styles.stepNumberText, { color: '#16A34A' }]}>3</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: textPrimary }]}>Counts toward progress</Text>
                <Text style={[styles.stepDescription, { color: textMuted }]}>
                  Finishing it moves your daily progress and challenge forward.
                </Text>
              </View>
            </View>
          </View>

          {/* Preview on Dashboard */}
          <Text style={[styles.sectionHeading, { color: textSecondary, marginTop: 24, marginBottom: 12 }]}>
            Preview on dashboard
          </Text>

          <View style={[styles.previewDashboardCard, { backgroundColor: cardBg, borderColor }]}>
            <View style={[styles.previewIconBox, { backgroundColor: selectedColor + '20' }]}>
              <HabitIconView icon={selectedIcon} color={selectedColor} size={22} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.previewDashboardTitle, { color: textPrimary }]}>
                {name.trim() || 'Fajr prayer'}
              </Text>
              <View style={styles.detoxBadgePill}>
                <Text style={styles.detoxBadgePillText}>DETOX ONLY</Text>
              </View>
            </View>
            <View style={[styles.previewRadioCircle, { borderColor }]} />
          </View>
        </ScrollView>

        {/* Bottom Pinned Action */}
        <View style={[styles.subBottomBar, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            style={[styles.primaryFullBtn, { backgroundColor: BRAND_PURPLE }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setActiveScreen('main');
            }}
          >
            <Text style={styles.primaryFullBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // MAIN SCREEN: CREATE / EDIT HABIT
  // ═══════════════════════════════════════════════════════════════
  const linkedSource = habitSource(name);
  const modeDisplay = habitMode.charAt(0).toUpperCase() + habitMode.slice(1);
  const slotDisplay = timeSlot.charAt(0).toUpperCase() + timeSlot.slice(1);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentOffset={{ x: 0, y: scrollYRef.current }}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.mainScroll,
          {
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: insets.bottom + 100,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header Bar */}
        <View style={styles.mainHeaderRow}>
          <Pressable
            style={[styles.backCircleBtn, { backgroundColor: cardBg }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>
          <Text style={[styles.mainHeaderTitle, { color: textPrimary }]}>
            {isEditing ? 'Edit habit' : 'New habit'}
          </Text>
        </View>

        {/* Live Habit Preview Card */}
        <View style={[styles.livePreviewCard, { backgroundColor: cardBg, borderColor }]}>
          <View style={[styles.previewIconBox, { backgroundColor: selectedColor + '20' }]}>
            <HabitIconView icon={selectedIcon} color={selectedColor} size={24} />
          </View>
          <View style={styles.livePreviewContent}>
            <Text style={[styles.livePreviewTitle, { color: textPrimary }]}>
              {name.trim() || 'Fajr prayer'}
            </Text>
            <Text style={[styles.livePreviewSubtitle, { color: textMuted }]}>
              {modeDisplay} · {slotDisplay} · {target}x daily
              {detoxOnly ? ' · 🛡️ Detox Only' : ''}
            </Text>
          </View>
          <View style={[styles.previewRadioCircle, { borderColor }]} />
        </View>

        {/* Habit Name Section */}
        <View style={styles.mainSection}>
          <Text style={[styles.mainSectionLabel, { color: textSecondary }]}>Habit name</Text>
          <TextInput
            style={[
              styles.nameInput,
              {
                backgroundColor: cardBg,
                color: textPrimary,
                borderColor: BRAND_PURPLE_BORDER,
              },
            ]}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Fajr prayer"
            placeholderTextColor={textMuted}
            selectionColor={BRAND_PURPLE}
            autoFocus={!isEditing && !name}
          />
          {linkedSource ? (
            <Text style={{ fontSize: 13, marginTop: 8, color: textSecondary }}>
              Ticks itself when you log it in {HABIT_SOURCE_LABEL[linkedSource]}.
            </Text>
          ) : null}
        </View>

        {/* Icon and Color Section */}
        <View style={styles.mainSection}>
          <Text style={[styles.mainSectionLabel, { color: textSecondary }]}>Icon and color</Text>
          <View style={[styles.iconAndColorCard, { backgroundColor: cardBg, borderColor }]}>
            {/* Top Row: 5 Quick Icons + 3 Dots Button */}
            <View style={styles.quickIconsRow}>
              {QUICK_ICONS.map((q, idx) => {
                const active = isQuickIconActive(q.icon);
                return (
                  <Pressable
                    key={q.label + idx}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setSelectedIcon(q.icon); setCustomLook(true);
                    }}
                    style={[
                      styles.quickIconBtn,
                      { backgroundColor: chipBg },
                      active && {
                        borderColor: selectedColor,
                        borderWidth: 2,
                        backgroundColor: '#FFFFFF',
                      },
                    ]}
                  >
                    <HabitIconView
                      icon={q.icon}
                      color={active ? selectedColor : textSecondary}
                      size={22}
                    />
                  </Pressable>
                );
              })}

              {/* ... More Button */}
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setActiveScreen('iconPicker');
                }}
                style={[
                  styles.quickIconBtn,
                  { backgroundColor: BRAND_PURPLE_LIGHT },
                  !QUICK_ICONS.some((q) => isQuickIconActive(q.icon)) && {
                    borderColor: BRAND_PURPLE,
                    borderWidth: 2,
                  },
                ]}
              >
                <Ionicons name="ellipsis-horizontal" size={20} color={BRAND_PURPLE} />
              </Pressable>
            </View>

            {/* Bottom Row: Colors */}
            <View style={styles.paletteRow}>
              {PALETTE_COLORS.map((c) => {
                const active = selectedColor.toLowerCase() === c.toLowerCase();
                return (
                  <Pressable
                    key={c}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setSelectedColor(c); setCustomLook(true);
                    }}
                    style={[
                      styles.paletteDot,
                      { backgroundColor: c },
                      active && styles.paletteDotActive,
                    ]}
                  >
                    {active && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Mode Section */}
        <View style={styles.mainSection}>
          <Text style={[styles.mainSectionLabel, { color: textSecondary }]}>Mode</Text>
          <View style={[styles.modeSegmentContainer, { backgroundColor: chipBg }]}>
            {MODE_OPTIONS.map((opt) => {
              const active = opt.value === habitMode;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setHabitMode(opt.value);
                  }}
                  style={[
                    styles.modeSegmentBtn,
                    active && [styles.modeSegmentBtnActive, { backgroundColor: cardBg }],
                  ]}
                >
                  <Text
                    style={[
                      styles.modeSegmentText,
                      { color: active ? textPrimary : textSecondary },
                      active && styles.modeSegmentTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Schedule Section */}
        <View style={styles.mainSection}>
          <Text style={[styles.mainSectionLabel, { color: textSecondary }]}>Schedule</Text>
          <View style={[styles.scheduleCard, { backgroundColor: cardBg, borderColor }]}>
            {/* Target per day */}
            <View style={styles.targetRow}>
              <View>
                <Text style={[styles.targetTitle, { color: textPrimary }]}>Target per day</Text>
                <Text style={[styles.targetSubtitle, { color: textMuted }]}>How many times</Text>
              </View>

              {/* Stepper */}
              <View style={styles.stepperContainer}>
                <Pressable
                  onPress={() => {
                    if (target > 1) {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setTarget((v) => v - 1);
                    }
                  }}
                  style={[styles.stepperMinusBtn, { backgroundColor: chipBg, opacity: target <= 1 ? 0.4 : 1 }]}
                >
                  <Ionicons name="remove" size={18} color={textSecondary} />
                </Pressable>

                <Text style={[styles.stepperNumber, { color: textPrimary }]}>{target}</Text>

                <Pressable
                  onPress={() => {
                    if (target < 20) {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setTarget((v) => v + 1);
                    }
                  }}
                  style={[styles.stepperPlusBtn, { backgroundColor: isDark ? '#334155' : '#0F172A' }]}
                >
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: borderColor }]} />

            {/* Time of day */}
            <Text style={[styles.timeOfDayLabel, { color: textPrimary }]}>Time of day</Text>
            <View style={styles.timeOfDayPillsRow}>
              {TIME_SLOT_OPTIONS.map((slot) => {
                const active = timeSlot === slot.value;
                return (
                  <Pressable
                    key={slot.value}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setTimeSlot(slot.value);
                    }}
                    style={[
                      styles.timeSlotPill,
                      { backgroundColor: active ? BRAND_PURPLE : chipBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.timeSlotPillText,
                        { color: active ? '#FFFFFF' : textSecondary },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {slot.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* More Options Section */}
        <View style={styles.mainSection}>
          <Text style={[styles.mainSectionLabel, { color: textSecondary }]}>More options</Text>
          <View style={[styles.moreOptionsCard, { backgroundColor: cardBg, borderColor }]}>
            {/* Option 1: Life Area */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveScreen('lifeArea');
              }}
              style={styles.moreOptionRow}
            >
              <View style={[styles.optionIconContainer, { backgroundColor: chipBg }]}>
                <Ionicons name="heart-outline" size={20} color={textSecondary} />
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: textPrimary }]}>Life area</Text>
                <Text style={[styles.optionSubtitle, { color: textMuted }]}>
                  {(customAreaOpen && customLifeArea.trim()) ||
                    LIFE_AREA_ITEMS.find((i) => i.value === lifeArea)?.label ||
                    'Mental'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={textMuted} />
            </Pressable>

            <View style={[styles.moreOptionDivider, { backgroundColor: borderColor }]} />

            {/* Option 2: Routine Anchor */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveScreen('routineAnchor');
              }}
              style={styles.moreOptionRow}
            >
              <View style={[styles.optionIconContainer, { backgroundColor: chipBg }]}>
                <Ionicons name="link-outline" size={20} color={textSecondary} />
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: textPrimary }]}>Routine anchor</Text>
                <Text style={[styles.optionSubtitle, { color: textMuted }]}>
                  {stackAnchor.trim() ? stackAnchor.trim() : 'Not set · e.g. after Fajr'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={textMuted} />
            </Pressable>

            <View style={[styles.moreOptionDivider, { backgroundColor: borderColor }]} />

            {/* Option 3: Difficulty Tiers */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveScreen('difficultyTiers');
              }}
              style={styles.moreOptionRow}
            >
              <View style={[styles.optionIconContainer, { backgroundColor: chipBg }]}>
                <MaterialCommunityIcons name="layers-outline" size={20} color={textSecondary} />
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: textPrimary }]}>Difficulty tiers</Text>
                <Text style={[styles.optionSubtitle, { color: textMuted }]}>
                  {useTiers && (minVersion || stdVersion || ambVersion)
                    ? 'Minimum, standard, ambitious'
                    : 'Minimum, standard, ambitious'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={textMuted} />
            </Pressable>

            <View style={[styles.moreOptionDivider, { backgroundColor: borderColor }]} />

            {/* Option 4: Detox Protocol Task */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveScreen('detoxProtocol');
              }}
              style={styles.moreOptionRow}
            >
              <View style={[styles.optionIconContainer, { backgroundColor: chipBg }]}>
                <Ionicons name="shield-outline" size={20} color={textSecondary} />
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: textPrimary }]}>Detox protocol task</Text>
                <Text style={[styles.optionSubtitle, { color: textMuted }]}>
                  Only active on Detox days
                </Text>
              </View>
              <Switch
                value={detoxOnly}
                onValueChange={(val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setDetoxOnly(val);
                }}
                trackColor={{ false: borderColor, true: BRAND_PURPLE }}
                thumbColor="#FFFFFF"
              />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Main Screen Bottom Actions Bar */}
      <View
        style={[
          styles.mainBottomBar,
          {
            backgroundColor: bg,
            paddingBottom: Math.max(insets.bottom, 16),
            borderColor,
          },
        ]}
      >
        <Pressable
          style={[styles.cancelBtn, { backgroundColor: cardBg, borderColor }]}
          onPress={() => router.back()}
          disabled={saving}
        >
          <Text style={[styles.cancelBtnText, { color: textPrimary }]}>Cancel</Text>
        </Pressable>

        <Pressable
          style={[
            styles.createBtn,
            { backgroundColor: BRAND_PURPLE, opacity: !name.trim() || saving ? 0.6 : 1 },
          ]}
          onPress={handleSave}
          disabled={!name.trim() || saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.createBtnText}>
              {isEditing ? 'Save changes' : 'Create habit'}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ─────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },

  // Headers
  mainHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 16,
  },
  backCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  mainHeaderTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 16,
  },
  subHeaderTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subScreenDescription: {
    fontSize: 14,
    paddingHorizontal: 20,
    marginBottom: 16,
    lineHeight: 20,
  },

  // Main scroll
  mainScroll: {
    paddingHorizontal: 20,
    gap: 20,
  },

  // Live preview card
  livePreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  previewIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePreviewContent: {
    flex: 1,
    marginLeft: 14,
    gap: 4,
  },
  livePreviewTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  livePreviewSubtitle: {
    fontSize: 13,
  },
  previewRadioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
  },

  // Main sections
  mainSection: {
    gap: 8,
  },
  mainSectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },

  // Habit name input
  nameInput: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: '500',
  },

  // Icon and color card
  iconAndColorCard: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  quickIconsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quickIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paletteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  paletteDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paletteDotActive: {
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.7)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },

  // Mode segment
  modeSegmentContainer: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 9999,
  },
  modeSegmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
  },
  modeSegmentBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  modeSegmentText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modeSegmentTextActive: {
    fontWeight: '700',
  },

  // Schedule card
  scheduleCard: {
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  targetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  targetTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  targetSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepperMinusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperNumber: {
    fontSize: 18,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  stepperPlusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  timeOfDayLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  timeOfDayPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeSlotPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9999,
  },
  timeSlotPillText: {
    fontSize: 13,
    fontWeight: '500',
  },

  // More options card
  moreOptionsCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  moreOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  optionContent: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  optionSubtitle: {
    fontSize: 13,
  },
  moreOptionDivider: {
    height: 1,
    marginLeft: 70,
  },

  // Bottom action bar
  mainBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  createBtn: {
    flex: 1.8,
    paddingVertical: 14,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BRAND_PURPLE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  // ─── Sub-screens Styles ─────────────────────────────────────────

  subScreenScroll: {
    paddingHorizontal: 20,
    gap: 16,
  },
  subBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  primaryFullBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BRAND_PURPLE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryFullBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  // Icon picker styles
  searchBarContainer: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  categoryPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  iconPickerScroll: {
    paddingHorizontal: 20,
    gap: 20,
  },
  iconSection: {
    gap: 10,
  },
  iconSectionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  iconSectionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  iconPickerTile: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },

  // Life Area styles
  lifeAreaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  lifeAreaCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  lifeAreaDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  lifeAreaCardText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Routine Anchor styles
  anchorInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  anchorTextInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
  },
  suggestionsCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  suggestionText: {
    fontSize: 15,
  },
  routineBanner: {
    marginTop: 20,
    padding: 18,
    borderRadius: 20,
    gap: 4,
  },
  routineBannerLabel: {
    color: '#C7D2FE',
    fontSize: 13,
    fontWeight: '600',
  },
  routineBannerFormula: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },

  // Difficulty Tiers styles
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 8,
  },
  toggleCardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  toggleCardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  tierCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
  },
  tierCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tierBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tierBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tierCardSubtitle: {
    fontSize: 13,
  },
  tierInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },

  // Detox Protocol styles
  howItWorksCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  howItWorksRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumberBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepContent: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  stepDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  howItWorksDivider: {
    height: 1,
    marginLeft: 36,
  },
  previewDashboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  previewDashboardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  detoxBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  detoxBadgePillText: {
    color: '#6D28D9',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
