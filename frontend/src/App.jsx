import { useCallback, useEffect, useState } from 'react';
import { api, loadSession, saveSession } from './api.js';
import { useBalls } from './useBalls.js';
import { phaseOf } from './stats.js';
import { BallMark, ScoreHero } from './ui.jsx';
import {
  AdminBar, AskScreen, BoardScreen, ChatScreen, HomeScreen, LiveScreen, LoginScreen, PredictScreen,
} from './screens.jsx';

const NAV = [
  ['Home', 'Home'],
  ['Live', 'Live'],
  ['Predict', 'Predict'],
  ['Ranks', 'Ranks'],
  ['Chat', 'Chat'],
  ['Ask', 'Ask'],
];

const TITLES = {
  Home: 'Krikbuzz Live — Match Centre',
  Live: 'Live Scorecard | Krikbuzz Live',
  Predict: 'Next Over Predictions | Krikbuzz Live',
  Ranks: 'Leaderboard | Krikbuzz Live',
  Chat: 'Fan Chat | Krikbuzz Live',
  Ask: 'Ask Match AI | Krikbuzz Live',
  Login: 'Sign In | Krikbuzz Live',
};

const PAGES = new Set([...NAV.map(([id]) => id), 'Login']);

function NavIcon({ name }) {
  const paths = {
    Home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z',
    Live: 'M4 13a8 8 0 0 1 16 0M8 13a4 4 0 0 1 8 0M12 13v.01',
    Predict: 'M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2',
    Ranks: 'M8 20h8M12 16v4M7 4h10v6a5 5 0 0 1-10 0z',
    Chat: 'M5 16.5 3 20l4.2-1.4A8 8 0 1 0 5 16.5z',
    Ask: 'M12 3a7 7 0 0 1 4 12.7V18H8v-2.3A7 7 0 0 1 12 3zM9 21h6',
  };
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d={paths[name]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SetupHelp({ message }) {
  const needsDatabase = /supabase|something went wrong|cannot reach/i.test(message);
  return (
    <section className="card border-amber-200 bg-amber-50/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-slate-900">
          {needsDatabase ? 'Connect Supabase to go live' : 'The match API is not ready'}
        </h2>
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
          Setup needed
        </span>
      </div>
      <p className="mt-1 text-sm font-medium text-rose-700">{message}</p>
      {needsDatabase && (
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          <li>Open your Supabase SQL editor and run <strong>backend/schema.sql</strong>.</li>
          <li>In Project Settings → API, copy the Project URL and the <strong>service_role</strong> key.</li>
          <li>Set <code>SUPABASE_URL</code>, <code>SUPABASE_SERVICE_KEY</code>, and <code>JWT_SECRET</code> inside <strong>backend/.env</strong>.</li>
          <li>Start or restart the API server with <code>npm start</code> inside <strong>backend</strong>.</li>
        </ol>
      )}
    </section>
  );
}

function pageFromHash() {
  const name = window.location.hash.replace('#', '');
  return PAGES.has(name) ? name : 'Home';
}

export default function App() {
  const [page, setPage] = useState(pageFromHash);
  const [session, setSessionState] = useState(loadSession);
  const [match, setMatch] = useState(null);
  const [matchError, setMatchError] = useState('');
  const [summary, setSummary] = useState(null);
  const [chatPing, setChatPing] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [resetCount, setResetCount] = useState(0);
  const [toast, setToast] = useState('');

  const showToast = useCallback((text) => {
    setToast(text);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(timer);
  }, [toast]);

  const setSession = (value) => {
    setSessionState(value);
    saveSession(value);
  };

  const go = (next) => {
    window.location.hash = next === 'Home' ? '' : next;
    setPage(next);
  };

  useEffect(() => {
    document.title = TITLES[page] || TITLES.Home;
  }, [page]);

  const loadMatch = useCallback(async () => {
    try {
      const rows = await api('/api/matches');
      const demo = rows.find((item) => item.id === 'demo') || null;
      setMatch(demo);
      setSummary(demo?.summary || null);
      setMatchError('');
    } catch (error) {
      setMatchError(error.message);
    }
  }, []);

  const onLiveEvent = useCallback((type, data) => {
    if (type === 'chat') setChatPing(data);
    if (type === 'over') {
      setRefreshKey((value) => value + 1);
      if (data?.overNumber) showToast(`Over ${data.overNumber} complete — ${data.runs} runs (${data.band})`);
    }
    if (type === 'summary') {
      setSummary(data);
      setRefreshKey((value) => value + 1);
      showToast('Innings complete — summary ready');
    }
    if (type === 'reset') {
      setSummary(null);
      setChatPing(null);
      setMatch((current) => (current ? { ...current, status: 'upcoming', score: null, summary: null } : current));
      setResetCount((value) => value + 1);
      setRefreshKey((value) => value + 1);
      showToast('Match restarted from 0/0');
    }
  }, [showToast]);

  const { balls, status, caughtUp } = useBalls('demo', onLiveEvent);
  const phase = phaseOf(match, balls);

  useEffect(() => {
    const sync = () => setPage(pageFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => { loadMatch(); }, [loadMatch, refreshKey]);

  useEffect(() => {
    if (!session?.token) return;
    api('/api/auth/me', { token: session.token }).then((data) => {
      setSessionState((current) => {
        const next = { ...current, user: data.user };
        saveSession(next);
        return next;
      });
    }).catch((error) => {
      if (error.status === 401) setSession(null);
    });
  }, []);

  const connection = caughtUp ? `${status} · ball ${caughtUp}` : status;
  const online = status === 'Connected';

  useEffect(() => {
    if (online && matchError) loadMatch();
  }, [online, matchError, loadMatch]);

  return (
    <div className="flex min-h-dvh flex-col text-slate-950">
      <a href="#main-content" className="skip-link visually-hidden">Skip to main content</a>

      <header className="safe-top sticky top-0 z-30 border-b border-[var(--border)] bg-white/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <button type="button" className="tap flex min-w-0 items-center gap-2 text-left sm:gap-2.5" onClick={() => go('Home')}>
            <span className="sm:hidden"><BallMark size="sm" /></span>
            <span className="hidden sm:inline-flex"><BallMark /></span>
            <span className="min-w-0">
              <span className="font-display block truncate text-base font-extrabold leading-none tracking-tight sm:text-lg">
                Krikbuzz <span className="text-emerald-700">Live</span>
              </span>
              <span className="mt-0.5 block truncate text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500 sm:text-[10px] sm:tracking-[0.18em]">
                Match centre
              </span>
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={page === id ? 'page' : undefined}
                onClick={() => go(id)}
                className={`nav-btn rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                  page === id ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold lg:inline-flex ${
                online ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
              }`}
              role="status"
            >
              <span className={`size-1.5 rounded-full ${online ? 'bg-emerald-600' : 'bg-amber-500'}`} />
              {connection}
            </span>
            {session ? (
              <button
                type="button"
                className="tap inline-flex max-w-[9.5rem] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-xs hover:bg-slate-50 sm:max-w-none sm:px-3 sm:text-sm"
                onClick={() => setSession(null)}
              >
                <span className="truncate">{session.user.name}</span>
                <span className="shrink-0 text-slate-400">·</span>
                <span className="shrink-0">Out</span>
              </button>
            ) : (
              <button
                type="button"
                className="tap shrink-0 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-800 sm:px-3.5 sm:text-sm"
                onClick={() => go('Login')}
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto grid w-full min-w-0 max-w-5xl flex-1 gap-3.5 px-3 py-3.5 sm:gap-4 sm:px-4 sm:py-5">
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            online ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
          }`} role="status">
            <span className={`size-1.5 rounded-full ${online ? 'bg-emerald-600' : 'bg-amber-500'}`} />
            {connection}
          </p>
          <span className="text-[11px] font-semibold text-slate-400">
            {match?.id ? 'Demo T20' : ''}
          </span>
        </div>

        {matchError && page !== 'Login' && <SetupHelp message={matchError} />}
        {page !== 'Login' && (
          <ScoreHero
            match={match}
            ball={balls.at(-1)}
            phase={phase}
            compact={page === 'Chat' || page === 'Ask'}
          />
        )}
        {session?.user.role === 'admin' && page === 'Home' && <AdminBar token={session.token} onChange={loadMatch} />}
        {page === 'Home' && <HomeScreen balls={balls} phase={phase} summary={summary} go={go} />}
        {page === 'Live' && <LiveScreen balls={balls} summary={summary} />}
        {page === 'Predict' && <PredictScreen token={session?.token} go={go} refreshKey={refreshKey} phase={phase} />}
        {page === 'Ranks' && <BoardScreen refreshKey={refreshKey} />}
        {page === 'Chat' && <ChatScreen token={session?.token} go={go} chatPing={chatPing} resetCount={resetCount} />}
        {page === 'Ask' && <AskScreen token={session?.token} go={go} />}
        {page === 'Login' && <LoginScreen setSession={setSession} go={go} />}
      </main>

      <footer className="site-footer mt-6 pb-20 md:mt-10 md:pb-0">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div className="min-w-0">
              <button type="button" onClick={() => go('Home')} className="tap inline-flex items-center gap-2.5 text-left">
                <BallMark size="sm" />
                <span>
                  <span className="font-display block text-lg font-extrabold leading-none tracking-tight text-white">
                    Krikbuzz <span className="text-emerald-300">Live</span>
                  </span>
                  <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300/75">
                    Real-time Match Centre
                  </span>
                </span>
              </button>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-emerald-100/75">
                Live ball-by-ball T20 scoring, over predictions, fan chat, and grounded AI commentary built for every screen.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-950/60 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                <span className={`size-1.5 rounded-full ${online ? 'bg-emerald-400 live-dot' : 'bg-amber-400'}`} />
                {online ? 'Live feed connected' : 'Reconnecting feed'}
              </span>
            </div>

            <nav aria-label="Footer">
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">Match Centre</h2>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-1">
                {NAV.map(([id, label]) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => {
                        go(id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`text-left transition hover:text-white ${page === id ? 'font-bold text-white' : 'text-emerald-100/75'}`}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <div>
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">Built With</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold text-emerald-100/85">
                {['React 19', 'Vite', 'Tailwind CSS', 'Express 5', 'Socket.IO', 'Supabase', 'Gemini AI'].map((tech) => (
                  <li key={tech} className="rounded-full border border-emerald-400/20 bg-white/5 px-2.5 py-1">
                    {tech}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-emerald-100/60">
                Featured fixture: {match?.team_a || 'Mumbai Mavericks'} vs {match?.team_b || 'Delhi Dynamos'}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-emerald-200/65 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Krikbuzz Live. All rights reserved.</p>
            <p>Crafted by <span className="font-semibold text-emerald-100">Harshit Singh</span></p>
          </div>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="toast-pill fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-950 px-4 py-2 text-center text-xs font-bold text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}

      <nav
        aria-label="Mobile"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-[var(--border)] bg-white/95 backdrop-blur-md md:hidden"
      >
        {NAV.map(([id, label]) => {
          const active = page === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => go(id)}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
                active ? 'border-t-2 border-emerald-700 bg-emerald-50/50 text-emerald-800' : 'border-t-2 border-transparent text-slate-500'
              }`}
            >
              <NavIcon name={id} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
