import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { TEENIEPINGS, getTeeniepingById } from '../data';
import {
  GACHA_COST_1,
  GACHA_COST_5,
  PullResult,
  SHARD_EXCHANGE_COST,
  SaveData,
  SeasonNumber,
  SnackId,
  SNACKS,
} from '../types/teenieping';
import { rollOne, rollRainbowUncollected } from '../utils/gacha';
import {
  playLevelUp,
  playPet,
  playSnack,
  playStamp,
  playTap,
} from '../utils/sound';
import {
  createInitialSave,
  exportBackupCode,
  getTodayKey,
  importBackupCode,
  loadSave,
  persistSave,
} from '../utils/storage';

export interface AttendanceReward {
  day: number;
  hearts: number;
  shards?: number;
  snacks?: Partial<Record<SnackId, number>>;
  label: string;
  emoji: string;
}

export interface AttendanceMilestone {
  days: number;
  hearts?: number;
  shards?: number;
  snacks?: Partial<Record<SnackId, number>>;
  label: string;
  subLabel: string;
  emoji: string;
}

export const ATTENDANCE_REWARDS: AttendanceReward[] = [
  { day: 1, hearts: 100, label: '하트 100', emoji: '💗' },
  { day: 2, hearts: 120, snacks: { cake: 1 }, label: '하트 120 + 케이크', emoji: '🍰' },
  { day: 3, hearts: 150, label: '하트 150', emoji: '💖' },
  { day: 4, hearts: 150, snacks: { cotton: 1, star: 1 }, label: '하트 150 + 간식 2', emoji: '☁️' },
  { day: 5, hearts: 200, label: '하트 200', emoji: '💝' },
  { day: 6, hearts: 220, snacks: { macaron: 2 }, label: '하트 220 + 마카롱 2', emoji: '🧁' },
  {
    day: 7,
    hearts: 400,
    shards: 50,
    snacks: { cake: 2, cotton: 2, star: 2, macaron: 2 },
    label: '하트 400 + ⭐50 + 간식 세트!',
    emoji: '👑',
  },
];

export const ATTENDANCE_MILESTONES: AttendanceMilestone[] = [
  {
    days: 10,
    shards: 150,
    label: '⭐ 별조각 150',
    subLabel: '미보유 확정 캡슐 1회!',
    emoji: '🌈',
  },
  {
    days: 20,
    hearts: 500,
    snacks: { cake: 2, cotton: 2, star: 2, macaron: 2 },
    label: '❤️ 하트 500 + 간식 4종 세트',
    subLabel: '5회 뽑기 + 간식 듬뿍!',
    emoji: '🎁',
  },
  {
    days: 30,
    hearts: 500,
    shards: 150,
    label: '⭐ 별조각 150 + ❤️ 하트 500',
    subLabel: '한 달 개근 대박 선물!',
    emoji: '🎉',
  },
  {
    days: 50,
    shards: 300,
    label: '⭐ 별조각 300',
    subLabel: '확정 캡슐 2회분!',
    emoji: '💎',
  },
  {
    days: 100,
    hearts: 1500,
    shards: 300,
    label: '👑 ❤️ 하트 1,500 + ⭐ 별조각 300',
    subLabel: '전설의 100일 프린세스!',
    emoji: '🏆',
  },
];

