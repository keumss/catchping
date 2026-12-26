import React from 'react';
import { X } from 'lucide-react';
import { RARITY_META, Rarity } from '../types/teenieping';

interface OddsModalProps {
  open: boolean;
  onClose: () => void;
}

const ORDER: Rarity[] = ['legend', 'royal', 'rare', 'common'];

export const OddsModal: React.FC<OddsModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1430]/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[380px] jewel-card p-5 space-y-4 anim-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-[#4A1D3D]">✨ 뽑기 확률 안내</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 rounded-full bg-[#FFF0F6] text-[#FF4E97] flex items-center justify-center active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {ORDER.map((r) => {
            const meta = RARITY_META[r];
            return (
              <div
                key={r}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF6FA] border border-[#FFD1E6]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold whitespace-nowrap ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                  <span className="text-xs font-bold text-[#7B4B6B] truncate">
                    중복 ⭐ +{meta.duplicateShards}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-[#FF4E97] tabular-nums">
                  {meta.chance}%
                </span>
              </div>
            );
          })}
        </div>

        <div className="p-3 rounded-2xl bg-[#F4EEFF] border border-[#DFC7FF] text-xs font-bold text-[#4A1D3D] space-y-1.5 leading-relaxed">
          <p>👑 <strong>10회 천장 보장:</strong> 9회 연속으로 로열 이상이 나오지 않으면 10번째에는 반드시 로열(77%) 또는 레전드(23%)가 등장해요!</p>
          <p>🌈 <strong>별조각 교환:</strong> 중복 티니핑을 만나면 모이는 별조각 150개로 아직 못 잡은 티니핑을 확정으로 만날 수 있어요!</p>
          <p>💖 <strong>인기 티니핑 희귀도:</strong> 시즌별 하츄핑 7종은 레전드(3%)에 있으며, 특히 인기 많은 로열핑도 조금 더 귀하게 만나볼 수 있어요.</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full jelly-btn-pink py-3 text-sm font-extrabold"
        >
          알겠어요!
        </button>
      </div>
    </div>
  );
};
