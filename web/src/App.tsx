import { useEffect, useState } from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Toaster from './components/Toaster';
import { errorMessage, toast } from './lib/toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AppLayout from './layouts/AppLayout';
import AuthPage, { WELCOME_KEY } from './pages/AuthPage';
import WelcomeTour from './components/onboarding/WelcomeTour';
import WhatsNewQuit, { markWhatsNewSeen, whatsNewSeen } from './components/onboarding/WhatsNewQuit';
import InstallGate, { shouldAskToInstall } from './components/onboarding/InstallGate';
import LandingPage from './pages/LandingPage';
import AwardsPage from './pages/AwardsPage';
import AwardWatcher from './components/luxe/AwardWatcher';
import RankWatcher from './components/luxe/RankWatcher';
import DashboardPage from './pages/DashboardPage';
import TasksPage from './pages/TasksPage';
import GoalsPage from './pages/GoalsPage';
import PeriodsPage from './pages/PeriodsPage';
import QuitPage from './pages/QuitPage';
import CalendarPage from './pages/CalendarPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';
import AdminPage from './pages/AdminPage';
import { Target } from 'lucide-react';

// Every failed action shows a pop-up with the server's reason, so nothing fails silently.
// A mutation that already shows its error inside the page sets meta.inlineError;
// meta.quiet401 skips the pop-up for a 401 the page handles itself (the Quit vault relocking).
const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (err, _vars, _ctx, mutation) => {
      const meta = mutation.meta as { inlineError?: boolean; quiet401?: boolean } | undefined;
      if (meta?.inlineError) return;
      if (meta?.quiet401 && (err as { status?: number })?.status === 401) return;
      toast.error(errorMessage(err));
    },
  }),
  queryCache: new QueryCache({
    // Only when data never loaded: a failed background refresh keeps the old data quietly.
    onError: (err, query) => {
      if (query.state.data !== undefined) return;
      if ((err as { status?: number })?.status === 401) return;
      if ((query.meta as { silent?: boolean } | undefined)?.silent) return;
      toast.error(errorMessage(err));
    },
  }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 30, // 30 seconds
    },
  },
});

type AuthMode = 'login' | 'register';

type NavTab = 'dashboard' | 'tasks' | 'goals' | 'quit' | 'periods' | 'calendar' | 'analytics' | 'awards' | 'settings' | 'admin';

function MainApp() {
  const { user, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  // Email verification links (?token=...) go straight to AuthPage, which handles them.
  const [authMode, setAuthMode] = useState<AuthMode | null>(() =>
    (() => {
      const q = new URLSearchParams(window.location.search);
      return q.has('token') || q.has('login') ? 'login' : null;
    })()
  );

  const [showWelcome, setShowWelcome] = useState(false);
  const [installSkipped, setInstallSkipped] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);

  useEffect(() => {
    if (!user) return;
    setAuthMode(null);
    // Show the welcome page once, right after sign up. New users meet Quit in the tour,
    // so only people who joined before it get the "what's new" walkthrough.
    try {
      if (localStorage.getItem(WELCOME_KEY) === user.email.toLowerCase()) {
        setShowWelcome(true);
        markWhatsNewSeen(user.id);
      } else if (!whatsNewSeen(user.id)) {
        setShowWhatsNew(true);
      }
    } catch {
      // ignore
    }
  }, [user]);

  const finishWelcome = (goTo?: NavTab) => {
    try {
      localStorage.removeItem(WELCOME_KEY);
    } catch {
      // ignore
    }
    setShowWelcome(false);
    setCurrentTab(goTo ?? 'dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center transition-colors">
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-600 dark:text-emerald-400 mb-4 animate-pulse">
          <Target className="w-8 h-8" />
        </div>
        <p className="text-xs text-zinc-500 font-mono tracking-wider uppercase">Loading LOCKIN...</p>
      </div>
    );
  }

  if (!user) {
    if (authMode) {
      return <AuthPage initialMode={authMode} onBack={() => setAuthMode(null)} />;
    }
    return <LandingPage onLogin={() => setAuthMode('login')} onGetStarted={() => setAuthMode('register')} />;
  }

  if (showWelcome) {
    return <WelcomeTour nickname={user.fullName ?? ''} onFinish={finishWelcome} />;
  }

  // Phones only: everyone who is logged in must add LOCKIN to their home screen.
  if (!installSkipped && shouldAskToInstall()) {
    return <InstallGate onSkip={() => setInstallSkipped(true)} />;
  }

  return (
    <>
    {showWhatsNew && (
      <WhatsNewQuit
        onFinish={(openQuit) => {
          markWhatsNewSeen(user.id);
          setShowWhatsNew(false);
          if (openQuit) setCurrentTab('quit');
        }}
      />
    )}
    <AwardWatcher />
    <RankWatcher />
    <AppLayout currentTab={currentTab} setCurrentTab={setCurrentTab}>
      {currentTab === 'dashboard' && (
        <DashboardPage
          onNavigateToAwards={() => setCurrentTab('awards')}
          onNavigateToPeriods={() => setCurrentTab('periods')}
          onNavigateToTasks={() => setCurrentTab('tasks')}
        />
      )}
      {currentTab === 'tasks' && <TasksPage />}
      {currentTab === 'goals' && (
        <GoalsPage onNavigateToDashboard={() => setCurrentTab('dashboard')} />
      )}
      {currentTab === 'quit' && <QuitPage />}
      {currentTab === 'periods' && <PeriodsPage />}
      {currentTab === 'calendar' && <CalendarPage />}
      {currentTab === 'analytics' && <AnalyticsPage />}
      {currentTab === 'awards' && <AwardsPage />}
      {currentTab === 'settings' && <SettingsPage />}
      {currentTab === 'admin' && <AdminPage />}
    </AppLayout>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <MainApp />
          <Toaster />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
