import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { type DrawerNavigationProp } from "@react-navigation/drawer";
import { useLocalSearchParams, useNavigation } from "expo-router";

import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import { CoachHeader } from "@/components/coach/CoachHeader";
import { MessageBubble } from "@/components/coach/MessageBubble";
import { QuickActionGrid } from "@/components/coach/QuickActionGrid";
import { SendButton } from "@/components/coach/SendButton";
import { TypingIndicator } from "@/components/coach/TypingIndicator";
import {
  coachStyles as styles,
  useCoachPalette,
} from "@/components/coach/styles";
import { generateHybridResponse, getAutoMessage } from "@/lib/aiEngine";
import {
  exportAllCoachChatsToPdf,
  exportAndPurgeExpiredCoachChats,
} from "@/lib/coachPdfService";
import { COACH_QUICK_ACTIONS } from "@/lib/coachQuickActions";
import { getUserContext, type UserContext } from "@/lib/contextBuilder";
import {
  buildHealthReportReference,
  type HealthReportReferenceBundle,
} from "@/lib/health/healthReportContext";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  getCoachChatsOlderThan,
  getDailyCoachChat,
  saveCoachExchange,
} from "@/lib/firestoreDatabase";
import type { ChatMessage, CoachExchange, DailyCoachChatDoc } from "@/lib/types";
import { useAppTheme } from "@/theme";
import { spacing } from "@/theme/spacing";

// ─── Helpers ──────────────────────────────────────────────────

