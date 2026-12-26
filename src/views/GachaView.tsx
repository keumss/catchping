import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { HelpCircle, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import {
  GACHA_COST_1,
  GACHA_COST_5,
  PITY_THRESHOLD,
  PullResult,
  SEASON_TABS,
  SHARD_EXCHANGE_COST,
  SeasonNumber,
} from '../types/teenieping';
import { playCatch, playShake, playTap, playVoiceSequence, primeVoicePlayer } from '../utils/sound';
import { OddsModal } from '../components/OddsModal';
import { PullResultModal } from '../components/PullResultModal';

interface GachaViewProps {
  onOpenDetail: (id: string) => void;
}

export const GachaView: React.FC<GachaViewProps> = ({ onOpenDetail }) => {
  const { save, pullGacha, pullRainbowCapsule } = useGameStore();
  const [selectedSeason, setSelectedSeason] = useState<0 | SeasonNumber>(0);
  const [shaking, setShaking] = useState(false);
  const [oddsOpen, setOddsOpen] = useState(false);
  const [results, setResults] = useState<PullResult[] | null>(null);

  const pityRemain = Math.max(1, PITY_THRESHOLD - save.pity);
  const pityPct = Math.min(100, (save.pity / PITY_THRESHOLD) * 100);
  const shardPct = Math.min(100, (save.shards / SHARD_EXCHANGE_COST) * 100);
  const currentSeasonLabel = SEASON_TABS.find((s) => s.id === selectedSeason)?.label ?? '전 시즌';

  const celebrate = (items: PullResult[]) => {
    const rank = { common: 0, rare: 1, royal: 2, legend: 3 };
    const top = items.reduce((b, c) => (rank[c.teenieping.rarity] > rank[b.teenieping.rarity] ? c : b), items[0]);
    playCatch(top.teenieping.rarity, save.soundEnabled);

    if (top.teenieping.rarity === 'legend' || top.teenieping.rarity === 'royal') {
      confetti({
        particleCount: top.teenieping.rarity === 'legend' ? 90 : 55,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF', '#FFFFFF'],
      });
    } else {
      confetti({
        particleCount: 28,
        spread: 50,
        origin: { y: 0.58 },
        colors: ['#FF9EC8', '#FFE4F1', '#D9C7FF'],
      });
    }

    const voiceEnabled = save.ttsEnabled && save.soundEnabled;
    if (items.length === 1) {
      const uiClip =
        top.teenieping.rarity === 'legend'
          ? 'audio/ui/catch_legend.mp3'
          : top.teenieping.rarity === 'royal'
            ? 'audio/ui/catch_royal.mp3'
            : 'audio/ui/catch_single.mp3';
      playVoiceSequence(
        [uiClip, `audio/chars/${top.teenieping.id}.mp3`],
        voiceEnabled,
        `짜잔! ${top.teenieping.name}을 캐치했어요! ${top.teenieping.catchphrase}`,
      );
    } else {
      const newCount = items.filter((i) => i.isNew).length;
      playVoiceSequence(
        ['audio/ui/catch_multi.mp3', `audio/chars/${top.teenieping.id}.mp3`],
        voiceEnabled,
        newCount > 0
          ? `와! 새 친구 ${newCount}명을 포함해 티니핑 다섯 명을 만났어요! ${top.teenieping.name} 등장!`
          : `티니핑 다섯 명을 만났어요! ${top.teenieping.name} 등장!`,
      );
    }
  };

  const handlePull = (count: 1 | 5) => {
    if (shaking) return;
    primeVoicePlayer();
    const cost = count === 1 ? GACHA_COST_1 : GACHA_COST_5;
    if (save.hearts < cost) {
      pullGacha(count, selectedSeason); // triggers helpful toast
      return;
    }
    setShaking(true);
    playShake(save.soundEnabled);
    window.setTimeout(() => {
      setShaking(false);
      const outcome = pullGacha(count, selectedSeason);
      if (outcome.ok) {
        setResults(outcome.results);
        celebrate(outcome.results);
      }
    }, 700);
  };

  const handleRainbow = () => {
    if (shaking) return;
    primeVoicePlayer();
    if (save.shards < SHARD_EXCHANGE_COST) {
      pullRainbowCapsule(selectedSeason);
      return;
    }
    setShaking(true);
    playShake(save.soundEnabled);
    window.setTimeout(() => {
      setShaking(false);
      const outcome = pullRainbowCapsule(selectedSeason);
      if (outcome.ok) {
        setResults(outcome.results);
        celebrate(outcome.results);
      }
    }, 700);
  };

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      {/* Season Selector Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {SEASON_TABS.map((s) => {
          const active = selectedSeason === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playTap(save.soundEnabled);
                setSelectedSeason(s.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition active:scale-95 ${
                active
                  ? 'bg-[#FF4E97] text-white shadow-[0_4px_12px_rgba(255,78,151,0.3)] border border-[#FF9AC4]'
                  : 'bg-white/90 text-[#7B4B6B] border border-[#FFD1E6]'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Hero Heart-Wing Pedestal */}
      <section className="gacha-pedestal relative p-5 flex flex-col items-center justify-center overflow-hidden min-h-[268px]">
        {/* Decorative slow-spinning magic ring */}
        <div
          aria-hidden="true"
          className="w-56 h-56 rounded-full border-2 border-dashed border-[#FF9EC8]/55 absolute anim-spin-slow pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="w-44 h-44 rounded-full absolute pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(255,140,196,0.44) 0%, rgba(179,136,255,0.2) 55%, transparent 74%)',
          }}
        />

        <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/95 text-[#FF4E97] border border-[#FFC2DC] shadow-sm text-xs font-extrabold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>하트윙 팩트 · {currentSeasonLabel}</span>
        </div>

        {/* Interactive Magic Capsule */}
        <button
          type="button"
          onClick={() => handlePull(1)}
          disabled={shaking}
          aria-label="캡슐 눌러서 티니핑 1회 뽑기"
          className={`relative z-10 my-1 focus:outline-none ${shaking ? 'anim-shake' : 'anim-float'}`}
        >
          <div
            className="w-32 h-32 rounded-full p-[4px] shadow-[0_14px_32px_rgba(255,78,151,0.34)]"
            style={{
              background: 'linear-gradient(135deg, #FFE082, #FF6CA8, #B388FF, #7EE8FA)',
            }}
          >
            <div
              className="w-full h-full rounded-full relative overflow-hidden"
              style={{
                background:
                  'linear-gradient(180deg, #FF74B0 0%, #FF4692 48%, #FFF8FB 52%, #FFE5F1 100%)',
              }}
            >
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 bg-gradient-to-r from-[#FFE596] via-white to-[#FFE596] shadow" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white border-[3px] border-[#F7B733] flex items-center justify-center shadow-md text-2xl">
                💗
              </div>
              <div className="absolute top-3 left-6 w-9 h-3.5 rounded-full bg-white/60 -rotate-12" />
            </div>
          </div>
        </button>

        <span aria-hidden="true" className="absolute left-5 top-12 text-xl anim-float" style={{ animationDelay: '0.5s' }}>✨</span>
        <span aria-hidden="true" className="absolute right-6 top-14 text-xl anim-float" style={{ animationDelay: '1.2s' }}>💎</span>
        <span aria-hidden="true" className="absolute left-8 bottom-9 text-lg anim-float" style={{ animationDelay: '1.7s' }}>🌸</span>
        <span aria-hidden="true" className="absolute right-7 bottom-10 text-lg anim-float" style={{ animationDelay: '0.8s' }}>⭐</span>

        <p className="relative z-10 mt-3 text-xs font-extrabold text-[#7B4B6B]">
          {shaking ? '마법 캡슐이 두근두근 흔들려요! ✨' : '캡슐을 톡! 눌러 티니핑을 캐치해요!'}
        </p>
      </section>

      {/* Pity Counter & Odds Button */}
      <section className="jewel-card p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#4A1D3D]">
            👑 10회 천장 보장 (로열↑)
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-[#FF4E97] tabular-nums">
              {pityRemain}회 남음 ({save.pity}/{PITY_THRESHOLD})
            </span>
            <button
              type="button"
              onClick={() => {
                playTap(save.soundEnabled);
                setOddsOpen(true);
              }}
              aria-label="확률표 보기"
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFF0F6] border border-[#FFC2DC] text-xs font-bold text-[#FF4E97]"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              확률
            </button>
          </div>
        </div>
        <div className="w-full h-3 rounded-full bg-[#F3E6EE] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pityPct}%`,
              background: 'linear-gradient(90deg, #FF6CA8, #B388FF, #55D6F4)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-xs font-bold text-[#7B4B6B]">
          <span>일반 65%</span>
          <span>레어 22%</span>
          <span>로열 10%</span>
          <span className="text-[#FF4E97] font-extrabold">레전드 3%</span>
        </div>
      </section>

      {/* Primary Pull Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handlePull(1)}
          disabled={shaking}
          className="jelly-btn-pink py-3.5 px-3 flex flex-col items-center justify-center gap-0.5 disabled:opacity-65"
        >
          <span className="font-display text-lg leading-tight">1회 뽑기</span>
          <span className="text-xs font-extrabold opacity-95">❤️ {GACHA_COST_1}</span>
        </button>
        <button
          type="button"
          onClick={() => handlePull(5)}
          disabled={shaking}
          className="jelly-btn-purple py-3.5 px-3 flex flex-col items-center justify-center gap-0.5 disabled:opacity-65"
        >
          <span className="font-display text-lg leading-tight">5회 뽑기</span>
          <span className="text-xs font-extrabold opacity-95">❤️ {GACHA_COST_5} (할인!)</span>
        </button>
      </div>

      {/* Rainbow Star-Shard Guaranteed Uncollected Capsule */}
      <button
        type="button"
        onClick={handleRainbow}
        disabled={shaking}
        className="w-full jewel-card px-4 py-3 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition disabled:opacity-65"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold text-[#4A1D3D] truncate">
            🌈 별조각 미보유 확정 캡슐
          </div>
          <div className="text-xs font-bold text-[#8C5B7A] mt-0.5">
            아직 못 잡은 티니핑이 100% 나와요!
          </div>
          <div className="w-full h-2 rounded-full bg-[#EFE6F5] overflow-hidden mt-1.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${shardPct}%`,
                background: 'linear-gradient(90deg, #FF6CA8, #FFC93C, #5CD6B3, #55D6F4)',
              }}
            />
          </div>
        </div>
        <span
          className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap tabular-nums ${
            save.shards >= SHARD_EXCHANGE_COST
              ? 'bg-gradient-to-r from-[#FF6CA8] to-[#B388FF] text-white shadow-md animate-pulse'
              : 'bg-[#F5E6F0] text-[#5B3551]'
          }`}
        >
          {save.shards}/{SHARD_EXCHANGE_COST}
        </span>
      </button>

      <OddsModal open={oddsOpen} onClose={() => setOddsOpen(false)} />
      <PullResultModal
        results={results}
        voiceEnabled={save.soundEnabled && save.ttsEnabled}
        onClose={() => setResults(null)}
        onOpenDetail={(id) => {
          setResults(null);
          onOpenDetail(id);
        }}
      />
    </div>
  );
};
