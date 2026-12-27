export type Rarity = 'common' | 'rare' | 'royal' | 'legend';
export type SeasonNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type SnackId = 'cake' | 'cotton' | 'star' | 'macaron';
export type TabId = 'gacha' | 'dex' | 'play' | 'stamp' | 'settings';

export interface Teenieping {
  id: string;
  dexNo: number;
  name: string;
  baseName: string;
  subtitle: string;
  season: SeasonNumber;
  seasonName: string;
  seasonTitle: string;
  rarity: Rarity;
  weight: number;
  color: string;
  bgColor: string;
  image: string;
  symbol: string;
  emoji: string;
  prop: string;
  magic: string;
  personality: string;
  likes: string;
  dislikes: string;
  favSnack: SnackId;
  catchphrase: string;
  lines: string[];
  secretLines: string[];
}

export interface CollectedRecord {
  count: number;
  firstCaughtAt: string;
  affinity: number; // 0..99 progress within current level (100 triggers level up)
  level: number;    // 1..5
  lastLineIdx?: number;
}

export interface AttendanceState {
  lastClaimDate: string | null; // YYYY-MM-DD in local time
  streakDay: number;            // 0..7
  totalDays: number;
  claimedMilestones: number[];  // e.g. [10, 20]
}

export interface SaveData {
  version: number;
  hearts: number;
  shards: number;
  pity: number; // 0..9 (at 9 next pull is guaranteed royal/legend)
  totalPulls: number;
  snacks: Record<SnackId, number>;
  collected: Record<string, CollectedRecord>;
  attendance: AttendanceState;
  soundEnabled: boolean;
  ttsEnabled: boolean;
  quizBestStreak: number;
  heartGameBest: number;
  memoryWins: number;
  bakeryBestServed: number;
  whackGameBest: number;
}

export interface PullResult {
  teenieping: Teenieping;
  isNew: boolean;
  shardBonus: number;
  totalCount: number;
  wasPity: boolean;
}

export interface SnackInfo {
  id: SnackId;
  name: string;
  emoji: string;
  cost: number;
  desc: string;
}

export const SNACKS: SnackInfo[] = [
  { id: 'cake', name: '딸기케이크', emoji: '🍰', cost: 30, desc: '달콤한 생크림 딸기 케이크' },
  { id: 'cotton', name: '솜사탕', emoji: '☁️', cost: 30, desc: '구름처럼 폭신한 솜사탕' },
  { id: 'star', name: '별사탕', emoji: '⭐', cost: 30, desc: '밤하늘 반짝이는 별사탕' },
  { id: 'macaron', name: '마카롱', emoji: '🧁', cost: 30, desc: '알록달록 쫀득한 마카롱' },
];

export const RARITY_META: Record<
  Rarity,
  { label: string; shortLabel: string; chance: number; duplicateShards: number; badgeClass: string; borderColor: string }
> = {
  common: {
    label: '일반',
    shortLabel: '일반',
    chance: 65,
    duplicateShards: 10,
    badgeClass: 'bg-[#F0E4F5] text-[#5B355F] border border-[#DEC8E8]',
    borderColor: '#E5CBE8',
  },
  rare: {
    label: '레어',
    shortLabel: '레어',
    chance: 22,
    duplicateShards: 25,
    badgeClass: 'bg-gradient-to-r from-[#7C6CFF] to-[#5EA8FF] text-white shadow-sm',
    borderColor: '#9E93FF',
  },
  royal: {
    label: '로열',
    shortLabel: '로열',
    chance: 10,
    duplicateShards: 60,
    badgeClass: 'bg-gradient-to-r from-[#C084FC] to-[#F472B6] text-white shadow-sm',
    borderColor: '#D67DF8',
  },
  legend: {
    label: '레전드·스페셜',
    shortLabel: '레전드',
    chance: 3,
    duplicateShards: 150,
    badgeClass: 'bg-gradient-to-r from-[#FF7EB3] via-[#FFD166] to-[#7CCBFF] text-[#3E1B42] shadow-sm',
    borderColor: '#F7B733',
  },
};

export const SEASON_TABS: Array<{ id: 0 | SeasonNumber; label: string; short: string }> = [
  { id: 0, label: '전 시즌', short: '전체' },
  { id: 1, label: '1기 감정', short: '1기' },
  { id: 2, label: '2기 보석', short: '2기' },
  { id: 3, label: '3기 열쇠', short: '3기' },
  { id: 4, label: '4기 디저트', short: '4기' },
  { id: 5, label: '5기 슈팅스타', short: '5기' },
  { id: 6, label: '6기 프린세스', short: '6기' },
  { id: 7, label: '7기 쥬얼스타', short: '7기' },
];

export const AFFINITY_TITLES: Record<number, string> = {
  1: '첫 만남 친구',
  2: '말랑 단짝',
  3: '반짝이 단짝',
  4: '하트 소울메이트',
  5: '전설의 베프 👑',
};

export function getCollectorRank(collectedCount: number, totalCount: number): { title: string; nextAt: number; emoji: string } {
  if (collectedCount >= totalCount) return { title: '이모션 왕국 프린세스', nextAt: totalCount, emoji: '👑' };
  if (collectedCount >= 120) return { title: '전설의 레전드 캐처', nextAt: totalCount, emoji: '🌟' };
  if (collectedCount >= 80) return { title: '빛나는 로열 캐처', nextAt: 120, emoji: '💎' };
  if (collectedCount >= 40) return { title: '반짝이 요정 친구', nextAt: 80, emoji: '💖' };
  if (collectedCount >= 15) return { title: '용감한 하트 캐처', nextAt: 40, emoji: '🎀' };
  return { title: '초보 티니핑 캐처', nextAt: 15, emoji: '🌸' };
}

export const GACHA_COST_1 = 100;
export const GACHA_COST_5 = 450;
export const SHARD_EXCHANGE_COST = 150;
export const PITY_THRESHOLD = 10;
