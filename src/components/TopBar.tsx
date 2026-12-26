import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface TopBarProps {
  hearts: number;
  shards: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hearts,
  shards,
  soundEnabled,
  onToggleSound,
}) => {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-3.5 py-2.5 bg-[#FFF4F9]/85 backdrop-blur-md border-b border-[#FFD1E6]/80">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-sm font-extrabold text-[#4A1D3D] tabular-nums">
          <span aria-hidden="true">❤️</span>
          <span>{hearts.toLocaleString('ko-KR')}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#DFC7FF] shadow-sm text-sm font-extrabold text-[#4A1D3D] tabular-nums">
          <span aria-hidden="true">⭐</span>
          <span>{shards.toLocaleString('ko-KR')}</span>
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleSound}
        aria-label={soundEnabled ? '소리 끄기' : '소리 켜기'}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs font-extrabold text-[#FF4E97] active:scale-95 transition"
      >
        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#9B7290]" />}
        <span className={soundEnabled ? 'text-[#FF4E97]' : 'text-[#9B7290]'}>
          {soundEnabled ? '소리' : '음소거'}
        </span>
      </button>
    </header>
  );
};
