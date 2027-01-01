import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  getAppSettings,
  onAppSettingsChange,
} from "@/lib/settings/settingsStorage";
import type { AppSettingsState } from "@/lib/settings/types";
import { useAuth } from "@/store/AuthContext";

const AppSettingsContext = createContext<AppSettingsState | null>(null);

/** Live settings of the signed-in account. `null` until they are loaded. */
export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const uid = user?.uid ?? null;
  const [loaded, setLoaded] = useState<{
    uid: string | null;
    settings: AppSettingsState;
  } | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const apply = (settings: AppSettingsState) => {
      if (active) setLoaded({ uid, settings });
    };
    void getAppSettings().then(apply);
    const unsubscribe = onAppSettingsChange(apply);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ready, uid]);

  // Never hand one account's settings to the next one while they load.
  const settings = loaded?.uid === uid ? loaded.settings : null;
  return (
    <AppSettingsContext.Provider value={settings}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings(): AppSettingsState | null {
  return useContext(AppSettingsContext);
}
