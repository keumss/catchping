import React from 'react';
import { TabId } from '../types/teenieping';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  hasUnclaimedStamp: boolean;
}

const TABS: Array<{ id: TabId; icon: string; label: string }> = [
  { id: 'gacha', icon: '✨', label: '뽑기' },
  { id: 'dex', icon: '📖', label: '도감' },
  { id: 'play', icon: '🎮', label: '놀이' },
  { id: 'stamp', icon: '📅', label: '출석' },
  { id: 'settings', icon: '⚙️', label: '설정' },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelect,
  hasUnclaimedStamp,
}) => {
  return (
    <div className="sticky bottom-0 z-30 px-3 pt-1 safe-pb pointer-events-none">
      <nav
        aria-label="주요 메뉴"
        className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-full shadow-[0_8px_24px_rgba(255,92,158,0.22)] border border-[#FFD1E6] px-2 py-1.5 grid grid-cols-5 gap-1"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center rounded-full py-1.5 transition-all duration-150 ${
                isActive
                  ? 'bg-gradient-to-b from-[#FF7EB3] to-[#FF4E97] text-white -translate-y-2.5 shadow-[0_6px_16px_rgba(255,78,151,0.45)] ring-4 ring-white'
                  : 'text-[#8C5B7A] hover:bg-[#FFF0F6]'
              }`}
            >
              <span className="text-base leading-none" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="text-xs font-extrabold leading-tight mt-0.5">{tab.label}</span>
              {tab.id === 'stamp' && hasUnclaimedStamp && !isActive && (
                <span
                  aria-label="오늘 출석 보상 있음"
                  className="absolute top-1 right-2.5 w-2.5 h-2.5 rounded-full bg-[#FF4E97] ring-2 ring-white animate-pulse"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
