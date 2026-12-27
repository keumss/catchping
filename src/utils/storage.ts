import { SaveData } from '../types/teenieping';

export const STORAGE_KEY = 'catchping_save_v1';
const BACKUP_PREFIX = 'CATCHPING1:';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialSave(): SaveData {
  return {
    version: 1,
    hearts: 500, // 첫 접속 환영 선물!
    shards: 0,
    pity: 0,
    totalPulls: 0,
    snacks: {
      cake: 3,
      cotton: 3,
      star: 3,
      macaron: 3,
    },
    collected: {},
    attendance: {
      lastClaimDate: null,
      streakDay: 0,
      totalDays: 0,
      claimedMilestones: [],
    },
    soundEnabled: true,
    ttsEnabled: true,
    quizBestStreak: 0,
    heartGameBest: 0,
    memoryWins: 0,
    bakeryBestServed: 0,
    whackGameBest: 0,
  };
}

function normalizeSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const base = createInitialSave();

  const num = (v: unknown, fallback: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fallback;

  const snacksRaw = (obj.snacks && typeof obj.snacks === 'object' ? obj.snacks : {}) as Record<string, unknown>;
  const attRaw = (obj.attendance && typeof obj.attendance === 'object' ? obj.attendance : {}) as Record<string, unknown>;
  const colRaw = (obj.collected && typeof obj.collected === 'object' ? obj.collected : {}) as Record<string, unknown>;

  const collected: SaveData['collected'] = {};
  for (const [id, val] of Object.entries(colRaw)) {
    if (val && typeof val === 'object') {
      const rec = val as Record<string, unknown>;
      collected[id] = {
        count: Math.max(1, num(rec.count, 1, 1)),
        firstCaughtAt: typeof rec.firstCaughtAt === 'string' ? rec.firstCaughtAt : getTodayKey(),
        affinity: Math.min(99, num(rec.affinity, 0, 0)),
        level: Math.min(5, Math.max(1, num(rec.level, 1, 1))),
        lastLineIdx: typeof rec.lastLineIdx === 'number' ? rec.lastLineIdx : 0,
      };
    }
  }

  const claimedMilestones = Array.isArray(attRaw.claimedMilestones)
    ? Array.from(
        new Set(
          attRaw.claimedMilestones.filter(
            (n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0,
          ),
        ),
      )
    : [];

  return {
    version: 1,
    hearts: num(obj.hearts, base.hearts),
    shards: num(obj.shards, base.shards),
    pity: Math.min(9, num(obj.pity, base.pity)),
    totalPulls: num(obj.totalPulls, base.totalPulls),
    snacks: {
      cake: num(snacksRaw.cake, 3),
      cotton: num(snacksRaw.cotton, 3),
      star: num(snacksRaw.star, 3),
      macaron: num(snacksRaw.macaron, 3),
    },
    collected,
    attendance: {
      lastClaimDate: typeof attRaw.lastClaimDate === 'string' ? attRaw.lastClaimDate : null,
      streakDay: Math.min(7, num(attRaw.streakDay, 0)),
      totalDays: num(attRaw.totalDays, 0),
      claimedMilestones,
    },
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    ttsEnabled: typeof obj.ttsEnabled === 'boolean' ? obj.ttsEnabled : true,
    quizBestStreak: num(obj.quizBestStreak, 0),
    heartGameBest: num(obj.heartGameBest, 0),
    memoryWins: num(obj.memoryWins, 0),
    bakeryBestServed: num(obj.bakeryBestServed, 0),
    whackGameBest: num(obj.whackGameBest, 0),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw);
    return normalizeSave(parsed) ?? createInitialSave();
  } catch {
    return createInitialSave();
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or privacy mode fallback
  }
}

export function exportBackupCode(data: SaveData): string {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return BACKUP_PREFIX + btoa(binary);
}

export function importBackupCode(code: string): { ok: true; data: SaveData } | { ok: false; error: string } {
  const trimmed = code.trim();
  if (!trimmed.startsWith(BACKUP_PREFIX)) {
    return { ok: false, error: '올바른 백업 코드가 아니에요. CATCHPING1: 로 시작해야 해요!' };
  }
  try {
    const b64 = trimmed.slice(BACKUP_PREFIX.length).replace(/\s+/g, '');
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    const normalized = normalizeSave(parsed);
    if (!normalized) {
      return { ok: false, error: '백업 데이터 형식이 손상되었어요.' };
    }
    return { ok: true, data: normalized };
  } catch {
    return { ok: false, error: '백업 코드를 읽을 수 없어요. 전체를 정확히 복사했는지 확인해 주세요!' };
  }
}
