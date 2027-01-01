import { getCurrentFirebaseUser, subscribeAuth } from '@/lib/firebase';
import { getMode, setMode as persistMode } from '@/lib/firestoreDatabase';
import { autoSwitchPlace } from '@/lib/placeAutoSwitch';
import type { Mode } from '@/lib/types';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

export const STANDARD_MODES: { label: string; value: Mode; icon: string }[] = [
  { label: 'Hostel', value: 'hostel', icon: 'business-outline' },
  { label: 'Home', value: 'home', icon: 'home-outline' },
  { label: 'Office', value: 'office', icon: 'briefcase-outline' },
  { label: 'Travel', value: 'travel', icon: 'airplane-outline' },
];

interface ModeContextValue {
  mode: Mode;
  setMode: (m: Mode) => Promise<void>;
  ready: boolean;
}

const ModeContext = createContext<ModeContextValue>({
  mode: 'hostel',
  setMode: async () => { },
  ready: false,
});

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>('hostel');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    return subscribeAuth((user) => {
      if (!user) {
        setModeState('hostel');
        setReady(true);
        return;
      }
      void getMode()
        .then((m) => {
          setModeState(m);
          setReady(true);
        })
        .catch(() => setReady(true));
    });
  }, []);

  const setMode = useCallback(async (m: Mode) => {
    setModeState(m);
    try {
      await persistMode(m);
    } catch {
      /* not signed in */
    }
  }, []);

  // "Switch by itself" (Places): check on launch and whenever the app is opened again.
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (!getCurrentFirebaseUser()) return;
      void autoSwitchPlace()
        .then((next) => (next ? setMode(next) : undefined))
        .catch(() => { });
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, [ready, setMode]);

  return (
    <ModeContext.Provider value={{ mode, setMode, ready }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  return useContext(ModeContext);
}
