import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { VisitorStats } from '../utils/visitorStats';

interface TopBarProps {
  hearts: number;
  shards: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  visitorStats: VisitorStats;
  visitorLoading: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  hearts,
  shards,
  soundEnabled,
  onToggleSound,
  visitorStats,
  visitorLoading,
}) => {
  const fmt = (val: number | null) =>
    visitorLoading ? '...' : val !== null ? val.toLocaleString('ko-KR') : '-';

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-1.5 px-2.5 py-2.5 bg-[#FFF4F9]/85 backdrop-blur-md border-b border-[#FFD1E6]/80">
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs sm:text-sm font-extrabold text-[#4A1D3D] tabular-nums whitespace-nowrap">
          <span aria-hidden="true">❤️</span>
          <span>{hearts.toLocaleString('ko-KR')}</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#DFC7FF] shadow-sm text-xs sm:text-sm font-extrabold text-[#4A1D3D] tabular-nums whitespace-nowrap">
          <span aria-hidden="true">⭐</span>
          <span>{shards.toLocaleString('ko-KR')}</span>
        </span>
      </div>

      <div
        className="flex-1 min-w-0 flex justify-center"
        title="오늘 방문자 · 누적 방문자 (한국 시간 기준 1일 1회)"
        aria-label="방문자 수"
      >
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/80 border border-[#F4D3E6] text-[11px] font-extrabold whitespace-nowrap tabular-nums max-w-full overflow-hidden">
          <span className="text-[#8C5B7A]">오늘</span>
          <span className="text-[#FF4E97]">{fmt(visitorStats.today)}</span>
          <span className="text-[#DFC1D6]">·</span>
          <span className="text-[#8C5B7A]">누적</span>
          <span className="text-[#7B48E8]">{fmt(visitorStats.total)}</span>
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleSound}
        aria-label={soundEnabled ? '소리 끄기' : '소리 켜기'}
        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#FFC2DC] shadow-sm text-xs font-extrabold text-[#FF4E97] active:scale-95 transition whitespace-nowrap"
      >
        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#9B7290]" />}
        <span className={soundEnabled ? 'text-[#FF4E97]' : 'text-[#9B7290]'}>
          {soundEnabled ? '소리' : '음소거'}
        </span>
      </button>
    </header>
  );
};
