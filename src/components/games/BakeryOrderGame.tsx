import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import confetti from 'canvas-confetti';
import { TEENIEPINGS } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import { SNACKS, SnackId, Teenieping } from '../../types/teenieping';
import {
  playCorrect,
  playSnack,
  playTap,
  playVoiceSequence,
  playWrong,
  primeVoicePlayer,
} from '../../utils/sound';

const GAME_DURATION = 45;
const VILLAIN_IDS = new Set(['s1-giggleping', 's1-egoping', 's2-maskping', 's4-puffping']);
const SNACK_MAP = Object.fromEntries(SNACKS.map((s) => [s.id, s])) as Record<SnackId, (typeof SNACKS)[number]>;

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function makeOrder(customerIndex: number): SnackId[] {
  // First 2 guests ask for 2 snacks, 3rd+ ask for 3 snacks (friendly ramp for 7-8yo)
  const count = customerIndex < 2 ? 2 : 3;
  const ids = SNACKS.map((s) => s.id);
  const res: SnackId[] = [];
  for (let i = 0; i < count; i++) {
    res.push(ids[Math.floor(Math.random() * ids.length)]);
  }
  return res;
}

function makeOrderPrompt(order: SnackId[]): string {
  return `${order.map((id) => SNACK_MAP[id].name.replace('딸기', '')).join(', ')} 주세요!`;
}

function buildGuestDeck(collectedIds: string[]): Teenieping[] {
  const friendly = TEENIEPINGS.filter((t) => !VILLAIN_IDS.has(t.id));
  const owned = friendly.filter((t) => collectedIds.includes(t.id));
  const others = friendly.filter((t) => !collectedIds.includes(t.id));
  // Prioritize collected Teeniepings mixed with new friends, pick 12 for preloading
  const deck = [...shuffle(owned).slice(0, 8), ...shuffle(others).slice(0, 12)];
  return shuffle(deck).slice(0, 12);
}

interface BakeryOrderGameProps {
  onBack: () => void;
}

