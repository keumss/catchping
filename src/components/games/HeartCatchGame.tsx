import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { SnackId } from '../../types/teenieping';
import { playCorrect, playTap, playWrong } from '../../utils/sound';

interface FallingItem {
  id: number;
  kind: 'heart' | 'star' | 'cloud';
  x: number; // percent 8..88
  y: number; // px from top
  speed: number;
  emoji: string;
}

interface HeartCatchGameProps {
  onBack: () => void;
}

const GAME_DURATION = 30;
const FIELD_HEIGHT = 360;

export const HeartCatchGame: React.FC<HeartCatchGameProps> = ({ onBack }) => {
  const { save, addMiniGameReward, showToast } = useGameStore();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [items, setItems] = useState<FallingItem[]>([]);
  const [shakeField, setShakeField] = useState(false);
  const [rewardHearts, setRewardHearts] = useState(0);
  const [bonusSnackMsg, setBonusSnackMsg] = useState<string | null>(null);

  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const scoreRef = useRef(0);
  const lastTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const timeLeftRef = useRef(GAME_DURATION);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    if (phase !== 'playing') return;

    scoreRef.current = 0;
    timeLeftRef.current = GAME_DURATION;
    spawnTimerRef.current = 0;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      setTimeLeft(Math.ceil(timeLeftRef.current));

      spawnTimerRef.current += dt;
      if (spawnTimerRef.current >= 0.56) {
        spawnTimerRef.current = 0;
        const r = Math.random();
        const kind: FallingItem['kind'] = r < 0.58 ? 'heart' : r < 0.8 ? 'star' : 'cloud';
        const newItem: FallingItem = {
          id: nextIdRef.current++,
          kind,
          x: 10 + Math.random() * 80,
          y: -36,
          speed: kind === 'star' ? 145 + Math.random() * 40 : 105 + Math.random() * 45,
          emoji: kind === 'heart' ? '💗' : kind === 'star' ? '⭐' : '⛈️',
        };
        setItems((prev) => [...prev, newItem]);
      }

      setItems((prev) =>
        prev
          .map((it) => ({ ...it, y: it.y + it.speed * dt }))
          .filter((it) => it.y < FIELD_HEIGHT + 40),
      );

      if (timeLeftRef.current <= 0) {
        stopLoop();
        const finalScore = Math.max(0, scoreRef.current);
        const hearts = Math.min(180, Math.max(40, 40 + Math.floor(finalScore * 0.6)));
        const gotHighBonus = finalScore >= 180;
        const snackChoices: SnackId[] = ['cake', 'cotton', 'star', 'macaron'];
        const chosenSnack = snackChoices[Math.floor(Math.random() * snackChoices.length)];
        const bonusSnacks = gotHighBonus ? { [chosenSnack]: 1 } : undefined;
        setRewardHearts(hearts);
        setBonusSnackMsg(gotHighBonus ? '🎉 최고 점수 보너스! 간식 1개 추가!' : null);
        addMiniGameReward(hearts, bonusSnacks, { heartScore: finalScore });
        showToast(`💖 하트 ${hearts}개를 모았어요!`);
        setPhase('done');
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [phase, addMiniGameReward, showToast]);

  const startGame = () => {
    playTap(save.soundEnabled);
    setScore(0);
    setCombo(0);
    setItems([]);
    setTimeLeft(GAME_DURATION);
    setBonusSnackMsg(null);
    setPhase('playing');
  };

  const handleCatch = (item: FallingItem) => {
    if (phase !== 'playing') return;
    setItems((prev) => prev.filter((x) => x.id !== item.id));

    if (item.kind === 'cloud') {
      playWrong(save.soundEnabled);
      setCombo(0);
      setShakeField(true);
      window.setTimeout(() => setShakeField(false), 320);
      scoreRef.current = Math.max(0, scoreRef.current - 15);
      setScore(scoreRef.current);
      return;
    }

    playCorrect(save.soundEnabled);
    const pts = item.kind === 'star' ? 25 : 10;
    scoreRef.current += pts;
    setScore(scoreRef.current);
    setCombo((c) => c + 1);
  };

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            stopLoop();
            playTap(save.soundEnabled);
            onBack();
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs font-extrabold text-[#4A1D3D] active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          놀이 목록
        </button>
        <span className="px-3 py-1 rounded-full bg-white border border-[#DFC7FF] text-xs font-extrabold text-[#7B4B6B] tabular-nums">
          최고 {save.heartGameBest}점
        </span>
      </div>

      {/* HUD */}
      <div className="jewel-card px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#FF4E97] tabular-nums">⏰ {timeLeft}초</span>
        <span className="text-[#4A1D3D] tabular-nums text-sm">점수 {score}</span>
        <span className="text-[#9E74FF] tabular-nums">{combo > 1 ? `🔥 ${combo}콤보` : '하트 톡톡!'}</span>
      </div>

      {/* Game Field */}
      <div
        className={`relative rounded-3xl border-2 border-white shadow-[0_10px_24px_rgba(255,92,158,0.18)] overflow-hidden select-none ${
          shakeField ? 'anim-wiggle' : ''
        }`}
        style={{
          height: `${FIELD_HEIGHT}px`,
          background: 'linear-gradient(180deg, #E8F6FF 0%, #FFEAF5 58%, #FFF5D6 100%)',
        }}
      >
        {phase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center space-y-3">
            <div className="text-5xl anim-float">💗⭐</div>
            <h2 className="font-display text-2xl text-[#4A1D3D]">하트·별사탕 잡기</h2>
            <div className="text-xs font-bold text-[#7B4B6B] space-y-1 bg-white/85 rounded-2xl px-4 py-3 border border-[#FFD1E6]">
              <p>💗 하트 터치: +10점</p>
              <p>⭐ 황금 별사탕 터치: +25점</p>
              <p>⛈️ 먹구름은 피하세요: -15점</p>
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

        {phase === 'playing' &&
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              onPointerDown={() => handleCatch(item)}
              aria-label={item.kind === 'heart' ? '하트' : item.kind === 'star' ? '별사탕' : '먹구름'}
              className="absolute -translate-x-1/2 w-12 h-12 rounded-full flex items-center justify-center text-3xl active:scale-125 transition-transform focus:outline-none"
              style={{
                left: `${item.x}%`,
                top: `${item.y}px`,
                filter:
                  item.kind === 'star'
                    ? 'drop-shadow(0 0 8px rgba(255,205,60,0.9))'
                    : item.kind === 'heart'
                      ? 'drop-shadow(0 4px 6px rgba(255,78,151,0.35))'
                      : 'drop-shadow(0 4px 6px rgba(80,80,100,0.3))',
              }}
            >
              {item.emoji}
            </button>
          ))}

        {phase === 'done' && (
          <div className="absolute inset-0 bg-[#4A1D3D]/35 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="jewel-card p-5 w-full max-w-[300px] text-center space-y-3 anim-pop">
              <div className="text-4xl">🎊</div>
              <h3 className="font-display text-2xl text-[#4A1D3D]">시간 끝! 잘했어요!</h3>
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
