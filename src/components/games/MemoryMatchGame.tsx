import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import confetti from 'canvas-confetti';
import { TEENIEPINGS } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import { SnackId, Teenieping } from '../../types/teenieping';
import { playCorrect, playLevelUp, playTap } from '../../utils/sound';

interface MemoryCard {
  uid: string;
  teenieping: Teenieping;
  flipped: boolean;
  matched: boolean;
}

interface MemoryMatchGameProps {
  onBack: () => void;
}

function buildDeck(pairCount: number): MemoryCard[] {
  const shuffledAll = [...TEENIEPINGS].sort(() => Math.random() - 0.5);
  const chosen = shuffledAll.slice(0, pairCount);
  const deck: MemoryCard[] = [];
  chosen.forEach((tp) => {
    deck.push({ uid: `${tp.id}-a`, teenieping: tp, flipped: false, matched: false });
    deck.push({ uid: `${tp.id}-b`, teenieping: tp, flipped: false, matched: false });
  });
  return deck.sort(() => Math.random() - 0.5);
}

export const MemoryMatchGame: React.FC<MemoryMatchGameProps> = ({ onBack }) => {
  const { save, addMiniGameReward, showToast } = useGameStore();
  const [mode, setMode] = useState<'easy' | 'normal'>('easy');
  const [cards, setCards] = useState<MemoryCard[]>(() => buildDeck(6));
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [won, setWon] = useState(false);
  const [rewardInfo, setRewardInfo] = useState<{ hearts: number; snacks: number } | null>(null);

  const resetGame = useCallback((nextMode: 'easy' | 'normal') => {
    setMode(nextMode);
    setCards(buildDeck(nextMode === 'easy' ? 6 : 8));
    setFlippedUids([]);
    setMoves(0);
    setLocked(false);
    setWon(false);
    setRewardInfo(null);
  }, []);

  useEffect(() => {
    if (won) return;
    if (cards.length > 0 && cards.every((c) => c.matched)) {
      setWon(true);
      const hearts = mode === 'easy' ? 100 : 180;
      const snackQty = mode === 'easy' ? 1 : 2;
      const snacks: SnackId[] = ['cake', 'cotton', 'star', 'macaron'];
      const pickedSnack = snacks[Math.floor(Math.random() * snacks.length)];
      addMiniGameReward(hearts, { [pickedSnack]: snackQty }, { memoryWin: true });
      setRewardInfo({ hearts, snacks: snackQty });
      playLevelUp(save.soundEnabled);
      confetti({
        particleCount: 65,
        spread: 70,
        origin: { y: 0.55 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF'],
      });
      showToast(`🎉 짝맞추기 성공! ❤️+${hearts} · 간식 +${snackQty}`);
    }
  }, [cards, won, mode, addMiniGameReward, save.soundEnabled, showToast]);

  const handleFlip = (card: MemoryCard) => {
    if (locked || card.flipped || card.matched || won) return;
    playTap(save.soundEnabled);

    const nextFlipped = [...flippedUids, card.uid];
    setCards((prev) => prev.map((c) => (c.uid === card.uid ? { ...c, flipped: true } : c)));
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const first = cards.find((c) => c.uid === nextFlipped[0]);
      if (first && first.teenieping.id === card.teenieping.id) {
        window.setTimeout(() => {
          playCorrect(save.soundEnabled);
          setCards((prev) =>
            prev.map((c) =>
              c.teenieping.id === card.teenieping.id ? { ...c, matched: true, flipped: true } : c,
            ),
          );
          setFlippedUids([]);
          setLocked(false);
        }, 300);
      } else {
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) => (nextFlipped.includes(c.uid) ? { ...c, flipped: false } : c)),
          );
          setFlippedUids([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playTap(save.soundEnabled);
            onBack();
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs font-extrabold text-[#4A1D3D] active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          놀이 목록
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playTap(save.soundEnabled);
              resetGame('easy');
            }}
            className={`px-3 py-1 rounded-full text-xs font-extrabold transition ${
              mode === 'easy' ? 'bg-[#FF4E97] text-white shadow-sm' : 'bg-white text-[#7B4B6B] border border-[#FFD1E6]'
            }`}
          >
            쉬움 4×3
          </button>
          <button
            type="button"
            onClick={() => {
              playTap(save.soundEnabled);
              resetGame('normal');
            }}
            className={`px-3 py-1 rounded-full text-xs font-extrabold transition ${
              mode === 'normal' ? 'bg-[#9E74FF] text-white shadow-sm' : 'bg-white text-[#7B4B6B] border border-[#DFC7FF]'
            }`}
          >
            보통 4×4
          </button>
        </div>
      </div>

      <div className="jewel-card px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#7B4B6B]">움직임 {moves}회</span>
        <span className="text-[#FF4E97]">
          보상: {mode === 'easy' ? '❤️ 100 + 간식 1' : '❤️ 180 + 간식 2'}
        </span>
      </div>

      {/* Card Grid */}
      <div className="grid grid-cols-4 gap-2">
        {cards.map((card) => {
          const showFront = card.flipped || card.matched;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(card)}
              aria-label={showFront ? card.teenieping.name : '카드 뒤집기'}
              className={`rounded-2xl aspect-square p-1.5 flex items-center justify-center transition-all duration-200 active:scale-95 border-2 ${
                card.matched
                  ? 'border-[#FFD166] shadow-md scale-[0.97]'
                  : showFront
                    ? 'border-[#FF84B8] shadow-md'
                    : 'border-white shadow-[0_5px_12px_rgba(255,92,158,0.2)]'
              }`}
              style={{
                background: showFront
                  ? card.teenieping.bgColor
                  : 'linear-gradient(155deg, #FF8EC2 0%, #B388FF 100%)',
              }}
            >
              {showFront ? (
                <img
                  src={`${import.meta.env.BASE_URL}${card.teenieping.image}`}
                  alt={card.teenieping.name}
                  className="w-full h-full object-contain anim-pop"
                />
              ) : (
                <span className="text-2xl drop-shadow" aria-hidden="true">
                  💗
                </span>
              )}
            </button>
          );
        })}
      </div>

      {won && rewardInfo && (
        <div className="jewel-card p-4 text-center space-y-2.5 anim-pop">
          <div className="font-display text-xl text-[#4A1D3D]">🎊 모든 짝을 찾았어요!</div>
          <div className="text-xs font-extrabold text-[#FF4E97]">
            ❤️ +{rewardInfo.hearts} · 간식 +{rewardInfo.snacks} 획득! ({moves}번 만에 성공)
          </div>
          <button
            type="button"
            onClick={() => resetGame(mode)}
            className="jelly-btn-pink px-6 py-2.5 text-sm font-extrabold"
          >
            새 카드로 다시 하기!
          </button>
        </div>
      )}
    </div>
  );
};
