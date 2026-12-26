import React from 'react';
import { Volume2 } from 'lucide-react';
import { PullResult, RARITY_META } from '../types/teenieping';
import { playVoiceSequence, primeVoicePlayer } from '../utils/sound';

interface PullResultModalProps {
  results: PullResult[] | null;
  voiceEnabled?: boolean;
  onClose: () => void;
  onOpenDetail: (id: string) => void;
}

export const PullResultModal: React.FC<PullResultModalProps> = ({
  results,
  voiceEnabled = true,
  onClose,
  onOpenDetail,
}) => {
  if (!results || results.length === 0) return null;

  const isSingle = results.length === 1;
  const hero = results.reduce((best, cur) => {
    const rank = { common: 0, rare: 1, royal: 2, legend: 3 };
    if (rank[cur.teenieping.rarity] > rank[best.teenieping.rarity]) return cur;
    if (cur.isNew && !best.isNew && rank[cur.teenieping.rarity] === rank[best.teenieping.rarity]) return cur;
    return best;
  }, results[0]);

  const replayVoice = (tp: PullResult['teenieping']) => {
    primeVoicePlayer();
    playVoiceSequence(
      [`audio/chars/${tp.id}.mp3`],
      true,
      `${tp.name}! ${tp.catchphrase}`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2D1430]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[390px] jewel-card p-5 space-y-4 text-center anim-pop">
        <div className="space-y-0.5">
          <h2 className="font-display text-2xl text-[#4A1D3D]">
            {isSingle ? '🎉 티니핑 캐치 성공!' : '🎊 5회 뽑기 대성공!'}
          </h2>
          {results.some((r) => r.wasPity) && (
            <p className="text-xs font-extrabold text-[#FF4E97]">👑 10회 천장 보상으로 반짝이는 친구가 찾아왔어요!</p>
          )}
        </div>

        {isSingle ? (() => {
          const r = results[0];
          const meta = RARITY_META[r.teenieping.rarity];
          const isHolo = r.teenieping.rarity === 'royal' || r.teenieping.rarity === 'legend';
          return (
            <div
              className={`rounded-3xl p-4 flex flex-col items-center border-2 ${isHolo ? 'holo-card' : ''}`}
              style={{ backgroundColor: r.teenieping.bgColor, borderColor: meta.borderColor }}
            >
              <div className="flex items-center gap-1.5 mb-2 relative z-10 flex-wrap justify-center">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${meta.badgeClass}`}>
                  {meta.label}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white/90 text-[#4A1D3D]">
                  {r.teenieping.seasonName}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                    r.isNew ? 'bg-[#FF4E97] text-white' : 'bg-[#FFF3B0] text-[#7A5200]'
                  }`}
                >
                  {r.isNew ? '새 친구!' : `중복 ⭐+${r.shardBonus}`}
                </span>
              </div>

              <div className="w-40 h-40 flex items-center justify-center relative z-10">
                <img
                  src={`${import.meta.env.BASE_URL}${r.teenieping.image}`}
                  alt={r.teenieping.name}
                  className="w-full h-full object-contain drop-shadow-lg anim-float"
                />
              </div>

              <div className="relative z-10 mt-1 space-y-1.5">
                <div className="font-display text-2xl text-[#4A1D3D]">{r.teenieping.name}</div>
                <div className="text-xs font-bold text-[#7B4B6B]">{r.teenieping.subtitle}</div>
                <div className="mt-1 px-3 py-1.5 rounded-2xl bg-white/90 text-xs font-extrabold text-[#4A1D3D] shadow-sm">
                  “{r.teenieping.catchphrase}”
                </div>
                {voiceEnabled && (
                  <button
                    type="button"
                    onClick={() => replayVoice(r.teenieping)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 border border-[#FFC2DC] text-xs font-extrabold text-[#FF4E97] shadow-sm active:scale-95 transition"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    목소리 듣기
                  </button>
                )}
              </div>
            </div>
          );
        })() : (
          <div className="grid grid-cols-3 gap-2">
            {results.map((r, idx) => {
              const meta = RARITY_META[r.teenieping.rarity];
              const isHolo = r.teenieping.rarity === 'royal' || r.teenieping.rarity === 'legend';
              return (
                <button
                  key={`${r.teenieping.id}-${idx}`}
                  type="button"
                  onClick={() => onOpenDetail(r.teenieping.id)}
                  className={`rounded-2xl p-2 flex flex-col items-center border-2 transition active:scale-95 ${
                    isHolo ? 'holo-card' : ''
                  }`}
                  style={{ backgroundColor: r.teenieping.bgColor, borderColor: meta.borderColor }}
                >
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-xs font-extrabold leading-none ${
                      r.isNew ? 'bg-[#FF4E97] text-white' : 'bg-white/90 text-[#664160]'
                    }`}
                  >
                    {r.isNew ? '새친구' : `⭐+${r.shardBonus}`}
                  </span>
                  <div className="relative z-10 w-16 h-16 flex items-center justify-center my-1">
                    <img
                      src={`${import.meta.env.BASE_URL}${r.teenieping.image}`}
                      alt={r.teenieping.name}
                      className="w-full h-full object-contain drop-shadow"
                    />
                  </div>
                  <span className="relative z-10 text-xs font-extrabold text-[#4A1D3D] truncate w-full">
                    {r.teenieping.name}
                  </span>
                  <span className={`relative z-10 mt-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold leading-none ${meta.badgeClass}`}>
                    {meta.shortLabel}
                  </span>
                </button>
              );
            })}
            <div className="rounded-2xl p-2 bg-[#FFF6FA] border-2 border-dashed border-[#FFC2DC] flex flex-col items-center justify-center text-center">
              <span className="text-xl" aria-hidden="true">🌟</span>
              <span className="text-xs font-extrabold text-[#FF4E97] mt-1">
                새 친구 {results.filter((x) => x.isNew).length}
              </span>
              <span className="text-xs font-bold text-[#7B4B6B] mt-0.5">
                ⭐+{results.reduce((s, x) => s + x.shardBonus, 0)}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="py-3 rounded-full bg-[#F5E9F2] text-[#5B3551] text-sm font-extrabold active:scale-95 transition"
          >
            확인
          </button>
          <button
            type="button"
            onClick={() => onOpenDetail(hero.teenieping.id)}
            className="jelly-btn-pink py-3 text-sm font-extrabold"
          >
            상세 보기 💖
          </button>
        </div>
      </div>
    </div>
  );
};
