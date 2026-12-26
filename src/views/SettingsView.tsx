import React, { useEffect, useMemo, useState } from 'react';
import { Copy, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { TEENIEPINGS } from '../data';
import { useGameStore } from '../store/useGameStore';
import { playTap } from '../utils/sound';
import { VisitorStats, fetchVisitorStats } from '../utils/visitorStats';

function randomFactor() {
  return 6 + Math.floor(Math.random() * 4); // 6..9
}

export const SettingsView: React.FC = () => {
  const {
    save,
    collectedCount,
    toggleSound,
    toggleTts,
    getBackupCode,
    restoreBackup,
    resetAllData,
    showToast,
  } = useGameStore();

  const [restoreText, setRestoreText] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [backupPreview, setBackupPreview] = useState<string | null>(null);

  // Visitor stats (KST daily & lifetime unique device)
  const [visitorStats, setVisitorStats] = useState<VisitorStats>({ today: null, total: null });
  const [visitorLoading, setVisitorLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchVisitorStats()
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

  // Parent multiplication lock
  const [factorA, setFactorA] = useState(randomFactor);
  const [factorB, setFactorB] = useState(randomFactor);
  const [answer, setAnswer] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);

  const expected = useMemo(() => factorA * factorB, [factorA, factorB]);

  const handleCopyBackup = async () => {
    playTap(save.soundEnabled);
    const code = getBackupCode();
    setBackupPreview(code);
    try {
      await navigator.clipboard.writeText(code);
      showToast('📋 백업 코드를 복사했어요! 안전한 곳에 붙여넣어 보관하세요.');
    } catch {
      showToast('아래 백업 코드를 길게 눌러 복사해 주세요!');
    }
  };

  const handleRestore = () => {
    playTap(save.soundEnabled);
    setRestoreError(null);
    if (!restoreText.trim()) {
      setRestoreError('먼저 백업 코드를 붙여넣어 주세요.');
      return;
    }
    const res = restoreBackup(restoreText);
    if (!res.ok) {
      setRestoreError(res.error);
    } else {
      setRestoreText('');
    }
  };

  const handleUnlockCheck = (e: React.FormEvent) => {
    e.preventDefault();
    playTap(save.soundEnabled);
    if (Number(answer.trim()) === expected) {
      setUnlocked(true);
      setAnswer('');
      showToast('🔓 부모님 확인이 완료되었어요.');
    } else {
      showToast('정답이 아니에요! 다시 계산해 주세요.');
      setAnswer('');
      setFactorA(randomFactor());
      setFactorB(randomFactor());
    }
  };

  const handleFinalReset = () => {
    resetAllData();
    setUnlocked(false);
    setConfirmStep(false);
    setFactorA(randomFactor());
    setFactorB(randomFactor());
  };

  const formatCount = (val: number | null) =>
    visitorLoading ? '...' : val !== null ? `${val.toLocaleString('ko-KR')}명` : '-';

  return (
    <div className="px-3.5 pb-6 pt-2 space-y-3">
      {/* Compact Visitor Counter Strip */}
      <section className="jewel-card px-3 py-2.5 space-y-1.5" aria-label="이용자 현황">
        <div className="grid grid-cols-2 divide-x divide-[#F4DFEC] text-center">
          <div className="px-2">
            <div className="text-xs font-bold text-[#8C5B7A]">🌸 오늘 이용자</div>
            <div className="font-display text-lg text-[#FF4E97] tabular-nums leading-tight mt-0.5">
              {formatCount(visitorStats.today)}
            </div>
          </div>
          <div className="px-2">
            <div className="text-xs font-bold text-[#8C5B7A]">👑 누적 이용자</div>
            <div className="font-display text-lg text-[#7B48E8] tabular-nums leading-tight mt-0.5">
              {formatCount(visitorStats.total)}
            </div>
          </div>
        </div>
        <p className="text-center text-xs font-bold text-[#9B7290]">
          한국 시간 기준 · 기기당 평생 1회 순수 이용자 집계
        </p>
      </section>

      <section className="jewel-card p-4 text-center space-y-1">
        <h1 className="font-display text-2xl text-[#4A1D3D]">⚙️ 설정 및 보호자 메뉴</h1>
        <p className="text-xs font-bold text-[#7B4B6B]">
          데이터는 이 기기의 브라우저에 자동으로 저장돼요.
        </p>
      </section>

      {/* Sound & Voice toggles */}
      <section className="jewel-card p-4 space-y-3">
        <div className="text-xs font-extrabold text-[#4A1D3D]">🔊 소리 설정</div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-extrabold text-[#4A1D3D]">효과음</div>
            <div className="text-xs font-bold text-[#8C5B7A]">캡슐 뽑기·터치·퀴즈 효과음</div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className={`w-14 h-8 rounded-full p-1 transition ${
              save.soundEnabled ? 'bg-[#FF4E97]' : 'bg-[#DCCCD9]'
            }`}
            aria-label="효과음 토글"
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                save.soundEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#F4DFEC]">
          <div>
            <div className="text-sm font-extrabold text-[#4A1D3D]">한국어 읽어주기 (음성)</div>
            <div className="text-xs font-bold text-[#8C5B7A]">고음질 한국어 캐릭터 음성 · 퀴즈 읽기</div>
          </div>
          <button
            type="button"
            onClick={toggleTts}
            className={`w-14 h-8 rounded-full p-1 transition ${
              save.ttsEnabled ? 'bg-[#9E74FF]' : 'bg-[#DCCCD9]'
            }`}
            aria-label="음성 읽어주기 토글"
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                save.ttsEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Play Stats */}
      <section className="jewel-card p-4 space-y-2.5">
        <div className="text-xs font-extrabold text-[#4A1D3D]">📊 나의 기록</div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#FFF2F8] rounded-2xl p-3">
            <div className="text-[#8C5B7A] font-bold">도감 수집</div>
            <div className="font-display text-lg text-[#FF4E97] tabular-nums">
              {collectedCount} / {TEENIEPINGS.length}
            </div>
          </div>
          <div className="bg-[#F4EEFF] rounded-2xl p-3">
            <div className="text-[#8C5B7A] font-bold">총 뽑기 횟수</div>
            <div className="font-display text-lg text-[#7B48E8] tabular-nums">{save.totalPulls}회</div>
          </div>
          <div className="bg-[#FFF8DC] rounded-2xl p-3">
            <div className="text-[#8C5B7A] font-bold">누적 출석</div>
            <div className="font-display text-lg text-[#C97B00] tabular-nums">{save.attendance.totalDays}일</div>
          </div>
          <div className="bg-[#E8FBF5] rounded-2xl p-3">
            <div className="text-[#8C5B7A] font-bold">퀴즈 최고 연속</div>
            <div className="font-display text-lg text-[#1C8B6C] tabular-nums">{save.quizBestStreak}연속</div>
          </div>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="jewel-card p-4 space-y-3">
        <div className="text-xs font-extrabold text-[#4A1D3D]">💾 기기 이동용 백업 · 복원</div>
        <p className="text-xs font-bold text-[#7B4B6B] leading-relaxed">
          다른 스마트폰·태블릿으로 도감을 옮기고 싶을 때 백업 코드를 복사해 붙여넣으세요!
        </p>

        <button
          type="button"
          onClick={handleCopyBackup}
          className="w-full jelly-btn-purple py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
        >
          <Copy className="w-4 h-4" />
          백업 코드 복사하기
        </button>

        {backupPreview && (
          <textarea
            readOnly
            value={backupPreview}
            rows={2}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-2xl bg-[#FAF4FA] border border-[#E5CFE0] p-2.5 text-xs text-[#5B3551] break-all"
          />
        )}

        <div className="space-y-2 pt-1 border-t border-[#F4DFEC]">
          <textarea
            value={restoreText}
            onChange={(e) => setRestoreText(e.target.value)}
            placeholder="CATCHPING1:... 백업 코드를 여기에 붙여넣기"
            rows={2}
            className="w-full rounded-2xl bg-white border border-[#FFCFE3] p-2.5 text-xs text-[#4A1D3D] focus:outline-none focus:ring-2 focus:ring-[#B388FF]"
          />
          {restoreError && (
            <p className="text-xs font-extrabold text-[#D93055]">{restoreError}</p>
          )}
          <button
            type="button"
            onClick={handleRestore}
            className="w-full py-2.5 rounded-full bg-white border-2 border-[#B388FF] text-[#6D3FE8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Upload className="w-4 h-4" />
            백업 코드로 복원하기
          </button>
        </div>
      </section>

      {/* Parent Multiplication Lock */}
      <section className="jewel-card p-4 space-y-3 border-[#F5B8C8]">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#9E2450]">
          <ShieldCheck className="w-4 h-4" />
          <span>부모님 확인 (초기화 잠금)</span>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlockCheck} className="space-y-2.5">
            <p className="text-xs font-bold text-[#7B4B6B]">
              실수로 도감이 지워지지 않도록 아래 구구단을 풀어주세요!
            </p>
            <div className="flex items-center gap-2">
              <span className="px-3.5 py-2 rounded-2xl bg-[#FFF0F6] border border-[#FFC2DC] font-display text-lg text-[#4A1D3D] whitespace-nowrap">
                {factorA} × {factorB} = ?
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="정답"
                className="flex-1 min-w-0 rounded-2xl bg-white border border-[#FFC2DC] px-3 py-2 text-sm font-extrabold text-[#4A1D3D] focus:outline-none focus:ring-2 focus:ring-[#FF84B8]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#4A1D3D] text-white text-xs font-extrabold whitespace-nowrap active:scale-95"
              >
                확인
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5 anim-pop">
            <p className="text-xs font-bold text-[#9E2450]">
              ⚠️ 초기화하면 모은 모든 티니핑, 하트, 친밀도가 지워지고 처음부터 시작합니다.
            </p>
            {!confirmStep ? (
              <button
                type="button"
                onClick={() => setConfirmStep(true)}
                className="w-full py-2.5 rounded-full bg-[#FFE4EC] border-2 border-[#FF5A7A] text-[#B81439] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                모든 데이터 초기화
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmStep(false);
                    setUnlocked(false);
                  }}
                  className="py-2.5 rounded-full bg-[#F5E9F2] text-[#5B3551] text-xs font-extrabold"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleFinalReset}
                  className="py-2.5 rounded-full bg-[#E11D48] text-white text-xs font-extrabold"
                >
                  정말 초기화
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="text-center text-xs font-bold text-[#9B7290] pt-1 space-y-0.5 break-keep">
        <p>캐치! 티니핑 수집 도감 (개인·가족용 팬 프로젝트)</p>
        <p>캐릭터 저작권은 원작사에 있으며, 모든 기록은 로컬에만 저장됩니다.</p>
      </footer>
    </div>
  );
};
