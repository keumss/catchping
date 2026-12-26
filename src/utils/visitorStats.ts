export interface VisitorStats {
  today: number | null;
  total: number | null;
}

const API_BASE = 'https://abacus.jasoncameron.dev';
const NAMESPACE = 'keumss-catchping';
const TOTAL_KEY = 'unique-users';
// Stored separately from game save (`catchping_save_v1`) so parent resets never double-count the device
const LS_DAY_KEY = 'catchping_visit_day_v1';
const LS_TOTAL_KEY = 'catchping_visit_total_v1';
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
 * Records today's visit (once per KST day) and cumulative unique user (once per device lifetime).
 * Uses a module-level singleton promise so React StrictMode double-effects never hit /hit twice.
 */
export function recordVisitOnce(): Promise<VisitorStats> {
  if (visitPromise) return visitPromise;

  visitPromise = (async () => {
    const kstToday = getKstTodayKey();
    const dayKey = `day-${kstToday}`;

    const dayRead = readStorageSafe(LS_DAY_KEY);
    const totalRead = readStorageSafe(LS_TOTAL_KEY);

    // If localStorage is blocked/unavailable, fall back to read-only /get to avoid inflating counts
    const canPersist = dayRead.ok && totalRead.ok;
    const needDayHit = canPersist && dayRead.value !== kstToday;
    const needTotalHit = canPersist && totalRead.value !== '1';

    const [todayVal, totalVal] = await Promise.all([
      fetchCounter(needDayHit ? 'hit' : 'get', dayKey),
      fetchCounter(needTotalHit ? 'hit' : 'get', TOTAL_KEY),
    ]);

    if (needDayHit && todayVal !== null) {
      writeStorageSafe(LS_DAY_KEY, kstToday);
    }
    if (needTotalHit && totalVal !== null) {
      writeStorageSafe(LS_TOTAL_KEY, '1');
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
