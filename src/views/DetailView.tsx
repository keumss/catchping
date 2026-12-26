import React, { useState } from 'react';
import { ArrowLeft, Lock, Volume2 } from 'lucide-react';
import { getTeeniepingById } from '../data';
import { useGameStore } from '../store/useGameStore';
import { AFFINITY_TITLES, RARITY_META, SNACKS } from '../types/teenieping';
import { playTap, playVoiceSequence, primeVoicePlayer } from '../utils/sound';

interface DetailViewProps {
  teeniepingId: string;
  onBack: () => void;
}

interface FloatingParticle {
  id: number;
  emoji: string;
  left: string;
  dx: string;
}

const SECRET_UNLOCK_LEVELS = [2, 3, 5];

export const DetailView: React.FC<DetailViewProps> = ({ teeniepingId, onBack }) => {
  const { save, petTeenieping, feedSnack, showToast } = useGameStore();
  const ch = getTeeniepingById(teeniepingId);
  const rec = save.collected[teeniepingId];

  const [speech, setSpeech] = useState<string>(ch?.catchphrase ?? '');
  const [bouncing, setBouncing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);

  if (!ch || !rec) {
    return (
      <div className="px-4 py-8 text-center space-y-3">
        <div className="text-4xl">✨</div>
        <p className="text-sm font-extrabold text-[#4A1D3D]">아직 만나지 못한 티니핑이에요.</p>
        <button type="button" onClick={onBack} className="jelly-btn-pink px-6 py-2.5 text-sm font-extrabold">
          도감으로 돌아가기
        </button>
      </div>
    );
  }

  const meta = RARITY_META[ch.rarity];
  const isHolo = ch.rarity === 'royal' || ch.rarity === 'legend';
  const levelTitle = AFFINITY_TITLES[rec.level] ?? '단짝 친구';

  const triggerBounceAndHearts = (emojis: string[]) => {
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));
    const now = Date.now();
    const added = emojis.map((emoji, idx) => ({
      id: now + idx,
      emoji,
      left: `${36 + idx * 14}%`,
      dx: `${(idx - 1) * 26}px`,
    }));
    setParticles((prev) => [...prev, ...added]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !added.some((a) => a.id === p.id)));
    }, 900);
    window.setTimeout(() => setBouncing(false), 580);
  };

  const handlePet = () => {
    const res = petTeenieping(ch.id);
    if (!res) return;
    setSpeech(res.line);
    triggerBounceAndHearts(['💖', '✨', '💕']);
  };

  const handleSpeak = () => {
    primeVoicePlayer();
    if (!save.soundEnabled || !save.ttsEnabled) {
      showToast('🔇 소리 또는 음성 읽어주기가 꺼져 있어요! 설정/상단 버튼에서 켜주세요.');
      return;
    }
    playTap(save.soundEnabled);
    setSpeaking(true);
    setSpeech(ch.catchphrase);
    const fallback = `${ch.name}! ${ch.catchphrase}`;
    playVoiceSequence([`audio/chars/${ch.id}.mp3`], true, fallback, () => setSpeaking(false));
  };

  const handleSnack = (snackId: typeof SNACKS[number]['id']) => {
    const res = feedSnack(ch.id, snackId);
    if (!res.ok) return;
    setSpeech(res.isFavorite ? '내가 제일 좋아하는 간식이야! 정말 고마워!' : '냠냠~ 정말 맛있어! 기분이 좋아!');
    triggerBounceAndHearts(res.isFavorite ? ['⭐', '💖', '🍰'] : ['💗', '✨', '😋']);
  };

  return (
    <div className="px-3.5 pb-6 pt-2 space-y-3">
      {/* Header row */}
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
          도감
        </button>

        <div className="flex items-center gap-1.5">
          <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${meta.badgeClass}`}>
            {meta.label}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-white text-[#4A1D3D] border border-[#E5CFE0]">
            {ch.seasonName}
          </span>
        </div>
      </div>

      {/* Character Stage */}
      <section
        className={`relative rounded-3xl p-4 flex flex-col items-center text-center border-2 shadow-[0_10px_24px_rgba(255,92,158,0.16)] ${
          isHolo ? 'holo-card' : ''
        }`}
        style={{
          background: `radial-gradient(circle at 50% 42%, #FFFFFF 0%, ${ch.bgColor} 78%)`,
          borderColor: meta.borderColor,
        }}
      >
        <div className="relative z-10 font-display text-2xl text-[#4A1D3D]">{ch.name}</div>
        <div className="relative z-10 text-xs font-extrabold text-[#7B4B6B] mb-2.5">
          도감 #{String(ch.dexNo).padStart(3, '0')} · {ch.subtitle}
        </div>

        {/* Speech Bubble */}
        <div className="relative z-10 bg-white/95 px-4 py-2 rounded-2xl text-xs font-extrabold text-[#4A1D3D] shadow-sm border border-[#FFD1E6] max-w-[94%] mb-1">
          “{speech || ch.catchphrase}”
          {speaking && (
            <span className="inline-flex items-end gap-[2px] ml-2 align-middle text-[#FF4E97]">
              <span className="wave-bar" style={{ animationDelay: '0s' }} />
              <span className="wave-bar" style={{ animationDelay: '0.15s' }} />
              <span className="wave-bar" style={{ animationDelay: '0.3s' }} />
            </span>
          )}
        </div>

        {/* Pettable Character Image */}
        <button
          type="button"
          onClick={handlePet}
          aria-label={`${ch.name} 쓰다듬기`}
          className="relative z-10 w-48 h-44 flex items-center justify-center focus:outline-none select-none"
        >
          <img
            src={`${import.meta.env.BASE_URL}${ch.image}`}
            alt={ch.name}
            className={`w-44 h-44 object-contain drop-shadow-xl transition-transform ${
              bouncing ? 'anim-char-bounce' : 'anim-float'
            }`}
          />
          {particles.map((p) => (
            <span
              key={p.id}
              aria-hidden="true"
              style={
                {
                  position: 'absolute',
                  left: p.left,
                  top: '36%',
                  fontSize: '22px',
                  pointerEvents: 'none',
                  '--dx': p.dx,
                  animation: 'heartFloat 0.85s ease-out forwards',
                } as React.CSSProperties
              }
            >
              {p.emoji}
            </span>
          ))}
        </button>

        <div className="relative z-10 flex items-center gap-2.5 mt-1">
          <button
            type="button"
            onClick={handlePet}
            className="jelly-btn-pink px-4 py-2 text-xs font-extrabold"
          >
            💖 쓰다듬기
          </button>
          <button
            type="button"
            onClick={handleSpeak}
            className="jelly-btn-purple px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1"
          >
            <Volume2 className="w-3.5 h-3.5" />
            음성 듣기
          </button>
        </div>
      </section>

      {/* Affinity & Snacks Panel */}
      <section className="jewel-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#4A1D3D]">
            💗 친밀도 Lv.{rec.level} · {levelTitle}
          </span>
          <span className="text-xs font-extrabold text-[#FF4E97] tabular-nums">
            {rec.level >= 5 ? '최고 레벨!' : `${rec.affinity}%`}
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-[#F1E6F0] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${rec.level >= 5 ? 100 : rec.affinity}%`,
              background: 'linear-gradient(90deg, #FF6CA8, #B388FF)',
            }}
          />
        </div>

        <div className="text-xs font-bold text-[#8C5B7A]">
          ⭐ 별표 간식은 제일 좋아하는 간식이라 친밀도가 더 빨리 올라요! (0개면 ❤️ 30으로 바로 준비)
        </div>

        <div className="grid grid-cols-4 gap-2">
          {SNACKS.map((sn) => {
            const count = save.snacks[sn.id];
            const isFav = ch.favSnack === sn.id;
            return (
              <button
                key={sn.id}
                type="button"
                onClick={() => handleSnack(sn.id)}
                className={`relative rounded-2xl py-2 px-1 flex flex-col items-center justify-center border transition active:scale-95 ${
                  isFav
                    ? 'bg-[#FFF5FA] border-[#FF84B8] shadow-[0_4px_10px_rgba(255,78,151,0.16)]'
                    : 'bg-[#FFF9FC] border-[#F0D4E4]'
                }`}
              >
                {isFav && (
                  <span
                    aria-label="선호 간식"
                    className="absolute -top-2 -right-1 text-xs bg-white border-2 border-[#F7B733] rounded-full w-5 h-5 flex items-center justify-center shadow-sm"
                  >
                    ⭐
                  </span>
                )}
                <span className="text-xl leading-tight" aria-hidden="true">
                  {sn.emoji}
                </span>
                <span className="text-xs font-extrabold text-[#4A1D3D] leading-tight mt-0.5 truncate max-w-full">
                  {sn.name.slice(0, 3)}
                </span>
                <span className="text-xs font-bold text-[#FF4E97] tabular-nums mt-0.5">
                  {count > 0 ? `${count}개` : `❤️${sn.cost}`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unlockable Secret Lines */}
      <section className="jewel-card p-3.5 space-y-2">
        <div className="text-xs font-extrabold text-[#4A1D3D]">💌 비밀 대사 카드</div>
        <div className="space-y-1.5">
          {ch.secretLines.map((line, idx) => {
            const needLvl = SECRET_UNLOCK_LEVELS[idx] ?? idx + 2;
            const unlocked = rec.level >= needLvl;
            return (
              <div
                key={needLvl}
                className={`px-3 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                  unlocked
                    ? 'bg-[#FFF3F9] border border-[#FFC2DC] text-[#4A1D3D]'
                    : 'bg-[#F4EFF7] border border-dashed border-[#D5C3DE] text-[#8A7593]'
                }`}
              >
                <span className="px-2 py-0.5 rounded-full bg-white text-[#FF4E97] font-extrabold shrink-0">
                  Lv.{needLvl}
                </span>
                {unlocked ? (
                  <span>“{line}”</span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> 친밀도를 올리면 열려요!
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Kid-Friendly Korean Profile */}
      <section className="jewel-card p-3.5 grid grid-cols-2 gap-2 text-xs">
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2">
          <div className="text-[#8C5B7A] font-bold">상징</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.symbol}</div>
        </div>
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2">
          <div className="text-[#8C5B7A] font-bold">소품</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.prop}</div>
        </div>
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2">
          <div className="text-[#8C5B7A] font-bold">마법 능력</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.magic}</div>
        </div>
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2">
          <div className="text-[#8C5B7A] font-bold">싫어하는 것</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.dislikes}</div>
        </div>
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2 col-span-2">
          <div className="text-[#8C5B7A] font-bold">성격</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.personality}</div>
        </div>
        <div className="bg-[#FAF2F8] rounded-2xl px-3 py-2 col-span-2">
          <div className="text-[#8C5B7A] font-bold">좋아하는 것</div>
          <div className="font-extrabold text-[#4A1D3D] mt-0.5">{ch.likes}</div>
        </div>
        <div className="bg-[#FFF0F6] rounded-2xl px-3 py-2 col-span-2 flex items-center justify-between border border-[#FFD1E6]">
          <span className="text-[#7B4B6B] font-bold">최초 획득일 {rec.firstCaughtAt}</span>
          <span className="font-extrabold text-[#FF4E97]">보유 {rec.count}회</span>
        </div>
      </section>
    </div>
  );
};
