import { CheckCircle2, Info } from 'lucide-react';

export default function Toast({ toast }) {
  if (!toast) return null;

  const isSuccess = toast.type !== 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-down toast-safe-top pointer-events-none fixed left-1/2 z-[70] w-[calc(100%-32px)] max-w-[398px] -translate-x-1/2"
    >
      <div className="flex items-center gap-2.5 rounded-2xl border border-[#C8FF00]/40 bg-[#141922]/95 px-4 py-3 text-xs font-bold text-white shadow-[0_12px_36px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C8FF00]" />
        ) : (
          <Info className="h-4 w-4 shrink-0 text-sky-400" />
        )}
        <span className="leading-snug">{toast.message}</span>
      </div>
    </div>
  );
}
