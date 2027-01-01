import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import {
  clearPendingFinishedSession,
  finishDetoxSession,
  loadActiveDetoxSession,
  loadPendingFinishedSession,
  recordBlockedAppAttempt,
  startDetoxSession,
  toggleDetoxSessionTask,
} from "@/lib/detox/detoxStorage";
import type {
  ActiveDetoxSession,
  DetoxDurationPreset,
  DetoxTaskId,
} from "@/lib/detox/types";
import { subscribeAuth } from "@/lib/firebase";
import {
  getDetoxEnabled,
  getDetoxStartDate,
  getDetoxStreak,
  setDetoxEnabled as persistDetox,
} from "@/lib/firestoreDatabase";
import Storage from "@/lib/userScopedStorage";

interface DetoxContextValue {
  detox: boolean;
  streak: number;
  startedAt: string | null;
  ready: boolean;
  activeSession: ActiveDetoxSession | null;
  finishedSession: ActiveDetoxSession | null;
  setDetox: (enabled: boolean) => Promise<void>;
  /** Detox for a few minutes. It ends by itself, unless Detox was already on. */
  quietFor: (minutes: number) => Promise<void>;
  refreshStreak: () => Promise<void>;
  startSession: (
    preset: DetoxDurationPreset,
    blockedCategories: { videos: boolean; social: boolean; games: boolean },
  ) => Promise<ActiveDetoxSession>;
  toggleTask: (taskId: DetoxTaskId) => Promise<void>;
  logBlockedOpen: () => Promise<void>;
  stopSessionEarly: () => Promise<void>;
  dismissFinished: () => Promise<void>;
}

const QUIET_UNTIL_KEY = "@detox_quiet_until_v1";

const DetoxContext = createContext<DetoxContextValue>({
  detox: false,
  streak: 0,
  startedAt: null,
  ready: false,
  activeSession: null,
  finishedSession: null,
  setDetox: async () => {},
  quietFor: async () => {},
  refreshStreak: async () => {},
  startSession: async () => {
    throw new Error("DetoxProvider not mounted");
  },
  toggleTask: async () => {},
  logBlockedOpen: async () => {},
  stopSessionEarly: async () => {},
  dismissFinished: async () => {},
});

export function DetoxProvider({ children }: { children: ReactNode }) {
  const [detox, setDetoxState] = useState(false);
  const [streak, setStreak] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [quietUntil, setQuietUntil] = useState<number | null>(null);
  const [activeSession, setActiveSession] =
    useState<ActiveDetoxSession | null>(null);
  const [finishedSession, setFinishedSession] =
    useState<ActiveDetoxSession | null>(null);

  const load = useCallback(async () => {
    const [enabled, s, sd, active, pendingFinished] = await Promise.all([
      getDetoxEnabled(),
      getDetoxStreak(),
      getDetoxStartDate(),
      loadActiveDetoxSession(),
      loadPendingFinishedSession(),
    ]);

    // Auto-complete if active session already expired while app was closed
    if (active && Date.now() >= active.endsAtMs) {
      const done = await finishDetoxSession(active, false);
      setActiveSession(null);
      setFinishedSession(done);
      setDetoxState(false);
    } else {
      setActiveSession(active);
      setFinishedSession(pendingFinished);
      setDetoxState(Boolean(active) || enabled);
    }

    setStreak(s);
    setStartedAt(sd);
    setReady(true);
    const until = Number(
      await Storage.getItem(QUIET_UNTIL_KEY).catch(() => null),
    );
    setQuietUntil(enabled && until > 0 ? until : null);
  }, []);

  useEffect(() => {
    return subscribeAuth((user) => {
      if (!user) {
        setDetoxState(false);
        setStreak(0);
        setStartedAt(null);
        setQuietUntil(null);
        setActiveSession(null);
        setFinishedSession(null);
        setReady(true);
        return;
      }
      void load().catch(() => setReady(true));
    });
  }, [load]);

  const setDetox = useCallback(async (enabled: boolean) => {
    setDetoxState(enabled);
    setQuietUntil(null);
    try {
      await Storage.removeItem(QUIET_UNTIL_KEY);
      await persistDetox(enabled);
      const [s, sd] = await Promise.all([getDetoxStreak(), getDetoxStartDate()]);
      setStreak(s);
      setStartedAt(sd);
    } catch {
      /* not signed in */
    }
  }, []);

  const quietFor = useCallback(
    async (minutes: number) => {
      if (detox && quietUntil === null) return;
      const until = Date.now() + minutes * 60_000;
      await setDetox(true);
      setQuietUntil(until);
      await Storage.setItem(QUIET_UNTIL_KEY, String(until)).catch(() => {});
    },
    [detox, quietUntil, setDetox],
  );

  // Ends quietFor timer on time
  useEffect(() => {
    if (quietUntil === null) return;
    const endIfOver = () => {
      if (Date.now() >= quietUntil) void setDetox(false);
    };
    endIfOver();
    const timer = setTimeout(
      endIfOver,
      Math.max(0, quietUntil - Date.now()) + 500,
    );
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") endIfOver();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [quietUntil, setDetox]);

  // Auto-completes active Detox session when countdown hits 0
  useEffect(() => {
    if (!activeSession) return;
    const checkComplete = () => {
      if (Date.now() >= activeSession.endsAtMs) {
        void finishDetoxSession(activeSession, false).then((done) => {
          setActiveSession(null);
          setFinishedSession(done);
          setDetoxState(false);
        });
      }
    };
    checkComplete();
    const msLeft = Math.max(0, activeSession.endsAtMs - Date.now());
    const timer = setTimeout(checkComplete, msLeft + 400);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkComplete();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [activeSession]);

  const startSession = useCallback(
    async (
      preset: DetoxDurationPreset,
      blockedCategories: { videos: boolean; social: boolean; games: boolean },
    ) => {
      const created = await startDetoxSession(preset, blockedCategories);
      setFinishedSession(null);
      setActiveSession(created);
      setDetoxState(true);
      return created;
    },
    [],
  );

  const toggleTask = useCallback(
    async (taskId: DetoxTaskId) => {
      if (!activeSession) return;
      const updated = await toggleDetoxSessionTask(activeSession, taskId);
      setActiveSession(updated);
    },
    [activeSession],
  );

  const logBlockedOpen = useCallback(async () => {
    if (!activeSession) return;
    const updated = await recordBlockedAppAttempt(activeSession);
    setActiveSession(updated);
  }, [activeSession]);

  const stopSessionEarly = useCallback(async () => {
    if (!activeSession) {
      await setDetox(false);
      return;
    }
    await finishDetoxSession(activeSession, true);
    setActiveSession(null);
    setFinishedSession(null);
    setDetoxState(false);
  }, [activeSession, setDetox]);

  const dismissFinished = useCallback(async () => {
    await clearPendingFinishedSession();
    setFinishedSession(null);
  }, []);

  const refreshStreak = useCallback(async () => {
    try {
      const [s, sd] = await Promise.all([getDetoxStreak(), getDetoxStartDate()]);
      setStreak(s);
      setStartedAt(sd);
    } catch {
      /* not signed in */
    }
  }, []);

  return (
    <DetoxContext.Provider
      value={{
        detox,
        streak,
        startedAt,
        ready,
        activeSession,
        finishedSession,
        setDetox,
        quietFor,
        refreshStreak,
        startSession,
        toggleTask,
        logBlockedOpen,
        stopSessionEarly,
        dismissFinished,
      }}
    >
      {children}
    </DetoxContext.Provider>
  );
}

export function useDetox() {
  return useContext(DetoxContext);
}