let msgCounter = 0;
function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${++msgCounter}`;
}

function formatDateNav(dateIso: string): string {
  try {
    const today = todayISO();
    if (dateIso === today) return "Today";
    const yesterday = addCalendarDays(today, -1);
    if (dateIso === yesterday) return "Yesterday";
    const d = new Date(dateIso + "T12:00:00");
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateIso;
  }
}

// ─── Welcome ──────────────────────────────────────────────────

const WELCOME: ChatMessage = {
  id: "welcome",
  sender: "ai",
  text: "I'm your coach. Direct. No excuses.\nTell me what's going on or tap a quick action.",
  timestamp: Date.now(),
};

// ────────────────────────────────────────────────────────────────

export default function CoachScreen() {
  const t = useAppTheme();
  const p = useCoachPalette();
  const insets = useSafeAreaInsets();
  const drawerNav = useNavigation<DrawerNavigationProp<any>>();
  const routeParams = useLocalSearchParams<{
    focus?: string;
    prompt?: string;
    reportTs?: string;
  }>();
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  // Scoped Weekly Health Report Q&A state (activated from CoachReport -> "Ask a question")
  const [healthReportMode, setHealthReportMode] = useState(false);
  const [reportBundle, setReportBundle] =
    useState<HealthReportReferenceBundle | null>(null);
  const lastReportTsRef = useRef<string | null>(null);

  // Daily Date State
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const isToday = selectedDate === todayISO();

  // Exchanges for the selected day
  const [exchanges, setExchanges] = useState<CoachExchange[]>([]);
  const [pendingUserMsg, setPendingUserMsg] = useState<ChatMessage | null>(null);

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [quickActionsUsed, setQuickActionsUsed] = useState(false);
  const [ctx, setCtx] = useState<UserContext | null>(null);
  const [expiredChats, setExpiredChats] = useState<DailyCoachChatDoc[]>([]);
  const [isArchiving, setIsArchiving] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const autoTriggeredRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const selectedDateRef = useRef<string>(selectedDate);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const subShow = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const subHide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  useEffect(() => {
    selectedDateRef.current = selectedDate;
    // Cancel any in-flight AI request if user switches dates
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setPendingUserMsg(null);
      setIsTyping(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Activate scoped Weekly Health Report Q&A when launched from CoachReport ("Ask a question")
  useEffect(() => {
    if (routeParams.focus !== "health_report") return;
    const token = routeParams.reportTs ?? "active";
    if (lastReportTsRef.current === token) return;
    lastReportTsRef.current = token;

    let cancelled = false;
    setSelectedDate(todayISO());
    setHealthReportMode(true);
    void buildHealthReportReference().then((bundle) => {
      if (cancelled) return;
      setReportBundle(bundle);
      const q =
        typeof routeParams.prompt === "string" && routeParams.prompt.trim().length > 0
          ? routeParams.prompt.trim()
          : bundle.topQuestion;
      setInput(q);
      setTimeout(() => inputRef.current?.focus(), 220);
    });
    return () => {
      cancelled = true;
    };
  }, [routeParams.focus, routeParams.prompt, routeParams.reportTs]);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 120);
  }, []);

  // Check on mount for chats older than 30 days
  const checkExpiredChats = useCallback(async () => {
    try {
      const expired = await getCoachChatsOlderThan(30);
      setExpiredChats(expired);
    } catch (err) {
      console.warn("Check expired coach chats failed:", err);
    }
  }, []);

  useEffect(() => {
    checkExpiredChats();
  }, [checkExpiredChats]);

  // Load daily chat for the selected date
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dayDoc = await getDailyCoachChat(selectedDate);
        if (isMounted) {
          setExchanges(dayDoc?.exchanges ?? []);
          scrollToEnd();
        }
      } catch (err) {
        console.warn("Failed loading daily coach chat:", err);
        if (isMounted) setExchanges([]);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [selectedDate, scrollToEnd]);

  // Load context on mount + check for auto-messages on today's chat
  useEffect(() => {
    (async () => {
      try {
        const context = await getUserContext();
        setCtx(context);

        if (autoTriggeredRef.current) return;
        autoTriggeredRef.current = true;

        const auto = getAutoMessage(context);
        if (auto) {
          setTimeout(async () => {
            const autoExchange: CoachExchange = {
              id: makeId("auto"),
              userMessage: "",
              userTimestamp: Date.now(),
              assistantReply: auto,
              assistantTimestamp: Date.now(),
            };
            setExchanges((prev) => {
              if (prev.length === 0) {
                saveCoachExchange(autoExchange, todayISO()).catch(() => {});
                return [autoExchange];
              }
              return prev;
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            scrollToEnd();
          }, 800);
        }
      } catch {
        // offline fallback handled gracefully inside getUserContext
      }
    })();
  }, [scrollToEnd]);

  // Date switching
  const changeDate = useCallback((deltaDays: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDate((prev) => {
      const next = addCalendarDays(prev, deltaDays);
      const today = todayISO();
      if (next > today) return today;
      return next;
    });
  }, []);

  // Send message: pairs user message and AI reply into a single CoachExchange object
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isTyping) return;

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const userText = text.trim();
      const userTimestamp = Date.now();
      const exchangeId = makeId("ex");
      const targetDate = selectedDate;
      const currentHistory = exchanges;

      const pendingMsg: ChatMessage = {
        id: `${exchangeId}-user`,
        sender: "user",
        text: userText,
        timestamp: userTimestamp,
      };

      setPendingUserMsg(pendingMsg);
      setInput("");
      setIsTyping(true);
      scrollToEnd();

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        // Fetch fresh context (today's habits, 14-day history, streaks, urges, risk) on every turn
        const freshCtx = await getUserContext();
        if (controller.signal.aborted) return;
        setCtx(freshCtx);

        let healthReportContext: string | undefined;
        if (healthReportMode) {
          const freshBundle = await buildHealthReportReference();
          if (controller.signal.aborted) return;
          setReportBundle(freshBundle);
          healthReportContext = freshBundle.promptBlock;
        }

        const { reply } = await generateHybridResponse({
          message: userText,
          context: freshCtx,
          history: currentHistory,
          focusScope: healthReportMode ? "health_report" : "general",
          healthReportContext,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        const assistantTimestamp = Date.now();

        // Single object containing both user message and AI reply
        const newExchange: CoachExchange = {
          id: exchangeId,
          userMessage: userText,
          userTimestamp,
          assistantReply: reply,
          assistantTimestamp,
        };

        try {
          await saveCoachExchange(newExchange, targetDate);
        } catch (err) {
          console.warn("Failed saving coach exchange:", err);
        }

        if (selectedDateRef.current === targetDate) {
          setExchanges((prev) => [...prev, newExchange]);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          scrollToEnd();
        }
      } catch (err: any) {
        if (!controller.signal.aborted && err?.message !== "REQUEST_ABORTED") {
          console.warn("Coach response failed:", err);
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setPendingUserMsg(null);
        setIsTyping(false);
      }
    },
    [isTyping, selectedDate, exchanges, scrollToEnd, healthReportMode],
  );

  const handleSend = useCallback(() => {
    sendMessage(input);
  }, [input, sendMessage]);

  const handleQuickAction = useCallback(
    (action: (typeof COACH_QUICK_ACTIONS)[number]) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setQuickActionsUsed(true);
      sendMessage(action.message);
    },
    [sendMessage],
  );

  // 30-Day Lifecycle: PDF download FIRST, then Firestore deletion
  const handleArchiveAndPurge = useCallback(async () => {
    if (expiredChats.length === 0) {
      Alert.alert(
        "No Expired Chats",
        "All coach chats are currently within the 30-day retention period.",
      );
      return;
    }

    Alert.alert(
      "30-Day Chat Cycle Complete",
      `You have ${expiredChats.length} day(s) of chat older than 30 days.\n\nFollowing policy:\n1. Expired chats will be downloaded as a PDF first.\n2. Only after PDF export succeeds will expired docs be deleted from Firestore.\n\nProceed?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Download PDF & Clean Up",
          style: "destructive",
          onPress: async () => {
            setIsArchiving(true);
            try {
              const res = await exportAndPurgeExpiredCoachChats(30);
              if (res.pdfGenerated) {
                await checkExpiredChats();
                Alert.alert(
                  "Archive Completed Successfully",
                  `Downloaded PDF archive for ${res.archivedCount} day(s) of chat, and purged expired documents from Firestore.`,
                );
              } else if (res.error) {
                Alert.alert(
                  "Export Aborted",
                  `${res.error}\n\nNo Firestore documents were deleted because PDF generation was not completed.`,
                );
              }
            } catch (err: any) {
              Alert.alert(
                "Export Error",
                err?.message || "Failed to complete 30-day archive.",
              );
            } finally {
              setIsArchiving(false);
            }
          },
        },
      ],
    );
  }, [expiredChats, checkExpiredChats]);

  // Export menu in header
  const handleExportMenu = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      "AI Coach History & PDF",
      "Manage your chat backups and 30-day lifecycle:",
      [
        {
          text: "Download All Chats (PDF)",
          onPress: async () => {
            setIsArchiving(true);
            try {
              const res = await exportAllCoachChatsToPdf();
              if (res.success) {
                Alert.alert(
                  "Success",
                  `Exported ${res.totalDays} day(s) of AI Coach chats to PDF.`,
                );
              } else {
                Alert.alert("Export Notice", res.error || "No chats to export.");
              }
            } catch (e: any) {
              Alert.alert("Error", e?.message || "Failed to generate PDF.");
            } finally {
              setIsArchiving(false);
            }
          },
        },
        {
          text:
            expiredChats.length > 0
              ? `Purge Expired (>30 Days) (${expiredChats.length})`
              : "Check 30-Day Purge",
          onPress: handleArchiveAndPurge,
        },
        { text: "Cancel", style: "cancel" },
      ],
    );
  }, [expiredChats, handleArchiveAndPurge]);

  // Build display message list
  const displayMessages: ChatMessage[] = [];
  if (exchanges.length === 0 && !pendingUserMsg) {
    if (isToday) {
      displayMessages.push(
        healthReportMode
          ? {
              id: "welcome-health-report",
              sender: "ai",
              text: "I have your 14-day Diet, Sleep, Water, Steps & Weight report open.\nTap Send on the prefilled question below or ask anything about your report.",
              timestamp: Date.now(),
            }
          : WELCOME,
      );
    }
  } else {
    for (const ex of exchanges) {
      if (ex.userMessage) {
        displayMessages.push({
          id: `${ex.id}-user`,
          text: ex.userMessage,
          sender: "user",
          timestamp: ex.userTimestamp,
        });
      }
      if (ex.assistantReply) {
        displayMessages.push({
          id: `${ex.id}-ai`,
          text: ex.assistantReply,
          sender: "ai",
          timestamp: ex.assistantTimestamp,
        });
      }
    }
  }
  if (pendingUserMsg) {
    displayMessages.push(pendingUserMsg);
  }

  const showQuickActions =
    !healthReportMode && exchanges.length === 0 && !quickActionsUsed && isToday;

  const tabBarClearance =
    Math.max(insets.bottom, Platform.OS === "ios" ? 12 : 10) + 88;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: p.screenBg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* ─── Header bar ───────────────────────────── */}
      <View
        style={[styles.screenHeader, { paddingTop: insets.top + spacing.sm }]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            drawerNav.openDrawer();
          }}
          hitSlop={12}
          style={[styles.headerIconBtn, { backgroundColor: p.surface }]}
        >
          <PlatformSymbol
            ios="line.3.horizontal"
            material="menu"
            tintColor={p.textPrimary}
            size={20}
          />
        </Pressable>

        <View style={styles.headerTitleBlock}>
          <Heading variant="title3" style={{ color: p.textPrimary }}>
            AI Coach
          </Heading>
          <View style={styles.headerOnlineRow}>
            <View
              style={[styles.onlineDot, { backgroundColor: p.onlineDot }]}
            />
            <Caption
              variant="caption2"
              color={p.onlineText}
              style={{ fontWeight: "700" }}
            >
              Online
            </Caption>
          </View>
        </View>

        <Pressable
          onPress={handleExportMenu}
          hitSlop={12}
          disabled={isArchiving}
          style={[styles.headerIconBtn, { backgroundColor: p.surface }]}
        >
          {isArchiving ? (
            <ActivityIndicator size="small" color={p.brand} />
          ) : (
            <PlatformSymbol
              ios="arrow.down.to.line"
              material="download"
              tintColor={p.brand}
              size={20}
            />
          )}
        </Pressable>
      </View>

      {/* ─── Date Navigation Bar (Floating Pill) ─── */}
      <View style={styles.dateNavContainer}>
        <Pressable
          onPress={() => changeDate(-1)}
          hitSlop={8}
          style={[styles.dateNavArrow, { backgroundColor: p.surface }]}
        >
          <PlatformSymbol
            ios="chevron.left"
            material="chevron-left"
            tintColor={p.textPrimary}
            size={18}
          />
        </Pressable>

        <View style={[styles.dateNavPill, { backgroundColor: p.datePillBg }]}>
          <View style={styles.dateNavCenter}>
            <PlatformSymbol
              ios="calendar"
              material="event"
              tintColor={p.textPrimary}
              size={15}
            />
            <Body
              variant="subhead"
              style={{ fontWeight: "700" }}
              color={p.textPrimary}
            >
              {formatDateNav(selectedDate)}
            </Body>
          </View>
          {isToday ? (
            <View
              style={[styles.dateBadge, { backgroundColor: p.todayBadgeBg }]}
            >
              <View
                style={[styles.onlineDot, { backgroundColor: p.onlineDot }]}
              />
              <Caption
                variant="caption2"
                color={p.todayBadgeText}
                style={{ fontWeight: "700" }}
              >
                Today's box
              </Caption>
            </View>
          ) : (
            <View
              style={[styles.dateBadge, { backgroundColor: p.surface }]}
            >
              <Caption
                variant="caption2"
                color={p.textMuted}
                style={{ fontWeight: "600" }}
              >
                Past Archive
              </Caption>
            </View>
          )}
        </View>

        <Pressable
          onPress={() => changeDate(1)}
          disabled={isToday}
          hitSlop={8}
          style={[
            styles.dateNavArrow,
            { backgroundColor: p.surface, opacity: isToday ? 0.4 : 1 },
          ]}
        >
          <PlatformSymbol
            ios="chevron.right"
            material="chevron-right"
            tintColor={p.textPrimary}
            size={18}
          />
        </Pressable>
      </View>

      {/* Past Day Notice Banner */}
      {!isToday && (
        <View
          style={[
            styles.pastDayBanner,
            { backgroundColor: p.surface, borderColor: p.surfaceBorder },
          ]}
        >
          <Caption variant="caption2" color={p.textSecondary}>
            Viewing history from {selectedDate}
          </Caption>
          <Pressable
            onPress={() => setSelectedDate(todayISO())}
            style={[styles.jumpTodayBtn, { backgroundColor: p.brand }]}
          >
            <Caption
              variant="caption2"
              style={{ fontWeight: "700", color: "#fff" }}
            >
              Back to Today
            </Caption>
          </Pressable>
        </View>
      )}

      {/* ─── Scoped Weekly Health Report Banner (when opened from CoachReport) ─── */}
      {healthReportMode && (
        <Animated.View
          entering={FadeIn.duration(220)}
          style={{
            marginHorizontal: spacing.md,
            marginBottom: spacing.xs,
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 18,
            backgroundColor: "#1d1d42",
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Body
              variant="subhead"
              style={{ fontWeight: "800" }}
              color="#7af1c7"
            >
              Weekly Health Report Q&A
            </Body>
            <Caption variant="caption2" color="#cfcde8">
              Scoped strictly to your 14-day Diet, Sleep, Water, Steps & Weight report.
            </Caption>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setHealthReportMode(false);
            }}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.14)",
            }}
          >
            <Caption variant="caption2" style={{ fontWeight: "700", color: "#ffffff" }}>
              Exit
            </Caption>
          </Pressable>
        </Animated.View>
      )}

      {/* ─── 30-Day Cycle Archive Banner (PDF First, Then Delete) ─── */}
      {expiredChats.length > 0 && (
        <Animated.View
          entering={FadeIn.duration(250)}
          style={[
            styles.archiveBanner,
            {
              backgroundColor: t.cardElevated,
              borderColor: t.warning + "45",
            },
          ]}
        >
          <View style={styles.archiveBannerContent}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <PlatformSymbol
                ios="archivebox.fill"
                material="archive"
                tintColor={t.warning}
                size={16}
              />
              <Body
                variant="subhead"
                style={{ fontWeight: "700" }}
                color={t.textPrimary}
              >
                30-Day Chat Cycle
              </Body>
            </View>
            <Caption variant="caption2" color={t.textSecondary}>
              {expiredChats.length} day(s) older than 30 days. PDF backup downloads first before cleaning Firestore.
            </Caption>
          </View>

          <Pressable
            onPress={handleArchiveAndPurge}
            disabled={isArchiving}
            style={[
              styles.archiveActionBtn,
              { backgroundColor: t.warning, opacity: isArchiving ? 0.6 : 1 },
            ]}
          >
            {isArchiving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <PlatformSymbol
                  ios="arrow.down.doc.fill"
                  material="file-download"
                  tintColor="#fff"
                  size={13}
                />
                <Caption
                  variant="caption2"
                  style={{ fontWeight: "700", color: "#fff" }}
                >
                  Download PDF
                </Caption>
              </>
            )}
          </Pressable>
        </Animated.View>
      )}

      {/* ─── Messages List ────────────────────────── */}
      <FlatList
        ref={flatListRef}
        data={displayMessages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={[styles.list, { paddingBottom: spacing.lg }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          exchanges.length === 0 && !pendingUserMsg ? <CoachHeader /> : null
        }
        renderItem={({ item, index }) => (
          <MessageBubble message={item} index={index} />
        )}
        ListFooterComponent={
          <>
            {isTyping && <TypingIndicator />}
            {showQuickActions && (
              <QuickActionGrid
                actions={COACH_QUICK_ACTIONS}
                onPress={handleQuickAction}
                disabled={isTyping}
              />
            )}
            {!isToday && exchanges.length === 0 && (
              <View style={styles.emptyDayContainer}>
                <PlatformSymbol
                  ios="bubble.left.and.bubble.right"
                  material="chat"
                  tintColor={t.textMuted}
                  size={36}
                />
                <Caption variant="footnote" color={t.textMuted}>
                  No coach messages recorded on this date.
                </Caption>
              </View>
            )}
          </>
        }
        onContentSizeChange={scrollToEnd}
      />

      {/* Scoped Weekly Report Suggested Questions */}
      {healthReportMode && isToday && reportBundle && (
        <Animated.View entering={FadeIn.duration(200)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
            style={styles.pillScroll}
          >
            {reportBundle.suggestedQuestions.map((q) => (
              <Pressable
                key={q}
                onPress={() => sendMessage(q)}
                disabled={isTyping}
                style={[
                  styles.pill,
                  {
                    backgroundColor: "#eae6fd",
                    borderColor: "#4f3eef40",
                    opacity: isTyping ? 0.5 : 1,
                  },
                ]}
              >
                <Caption
                  variant="footnote"
                  color="#3a2fd0"
                  style={{ fontWeight: "700" }}
                >
                  {q}
                </Caption>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {/* Quick Action Pills (persistent after first use on Today) */}
      {!healthReportMode && !showQuickActions && isToday && (
        <Animated.View entering={FadeIn.duration(200)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
            style={styles.pillScroll}
          >
            {COACH_QUICK_ACTIONS.map((action, idx) => {
              const isUrgent = idx === 0;
              return (
                <Pressable
                  key={action.label}
                  onPress={() => handleQuickAction(action)}
                  disabled={isTyping}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: isUrgent ? p.urgentPillBg : p.pillBg,
                      borderColor: isUrgent ? p.urgentPillBorder : p.pillBorder,
                      opacity: isTyping ? 0.5 : 1,
                    },
                  ]}
                >
                  <PlatformSymbol
                    ios={action.icon.ios}
                    material={action.icon.android}
                    tintColor={action.color}
                    size={14}
                  />
                  <Caption
                    variant="footnote"
                    color={isUrgent ? p.urgentPillText : p.pillText}
                    style={{ fontWeight: "700" }}
                  >
                    {action.label}
                  </Caption>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      )}

      {/* ─── Input Bar ────────────────────────────── */}
      <Animated.View
        entering={FadeInUp.duration(300)}
        style={[
          styles.inputBar,
          {
            backgroundColor: p.screenBg,
            paddingBottom: keyboardVisible ? spacing.sm : tabBarClearance,
          },
        ]}
      >
        {isToday ? (
          <View style={styles.inputRow}>
            <TextInput
              ref={inputRef}
              style={[
                styles.input,
                {
                  backgroundColor: p.inputBg,
                  color: p.textPrimary,
                  borderColor: p.inputBorder,
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder={
                healthReportMode
                  ? "Ask about your weekly health report..."
                  : "Talk to your coach..."
              }
              placeholderTextColor={p.textMuted}
              selectionColor={p.brand}
              multiline={false}
              numberOfLines={1}
              scrollEnabled
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              blurOnSubmit={false}
              editable={!isTyping}
            />
            <SendButton
              onPress={handleSend}
              enabled={!!input.trim() && !isTyping}
            />
          </View>
        ) : (
          <Pressable
            onPress={() => setSelectedDate(todayISO())}
            style={[
              styles.inputRow,
              {
                justifyContent: "center",
                paddingVertical: spacing.md,
                backgroundColor: p.surface,
                borderRadius: 26,
                borderWidth: 1,
                borderColor: p.surfaceBorder,
              },
            ]}
          >
            <PlatformSymbol
              ios="arrow.uturn.backward"
              material="replay"
              tintColor={p.brand}
              size={16}
            />
            <Body
              variant="callout"
              color={p.brand}
              style={{ fontWeight: "600", marginLeft: 6 }}
            >
              Switch to Today's Chat Box to send messages
            </Body>
          </Pressable>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
