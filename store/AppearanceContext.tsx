import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import Storage from "expo-sqlite/kv-store";

export type ColorScheme = "light" | "dark";
export type ThemePreference = "light" | "dark" | "auto";

const STORAGE_KEY = "@detox_appearance";

interface AppearanceContextValue {
  scheme: ColorScheme;
  preference: ThemePreference;
  setScheme: (s: ColorScheme) => void;
  setPreference: (p: ThemePreference) => void;
  toggleScheme: () => void;
  ready: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue>({
  scheme: "light",
  preference: "light",
  setScheme: () => {},
  setPreference: () => {},
  toggleScheme: () => {},
  ready: false,
});

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await Storage.getItem(STORAGE_KEY);
        if (
          !cancelled &&
          (saved === "light" || saved === "dark" || saved === "auto")
        ) {
          setPreferenceState(saved);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    void Storage.setItem(STORAGE_KEY, p);
  }, []);

  const setScheme = useCallback((s: ColorScheme) => {
    setPreferenceState(s);
    void Storage.setItem(STORAGE_KEY, s);
  }, []);

  const toggleScheme = useCallback(() => {
    setPreferenceState((prev) => {
      const next: ThemePreference = prev === "dark" ? "light" : "dark";
      void Storage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const scheme: ColorScheme =
    preference === "auto"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : preference;

  const value = useMemo(
    () => ({ scheme, preference, setScheme, setPreference, toggleScheme, ready }),
    [scheme, preference, setScheme, setPreference, toggleScheme, ready],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  return useContext(AppearanceContext);
}
