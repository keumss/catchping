import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import confetti from 'canvas-confetti';
import { TEENIEPINGS } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import { SNACKS, SnackId, Teenieping } from '../../types/teenieping';
import { playCorrect, playSnack, playTap, playWrong } from '../../utils/sound';

const GAME_DURATION = 30;
const BUSH_ICONS = ['🌿', '☁️', '🎁', '🧁', '🌿', '☁️', '🎁', '🧁', '🌿'];
const VILLAIN_IDS = new Set(['s1-giggleping', 's1-egoping', 's2-maskping', 's4-puffping']);

type SlotKind = 'common' | 'royal' | 'villain';

interface ActiveSlot {
  uid: number;
  teenieping: Teenieping;
  kind: SlotKind;
  expiresAt: number;
}

interface FloatingBadge {
  id: number;
  text: string;
  kind: SlotKind;
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function buildRoundPools() {
  const villainPool = TEENIEPINGS.filter((t) => VILLAIN_IDS.has(t.id));
  const royalPool = shuffle(
    TEENIEPINGS.filter((t) => !VILLAIN_IDS.has(t.id) && (t.rarity === 'royal' || t.rarity === 'legend')),
  ).slice(0, 8);
  const commonPool = shuffle(
    TEENIEPINGS.filter((t) => !VILLAIN_IDS.has(t.id) && (t.rarity === 'common' || t.rarity === 'rare')),
  ).slice(0, 12);
  return { villainPool, royalPool, commonPool };
}

interface WhackTeeniepingGameProps {
  onBack: () => void;
}

export const WhackTeeniepingGame: React.FC<WhackTeeniepingGameProps> = ({ onBack }) => {
  const { save, addMiniGameReward, showToast } = useGameStore();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [slots, setSlots] = useState<Array<ActiveSlot | null>>(() => Array(9).fill(null));
  const [badges, setBadges] = useState<Record<number, FloatingBadge>>({});
  const [wiggleBoard, setWiggleBoard] = useState(false);
  const [rewardHearts, setRewardHearts] = useState(0);
  const [bonusSnackMsg, setBonusSnackMsg] = useState<string | null>(null);

  const poolsRef = useRef(buildRoundPools());
  const uidRef = useRef(1);
  const scoreRef = useRef(0);
  const remainingRef = useRef(GAME_DURATION);
  const tickTimerRef = useRef<number | null>(null);
  const spawnTimerRef = useRef<number | null>(null);
  const wiggleTimerRef = useRef<number | null>(null);
  const badgeTimersRef = useRef<number[]>([]);

  const clearAllTimers = useCallback(() => {
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (spawnTimerRef.current !== null) {
      window.clearInterval(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
    if (wiggleTimerRef.current !== null) {
      window.clearTimeout(wiggleTimerRef.current);
      wiggleTimerRef.current = null;
    }
    badgeTimersRef.current.forEach((id) => window.clearTimeout(id));
    badgeTimersRef.current = [];
  }, []);

  const preloadPools = (pools: ReturnType<typeof buildRoundPools>) => {
    [...pools.villainPool, ...pools.royalPool, ...pools.commonPool].forEach((t) => {
      const img = new Image();
      img.src = `${import.meta.env.BASE_URL}${t.image}`;
    });
  };

  useEffect(() => {
    preloadPools(poolsRef.current);
    return clearAllTimers;
  }, [clearAllTimers]);

  const finishGame = useCallback(() => {
    clearAllTimers();
    const finalScore = Math.max(0, scoreRef.current);
    const hearts = Math.min(180, Math.max(40, 40 + Math.floor(finalScore * 0.55)));
    const gotBonus = finalScore >= 200;
    const snackIds: SnackId[] = ['cake', 'cotton', 'star', 'macaron'];
    const pickedSnack = snackIds[Math.floor(Math.random() * snackIds.length)];
    const pickedInfo = SNACKS.find((s) => s.id === pickedSnack)!;
    const bonusSnacks = gotBonus ? { [pickedSnack]: 1 } : undefined;

    setRewardHearts(hearts);
    setBonusSnackMsg(gotBonus ? `🎁 200점 돌파 보너스! ${pickedInfo.emoji} ${pickedInfo.name} +1개` : null);
    setSlots(Array(9).fill(null));
    addMiniGameReward(hearts, bonusSnacks, { whackScore: finalScore });
    showToast(`🌿 하트 ${hearts}개를 모았어요! (${finalScore}점)`);

    if (finalScore >= 120) {
      confetti({
        particleCount: 65,
        spread: 70,
        origin: { y: 0.55 },
        colors: ['#FF5C9E', '#FFD166', '#5CD6B3', '#B388FF'],
      });
    }

    setPhase('done');
  }, [addMiniGameReward, clearAllTimers, showToast]);

  const spawnOne = useCallback((prev: Array<ActiveSlot | null>, avoidIdx?: number) => {
    const empties = prev
      .map((s, idx) => (s === null && idx !== avoidIdx ? idx : -1))
      .filter((i) => i >= 0);
    if (empties.length === 0) return prev;

    const targetIdx = empties[Math.floor(Math.random() * empties.length)];
    const pools = poolsRef.current;
    const r = Math.random();
    let kind: SlotKind = 'common';
    let pool = pools.commonPool;
    if (r < 0.25 && pools.royalPool.length > 0) {
      kind = 'royal';
      pool = pools.royalPool;
    } else if (r < 0.45 && pools.villainPool.length > 0) {
      kind = 'villain';
      pool = pools.villainPool;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    // First 15s: 1.6s exposure, last 15s: 1.25s exposure (gentle ramp for 7-8yo)
    const duration = remainingRef.current > 15 ? 1600 : 1250;
    const next = [...prev];
    next[targetIdx] = {
      uid: uidRef.current++,
      teenieping: chosen,
      kind,
      expiresAt: Date.now() + duration,
    };
    return next;
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;

    remainingRef.current = GAME_DURATION;
    setTimeLeft(GAME_DURATION);

    tickTimerRef.current = window.setInterval(() => {
      remainingRef.current -= 1;
      setTimeLeft(Math.max(0, remainingRef.current));
      if (remainingRef.current <= 0) {
        finishGame();
      }
    }, 1000);

    spawnTimerRef.current = window.setInterval(() => {
      const now = Date.now();
      setSlots((prev) => {
        let next = prev.map((s) => (s && s.expiresAt <= now ? null : s));
        const activeCount = next.filter(Boolean).length;
        const desired = remainingRef.current > 15 ? 2 : 3;
        if (activeCount < desired) {
          next = spawnOne(next);
        }
        return next;
      });
    }, 320);

    return () => {
      if (tickTimerRef.current !== null) window.clearInterval(tickTimerRef.current);
      if (spawnTimerRef.current !== null) window.clearInterval(spawnTimerRef.current);
      tickTimerRef.current = null;
      spawnTimerRef.current = null;
    };
  }, [phase, finishGame, spawnOne]);

  const startGame = () => {
    playTap(save.soundEnabled);
    clearAllTimers();
    const freshPools = buildRoundPools();
    poolsRef.current = freshPools;
    preloadPools(freshPools);

    scoreRef.current = 0;
    setScore(0);
    setCombo(0);
    setBadges({});
    setWiggleBoard(false);
    setBonusSnackMsg(null);
    let initial: Array<ActiveSlot | null> = Array(9).fill(null);
    initial = spawnOne(initial);
    initial = spawnOne(initial);
    setSlots(initial);
    setPhase('playing');
  };

  const handleTapSlot = (idx: number) => {
    if (phase !== 'playing') return;
    const slot = slots[idx];
    if (!slot) return;

    // Immediately clear slot to prevent double-tap duplicate scoring
    setSlots((prev) => {
      const next = [...prev];
      if (!next[idx] || next[idx]!.uid !== slot.uid) return prev;
      next[idx] = null;
      const activeCount = next.filter(Boolean).length;
      if (activeCount < 2) {
        return spawnOne(next, idx);
      }
      return next;
    });

    let badgeText = '+10';
    if (slot.kind === 'royal') {
      playSnack(save.soundEnabled, true);
      scoreRef.current += 30;
      setScore(scoreRef.current);
      setCombo((c) => c + 1);
      badgeText = '+30 ✨';
    } else if (slot.kind === 'villain') {
      playWrong(save.soundEnabled);
      scoreRef.current = Math.max(0, scoreRef.current - 15);
      setScore(scoreRef.current);
      setCombo(0);
      badgeText = '-15!';
      setWiggleBoard(true);
      if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
      wiggleTimerRef.current = window.setTimeout(() => setWiggleBoard(false), 320);
    } else {
      playCorrect(save.soundEnabled);
      scoreRef.current += 10;
      setScore(scoreRef.current);
      setCombo((c) => c + 1);
      badgeText = '+10';
    }

    const badgeId = Date.now() + idx;
    setBadges((prev) => ({
      ...prev,
      [idx]: { id: badgeId, text: badgeText, kind: slot.kind },
    }));
    const tId = window.setTimeout(() => {
      setBadges((prev) => {
        if (prev[idx]?.id !== badgeId) return prev;
        const copy = { ...prev };
        delete copy[idx];
        return copy;
      });
    }, 680);
    badgeTimersRef.current.push(tId);
  };

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            clearAllTimers();
            playTap(save.soundEnabled);
            onBack();
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs font-extrabold text-[#4A1D3D] active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          놀이 목록
        </button>
        <span className="px-3 py-1 rounded-full bg-white border border-[#DFC7FF] text-xs font-extrabold text-[#7B4B6B] tabular-nums">
          최고 {save.whackGameBest}점
        </span>
      </div>

      {/* HUD */}
      <div className="jewel-card px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#FF4E97] tabular-nums">⏰ {timeLeft}초</span>
        <span className="text-[#4A1D3D] tabular-nums text-sm">점수 {score}</span>
        <span className="text-[#9E74FF] tabular-nums">
          {combo > 1 ? `🔥 ${combo}콤보` : '톡톡!'}
        </span>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between gap-1.5 px-1 text-xs font-extrabold">
        <span className="px-2.5 py-0.5 rounded-full bg-white text-[#FF4E97] border border-[#FFC2DC]">
          일반 +10
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4C4] text-[#9A6000] border border-[#FFD166]">
          로열 +30✨
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8FF] text-[#6B21A8] border border-[#C084FC]">
          빌런 -15
        </span>
      </div>

      {/* 3x3 Meadow Board */}
      <div
        className={`meadow-board relative rounded-3xl p-3 select-none ${
          wiggleBoard ? 'anim-wiggle' : ''
        }`}
        style={{ minHeight: '348px' }}
      >
        {phase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center space-y-3 z-20">
            <div className="text-5xl anim-float">🌿✨</div>
            <h2 className="font-display text-2xl text-[#4A1D3D]">숨은 티니핑 톡톡 잡기</h2>
            <div className="text-xs font-bold text-[#7B4B6B] space-y-1 bg-white/90 rounded-2xl px-4 py-3 border border-[#FFD1E6]">
              <p>💗 일반 티니핑 터치: +10점</p>
              <p>✨ 반짝이는 로열·하츄핑: +30점</p>
              <p>😈 빌런핑(악동·앙대·가면·뿌뿌핑): -15점</p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="jelly-btn-pink px-8 py-3 font-display text-lg"
            >
              게임 시작!
            </button>
          </div>
        )}

        {phase === 'playing' && (
          <div className="grid grid-cols-3 gap-2.5">
            {slots.map((slot, idx) => {
              const badge = badges[idx];
              const badgeCls = slot
                ? slot.kind === 'royal'
                  ? 'bg-[#FFD166] text-[#4A1D3D]'
                  : slot.kind === 'villain'
                    ? 'bg-[#9333EA] text-white'
                    : 'bg-[#FF4E97] text-white'
                : '';
              const slotCls = slot
                ? slot.kind === 'royal'
                  ? 'anim-golden bg-[#FFF8DC] border-2 border-[#FFD166]'
                  : slot.kind === 'villain'
                    ? 'border-2 border-[#A855F7] bg-[#F3E8FF]'
                    : 'border-2 border-white bg-white/95'
                : 'bg-white/65 border border-white/80';

              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={() => handleTapSlot(idx)}
                  aria-label={slot ? slot.teenieping.name : '빈 풀숲'}
                  className={`relative rounded-2xl h-[102px] flex flex-col items-center justify-end pb-1.5 overflow-visible transition active:scale-95 focus:outline-none ${slotCls}`}
                >
                  {badge && (
                    <span
                      className={`anim-score absolute top-1 left-1/2 z-30 text-xs font-extrabold whitespace-nowrap px-2 py-0.5 rounded-full shadow ${
                        badge.kind === 'villain'
                          ? 'bg-[#9333EA] text-white'
                          : badge.kind === 'royal'
                            ? 'bg-[#FFD166] text-[#4A1D3D]'
                            : 'bg-[#FF4E97] text-white'
                      }`}
                    >
                      {badge.text}
                    </span>
                  )}

                  {slot ? (
                    <div key={slot.uid} className="anim-popup flex flex-col items-center w-full z-10">
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold leading-none shadow-sm mb-0.5 ${badgeCls}`}
                      >
                        {slot.kind === 'royal'
                          ? '+30✨'
                          : slot.kind === 'villain'
                            ? '피해요!'
                            : '+10'}
                      </span>
                      <img
                        src={`${import.meta.env.BASE_URL}${slot.teenieping.image}`}
                        alt={slot.teenieping.name}
                        className="w-16 h-16 object-contain drop-shadow"
                      />
                    </div>
                  ) : (
                    <span className="text-2xl opacity-55 mb-2.5" aria-hidden="true">
                      {BUSH_ICONS[idx]}
                    </span>
                  )}

                  <span className="w-14 h-3 rounded-full bg-[#47A57B]/30 absolute bottom-1 pointer-events-none" />
                </button>
              );
            })}
          </div>
        )}

        {phase === 'done' && (
          <div className="absolute inset-0 bg-[#4A1D3D]/35 backdrop-blur-xs rounded-3xl flex items-center justify-center p-4 z-20">
            <div className="jewel-card p-5 w-full max-w-[300px] text-center space-y-3 anim-pop">
              <div className="text-4xl">🎊</div>
              <h3 className="font-display text-2xl text-[#4A1D3D]">시간 끝! 대단해요!</h3>
              <div className="text-sm font-extrabold text-[#7B4B6B] tabular-nums">
                최종 점수 <span className="text-[#FF4E97]">{score}점</span>
              </div>
              <div className="rounded-2xl bg-[#FFF0F6] border border-[#FFC2DC] py-2.5 px-3 text-sm font-extrabold text-[#FF4E97]">
                보상 ❤️ +{rewardHearts}
                {bonusSnackMsg && <div className="text-xs text-[#7B4B6B] mt-1">{bonusSnackMsg}</div>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  className="py-2.5 rounded-full bg-[#F5E9F2] text-[#5B3551] text-xs font-extrabold"
                >
                  목록으로
                </button>
                <button
                  type="button"
                  onClick={startGame}
                  className="jelly-btn-pink py-2.5 text-xs font-extrabold"
                >
                  다시 하기!
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
