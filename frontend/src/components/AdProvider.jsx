"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, X } from "lucide-react";
import {
  AD_SETTINGS_EVENT,
  getEnvAdConfig,
  loadAdConsent,
  loadAdOverrides,
  saveAdConsent,
} from "../lib/adsConfig";

const AdContext = createContext({
  consent: "unset",
  scriptReady: false,
  masterEnabled: true,
  isAdSenseConfigured: false,
  setConsent: () => {},
});

const ADSENSE_SCRIPT_ID = "alignit-adsense-script";

export function useAdContext() {
  return useContext(AdContext);
}

/**
 * Lazily injects the Google AdSense script ONLY when:
 * 1. Ads are globally enabled
 * 2. A valid ca-pub-XXXXXXXXXXXXXXXX client ID is set in env
 * 3. The visitor explicitly accepted advertising cookies
 *
 * Defers loading during idle time so gameplay & Socket.IO stay fast.
 */
export default function AdProvider({ children }) {
  const pathname = usePathname();
  const [consent, setConsentState] = useState("unset");
  const [masterEnabled, setMasterEnabled] = useState(() => getEnvAdConfig().enabled);
  const [overridesVersion, setOverridesVersion] = useState(0);
  const [scriptReady, setScriptReady] = useState(false);

  const env = getEnvAdConfig();

  useEffect(() => {
    const sync = () => {
      const overrides = loadAdOverrides();
      const nextEnabled =
        typeof overrides.masterEnabled === "boolean"
          ? overrides.masterEnabled
          : getEnvAdConfig().enabled;
      setMasterEnabled(nextEnabled);
      setConsentState(loadAdConsent());
      setOverridesVersion((v) => v + 1);
    };

    Promise.resolve().then(sync);
    window.addEventListener(AD_SETTINGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AD_SETTINGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!masterEnabled || !env.isAdSenseConfigured || consent !== "accepted") {
      return;
    }

    const existing = document.getElementById(ADSENSE_SCRIPT_ID);
    if (existing) {
      Promise.resolve().then(() => setScriptReady(true));
      return;
    }

    let cancelled = false;
    const loadScript = () => {
      if (cancelled || document.getElementById(ADSENSE_SCRIPT_ID)) return;
      const script = document.createElement("script");
      script.id = ADSENSE_SCRIPT_ID;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        env.clientId
      )}`;
      script.onload = () => {
        if (!cancelled) setScriptReady(true);
      };
      script.onerror = () => {
        if (!cancelled) setScriptReady(false);
      };
      document.head.appendChild(script);
    };

    // Defer external script so game board and interactive controls paint first
    const timer =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(loadScript, { timeout: 2500 })
        : window.setTimeout(loadScript, 1200);

    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        try {
          window.cancelIdleCallback(timer);
        } catch {
          window.clearTimeout(timer);
        }
      } else {
        window.clearTimeout(timer);
      }
    };
  }, [masterEnabled, env.isAdSenseConfigured, env.clientId, consent]);

  function handleSetConsent(nextValue) {
    const saved = saveAdConsent(nextValue);
    setConsentState(saved);
  }

  // Never show the consent bar over active gameplay screens
  const isGameplayRoute =
    Boolean(pathname?.startsWith("/play")) ||
    Boolean(pathname?.startsWith("/game/")) ||
    Boolean(pathname?.startsWith("/puzzles"));

  const shouldShowConsentBar =
    masterEnabled &&
    env.isAdSenseConfigured &&
    consent === "unset" &&
    !isGameplayRoute;

  return (
    <AdContext.Provider
      value={{
        consent,
        scriptReady,
        masterEnabled,
        isAdSenseConfigured: env.isAdSenseConfigured,
        overridesVersion,
        setConsent: handleSetConsent,
      }}
    >
      {children}

      {shouldShowConsentBar && (
        <div
          role="region"
          aria-label="Advertising privacy preference"
          className="animate-banner-pop fixed bottom-0 left-0 right-0 z-40 border-t border-[#e2e2da] bg-[#fafaf7]/95 px-4 py-2.5 shadow-[0_-6px_20px_rgba(21,21,21,0.06)] backdrop-blur lg:left-[248px]"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-[#3f3f3a]">
              <ShieldCheck size={15} className="shrink-0 text-[#244634]" />
              <p className="min-w-0 leading-snug">
                Align It uses non-intrusive ads outside gameplay to keep the platform free.{" "}
                <Link href="/promotions" className="font-semibold text-[#244634] hover:underline">
                  Ad settings
                </Link>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleSetConsent("essential")}
                className="whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#f4f4ee]"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => handleSetConsent("accepted")}
                className="whitespace-nowrap rounded-lg bg-[#244634] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1b3628]"
              >
                Accept ads
              </button>
              <button
                type="button"
                onClick={() => handleSetConsent("essential")}
                aria-label="Dismiss privacy bar"
                className="rounded-lg p-1 text-[#5f5f59] hover:text-[#151515]"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </AdContext.Provider>
  );
}
