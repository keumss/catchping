import React, { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { GameProvider, useGameStore } from './store/useGameStore';
import { TabId } from './types/teenieping';
import { playTap, stopSpeaking } from './utils/sound';
import { VisitorStats, recordVisitOnce } from './utils/visitorStats';
import { AttendanceView } from './views/AttendanceView';
import { DetailView } from './views/DetailView';
import { DexView } from './views/DexView';
import { GachaView } from './views/GachaView';
import { PlayView } from './views/PlayView';
import { SettingsView } from './views/SettingsView';

function parseHash(): { tab: TabId; detailId: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw || raw === 'gacha') return { tab: 'gacha', detailId: null };
  if (raw.startsWith('dex/')) {
    return { tab: 'dex', detailId: decodeURIComponent(raw.slice(4)) };
  }
  if (raw === 'dex') return { tab: 'dex', detailId: null };
  if (raw === 'play') return { tab: 'play', detailId: null };
  if (raw === 'stamp') return { tab: 'stamp', detailId: null };
  if (raw === 'settings') return { tab: 'settings', detailId: null };
  return { tab: 'gacha', detailId: null };
}

const AppContent: React.FC = () => {
  const { save, toastMessage, hasUnclaimedStamp, toggleSound } = useGameStore();
  const [route, setRoute] = useState<{ tab: TabId; detailId: string | null }>(() => parseHash());
  const [visitorStats, setVisitorStats] = useState<VisitorStats>({ today: null, total: null });
  const [visitorLoading, setVisitorLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    recordVisitOnce()
      .then((res) => {
        if (!cancelled) {
          setVisitorStats(res);
          setVisitorLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVisitorLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTab = useCallback(
    (tab: TabId) => {
      playTap(save.soundEnabled);
      stopSpeaking();
      window.location.hash = `#/${tab}`;
      setRoute({ tab, detailId: null });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [save.soundEnabled],
  );

  const openDetail = useCallback((id: string) => {
    stopSpeaking();
    window.location.hash = `#/dex/${encodeURIComponent(id)}`;
    setRoute({ tab: 'dex', detailId: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const backToDex = useCallback(() => {
    stopSpeaking();
    window.location.hash = '#/dex';
    setRoute({ tab: 'dex', detailId: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-[100dvh] w-full flex justify-center">
      <div className="app-shell w-full max-w-[430px] min-h-[100dvh] flex flex-col shadow-[0_0_50px_rgba(255,92,158,0.18)] relative">
        <TopBar
          hearts={save.hearts}
          shards={save.shards}
          soundEnabled={save.soundEnabled}
          onToggleSound={toggleSound}
          visitorStats={visitorStats}
          visitorLoading={visitorLoading}
        />

        <main className="flex-1">
          {route.tab === 'gacha' && <GachaView onOpenDetail={openDetail} />}
          {route.tab === 'dex' && !route.detailId && <DexView onOpenDetail={openDetail} />}
          {route.tab === 'dex' && route.detailId && (
            <DetailView teeniepingId={route.detailId} onBack={backToDex} />
          )}
          {route.tab === 'play' && <PlayView />}
          {route.tab === 'stamp' && <AttendanceView />}
          {route.tab === 'settings' && <SettingsView />}
        </main>

        <BottomNav
          activeTab={route.tab}
          onSelect={navigateTab}
          hasUnclaimedStamp={hasUnclaimedStamp}
        />

        <Toast message={toastMessage} />
      </div>
    </div>
  );
};

export default function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}
