export interface VisitorStats {
  today: number | null;
  total: number | null;
}

const API_BASE = 'https://abacus.jasoncameron.dev';
const NAMESPACE = 'keumss-catchping-v2';
const TOTAL_KEY = 'total-visits';
// Stored separately from game save (`catchping_save_v1`) so parent resets never double-count the device
const LS_DAY_KEY = 'catchping_visit_day_v2';
const REQUEST_TIMEOUT_MS = 5000;

let visitPromise: Promise<VisitorStats> | null = null;

export function getKstTodayKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function fetchCounter(mode: 'hit' | 'get', key: string): Promise<number | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/${mode}/${NAMESPACE}/${key}`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (res.status === 404 && mode === 'get') {
      return 0;
    }
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as { value?: unknown };
    return typeof data.value === 'number' && Number.isFinite(data.value) ? data.value : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function readStorageSafe(key: string): { ok: true; value: string | null } | { ok: false } {
  try {
    return { ok: true, value: window.localStorage.getItem(key) };
  } catch {
    return { ok: false };
  }
}

function writeStorageSafe(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Records today's visit (once per KST day) and adds +1 to the cumulative daily-visitor total.
 * Uses a module-level singleton promise so React StrictMode double-effects never hit /hit twice.
 */
export function recordVisitOnce(): Promise<VisitorStats> {
  if (visitPromise) return visitPromise;

  visitPromise = (async () => {
    const kstToday = getKstTodayKey();
    const dayKey = `day-${kstToday}`;

    const dayRead = readStorageSafe(LS_DAY_KEY);
    // Avoid inflating production counters from local dev/preview sessions
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    // If localStorage is blocked/unavailable, fall back to read-only /get to avoid inflating counts
    const canPersist = dayRead.ok;
    const needDailyHit = !isLocalHost && canPersist && dayRead.value !== kstToday;
    const mode: 'hit' | 'get' = needDailyHit ? 'hit' : 'get';

    const [todayVal, totalVal] = await Promise.all([
      fetchCounter(mode, dayKey),
      fetchCounter(mode, TOTAL_KEY),
    ]);

    if (needDailyHit && (todayVal !== null || totalVal !== null)) {
      writeStorageSafe(LS_DAY_KEY, kstToday);
    }

    return { today: todayVal, total: totalVal };
  })();

  return visitPromise;
}

/**
 * Ensures the current device visit is recorded first, then reads fresh read-only stats.
 */
export async function fetchVisitorStats(): Promise<VisitorStats> {
  const recorded = await recordVisitOnce();
  const kstToday = getKstTodayKey();
  const [freshToday, freshTotal] = await Promise.all([
    fetchCounter('get', `day-${kstToday}`),
    fetchCounter('get', TOTAL_KEY),
  ]);
  return {
    today: freshToday ?? recorded.today,
    total: freshTotal ?? recorded.total,
  };
}
