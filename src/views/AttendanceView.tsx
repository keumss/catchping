import React from 'react';
import confetti from 'canvas-confetti';
import { ATTENDANCE_REWARDS, useGameStore } from '../store/useGameStore';
import { getTodayKey } from '../utils/storage';

export const AttendanceView: React.FC = () => {
  const { save, claimAttendance } = useGameStore();
  const claimedToday = save.attendance.lastClaimDate === getTodayKey();
  const currentStreak = save.attendance.streakDay;
  const nextDay = claimedToday ? null : currentStreak >= 7 ? 1 : currentStreak + 1;

  const handleClaim = () => {
    const reward = claimAttendance();
    if (reward) {
      confetti({
        particleCount: reward.day === 7 ? 95 : 45,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF5C9E', '#FFD166', '#B388FF', '#7CCBFF'],
      });
    }
  };

  return (
    <div className="px-3.5 pb-4 pt-2 space-y-3">
      <section className="jewel-card p-4 text-center space-y-1">
        <h1 className="font-display text-2xl text-[#4A1D3D]">📅 매일 출석 도장판</h1>
        <p className="text-xs font-bold text-[#7B4B6B]">
          매일 찾아와서 도장을 꾹! 7일째에는 깜짝 간식 세트를 드려요!
        </p>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F6] border border-[#FFC2DC] text-xs font-extrabold text-[#FF4E97] mt-1">
          누적 출석 {save.attendance.totalDays}일째
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2.5">
        {ATTENDANCE_REWARDS.map((r) => {
          const isStamped = claimedToday ? r.day <= currentStreak : r.day <= (currentStreak >= 7 ? 0 : currentStreak);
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
    </div>
  );
};
