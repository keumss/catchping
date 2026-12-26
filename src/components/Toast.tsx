import React from 'react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#4A1D3D]/95 text-white text-xs font-bold shadow-[0_10px_28px_rgba(74,29,61,0.35)] border border-[#FF9AC4]/40 max-w-[390px] w-[calc(100%-32px)] text-center anim-pop pointer-events-none break-keep"
    >
      {message}
    </div>
  );
};
