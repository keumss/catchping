import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { TEENIEPINGS } from '../data';
import { useGameStore } from '../store/useGameStore';
import {
  RARITY_META,
  Rarity,
  SEASON_TABS,
  SeasonNumber,
  getCollectorRank,
} from '../types/teenieping';
import { playTap } from '../utils/sound';

interface DexViewProps {
  onOpenDetail: (id: string) => void;
}

type OwnFilter = 'all' | 'owned' | 'missing';

export const DexView: React.FC<DexViewProps> = ({ onOpenDetail }) => {
  const { save, collectedCount, showToast } = useGameStore();
  const [seasonFilter, setSeasonFilter] = useState<0 | SeasonNumber>(0);
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [ownFilter, setOwnFilter] = useState<OwnFilter>('all');
  const [query, setQuery] = useState('');

  const totalCount = TEENIEPINGS.length;
  const pct = Math.min(100, Math.round((collectedCount / totalCount) * 100));
  const rank = getCollectorRank(collectedCount, totalCount);

  const filtered = useMemo(() => {
    const q = query.trim();
    return TEENIEPINGS.filter((t) => {
      if (seasonFilter !== 0 && t.season !== seasonFilter) return false;
      if (rarityFilter !== 'all' && t.rarity !== rarityFilter) return false;
      const owned = Boolean(save.collected[t.id]);
      if (ownFilter === 'owned' && !owned) return false;
      if (ownFilter === 'missing' && owned) return false;
      if (q) {
        // Only reveal matching uncollected name if user explicitly searches exact substring
        if (!owned && !t.seasonName.includes(q)) return false;
        if (owned && !t.name.includes(q) && !t.baseName.includes(q) && !t.symbol.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [seasonFilter, rarityFilter, ownFilter, query, save.collected]);

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      {/* Progress Banner */}
      <section className="jewel-card p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#8C5B7A]">수집가 칭호</div>
            <div className="font-display text-lg text-[#4A1D3D] flex items-center gap-1">
              <span>{rank.emoji}</span>
              <span>{rank.title}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-xl text-[#FF4E97] tabular-nums">
              {collectedCount} / {totalCount}
            </div>
            <div className="text-xs font-bold text-[#8C5B7A] tabular-nums">
              수집률 {pct}%
            </div>
          </div>
        </div>
        <div className="w-full h-3 rounded-full bg-[#F3E6EE] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #FF6CA8, #B388FF, #55D6F4)',
            }}
          />
        </div>
      </section>

      {/* Search Box */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#B682A4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="모은 티니핑 이름 검색 (예: 하츄핑)"
          className="w-full pl-9 pr-9 py-2.5 rounded-full bg-white/95 border border-[#FFCFE3] text-xs font-bold text-[#4A1D3D] placeholder:text-[#BA92AD] focus:outline-none focus:ring-2 focus:ring-[#FF84B8] shadow-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="검색어 지우기"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B682A4]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Season Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {SEASON_TABS.map((s) => {
          const active = seasonFilter === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playTap(save.soundEnabled);
                setSeasonFilter(s.id);
              }}
              className={`px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap transition active:scale-95 ${
                active
                  ? 'bg-[#FF4E97] text-white shadow-sm'
                  : 'bg-white/90 text-[#7B4B6B] border border-[#FFD1E6]'
              }`}
            >
              {s.short}
            </button>
          );
        })}
      </div>

      {/* Rarity & Ownership Filter Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'all', label: '전체등급' },
            { id: 'legend', label: '레전드' },
            { id: 'royal', label: '로열' },
            { id: 'rare', label: '레어' },
            { id: 'common', label: '일반' },
          ] as Array<{ id: 'all' | Rarity; label: string }>
        ).map((f) => {
          const active = rarityFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                playTap(save.soundEnabled);
                setRarityFilter(f.id);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap transition ${
                active
                  ? 'bg-[#9E74FF] text-white shadow-sm'
                  : 'bg-white/85 text-[#664160] border border-[#E5D4F7]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
        <span className="h-4 w-[1px] bg-[#E5CBE0] shrink-0 mx-0.5" />
        {(
          [
            { id: 'all', label: '모두' },
            { id: 'owned', label: '수집' },
            { id: 'missing', label: '미수집' },
          ] as Array<{ id: OwnFilter; label: string }>
        ).map((f) => {
          const active = ownFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                playTap(save.soundEnabled);
                setOwnFilter(f.id);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap transition ${
                active
                  ? 'bg-[#4A1D3D] text-white'
                  : 'bg-white/85 text-[#664160] border border-[#E5CBE0]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* 3-Column Teenieping Grid */}
      {filtered.length === 0 ? (
        <div className="jewel-card p-8 text-center space-y-2">
          <div className="text-3xl">🔍</div>
          <div className="text-sm font-extrabold text-[#4A1D3D]">조건에 맞는 티니핑이 없어요</div>
          <p className="text-xs font-bold text-[#8C5B7A]">필터를 바꾸거나 뽑기에서 새 친구를 만나보세요!</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {filtered.map((t) => {
            const rec = save.collected[t.id];
            const owned = Boolean(rec);
            const meta = RARITY_META[t.rarity];
            const isHolo = owned && (t.rarity === 'royal' || t.rarity === 'legend');

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (owned) {
                    playTap(save.soundEnabled);
                    onOpenDetail(t.id);
                  } else {
                    playTap(save.soundEnabled);
                    showToast(`✨ 아직 못 만난 친구예요! 「${t.seasonName}」 뽑기에서 찾아보세요!`);
                  }
                }}
                className={`relative rounded-2xl p-2 flex flex-col items-center justify-between text-center transition active:scale-95 ${
                  isHolo ? 'holo-card' : ''
                } ${
                  owned
                    ? 'border-[1.5px] shadow-[0_6px_14px_rgba(255,92,158,0.12)]'
                    : 'border border-dashed border-[#D3BFD8]'
                }`}
                style={{
                  backgroundColor: owned ? t.bgColor : '#EFE9F5',
                  borderColor: owned ? meta.borderColor : undefined,
                  minHeight: '128px',
                }}
              >
                <div className="w-full flex items-center justify-between gap-1 relative z-10">
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold leading-none ${
                      owned ? meta.badgeClass : 'bg-black/10 text-[#6B5A70]'
                    }`}
                  >
                    {owned ? `${t.season}기` : '?'}
                  </span>
                  {owned && rec && (
                    <span className="px-1.5 py-0.5 rounded-full text-xs font-extrabold leading-none bg-white/95 text-[#4A1D3D] shadow-sm tabular-nums">
                      ×{rec.count}
                    </span>
                  )}
                </div>

                <div className="w-16 h-16 flex items-center justify-center my-1 relative z-10">
                  <img
                    src={`${import.meta.env.BASE_URL}${t.image}`}
                    alt={owned ? t.name : '미수집 티니핑'}
                    loading="lazy"
                    className={`w-full h-full object-contain ${owned ? 'drop-shadow-sm' : 'silhouette-img'}`}
                  />
                </div>

                <div className="w-full relative z-10">
                  <div className={`text-xs font-extrabold truncate leading-tight ${owned ? 'text-[#4A1D3D]' : 'text-[#7A6682]'}`}>
                    {owned ? t.name : '???'}
                  </div>
                  {owned && rec ? (
                    <div className="text-xs leading-tight text-[#FF4E97] mt-0.5">
                      {'♥'.repeat(Math.min(5, rec.level))}
                    </div>
                  ) : (
                    <div className="text-xs leading-tight text-[#8F7B97] mt-0.5">
                      {t.season}기 친구
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