export const BakeryOrderGame: React.FC<BakeryOrderGameProps> = ({ onBack }) => {
  const { save, addMiniGameReward, showToast } = useGameStore();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [guests, setGuests] = useState<Teenieping[]>(() => buildGuestDeck(Object.keys(save.collected)));
  const [guestIdx, setGuestIdx] = useState(0);
  const [order, setOrder] = useState<SnackId[]>(() => makeOrder(0));
  const [tray, setTray] = useState<SnackId[]>([]);
  const [served, setServed] = useState(0);
  const [combo, setCombo] = useState(0);
  const [happy, setHappy] = useState(false);
  const [wrongAnim, setWrongAnim] = useState(false);
  const [speech, setSpeech] = useState('');
  const [rewardHearts, setRewardHearts] = useState(0);
  const [bonusSnackMsg, setBonusSnackMsg] = useState<string | null>(null);
  const [mvpGuest, setMvpGuest] = useState<Teenieping | null>(null);

  const timerRef = useRef<number | null>(null);
  const advanceRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const servedRef = useRef(0);
  const lastServedGuestRef = useRef<Teenieping | null>(null);
  const soundEnabledRef = useRef(save.soundEnabled);
  const ttsEnabledRef = useRef(save.ttsEnabled);

  soundEnabledRef.current = save.soundEnabled;
  ttsEnabledRef.current = save.ttsEnabled;

  const clearAllTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (advanceRef.current !== null) {
      window.clearTimeout(advanceRef.current);
      advanceRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    // Preload initial guest sprites to avoid flicker during gameplay
    guests.forEach((g) => {
      const img = new Image();
      img.src = `${import.meta.env.BASE_URL}${g.image}`;
    });
  }, [guests]);

  useEffect(() => {
    return clearAllTimers;
  }, [clearAllTimers]);

  const finishGame = useCallback(() => {
    clearAllTimers();
    const totalServed = servedRef.current;
    const hearts = totalServed === 0 ? 20 : Math.min(180, 40 + totalServed * 20);
    const gotBonus = totalServed >= 5;
    const snackIds: SnackId[] = ['cake', 'cotton', 'star', 'macaron'];
    const pickedSnack = snackIds[Math.floor(Math.random() * snackIds.length)];
    const bonusSnacks = gotBonus ? { [pickedSnack]: 1 } : undefined;

    setRewardHearts(hearts);
    setBonusSnackMsg(gotBonus ? `🎁 5명 이상 서빙 보너스! ${SNACK_MAP[pickedSnack].emoji} ${SNACK_MAP[pickedSnack].name} +1개` : null);
    setMvpGuest(lastServedGuestRef.current ?? guests[0] ?? null);

    addMiniGameReward(hearts, bonusSnacks, { bakeryServed: totalServed });
    showToast(`🍰 하트 ${hearts}개를 모았어요! (${totalServed}명 서빙)`);

    if (totalServed >= 3) {
      confetti({
        particleCount: 65,
        spread: 72,
        origin: { y: 0.55 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF'],
      });
    }

    const mvp = lastServedGuestRef.current ?? guests[0];
    if (mvp && totalServed >= 1) {
      playVoiceSequence(
        [`audio/chars/${mvp.id}.mp3`],
        soundEnabledRef.current && ttsEnabledRef.current,
        `${mvp.name}! ${mvp.catchphrase}`,
      );
    }

    setPhase('done');
  }, [addMiniGameReward, clearAllTimers, guests, showToast]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let remaining = GAME_DURATION;
    setTimeLeft(remaining);

    timerRef.current = window.setInterval(() => {
      remaining -= 1;
      setTimeLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        finishGame();
      }
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase, finishGame]);

  const startGame = () => {
    primeVoicePlayer();
    playTap(save.soundEnabled);
    clearAllTimers();

    const deck = buildGuestDeck(Object.keys(save.collected));
    const firstOrder = makeOrder(0);
    setGuests(deck);
    setGuestIdx(0);
    setOrder(firstOrder);
    setTray([]);
    setServed(0);
    servedRef.current = 0;
    lastServedGuestRef.current = null;
    setCombo(0);
    setHappy(false);
    setWrongAnim(false);
    setSpeech(makeOrderPrompt(firstOrder));
    setBonusSnackMsg(null);
    setMvpGuest(null);
    setPhase('playing');
  };

  const currentGuest = guests[guestIdx % guests.length] ?? TEENIEPINGS[0];

  const handleSnackClick = (snackId: SnackId) => {
    if (phase !== 'playing' || happy) return;
    const expected = order[tray.length];

    if (snackId === expected) {
      const nextTray = [...tray, snackId];
      setTray(nextTray);

      if (nextTray.length === order.length) {
        playSnack(save.soundEnabled, true);
        playCorrect(save.soundEnabled);
        const nextServed = servedRef.current + 1;
        servedRef.current = nextServed;
        lastServedGuestRef.current = currentGuest;
        setServed(nextServed);
        setCombo((c) => c + 1);
        setHappy(true);
        setSpeech(currentGuest.catchphrase);

        advanceRef.current = window.setTimeout(() => {
          const nextIdx = guestIdx + 1;
          const nextOrder = makeOrder(nextIdx);
          setGuestIdx(nextIdx);
          setOrder(nextOrder);
          setTray([]);
          setHappy(false);
          setSpeech(makeOrderPrompt(nextOrder));
        }, 650);
      } else {
        playTap(save.soundEnabled);
      }
    } else {
      playWrong(save.soundEnabled);
      setCombo(0);
      setWrongAnim(true);
      setSpeech(`앗! 이번엔 ${SNACK_MAP[expected].name} 부탁해~`);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => setWrongAnim(false), 450);
    }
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
          최고 서빙 {save.bakeryBestServed}명
        </span>
      </div>

      {/* HUD */}
      <div className="jewel-card px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#FF4E97] tabular-nums">⏰ {timeLeft}초</span>
        <span className="text-[#4A1D3D] tabular-nums text-sm">서빙 {served}명</span>
        <span className="text-[#9E74FF] tabular-nums">
          {combo > 1 ? `🔥 ${combo}콤보` : '순서대로 톡!'}
        </span>
      </div>

      {phase === 'ready' && (
        <div className="rounded-3xl overflow-hidden border-2 border-white shadow-[0_10px_24px_rgba(255,92,158,0.18)] bg-gradient-to-b from-[#FFF3F8] to-[#FFE7D4]">
          <div className="bakery-awning h-7 w-full rounded-b-xl" />
          <div className="p-5 flex flex-col items-center text-center space-y-3">
            <div className="text-5xl anim-float">🍰🧁</div>
            <h2 className="font-display text-2xl text-[#4A1D3D]">하트로즈 베이커리</h2>
            <div className="text-xs font-bold text-[#7B4B6B] space-y-1.5 bg-white/90 rounded-2xl px-4 py-3 border border-[#FFD1E6] break-keep">
              <p>손님 말풍선의 간식을 <strong>순서대로 톡톡</strong> 눌러 접시에 올려요!</p>
              <p>💗 <strong>무료 주방 재료</strong>라서 내가 모은 간식은 줄지 않아요!</p>
              <p>🎁 5명 이상 서빙하면 <strong>보너스 간식 +1개</strong> 선물!</p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="jelly-btn-pink px-8 py-3 font-display text-lg"
            >
              가게 열기!
            </button>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-3">
          {/* Bakery Stage */}
          <div className="rounded-3xl overflow-hidden border-2 border-white shadow-[0_10px_22px_rgba(255,92,158,0.16)] bg-gradient-to-b from-[#FFF3F8] to-[#FFE7D4]">
            <div className="bakery-awning h-6 w-full rounded-b-xl" />

            <div className="px-3 pt-3 pb-1 flex flex-col items-center text-center">
              {/* Order Speech Bubble */}
              <div
                className={`bg-white/95 border-2 border-[#FFC2DC] rounded-2xl px-3 py-2.5 shadow-sm w-full space-y-2 ${
                  wrongAnim ? 'anim-wiggle' : ''
                }`}
              >
                <div className="text-xs font-extrabold text-[#7B4B6B] truncate">{speech}</div>
                <div className="flex items-center justify-center gap-1.5">
                  {order.map((sid, idx) => {
                    const done = idx < tray.length;
                    const cur = idx === tray.length && !happy;
                    return (
                      <React.Fragment key={`${guestIdx}-${idx}`}>
                        <div
                          className={`relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border-2 transition ${
                            done
                              ? 'bg-[#E5FBF1] border-[#3CCFA4]'
                              : cur
                                ? 'bg-[#FFF0F6] border-[#FF4E97] scale-105 shadow'
                                : 'bg-[#FAF4FA] border-[#E7D4E4] opacity-80'
                          }`}
                        >
                          <span aria-hidden="true">{SNACK_MAP[sid].emoji}</span>
                          {done && (
                            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#22C55E] text-white text-xs font-extrabold flex items-center justify-center border border-white">
                              ✓
                            </span>
                          )}
                        </div>
                        {idx < order.length - 1 && (
                          <span className="text-xs font-extrabold text-[#D098BA]" aria-hidden="true">
                            →
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Guest Teenieping */}
              <div className="relative mt-2 w-32 h-28 flex items-center justify-center">
                <img
                  src={`${import.meta.env.BASE_URL}${currentGuest.image}`}
                  alt={currentGuest.name}
                  className={`w-28 h-28 object-contain drop-shadow-md ${
                    happy ? 'anim-char-bounce' : 'anim-float'
                  }`}
                />
                <span className="absolute bottom-0 right-0 px-2 py-0.5 rounded-full bg-white/95 border border-[#FFC2DC] text-xs font-extrabold text-[#4A1D3D] shadow-sm">
                  {currentGuest.baseName}
                </span>
              </div>
            </div>

            {/* Counter + Tray */}
            <div className="bakery-counter px-3 py-2.5 flex flex-col items-center">
              <div className="w-full rounded-full bg-white/95 border-2 border-dashed border-[#F4B8C8] px-3 py-1.5 flex items-center justify-center gap-2 min-h-[44px] shadow-inner">
                {tray.length === 0 ? (
                  <span className="text-xs font-bold text-[#B38672]">
                    아래 간식을 눌러 접시에 올려요!
                  </span>
                ) : (
                  tray.map((sid, i) => (
                    <span key={`${guestIdx}-tray-${i}`} className="text-2xl anim-popup">
                      {SNACK_MAP[sid].emoji}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 4 Tactile Snack Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            {SNACKS.map((sn) => (
              <button
                key={sn.id}
                type="button"
                onClick={() => handleSnackClick(sn.id)}
                className="jewel-card py-3.5 px-2 flex items-center justify-center gap-2 active:scale-95 transition hover:border-[#FF7EB3]"
              >
                <span className="text-2xl leading-none" aria-hidden="true">
                  {sn.emoji}
                </span>
                <span className="text-sm font-extrabold text-[#4A1D3D]">{sn.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="jewel-card p-5 text-center space-y-3 anim-pop">
          <div className="font-display text-2xl text-[#4A1D3D]">🎊 영업 종료! 수고했어요!</div>
          {mvpGuest && (
            <div className="flex flex-col items-center">
              <div
                className="w-24 h-24 rounded-full border-2 border-white shadow-md flex items-center justify-center p-2"
                style={{ backgroundColor: mvpGuest.bgColor }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}${mvpGuest.image}`}
                  alt={mvpGuest.name}
                  className="w-full h-full object-contain anim-float"
                />
              </div>
              <div className="text-xs font-extrabold text-[#7B4B6B] mt-1.5">
                {served >= 1 ? `단골 손님 ${mvpGuest.name}: “${mvpGuest.catchphrase}”` : '다음엔 더 많은 손님을 맞이해 봐요!'}
              </div>
            </div>
          )}
          <div className="text-sm font-extrabold text-[#4A1D3D] tabular-nums">
            총 서빙 <span className="text-[#FF4E97]">{served}명</span>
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
      )}
    </div>
  );
};