interface GameContextValue {
  save: SaveData;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  hasUnclaimedStamp: boolean;
  collectedCount: number;
  pullGacha: (count: 1 | 5, season: 0 | SeasonNumber) => { ok: true; results: PullResult[] } | { ok: false; error: string };
  pullRainbowCapsule: (season: 0 | SeasonNumber) => { ok: true; results: PullResult[] } | { ok: false; error: string };
  petTeenieping: (id: string) => { line: string; leveledUp: boolean; level: number } | null;
  feedSnack: (id: string, snackId: SnackId) => { ok: boolean; isFavorite: boolean; gain: number; leveledUp: boolean; level: number; msg: string };
  buySnack: (snackId: SnackId) => boolean;
  claimAttendance: () => AttendanceReward | null;
  claimAttendanceMilestone: (days: number) => AttendanceMilestone | null;
  addMiniGameReward: (
    hearts: number,
    bonusSnacks?: Partial<Record<SnackId, number>>,
    statsUpdate?: { heartScore?: number; quizStreak?: number; memoryWin?: boolean; bakeryServed?: number; whackScore?: number },
  ) => void;
  toggleSound: () => void;
  toggleTts: () => void;
  getBackupCode: () => string;
  restoreBackup: (code: string) => { ok: true } | { ok: false; error: string };
  resetAllData: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    persistSave(save);
  }, [save]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  const hasUnclaimedStamp = useMemo(() => {
    const dailyReady = save.attendance.lastClaimDate !== getTodayKey();
    const milestoneReady = ATTENDANCE_MILESTONES.some(
      (m) => save.attendance.totalDays >= m.days && !save.attendance.claimedMilestones.includes(m.days),
    );
    return dailyReady || milestoneReady;
  }, [save.attendance.lastClaimDate, save.attendance.totalDays, save.attendance.claimedMilestones]);

  const collectedCount = useMemo(() => {
    return Object.keys(save.collected).filter((id) => Boolean(getTeeniepingById(id))).length;
  }, [save.collected]);

  const pullGacha = useCallback(
    (count: 1 | 5, season: 0 | SeasonNumber) => {
      const cost = count === 1 ? GACHA_COST_1 : GACHA_COST_5;
      if (save.hearts < cost) {
        const msg = `하트가 ${cost - save.hearts}개 부족해요! 놀이나 출석으로 모아봐요 💗`;
        showToast(msg);
        return { ok: false as const, error: msg };
      }
      const pool = season === 0 ? TEENIEPINGS : TEENIEPINGS.filter((t) => t.season === season);
      const today = getTodayKey();

      let nextPity = save.pity;
      let nextShards = save.shards;
      const nextCollected = { ...save.collected };
      const collectedIds = new Set(Object.keys(nextCollected));
      const results: PullResult[] = [];

      for (let i = 0; i < count; i++) {
        const outcome = rollOne(pool, nextPity, collectedIds);
        nextPity = outcome.nextPity;
        nextShards += outcome.shardBonus;
        const tid = outcome.picked.id;

        if (outcome.isNew) {
          nextCollected[tid] = {
            count: 1,
            firstCaughtAt: today,
            affinity: 10,
            level: 1,
            lastLineIdx: 0,
          };
          collectedIds.add(tid);
        } else {
          const prev = nextCollected[tid];
          nextCollected[tid] = {
            ...prev,
            count: prev.count + 1,
          };
        }

        results.push({
          teenieping: outcome.picked,
          isNew: outcome.isNew,
          shardBonus: outcome.shardBonus,
          totalCount: nextCollected[tid].count,
          wasPity: outcome.wasPity,
        });
      }

      setSave((prev) => ({
        ...prev,
        hearts: Math.max(0, prev.hearts - cost),
        shards: nextShards,
        pity: nextPity,
        totalPulls: prev.totalPulls + count,
        collected: nextCollected,
      }));

      return { ok: true as const, results };
    },
    [save, showToast],
  );

  const pullRainbowCapsule = useCallback(
    (season: 0 | SeasonNumber) => {
      if (save.shards < SHARD_EXCHANGE_COST) {
        const msg = `별조각이 ${SHARD_EXCHANGE_COST - save.shards}개 더 필요해요! 중복 티니핑을 만나면 쌓여요 ⭐`;
        showToast(msg);
        return { ok: false as const, error: msg };
      }

      const seasonPool = season === 0 ? TEENIEPINGS : TEENIEPINGS.filter((t) => t.season === season);
      const collectedIds = new Set(Object.keys(save.collected));
      const outcome = rollRainbowUncollected(TEENIEPINGS, seasonPool, collectedIds);
      const today = getTodayKey();
      const tid = outcome.picked.id;

      const nextCollected = { ...save.collected };
      if (outcome.isNew) {
        nextCollected[tid] = {
          count: 1,
          firstCaughtAt: today,
          affinity: 15,
          level: 1,
          lastLineIdx: 0,
        };
      } else {
        const prev = nextCollected[tid];
        nextCollected[tid] = { ...prev, count: prev.count + 1 };
      }

      const result: PullResult = {
        teenieping: outcome.picked,
        isNew: outcome.isNew,
        shardBonus: outcome.shardBonus,
        totalCount: nextCollected[tid].count,
        wasPity: false,
      };

      setSave((prev) => ({
        ...prev,
        shards: Math.max(0, prev.shards - SHARD_EXCHANGE_COST + outcome.shardBonus),
        totalPulls: prev.totalPulls + 1,
        collected: nextCollected,
      }));

      return { ok: true as const, results: [result] };
    },
    [save, showToast],
  );

  const petTeenieping = useCallback(
    (id: string) => {
      const ch = getTeeniepingById(id);
      const rec = save.collected[id];
      if (!ch || !rec) return null;

      const nextLineIdx = ((rec.lastLineIdx ?? 0) + 1) % ch.lines.length;
      let affinity = rec.affinity + 6;
      let level = rec.level;
      let leveledUp = false;
      if (affinity >= 100 && level < 5) {
        affinity = affinity - 100;
        level += 1;
        leveledUp = true;
      } else if (level >= 5) {
        affinity = 100;
      }

      setSave((prev) => ({
        ...prev,
        collected: {
          ...prev.collected,
          [id]: {
            ...prev.collected[id],
            affinity,
            level,
            lastLineIdx: nextLineIdx,
          },
        },
      }));

      if (leveledUp) {
        playLevelUp(save.soundEnabled);
        showToast(`🎉 친밀도 Lv.${level} 달성! 비밀 대사가 열렸어요!`);
      } else {
        playPet(save.soundEnabled);
      }

      return { line: ch.lines[nextLineIdx], leveledUp, level };
    },
    [save.collected, save.soundEnabled, showToast],
  );

  const buySnack = useCallback(
    (snackId: SnackId) => {
      const info = SNACKS.find((s) => s.id === snackId);
      if (!info) return false;
      if (save.hearts < info.cost) {
        showToast(`하트가 부족해요! (간식 1개 = ❤️ ${info.cost})`);
        return false;
      }
      playTap(save.soundEnabled);
      setSave((prev) => ({
        ...prev,
        hearts: prev.hearts - info.cost,
        snacks: {
          ...prev.snacks,
          [snackId]: prev.snacks[snackId] + 1,
        },
      }));
      showToast(`${info.emoji} ${info.name} 1개를 준비했어요!`);
      return true;
    },
    [save.hearts, save.soundEnabled, showToast],
  );

  const feedSnack = useCallback(
    (id: string, snackId: SnackId) => {
      const ch = getTeeniepingById(id);
      const rec = save.collected[id];
      const info = SNACKS.find((s) => s.id === snackId);
      if (!ch || !rec || !info) {
        return { ok: false, isFavorite: false, gain: 0, leveledUp: false, level: 1, msg: '' };
      }

      if (save.snacks[snackId] <= 0) {
        if (save.hearts >= info.cost) {
          // Allow seamless purchase + feed when kid taps empty snack slot
          const isFav = ch.favSnack === snackId;
          const gain = isFav ? 35 : 20;
          let affinity = rec.affinity + gain;
          let level = rec.level;
          let leveledUp = false;
          if (affinity >= 100 && level < 5) {
            affinity -= 100;
            level += 1;
            leveledUp = true;
          } else if (level >= 5) {
            affinity = 100;
          }
          setSave((prev) => ({
            ...prev,
            hearts: prev.hearts - info.cost,
            collected: {
              ...prev.collected,
              [id]: { ...prev.collected[id], affinity, level },
            },
          }));
          if (leveledUp) playLevelUp(save.soundEnabled);
          else playSnack(save.soundEnabled, isFav);
          const msg = leveledUp
            ? `🎉 Lv.${level} 달성! (${info.name} 구매 후 냠냠!)`
            : isFav
              ? `⭐ 제일 좋아하는 ${info.name}! 친밀도 +${gain}`
              : `${info.emoji} 냠냠 맛있어! 친밀도 +${gain}`;
          showToast(msg);
          return { ok: true, isFavorite: isFav, gain, leveledUp, level, msg };
        }
        const msg = `${info.name}이 다 떨어졌어요! 출석이나 놀이로 모아봐요 🍰`;
        showToast(msg);
        return { ok: false, isFavorite: false, gain: 0, leveledUp: false, level: rec.level, msg };
      }

      const isFav = ch.favSnack === snackId;
      const gain = isFav ? 35 : 20;
      let affinity = rec.affinity + gain;
      let level = rec.level;
      let leveledUp = false;
      if (affinity >= 100 && level < 5) {
        affinity -= 100;
        level += 1;
        leveledUp = true;
      } else if (level >= 5) {
        affinity = 100;
      }

      setSave((prev) => ({
        ...prev,
        snacks: {
          ...prev.snacks,
          [snackId]: Math.max(0, prev.snacks[snackId] - 1),
        },
        collected: {
          ...prev.collected,
          [id]: {
            ...prev.collected[id],
            affinity,
            level,
          },
        },
      }));

      if (leveledUp) {
        playLevelUp(save.soundEnabled);
      } else {
        playSnack(save.soundEnabled, isFav);
      }

      const msg = leveledUp
        ? `🎉 친밀도 Lv.${level} 레벨업! 새 비밀 대사 해금!`
        : isFav
          ? `⭐ 제일 좋아하는 ${info.name}! 친밀도 +${gain}!`
          : `${info.emoji} 맛있게 냠냠! 친밀도 +${gain}!`;
      showToast(msg);
      return { ok: true, isFavorite: isFav, gain, leveledUp, level, msg };
    },
    [save.collected, save.hearts, save.snacks, save.soundEnabled, showToast],
  );

  const claimAttendance = useCallback(() => {
    const today = getTodayKey();
    if (save.attendance.lastClaimDate === today) {
      showToast('오늘 출석 도장은 이미 받았어요! 내일 또 만나요 💖');
      return null;
    }
    const nextStreak = save.attendance.streakDay >= 7 ? 1 : save.attendance.streakDay + 1;
    const reward = ATTENDANCE_REWARDS[nextStreak - 1];

    setSave((prev) => {
      const nextSnacks = { ...prev.snacks };
      if (reward.snacks) {
        (Object.entries(reward.snacks) as Array<[SnackId, number]>).forEach(([k, v]) => {
          nextSnacks[k] += v;
        });
      }
      return {
        ...prev,
        hearts: prev.hearts + reward.hearts,
        shards: prev.shards + (reward.shards ?? 0),
        snacks: nextSnacks,
        attendance: {
          ...prev.attendance,
          lastClaimDate: today,
          streakDay: nextStreak,
          totalDays: prev.attendance.totalDays + 1,
        },
      };
    });

    playStamp(save.soundEnabled);
    showToast(`📅 ${nextStreak}일차 출석 완료! ${reward.label} 받았어요!`);
    return reward;
  }, [save.attendance, save.soundEnabled, showToast]);

  const claimAttendanceMilestone = useCallback(
    (days: number) => {
      const milestone = ATTENDANCE_MILESTONES.find((m) => m.days === days);
      if (!milestone) return null;
      if (save.attendance.totalDays < days) {
        showToast(`누적 출석 ${days - save.attendance.totalDays}일 더 모으면 받을 수 있어요!`);
        return null;
      }
      if (save.attendance.claimedMilestones.includes(days)) {
        showToast('이미 받은 누적 출석 선물이에요! 💖');
        return null;
      }

      setSave((prev) => {
        const nextSnacks = { ...prev.snacks };
        if (milestone.snacks) {
          (Object.entries(milestone.snacks) as Array<[SnackId, number]>).forEach(([k, v]) => {
            nextSnacks[k] += v;
          });
        }
        return {
          ...prev,
          hearts: prev.hearts + (milestone.hearts ?? 0),
          shards: prev.shards + (milestone.shards ?? 0),
          snacks: nextSnacks,
          attendance: {
            ...prev.attendance,
            claimedMilestones: [...prev.attendance.claimedMilestones, days],
          },
        };
      });

      playLevelUp(save.soundEnabled);
      showToast(`🏆 누적 ${days}일 특별 선물! ${milestone.label} 받았어요!`);
      return milestone;
    },
    [save.attendance, save.soundEnabled, showToast],
  );

  const addMiniGameReward = useCallback(
    (
      hearts: number,
      bonusSnacks?: Partial<Record<SnackId, number>>,
      statsUpdate?: {
        heartScore?: number;
        quizStreak?: number;
        memoryWin?: boolean;
        bakeryServed?: number;
        whackScore?: number;
      },
    ) => {
      setSave((prev) => {
        const nextSnacks = { ...prev.snacks };
        if (bonusSnacks) {
          (Object.entries(bonusSnacks) as Array<[SnackId, number]>).forEach(([k, v]) => {
            nextSnacks[k] += v;
          });
        }
        return {
          ...prev,
          hearts: prev.hearts + Math.max(0, Math.floor(hearts)),
          snacks: nextSnacks,
          heartGameBest:
            statsUpdate?.heartScore !== undefined
              ? Math.max(prev.heartGameBest, statsUpdate.heartScore)
              : prev.heartGameBest,
          quizBestStreak:
            statsUpdate?.quizStreak !== undefined
              ? Math.max(prev.quizBestStreak, statsUpdate.quizStreak)
              : prev.quizBestStreak,
          memoryWins: statsUpdate?.memoryWin ? prev.memoryWins + 1 : prev.memoryWins,
          bakeryBestServed:
            statsUpdate?.bakeryServed !== undefined
              ? Math.max(prev.bakeryBestServed, statsUpdate.bakeryServed)
              : prev.bakeryBestServed,
          whackGameBest:
            statsUpdate?.whackScore !== undefined
              ? Math.max(prev.whackGameBest, statsUpdate.whackScore)
              : prev.whackGameBest,
        };
      });
    },
    [],
  );

  const toggleSound = useCallback(() => {
    setSave((prev) => {
      const next = !prev.soundEnabled;
      if (next) playTap(true);
      showToast(next ? '🔊 효과음이 켜졌어요!' : '🔇 효과음이 꺼졌어요');
      return { ...prev, soundEnabled: next };
    });
  }, [showToast]);

  const toggleTts = useCallback(() => {
    setSave((prev) => {
      const next = !prev.ttsEnabled;
      showToast(next ? '🗣️ 읽어주기(음성)가 켜졌어요!' : '🤫 읽어주기(음성)가 꺼졌어요');
      return { ...prev, ttsEnabled: next };
    });
  }, [showToast]);

  const getBackupCode = useCallback(() => exportBackupCode(save), [save]);

  const restoreBackup = useCallback(
    (code: string) => {
      const res = importBackupCode(code);
      if (!res.ok) return res;
      setSave(res.data);
      playStamp(res.data.soundEnabled);
      showToast('✨ 데이터를 안전하게 불러왔어요!');
      return { ok: true as const };
    },
    [showToast],
  );

  const resetAllData = useCallback(() => {
    const fresh = createInitialSave();
    setSave(fresh);
    persistSave(fresh);
    showToast('🔄 처음부터 다시 시작해요! 환영 선물 하트 500개 지급!');
  }, [showToast]);

  const value: GameContextValue = {
    save,
    toastMessage,
    showToast,
    hasUnclaimedStamp,
    collectedCount,
    pullGacha,
    pullRainbowCapsule,
    petTeenieping,
    feedSnack,
    buySnack,
    claimAttendance,
    claimAttendanceMilestone,
    addMiniGameReward,
    toggleSound,
    toggleTts,
    getBackupCode,
    restoreBackup,
    resetAllData,
  };

  return React.createElement(GameContext.Provider, { value }, children);
};

export function useGameStore() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGameStore must be used inside GameProvider');
  return ctx;
}
