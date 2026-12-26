import React, { useCallback, useState } from 'react';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { TEENIEPINGS } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import { Teenieping } from '../../types/teenieping';
import { playCorrect, playTap, playVoiceSequence, playWrong, primeVoicePlayer, speakKorean } from '../../utils/sound';

interface QuizQuestion {
  type: 'silhouette' | 'magic';
  prompt: string;
  answer: Teenieping;
  options: Teenieping[];
}

function makeQuestion(): QuizQuestion {
  const pool = [...TEENIEPINGS].sort(() => Math.random() - 0.5);
  const answer = pool[0];
  const distractors = pool.slice(1).filter((t) => t.baseName !== answer.baseName).slice(0, 3);
  const options = [answer, ...distractors].sort(() => Math.random() - 0.5);

  const isSilhouette = Math.random() < 0.58;
  if (isSilhouette) {
    return {
      type: 'silhouette',
      prompt: '이 검은 그림자의 티니핑 이름은 무엇일까요?',
      answer,
      options,
    };
  }
  return {
    type: 'magic',
    prompt: `${answer.seasonName}의 「${answer.symbol}」 상징과 「${answer.prop}」 소품을 가진 티니핑은?`,
    answer,
    options,
  };
}

interface TeeniepingQuizProps {
  onBack: () => void;
}

export const TeeniepingQuiz: React.FC<TeeniepingQuizProps> = ({ onBack }) => {
  const { save, addMiniGameReward, showToast } = useGameStore();
  const [question, setQuestion] = useState<QuizQuestion>(() => makeQuestion());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);

  const handleRead = useCallback(() => {
    primeVoicePlayer();
    const enabled = save.soundEnabled && save.ttsEnabled;
    if (!enabled) {
      showToast('🔇 소리 또는 음성 읽어주기가 꺼져 있어요!');
      return;
    }
    playTap(save.soundEnabled);
    if (question.type === 'silhouette') {
      playVoiceSequence(['audio/ui/quiz_silhouette.mp3'], true, question.prompt);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      speakKorean(question.prompt, true);
    } else {
      playVoiceSequence(['audio/ui/quiz_magic.mp3'], true, question.prompt);
    }
  }, [question.prompt, question.type, save.soundEnabled, save.ttsEnabled, showToast]);

  const handleChoose = (opt: Teenieping) => {
    if (selectedId) return;
    primeVoicePlayer();
    setSelectedId(opt.id);
    const isCorrect = opt.id === question.answer.id;
    const voiceEnabled = save.soundEnabled && save.ttsEnabled;

    if (isCorrect) {
      playCorrect(save.soundEnabled);
      const nextStreak = streak + 1;
      const bonus = nextStreak >= 3 ? 15 : 0;
      const totalHearts = 35 + bonus;
      setStreak(nextStreak);
      addMiniGameReward(totalHearts, undefined, { quizStreak: nextStreak });
      showToast(
        bonus > 0
          ? `🎉 정답! ${nextStreak}연속 보너스! ❤️+${totalHearts}`
          : `⭕ 정답이에요! ${question.answer.name}! ❤️+${totalHearts}`,
      );
      playVoiceSequence(
        ['audio/ui/quiz_correct.mp3', `audio/chars/${question.answer.id}.mp3`],
        voiceEnabled,
        `정답! ${question.answer.name}이에요!`,
      );
    } else {
      playWrong(save.soundEnabled);
      setStreak(0);
      showToast(`아쉬워요! 정답은 「${question.answer.name}」였어요!`);
      playVoiceSequence(
        ['audio/ui/quiz_wrong.mp3', `audio/chars/${question.answer.id}.mp3`],
        voiceEnabled,
        `아쉬워요. 정답은 ${question.answer.name}이에요.`,
      );
    }
  };

  const handleNext = () => {
    playTap(save.soundEnabled);
    setSelectedId(null);
    setQuestion(makeQuestion());
  };

  const answered = selectedId !== null;
  const revealImage = answered;

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <div className="flex items-center justify-between">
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

        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          <span className="px-2.5 py-1 rounded-full bg-[#FFF0F6] text-[#FF4E97] border border-[#FFC2DC] tabular-nums">
            연속 {streak}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-white text-[#7B4B6B] border border-[#DFC7FF] tabular-nums">
            최고 {save.quizBestStreak}
          </span>
        </div>
      </div>

      {/* Question Card */}
      <section className="jewel-card p-4 flex flex-col items-center text-center space-y-3">
        <div className="flex items-center gap-2">
          <span className="px-3 py-0.5 rounded-full bg-[#F3E8FF] text-[#7E4BFF] text-xs font-extrabold">
            {question.type === 'silhouette' ? '그림자 퀴즈' : '마법·소품 퀴즈'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF0F6] text-[#FF4E97] text-xs font-extrabold">
            {question.answer.seasonName}
          </span>
        </div>

        <h2 className="font-display text-lg text-[#4A1D3D] leading-snug">
          {question.prompt}
        </h2>

        <button
          type="button"
          onClick={handleRead}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F4EEFF] border border-[#DFC7FF] text-xs font-extrabold text-[#6D3FE8] active:scale-95"
        >
          <Volume2 className="w-4 h-4" />
          문제 읽어주기
        </button>

        <div
          className="w-44 h-40 rounded-3xl flex items-center justify-center p-3 border-2 border-white shadow-inner"
          style={{ backgroundColor: revealImage ? question.answer.bgColor : '#EFE9F5' }}
        >
          {question.type === 'silhouette' || revealImage ? (
            <img
              src={`${import.meta.env.BASE_URL}${question.answer.image}`}
              alt={revealImage ? question.answer.name : '그림자 힌트'}
              className={`w-36 h-36 object-contain transition-all duration-300 ${
                revealImage ? 'drop-shadow-lg anim-pop' : 'silhouette-img'
              }`}
            />
          ) : (
            <div className="text-center space-y-1">
              <div className="text-5xl">{question.answer.emoji}</div>
              <div className="text-xs font-extrabold text-[#7B4B6B]">{question.answer.prop}</div>
            </div>
          )}
        </div>
      </section>

      {/* 4 Options */}
      <div className="grid grid-cols-2 gap-2.5">
        {question.options.map((opt) => {
          const isPicked = selectedId === opt.id;
          const isRight = opt.id === question.answer.id;

          let cls = 'bg-white border-[#FFD1E6] text-[#4A1D3D]';
          if (answered) {
            if (isRight) cls = 'bg-[#E5FBF1] border-[#3CCFA4] text-[#0E624A] shadow-md';
            else if (isPicked) cls = 'bg-[#FFE7EC] border-[#FF5A7A] text-[#9E1E39]';
            else cls = 'bg-white/60 border-[#EAE0EC] text-[#9B85A0]';
          }

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChoose(opt)}
              disabled={answered}
              className={`rounded-2xl py-3.5 px-2 border-2 font-display text-base shadow-sm transition active:scale-95 ${cls}`}
            >
              {opt.name}
            </button>
          );
        })}
      </div>

      {answered && (
        <button
          type="button"
          onClick={handleNext}
          className="w-full jelly-btn-pink py-3.5 font-display text-lg anim-pop"
        >
          다음 문제 도전하기! →
        </button>
      )}
    </div>
  );
};
