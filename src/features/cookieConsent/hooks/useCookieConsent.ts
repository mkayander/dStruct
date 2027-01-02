import { useCallback, useState } from "react";

import { useCookieConsentStorage } from "#/features/cookieConsent/hooks/useCookieConsentStorage";
import { storeCookieConsent } from "#/features/cookieConsent/lib/consentStorage";

type UseCookieConsentResult = {
  showBanner: boolean;
  storageError: boolean;
  isSettingsView: boolean;
  analyticsEnabled: boolean;
  acceptAll: () => boolean;
  rejectNonEssential: () => boolean;
  openCookieSettings: () => void;
  closeCookieSettings: () => void;
};

export const useCookieConsent = (): UseCookieConsentResult => {
  const [storageError, setStorageError] = useState(false);
  const [rejectedHere, setRejectedHere] = useState(false);
  const preferences = useCookieConsentStorage();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const closeCookieSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const persistConsent = useCallback((analytics: boolean): boolean => {
    const stored = storeCookieConsent({ analytics });
    setStorageError(!stored);
    if (stored) {
      setSettingsOpen(false);
      return true;
    }

    return false;
  }, []);

  const acceptAll = useCallback((): boolean => {
    return persistConsent(true);
  }, [persistConsent]);

  const rejectNonEssential = useCallback((): boolean => {
    if (persistConsent(false)) return true;
    // Without a saved decision, keep optional analytics off for this page.
    // Never hide a failed withdrawal of an existing opt-in.
    if (preferences !== null) return false;
    setRejectedHere(true);
    setSettingsOpen(false);
    return true;
  }, [persistConsent, preferences]);

  const openCookieSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const hasUndecidedConsent = preferences === null && !rejectedHere;
  const showBanner = hasUndecidedConsent || settingsOpen;
  const isSettingsView = settingsOpen && !hasUndecidedConsent;
  const analyticsEnabled = preferences?.analytics === true;

  return {
    showBanner,
    storageError,
    isSettingsView,
    analyticsEnabled,
    acceptAll,
    rejectNonEssential,
    openCookieSettings,
    closeCookieSettings,
  };
};
