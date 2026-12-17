import { LogIn, LogOut, MapPin, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatNumber } from '@/lib/utils';
import { useListingStore } from '@/store/useListingStore';
import AuthDialog, { type AuthUser } from './AuthDialog';

export default function Header() {
  const totalCount = useListingStore((s) => s.totalCount);
  const userLocation = useListingStore((s) => s.userLocation);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : { user: null }))
      .then((data: { user: AuthUser | null }) => {
        if (active) setUser(data.user);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      setUser(null);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-30 border-b border-charcoal-100/80 bg-[#fbfaf7]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-7 lg:px-10">
        <div className="flex items-center gap-2.5">
          {/* 觅巢 Logo：GitHub 云端仓库的 觅巢Logo.jpg（public/logo.jpg） */}
          <img
            src="/logo.jpg"
            alt="觅巢 Logo"
            className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-black/5"
          />
          <div className="leading-tight">
            <h1 className="text-base font-bold tracking-wide text-[#183139]">
              觅巢
              <span className="ml-2 hidden border-l border-charcoal-200 pl-2 text-xs font-medium tracking-wide text-charcoal-400 sm:inline">
                广东 · 找房图鉴
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* 定位状态徽章：定位后显示所在坐标 */}
          {userLocation && (
            <span className="hidden items-center gap-1 rounded-full bg-charcoal-100 px-2.5 py-1 text-xs font-medium text-charcoal-500 md:inline-flex">
              <MapPin size={12} />
              {userLocation.lat.toFixed(3)}, {userLocation.lng.toFixed(3)}
            </span>
          )}
          <span className="hidden items-center gap-1 rounded-full border border-[#dfe6e2] bg-white/80 px-2.5 py-1.5 text-xs font-medium text-charcoal-500 sm:inline-flex">
            <MapPin size={12} />
            广东全省
          </span>
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 text-xs font-medium text-charcoal-600 sm:inline-flex">
                <UserRound size={14} className="text-[#32816e]" /> {user.phone}
              </span>
              <button type="button" onClick={logout} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-charcoal-200 bg-white px-3 text-xs font-semibold text-charcoal-700 transition hover:border-charcoal-300 hover:bg-charcoal-50" aria-label="退出登录">
                <LogOut size={14} /> <span className="hidden sm:inline">退出</span>
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setAuthOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#183139] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#284952] sm:px-4 sm:text-sm">
              <LogIn size={15} /> 手机号登录
            </button>
          )}
          <div className="hidden items-center gap-1.5 rounded-full bg-[#e95e40] px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-brand-500/20 sm:flex">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-white" />
            模拟样本 <span className="tabular-nums">{formatNumber(totalCount)}</span> 套
          </div>
        </div>
      </div>
    </header>
    {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={setUser} />}
    </>
  );
}
