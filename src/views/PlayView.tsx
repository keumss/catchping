import React, { useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { playTap } from '../utils/sound';
import { HeartCatchGame } from '../components/games/HeartCatchGame';
import { MemoryMatchGame } from '../components/games/MemoryMatchGame';
import { TeeniepingQuiz } from '../components/games/TeeniepingQuiz';

type ActiveGame = null | 'heart' | 'memory' | 'quiz';

export const PlayView: React.FC = () => {
  const { save } = useGameStore();
  const [game, setGame] = useState<ActiveGame>(null);

  if (game === 'heart') return <HeartCatchGame onBack={() => setGame(null)} />;
  if (game === 'memory') return <MemoryMatchGame onBack={() => setGame(null)} />;
  if (game === 'quiz') return <TeeniepingQuiz onBack={() => setGame(null)} />;

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <section className="jewel-card p-4 text-center space-y-1">
        <h1 className="font-display text-2xl text-[#4A1D3D]">🎮 티니핑 놀이동산</h1>
        <p className="text-xs font-bold text-[#7B4B6B]">
          몇 번이든 무제한으로 놀면서 하트와 간식을 가득 모아보세요!
        </p>
      </section>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            playTap(save.soundEnabled);
            setGame('heart');
          }}
          className="w-full jewel-card p-4 flex items-center gap-3.5 text-left active:scale-[0.98] transition"
        >
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 border-2 border-white shadow-md"
            style={{ background: 'linear-gradient(145deg, #FFE1EF, #FFB5D5)' }}
          >
            💗
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-lg text-[#4A1D3D] whitespace-nowrap">하트·별사탕 잡기</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF0F6] text-[#FF4E97] text-xs font-extrabold whitespace-nowrap">
                ❤️ 40~180
              </span>
            </div>
            <p className="text-xs font-bold text-[#7B4B6B] break-keep">
              30초 동안 떨어지는 하트와 별사탕을 톡톡 잡고 먹구름은 피해요!
            </p>
            <div className="text-xs font-extrabold text-[#9E74FF]">최고 기록 {save.heartGameBest}점</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTap(save.soundEnabled);
            setGame('memory');
          }}
          className="w-full jewel-card p-4 flex items-center gap-3.5 text-left active:scale-[0.98] transition"
        >
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 border-2 border-white shadow-md"
            style={{ background: 'linear-gradient(145deg, #E8DCFF, #C7A8FF)' }}
          >
            🃏
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-lg text-[#4A1D3D] whitespace-nowrap">티니핑 짝맞추기</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#F3E8FF] text-[#7B48E8] text-xs font-extrabold whitespace-nowrap">
                ❤️ 100~180+
              </span>
            </div>
            <p className="text-xs font-bold text-[#7B4B6B] break-keep">
              쉬움(4×3) · 보통(4×4) 난이도를 골라 똑같은 티니핑을 찾아요!
            </p>
            <div className="text-xs font-extrabold text-[#9E74FF]">성공 횟수 {save.memoryWins}회</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTap(save.soundEnabled);
            setGame('quiz');
          }}
          className="w-full jewel-card p-4 flex items-center gap-3.5 text-left active:scale-[0.98] transition"
        >
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 border-2 border-white shadow-md"
            style={{ background: 'linear-gradient(145deg, #FFF3CC, #FFD97D)' }}
          >
            ❓
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-lg text-[#4A1D3D] whitespace-nowrap">티니핑 퀴즈</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF6DC] text-[#A86A00] text-xs font-extrabold whitespace-nowrap">
                문제당 ❤️ 35+
              </span>
            </div>
            <p className="text-xs font-bold text-[#7B4B6B] break-keep">
              그림자와 소품 힌트로 누구인지 맞혀봐요! 문제 읽어주기 포함!
            </p>
            <div className="text-xs font-extrabold text-[#9E74FF]">최고 연속 정답 {save.quizBestStreak}회</div>
          </div>
        </button>
      </div>
    </div>
  );
};
