import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import TooTuffBadge from '../components/TooTuffBadge';
import FestiveLights from '../components/festive/FestiveLights';
import FestiveSky from '../components/festive/FestiveSky';
import RopeCorners from '../components/festive/RopeCorners';
import SantaHat from '../components/festive/SantaHat';
import NewYearBadge from '../components/festive/NewYearBadge';
import NewYearBanner from '../components/festive/NewYearBanner';
import NewYearGreeting from '../components/festive/NewYearGreeting';
import { newYearSeason } from '../components/festive/season';
import {
  Target,
  Compass,
  CheckSquare,
  LayoutDashboard,
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  ShieldAlert,
  Sun,
  Moon,
  Lock,
  MoreHorizontal,
} from 'lucide-react';

export type TabId = 'dashboard' | 'tasks' | 'goals' | 'quit' | 'periods' | 'calendar' | 'analytics' | 'settings' | 'admin';

interface AppLayoutProps {
  currentTab: TabId;
  setCurrentTab: (tab: TabId) => void;
  children: React.ReactNode;
}

export default function AppLayout({ currentTab, setCurrentTab, children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [festiveYear] = React.useState(() => newYearSeason());
  const nickname = user?.fullName?.trim().split(/\s+/)[0] || 'friend';
  const userKey = user?.id ?? user?.email ?? 'guest';

  const toggleQuickTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next, true);
  };

  const baseNavItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'periods' as const, label: 'Daily Habit', icon: Target },
    { id: 'tasks' as const, label: 'Tasks', icon: CheckSquare },
    { id: 'goals' as const, label: 'Goals', icon: Compass },
    { id: 'quit' as const, label: 'Quit', icon: Lock },
    { id: 'calendar' as const, label: 'Calendar', icon: Calendar },
    { id: 'analytics' as const, label: 'Analytics', icon: BarChart3 },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  const navItems = user?.role === 'ADMIN'
    ? [...baseNavItems, { id: 'admin' as const, label: 'Admin', icon: ShieldAlert }]
    : baseNavItems;

  // Phones show four tabs and tuck the rest under More.
  const MAIN_MOBILE: TabId[] = ['dashboard', 'periods', 'tasks', 'goals'];
  const mainItems = navItems.filter((i) => MAIN_MOBILE.includes(i.id));
  const moreItems = navItems.filter((i) => !MAIN_MOBILE.includes(i.id));
  const [moreOpen, setMoreOpen] = React.useState(false);

  return (
    <div className="lk-app isolate min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col md:flex-row transition-colors duration-200">
      <div aria-hidden="true" className="lk-aurora" />
      {festiveYear && (
        <>
          <FestiveSky />
          <FestiveLights />
          <RopeCorners />
          <NewYearGreeting year={festiveYear} nickname={nickname} userKey={userKey} />
        </>
      )}
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-white/70 dark:border-white/[0.06] bg-white/55 dark:bg-zinc-900/30 backdrop-blur-xl shadow-[4px_0_24px_-12px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_24px_-12px_rgba(0,0,0,0.6)] p-5 shrink-0 justify-between transition-colors">
        <div>
          <div className="flex items-center justify-between px-2 py-3 mb-6">
            <div className="flex items-center gap-3">
              <div className="relative p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400">
                <Target className="w-5 h-5" />
                {festiveYear && <SantaHat className="absolute -top-3.5 -right-3 w-7 h-7 rotate-12" />}
              </div>
              <div>
                <h1 className="flex items-center text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                  LOCKIN
                  {festiveYear && <NewYearBadge year={festiveYear} />}
                </h1>
                <p className="text-[11px] text-zinc-500 font-medium">Growth Calendar</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleQuickTheme}
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white/90 dark:bg-white/[0.07] text-zinc-900 dark:text-white shadow-md shadow-zinc-900/5 dark:shadow-black/40 border border-white dark:border-white/10'
                      : 'border border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-white/60 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {isActive ? (
                    <span className="lk-liquid w-8 h-8 -my-0.5">
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-7 h-7 shrink-0">
                      <Icon className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                    </span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800/80">
          <div className="flex items-center justify-between px-2 py-2 mb-2">
            <div className="truncate mr-2">
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">{user?.email}</p>
              <p className="text-[10px] text-zinc-500 uppercase">{user?.timezone || 'UTC'}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Mobile Header */}
        <header className={`md:hidden flex items-center justify-between px-4 pb-4 ${festiveYear ? 'pt-[calc(env(safe-area-inset-top)+1.75rem)]' : 'pt-[calc(env(safe-area-inset-top)+0.75rem)]'} border-b border-white/70 dark:border-white/[0.06] bg-white/60 dark:bg-zinc-950/50 backdrop-blur-xl shadow-[0_8px_24px_-16px_rgba(15,23,42,0.25)] dark:shadow-[0_8px_24px_-16px_rgba(0,0,0,0.8)] sticky top-0 z-30`}>
          <div className="flex items-center gap-2.5">
            <div className="relative p-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-600 dark:text-emerald-400">
              <Target className="w-4 h-4" />
              {festiveYear && <SantaHat className="absolute -top-3 -right-2.5 w-6 h-6 rotate-12" />}
            </div>
            <span className="flex items-center font-bold text-sm tracking-tight text-zinc-900 dark:text-white">
              LOCKIN
              {festiveYear && <NewYearBadge year={festiveYear} />}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleQuickTheme}
              className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6 md:p-8 max-w-6xl w-full mx-auto">
          {festiveYear && <NewYearBanner year={festiveYear} nickname={nickname} userKey={userKey} />}
          {children}
          <TooTuffBadge className="mt-10 text-center" />
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar: four main tabs plus More, so nothing sits off-screen */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-[60]" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
          <div
            className="absolute left-2 right-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 backdrop-blur-xl p-2 shadow-2xl grid grid-cols-3 gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {moreItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentTab(item.id);
                    setMoreOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1 py-3 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {isActive ? (
                    <span className="lk-liquid w-10 h-10">
                      <Icon className="w-5 h-5" />
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-10 h-10">
                      <Icon className="w-5 h-5" />
                    </span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t border-white/70 dark:border-white/[0.06] bg-white/70 dark:bg-zinc-950/60 backdrop-blur-xl shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.25)] dark:shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.8)] flex items-center py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-1 z-[60]">
        {mainItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setCurrentTab(item.id);
                setMoreOpen(false);
              }}
              className={`flex-1 flex flex-col items-center gap-0.5 py-1 px-1 rounded-lg text-[10px] font-medium transition-colors ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
              }`}
            >
              {isActive ? (
                <span className="lk-liquid w-9 h-7">
                  <Icon className="w-[18px] h-[18px]" />
                </span>
              ) : (
                <span className="inline-flex items-center justify-center w-9 h-7">
                  <Icon className="w-5 h-5 shrink-0" />
                </span>
              )}
              <span className="whitespace-nowrap leading-tight">{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex-1 flex flex-col items-center gap-0.5 py-1 px-1 rounded-lg text-[10px] font-medium transition-colors ${
            moreOpen || moreItems.some((i) => i.id === currentTab)
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
          }`}
        >
          {moreOpen || moreItems.some((i) => i.id === currentTab) ? (
            <span className="lk-liquid w-9 h-7">
              <MoreHorizontal className="w-[18px] h-[18px]" />
            </span>
          ) : (
            <span className="inline-flex items-center justify-center w-9 h-7">
              <MoreHorizontal className="w-5 h-5 shrink-0" />
            </span>
          )}
          <span className="whitespace-nowrap leading-tight">More</span>
        </button>
      </nav>
    </div>
  );
}
