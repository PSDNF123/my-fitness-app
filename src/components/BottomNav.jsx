import { Dumbbell, BookOpen, UtensilsCrossed, User } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'training', label: '训练', icon: Dumbbell },
  { id: 'library', label: '动作库', icon: BookOpen },
  { id: 'diet', label: '饮食', icon: UtensilsCrossed },
  { id: 'profile', label: '我的', icon: User },
];

export default function BottomNav({ activeTab, onChangeTab }) {
  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-white/10 bg-[#0E1117]/95 backdrop-blur-xl"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid h-[68px] grid-cols-4 px-2">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`group relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 ${
                isActive ? 'text-[#C8FF00]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {isActive && (
                <span className="absolute top-1.5 h-1 w-7 rounded-full bg-[#C8FF00] shadow-[0_0_10px_rgba(200,255,0,0.75)]" />
              )}
              <Icon
                className={`mt-1 h-[22px] w-[22px] transition-transform ${
                  isActive ? 'scale-105 stroke-[2.3]' : 'stroke-[1.9]'
                }`}
              />
              <span className={`text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
