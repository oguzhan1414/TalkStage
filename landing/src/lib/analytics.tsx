'use client';

import posthog from 'posthog-js';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { CONSENT_EVENT, getConsent } from '@/lib/consent';

/** Real product analytics (PostHog) — off by default. `trackEvent`/
 * `identifyUser` below safely no-op (never throw, never queue anything)
 * when `NEXT_PUBLIC_POSTHOG_KEY` isn't set — same "unconfigured → graceful
 * fallback" pattern this app already uses for Cartesia/RevenueCat/Redis on
 * the backend. Sign up at posthog.com (generous free tier), paste the
 * project API key into `.env.local` and it starts recording for real with
 * zero other code changes.
 *
 * Consent: even when configured, NOTHING is initialized, sent or stored in the browser until the visitor
 * accepts analytics in the cookie banner (`lib/consent.ts`, `components/CookieConsent.tsx`). */
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
/** Google tag container (GA4 lives inside it, configured in the Google Analytics UI), e.g. "GTM-5HV8XQXK". */
const GOOGLE_TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID;

export const isAnalyticsConfigured = Boolean(POSTHOG_KEY || GOOGLE_TAG_ID);

const hasConsent = () => typeof window !== 'undefined' && getConsent() === 'granted';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/* ---------- Google Analytics (Google tag) ----------
 * Same rule as PostHog: the Google script is not even downloaded before "Kabul et". Page views on route
 * changes come from GA4's enhanced measurement ("page changes based on browser history"), so no manual
 * page_view here. Remarketing/personalised ads stay off (ad_personalization denied); ad storage is allowed
 * after consent only so Google Ads can count landing-page conversions. */
const GRANTED = { analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied' };
const DENIED = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };

let googleLoaded = false;
function ensureGoogle(): boolean {
  if (!GOOGLE_TAG_ID || !hasConsent()) return false;
  if (googleLoaded) {
    window.gtag?.('consent', 'update', GRANTED);
    return true;
  }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag must push the `arguments` object itself, not an array copy.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('consent', 'default', GRANTED);
  window.gtag('js', new Date());
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GOOGLE_TAG_ID)}`;
  document.head.appendChild(script);
  googleLoaded = true;
  return true;
}

function disableGoogle() {
  if (googleLoaded) window.gtag?.('consent', 'update', DENIED);
  try {
    const host = window.location.hostname;
    const root = host.split('.').slice(-2).join('.');
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0]?.trim();
      if (!name || !(name.startsWith('_ga') || name.startsWith('_gid') || name.startsWith('_gcl'))) continue;
      for (const domain of ['', `; domain=${host}`, `; domain=.${root}`]) {
        document.cookie = `${name}=; path=/; max-age=0${domain}`;
      }
    }
  } catch {
    // Cookies unavailable: nothing to clean.
  }
}

let initialized = false;
function ensureInitialized(): boolean {
  if (!POSTHOG_KEY || !hasConsent()) return false;
  if (initialized) {
    // Opted out earlier in this session and consenting again.
    if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
    return true;
  }
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    // App Router has no automatic route-change event (unlike Pages Router) —
    // PageviewTracker below sends pageviews manually instead.
    capture_pageview: false,
  });
  initialized = true;
  return true;
}

export function trackEvent(name: string, props?: Record<string, string | number | boolean | null>) {
  if (ensureGoogle()) window.gtag?.('event', name, props ?? {});
  if (!ensureInitialized()) return;
  posthog.capture(name, props);
}

export function identifyUser(id: string, props?: Record<string, string | number | boolean | null>) {
  if (!ensureInitialized()) return;
  posthog.identify(id, props ?? undefined);
}

export function resetAnalyticsIdentity() {
  if (!initialized) return;
  posthog.reset();
}

/** Called when the visitor declines (or withdraws) consent: stop capturing and remove PostHog's browser storage. */
export function disableAnalytics() {
  disableGoogle();
  if (initialized) {
    posthog.opt_out_capturing();
    posthog.reset();
  }
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('ph_') || key.startsWith('__ph')) window.localStorage.removeItem(key);
    }
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0]?.trim();
      if (name && (name.startsWith('ph_') || name.startsWith('__ph'))) {
        document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
      }
    }
  } catch {
    // Storage/cookies unavailable: nothing to clean.
  }
}

function PageviewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const sync = () => setGranted(hasConsent());
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  // Google: load once consent exists; its own history tracking handles later route changes.
  useEffect(() => {
    if (granted) ensureGoogle();
  }, [granted]);

  useEffect(() => {
    if (!POSTHOG_KEY || !granted || !ensureInitialized()) return;
    const query = searchParams.toString();
    posthog.capture('$pageview', { $current_url: query ? `${pathname}?${query}` : pathname });
  }, [pathname, searchParams, granted]);

  return null;
}

/** Mount once near the root of the tree (`layout.tsx`) — renders nothing,
 * just fires a pageview on every route change (once consent is granted). Wrapped in Suspense because
 * `useSearchParams()` requires it during static rendering. */
export function Analytics() {
  return (
    <Suspense fallback={null}>
      <PageviewTracker />
    </Suspense>
  );
}
