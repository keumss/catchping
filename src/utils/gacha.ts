import { PITY_THRESHOLD, RARITY_META, Rarity, Teenieping } from '../types/teenieping';

function pickWeighted(items: Teenieping[]): Teenieping {
  const totalWeight = items.reduce((sum, item) => sum + (item.weight > 0 ? item.weight : 1), 0);
  let r = Math.random() * totalWeight;
  for (const item of items) {
    r -= item.weight > 0 ? item.weight : 1;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

function chooseRarity(pityCount: number): { rarity: Rarity; wasPity: boolean } {
  if (pityCount >= PITY_THRESHOLD - 1) {
    // 10th pull guaranteed Royal (77%) or Legend (23%)
    return {
      rarity: Math.random() < 0.23 ? 'legend' : 'royal',
      wasPity: true,
    };
  }
  const r = Math.random() * 100;
  if (r < 3) return { rarity: 'legend', wasPity: false };
  if (r < 13) return { rarity: 'royal', wasPity: false };
  if (r < 35) return { rarity: 'rare', wasPity: false };
  return { rarity: 'common', wasPity: false };
}

export function rollOne(
  pool: Teenieping[],
  pityCount: number,
  collectedIds: Set<string>,
): { picked: Teenieping; isNew: boolean; shardBonus: number; nextPity: number; wasPity: boolean } {
  const { rarity: desired, wasPity } = chooseRarity(pityCount);

  let candidates = pool.filter((t) => t.rarity === desired);
  if (candidates.length === 0) {
    // Fallback gracefully in priority order
    candidates = pool.filter((t) => t.rarity === 'royal');
  }
  if (candidates.length === 0) {
    candidates = pool;
  }

  const picked = pickWeighted(candidates);
  const isNew = !collectedIds.has(picked.id);
  const shardBonus = isNew ? 0 : RARITY_META[picked.rarity].duplicateShards;
  const isHighTier = picked.rarity === 'royal' || picked.rarity === 'legend';
  const nextPity = isHighTier ? 0 : Math.min(PITY_THRESHOLD - 1, pityCount + 1);

  return { picked, isNew, shardBonus, nextPity, wasPity };
}

export function rollRainbowUncollected(
  allTeeniepings: Teenieping[],
  seasonPool: Teenieping[],
  collectedIds: Set<string>,
): { picked: Teenieping; isNew: boolean; shardBonus: number } {
  const uncollectedSeason = seasonPool.filter((t) => !collectedIds.has(t.id));
  const uncollectedAll = allTeeniepings.filter((t) => !collectedIds.has(t.id));

  let candidates = uncollectedSeason.length > 0 ? uncollectedSeason : uncollectedAll;
  if (candidates.length === 0) {
    // All 179 collected! Reward a Legend Teenieping
    candidates = allTeeniepings.filter((t) => t.rarity === 'legend');
  }
  if (candidates.length === 0) {
    candidates = allTeeniepings;
  }

  const picked = pickWeighted(candidates);
  const isNew = !collectedIds.has(picked.id);
  const shardBonus = isNew ? 0 : RARITY_META[picked.rarity].duplicateShards;
  return { picked, isNew, shardBonus };
}
