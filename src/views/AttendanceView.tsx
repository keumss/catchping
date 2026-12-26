import React from 'react';
import confetti from 'canvas-confetti';
import {
  ATTENDANCE_MILESTONES,
  ATTENDANCE_REWARDS,
  useGameStore,
} from '../store/useGameStore';
import { playVoiceSequence, primeVoicePlayer } from '../utils/sound';
import { getTodayKey } from '../utils/storage';

export const AttendanceView: React.FC = () => {
  const { save, claimAttendance, claimAttendanceMilestone } = useGameStore();
  const claimedToday = save.attendance.lastClaimDate === getTodayKey();
  const currentStreak = save.attendance.streakDay;
  const totalDays = save.attendance.totalDays;
  const claimedMilestones = save.attendance.claimedMilestones ?? [];

  const nextDay = claimedToday ? null : currentStreak >= 7 ? 1 : currentStreak + 1;
  // Board cycle number: Day 1..7 => 1st board, Day 8..14 => 2nd board, etc.
  const boardNumber = Math.floor(Math.max(0, totalDays - (claimedToday ? 1 : 0)) / 7) + 1;

  const nextMilestone = ATTENDANCE_MILESTONES.find((m) => totalDays < m.days);
  const milestonePct = nextMilestone
    ? Math.min(100, Math.round((totalDays / nextMilestone.days) * 100))
    : 100;

  const handleClaim = () => {
    primeVoicePlayer();
    const reward = claimAttendance();
    if (reward) {
      confetti({
        particleCount: reward.day === 7 ? 95 : 45,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF'],
      });
      playVoiceSequence(
        ['audio/ui/attendance_claim.mp3'],
        save.soundEnabled && save.ttsEnabled,
        '출석 도장 꾹! 오늘의 선물을 받았어요!',
      );
    }
  };

  const handleClaimMilestone = (days: number) => {
    primeVoicePlayer();
    const m = claimAttendanceMilestone(days);
    if (m) {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF', '#FFFFFF'],
      });
      playVoiceSequence(
        ['audio/ui/milestone_claim.mp3'],
        save.soundEnabled && save.ttsEnabled,
        '축하해요! 누적 출석 특별 선물을 받았어요!',
      );
    }
  };

  return (
    <div className="px-3.5 pb-6 pt-2 space-y-3">
      <section className="jewel-card p-4 text-center space-y-1.5">
        <h1 className="font-display text-2xl text-[#4A1D3D]">📅 매일 출석 도장판</h1>
        <p className="text-xs font-bold text-[#7B4B6B] leading-relaxed break-keep">
          7일차를 채우면 다음 날 새 도장판이 1일차부터 다시 열리고, 누적 출석 선물도 계속 쌓여요!
        </p>
        <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F4EEFF] border border-[#DFC7FF] text-xs font-extrabold text-[#7B48E8]">
            ✨ {boardNumber}번째 도장판
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF0F6] border border-[#FFC2DC] text-xs font-extrabold text-[#FF4E97]">
            누적 출석 {totalDays}일째
          </span>
        </div>
      </section>

      {/* 7-day repeating board */}
      <section className="grid grid-cols-3 gap-2.5">
        {ATTENDANCE_REWARDS.map((r) => {
          const isStamped = claimedToday
            ? r.day <= currentStreak
            : r.day <= (currentStreak >= 7 ? 0 : currentStreak);
          const isToday = nextDay === r.day;
          const isGrand = r.day === 7;

          return (
            <div
              key={r.day}
              className={`relative rounded-3xl p-3 flex flex-col items-center justify-center text-center border-2 transition ${
                isGrand ? 'col-span-3 py-4 holo-card' : ''
              } ${
                isStamped
                  ? 'bg-[#FFF0F6] border-[#FF84B8]'
                  : isToday
                    ? 'bg-white border-[#FF4E97] shadow-[0_8px_18px_rgba(255,78,151,0.22)] ring-2 ring-[#FFC2DC]'
                    : isGrand
                      ? 'bg-gradient-to-r from-[#FFF4CC] via-[#FFE6F2] to-[#E8F4FF] border-[#F7B733]'
                      : 'bg-white/90 border-[#EAD8E8]'
              }`}
            >
              <span className="relative z-10 text-xs font-extrabold text-[#8C5B7A]">{r.day}일차</span>
              <span className={`relative z-10 my-1 ${isGrand ? 'text-4xl' : 'text-3xl'}`} aria-hidden="true">
                {r.emoji}
              </span>
              <span className="relative z-10 text-xs font-extrabold text-[#4A1D3D] leading-snug break-keep">
                {r.label}
              </span>

              {isStamped && (
                <div
                  aria-label="도장 완료"
                  className="absolute inset-0 flex items-center justify-center rounded-3xl bg-white/35 z-20"
                >
                  <span className="w-12 h-12 rounded-full bg-[#FF4E97]/90 text-white border-[3px] border-white shadow-lg flex items-center justify-center font-display text-sm -rotate-12">
                    완료!
                  </span>
                </div>
              )}

              {isToday && (
                <span className="relative z-10 mt-1 px-2 py-0.5 rounded-full bg-[#FF4E97] text-white text-xs font-extrabold animate-pulse">
                  오늘!
                </span>
              )}
            </div>
          );
        })}
      </section>

      <button
        type="button"
        onClick={handleClaim}
        disabled={claimedToday}
        className={`w-full py-4 font-display text-xl rounded-full transition ${
          claimedToday
            ? 'bg-[#EFE4EE] text-[#8C6D8A] cursor-not-allowed'
            : 'jelly-btn-pink'
        }`}
      >
        {claimedToday ? '내일 또 만나요! 💖' : '도장 꾹! 오늘 보상 받기'}
      </button>

      {/* Cumulative attendance milestones */}
      <section className="jewel-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg text-[#4A1D3D]">🏆 누적 출석 특별 선물</h2>
          <span className="text-xs font-extrabold text-[#FF4E97] tabular-nums">
            {nextMilestone ? `다음까지 ${nextMilestone.days - totalDays}일` : '모두 달성! 👑'}
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-[#F3E6EE] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${milestonePct}%`,
              background: 'linear-gradient(90deg, #FF6CA8, #FFD166, #B388FF)',
            }}
          />
        </div>

        <div className="space-y-2">
          {ATTENDANCE_MILESTONES.map((m) => {
            const isClaimed = claimedMilestones.includes(m.days);
            const canClaim = totalDays >= m.days && !isClaimed;
            return (
              <div
                key={m.days}
                className={`rounded-2xl p-3 flex items-center justify-between gap-2.5 border ${
                  isClaimed
                    ? 'bg-[#F8F1F7] border-[#E8D5E6] opacity-75'
                    : canClaim
                      ? 'bg-[#FFF5FA] border-[#FF4E97] shadow-[0_6px_14px_rgba(255,78,151,0.18)]'
                      : 'bg-white border-[#F0D9E8]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#FFF0F6] flex items-center justify-center text-xl shrink-0">
                    {m.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-[#F3E8FF] text-[#7B48E8] text-xs font-extrabold">
                        {m.days}일
                      </span>
                      <span className="text-xs font-extrabold text-[#4A1D3D] break-keep">
                        {m.label}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#8C5B7A] mt-0.5">{m.subLabel}</div>
                  </div>
                </div>

                {isClaimed ? (
                  <span className="px-3 py-1.5 rounded-full bg-[#EFE4EE] text-[#7A6078] text-xs font-extrabold shrink-0">
                    완료!
                  </span>
                ) : canClaim ? (
                  <button
                    type="button"
                    onClick={() => handleClaimMilestone(m.days)}
                    className="jelly-btn-pink px-3.5 py-2 text-xs font-extrabold shrink-0 animate-pulse whitespace-nowrap"
                  >
                    받기! 🎁
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-[#FAF2F8] text-[#9B7290] text-xs font-extrabold tabular-nums shrink-0 whitespace-nowrap">
                    {totalDays}/{m.days}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
