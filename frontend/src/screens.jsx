import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { boundaryCounts, bowlingCard, choiceLabel, latestOver, outcomeLabel } from './stats.js';
import {
  Ball, BattingTable, BowlingTable, ConfirmDialog, Notice, OverMomentumChart, SkeletonRows,
  buttonClass, fieldClass, quietButton,
} from './ui.jsx';

export function HomeScreen({ balls, phase, summary, go }) {
  const over = latestOver(balls);
  const recent = balls.slice(-6).reverse();
  const counts = boundaryCounts(balls);
  const latestScore = balls.at(-1)?.score;

  return (
    <div className="view-enter grid min-w-0 gap-4 lg:grid-cols-[1.42fr_0.82fr]">
      <div className="min-w-0 space-y-4">
        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">{over.title}</h2>
              {over.balls.length > 0 && (
                <p className="text-xs font-medium text-slate-500 tabular-nums">{over.runs} run{over.runs === 1 ? '' : 's'} this over</p>
              )}
            </div>
            <button
              type="button"
              className="tap rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              onClick={() => go('Live')}
            >
              Full scorecard →
            </button>
          </div>
          {over.balls.length ? (
            <div className="flex gap-2 overflow-x-auto pb-1 soft-scroll">
              {over.balls.map((ball, index) => (
                <Ball key={ball.seq} outcome={ball.outcome} animate={index === over.balls.length - 1} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-sm text-slate-500">
              Waiting for the first ball to be bowled.
            </div>
          )}
        </section>

        <OverMomentumChart balls={balls} />

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
            <h2 className="font-display text-lg font-bold text-slate-900">Recent balls</h2>
            {balls.length > 0 && (
              <span className="text-xs font-semibold tabular-nums text-slate-500">Latest {recent.length} of {balls.length}</span>
            )}
          </div>
          {recent.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="font-semibold text-slate-800">No balls bowled yet</p>
              <p className="mt-1 text-sm text-slate-500">An admin can press <strong>Start demo</strong> to launch live ball-by-ball action.</p>
            </div>
          ) : (
            <ul>
              {recent.map((ball, idx) => (
                <li
                  key={ball.seq}
                  className={`flex gap-3.5 border-t border-slate-100 px-4 py-3.5 first:border-t-0 sm:px-5 ${idx === 0 ? 'bg-emerald-50/35' : ''}`}
                >
                  <Ball outcome={ball.outcome} animate={idx === 0} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        <span className="tabular-nums text-emerald-800">{ball.over}</span> · {outcomeLabel(ball.outcome)} · {ball.batsman}
                      </p>
                      <span className="text-[11px] font-semibold tabular-nums text-slate-400">#{ball.seq}</span>
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{ball.commentary || `${ball.bowler} to ${ball.batsman}`}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="min-w-0 space-y-4">
        {summary && <SummaryCard summary={summary} />}

        <section className="card p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Innings snapshot</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-emerald-50/80 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800/80">Fours</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-emerald-950">{counts.fours}</p>
            </div>
            <div className="rounded-xl bg-emerald-900 p-3 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">Sixes</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">{counts.sixes}</p>
            </div>
            <div className="rounded-xl bg-slate-100/90 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Dot balls</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-slate-900">{counts.dots}</p>
            </div>
            <div className="rounded-xl bg-rose-50/90 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Wickets</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-rose-900">{latestScore?.wickets ?? 0}</p>
            </div>
          </div>
        </section>

        <section className="card card-interactive p-4 sm:p-5">
          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Fan game
          </span>
          <h2 className="mt-2 font-display text-lg font-bold text-slate-900">Predict the next over</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Lock in a run band before the over begins. Exact hits earn <strong>10 pts</strong>, neighbouring bands earn <strong>3 pts</strong>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={() => go('Predict')}>Make a pick</button>
            <button type="button" className={quietButton} onClick={() => go('Chat')}>Open fan chat</button>
          </div>
          {phase === 'upcoming' && (
            <p className="mt-3 text-xs font-medium text-emerald-800">Over 1 stays open until the first legal ball is bowled.</p>
          )}
        </section>

        <section className="card card-interactive p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Ask match AI</h2>
          <p className="mt-1 text-sm text-slate-600">Get grounded answers directly from the live scorebook stored in Supabase.</p>
          <button type="button" className={`${quietButton} mt-3 w-full`} onClick={() => go('Ask')}>
            Ask a question →
          </button>
        </section>
      </aside>
    </div>
  );
}

export function SummaryCard({ summary }) {
  return (
    <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-xs sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-emerald-950">
          {summary.ai ? 'AI innings summary' : 'Innings summary'}
        </h2>
        <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
          Final
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-800">{summary.text}</p>
      <ul className="mt-3 space-y-1.5 text-sm font-semibold text-emerald-900">
        {(summary.highlights || []).map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LiveScreen({ balls, summary }) {
  const score = balls.at(-1)?.score;
  return (
    <div className="view-enter grid min-w-0 gap-4 lg:grid-cols-[1.08fr_0.92fr]">
      <div className="min-w-0 space-y-4">
        <BattingTable score={score} />
        <BowlingTable rows={bowlingCard(balls)} />
        {summary && <SummaryCard summary={summary} />}
      </div>
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Ball by ball</h2>
          <span className="text-xs font-semibold tabular-nums text-slate-500">{balls.length} balls</span>
        </div>
        {balls.length === 0 && (
          <div className="px-5 py-8 text-center text-sm text-slate-500">Waiting for the first ball.</div>
        )}
        <ol className="max-h-[44rem] overflow-y-auto soft-scroll">
          {[...balls].reverse().map((ball, idx) => (
            <li key={ball.seq} className={`flex gap-3 border-t border-slate-100 px-4 py-3.5 first:border-t-0 sm:px-5 ${idx === 0 ? 'bg-emerald-50/30' : ''}`}>
              <Ball outcome={ball.outcome} animate={idx === 0} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900">
                  <span className="tabular-nums text-emerald-800">{ball.over}</span> · {outcomeLabel(ball.outcome)}
                  <span className="ml-2 font-medium tabular-nums text-slate-400">#{ball.seq}</span>
                </p>
                <p className="text-xs font-semibold text-slate-500">{ball.batsman} · {ball.bowler}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{ball.commentary || 'Commentary arriving…'}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const OPTIONS = [
  { id: '0-5', title: '0–5', hint: 'Quiet over', detail: 'Tight bowling' },
  { id: '6-10', title: '6–10', hint: 'Steady over', detail: 'Balanced scoring' },
  { id: '11+', title: '11+', hint: 'Big over', detail: 'Boundary rush' },
];

export function PredictScreen({ token, go, refreshKey, phase }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    api('/api/matches/demo/predictions', { token }).then((data) => {
      if (!ignore) {
        setInfo(data);
        setError('');
      }
    }).catch((err) => {
      if (!ignore) setError(err.message);
    });
    return () => { ignore = true; };
  }, [token, refreshKey]);

  const mineForOpen = info?.mine?.find((item) => item.overNumber === info.openOver);

  async function pick(choice) {
    if (!token) return go('Login');
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await api('/api/matches/demo/predictions', { method: 'POST', token, body: { choice } });
      setMessage(`Locked in for over ${saved.overNumber}: ${choiceLabel(saved.choice)}`);
      const data = await api('/api/matches/demo/predictions', { token });
      setInfo(data);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="view-enter mx-auto w-full min-w-0 max-w-xl space-y-4">
      <section className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-slate-900">Predict the next over</h2>
          {info?.openOver ? (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
              Over {info.openOver} open
            </span>
          ) : info ? (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">Closed</span>
          ) : null}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          One prediction per over, locked once that over starts. Extras count. Score <strong>10 pts</strong> for exact match or <strong>3 pts</strong> for an adjacent band.
        </p>

        {!info && !error && <SkeletonRows count={1} />}

        {mineForOpen && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-900">
            Locked pick for Over {info.openOver}: {choiceLabel(mineForOpen.choice)}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {OPTIONS.map((option) => {
            const selected = mineForOpen?.choice === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                className={`tap min-w-0 rounded-2xl border px-1.5 py-4 text-center transition sm:px-2 sm:py-6 ${
                  selected
                    ? 'border-emerald-700 bg-emerald-700 text-white shadow-md'
                    : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-600 hover:bg-emerald-50/50 disabled:opacity-50'
                }`}
                disabled={busy || !info?.openOver || !!mineForOpen}
                onClick={() => pick(option.id)}
              >
                <span className="block font-display text-lg font-extrabold tabular-nums sm:text-2xl">{option.title}</span>
                <span className={`mt-1 block text-[11px] font-semibold sm:text-xs ${selected ? 'text-emerald-100' : 'text-slate-600'}`}>{option.hint}</span>
                <span className={`mt-0.5 hidden text-[11px] sm:block ${selected ? 'text-emerald-200' : 'text-slate-400'}`}>{option.detail}</span>
              </button>
            );
          })}
        </div>

        {!token && (
          <button type="button" className={`${buttonClass} mt-4 w-full`} onClick={() => go('Login')}>
            Sign in to lock a prediction
          </button>
        )}
        {message && <p className="mt-3 text-sm font-semibold text-emerald-800" role="status">{message}</p>}
        {error && <p className="mt-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Your picks</h2>
          <span className="text-xs font-semibold tabular-nums text-slate-500">{info?.mine?.length || 0} total</span>
        </div>
        {!info?.mine?.length && (
          <p className="px-5 py-6 text-center text-sm text-slate-500">You have not predicted an over yet.</p>
        )}
        <ul>
          {(info?.mine || []).map((item) => (
            <li key={item.overNumber} className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm first:border-t-0 sm:px-5">
              <span className="font-semibold text-slate-800">
                Over {item.overNumber} <span className="mx-1 text-slate-300">·</span> {choiceLabel(item.choice)}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                item.points === 10
                  ? 'bg-emerald-700 text-white'
                  : item.points === 3
                    ? 'bg-emerald-100 text-emerald-900'
                    : item.points === 0
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-amber-50 text-amber-800'
              }`}>
                {item.points == null
                  ? (phase === 'completed' ? 'Not scored' : 'Pending')
                  : `${item.points} pts · ${item.actualRuns}r`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function BoardScreen({ refreshKey }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    api('/api/matches/demo/leaderboard').then((data) => {
      if (!ignore) {
        setRows(data);
        setError('');
      }
    }).catch((err) => {
      if (!ignore) setError(err.message);
    });
    return () => { ignore = true; };
  }, [refreshKey]);

  if (error) return <div className="view-enter"><Notice tone="error" title="Leaderboard unavailable" body={error} /></div>;
  if (!rows) return <div className="view-enter card"><SkeletonRows count={4} /></div>;
  if (!rows.length) {
    return (
      <div className="view-enter">
        <Notice title="No fans on the board yet" body="Predict an over and your score will appear here automatically once the over completes." />
      </div>
    );
  }

  return (
    <section className="view-enter card overflow-hidden">
      <div className="border-b border-[var(--border)] px-4 py-3.5 sm:px-5">
        <h2 className="font-display text-xl font-bold text-slate-900">Leaderboard</h2>
        <p className="text-sm text-slate-500">Live prediction rankings for this match.</p>
      </div>
      <ol>
        {rows.map((row) => {
          const badge = row.rank === 1
            ? 'bg-emerald-700 text-white shadow-sm'
            : row.rank === 2
              ? 'bg-emerald-100 text-emerald-950'
              : row.rank === 3
                ? 'bg-amber-100 text-amber-950'
                : 'bg-slate-100 text-slate-700';
          return (
            <li key={`${row.rank}-${row.name}`} className="flex items-center gap-3.5 border-t border-slate-100 px-4 py-3.5 first:border-t-0 sm:px-5">
              <span className={`grid size-9 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold tabular-nums ${badge}`}>
                {row.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-slate-900">{row.name}</p>
                <p className="text-xs font-medium text-slate-500">{row.correct} exact prediction{row.correct === 1 ? '' : 's'}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-xl font-extrabold tabular-nums text-emerald-900">{row.points}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">pts</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function ChatScreen({ token, go, chatPing, resetCount }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    api('/api/matches/demo/chat').then((rows) => {
      if (!ignore) {
        setMessages(rows);
        setError('');
      }
    }).catch((err) => {
      if (!ignore) setError(err.message);
    }).finally(() => {
      if (!ignore) setLoading(false);
    });
    return () => { ignore = true; };
  }, [resetCount]);

  useEffect(() => {
    if (!chatPing) return;
    setMessages((current) => (current.some((item) => item.id === chatPing.id) ? current : [...current, chatPing]));
  }, [chatPing]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  async function send(event) {
    event.preventDefault();
    if (!token) return go('Login');
    const message = text.trim();
    if (!message) return;
    setSending(true);
    setError('');
    try {
      const saved = await api('/api/matches/demo/chat', { method: 'POST', token, body: { message } });
      setMessages((current) => (current.some((item) => item.id === saved.id) ? current : [...current, saved]));
      setText('');
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  }

  return (
    <section className="view-enter card flex max-h-[68dvh] min-h-[25rem] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Fan chat</h2>
          <p className="text-xs text-slate-500">Live room · Moderated · 5 messages per 10 seconds</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
          {messages.length} msg
        </span>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 soft-scroll sm:px-5">
        {loading && <SkeletonRows count={3} />}
        {!loading && messages.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500">No messages yet. Say hello to the fans!</p>
        )}
        {messages.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/75 px-3.5 py-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">{item.username}</p>
            <p className="mt-0.5 text-sm text-slate-900">{item.message}</p>
          </article>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-[var(--border)] bg-white p-3 sm:p-4">
        <label htmlFor="chat-input" className="visually-hidden">Chat message</label>
        <input
          id="chat-input"
          className={`${fieldClass} min-w-0 flex-1`}
          value={text}
          maxLength={200}
          placeholder={token ? 'Message the fans…' : 'Sign in to join the chat'}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className={`${buttonClass} shrink-0`} disabled={sending}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
    </section>
  );
}

const SAMPLE_QUESTIONS = [
  'What is the current score and run rate?',
  'Who is on strike right now?',
  'Which bowler has taken the most wickets?',
  'How many boundaries have been hit?',
];

export function AskScreen({ token, go }) {
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function askText(raw) {
    if (!token) return go('Login');
    const text = raw.trim();
    if (!text) return;
    setBusy(true);
    setError('');
    setThread((current) => [...current, { role: 'you', text }]);
    setQuestion('');
    try {
      const data = await api('/api/matches/demo/ask', { method: 'POST', token, body: { question: text } });
      setThread((current) => [...current, { role: 'ai', text: data.answer }]);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  function onSubmit(event) {
    event.preventDefault();
    askText(question);
  }

  return (
    <section className="view-enter mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-3.5">
      <div className="card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-900">
            Grounded AI
          </span>
          <h2 className="font-display text-lg font-bold text-slate-900">Ask about this match</h2>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Every answer is grounded strictly in the stored score, batters, bowlers, and recent balls. Missing facts are never guessed.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={busy}
              onClick={() => askText(sample)}
              className="tap rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {thread.length === 0 && (
          <Notice
            title="Tap a quick question above or type your own"
            body={token ? 'Answers appear below within a couple of seconds.' : 'Sign in first to ask the match assistant.'}
          />
        )}
        {thread.map((item, index) => (
          <article
            key={index}
            className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-xs ${
              item.role === 'you'
                ? 'ml-auto max-w-[90%] border-slate-200 bg-white text-slate-900'
                : 'mr-auto max-w-[92%] border-emerald-200 bg-emerald-50 text-emerald-950'
            }`}
          >
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider opacity-65">
              {item.role === 'you' ? 'You' : 'Krikbuzz Assistant'}
            </p>
            <p>{item.text}</p>
          </article>
        ))}
        {busy && <p className="text-sm font-medium text-emerald-800">Checking the live scorebook…</p>}
      </div>

      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="ask-input" className="visually-hidden">Match question</label>
        <input
          id="ask-input"
          className={`${fieldClass} min-w-0 flex-1`}
          value={question}
          maxLength={500}
          placeholder={token ? 'Ask about players, overs, or score…' : 'Sign in to ask a question'}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" className={`${buttonClass} shrink-0`} disabled={busy}>
          {busy ? 'Asking…' : 'Ask'}
        </button>
      </form>
      {error && <p className="text-sm font-semibold text-rose-700" role="alert">{error}</p>}
    </section>
  );
}

export function LoginScreen({ setSession, go }) {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api(`/api/auth/${signup ? 'signup' : 'login'}`, { method: 'POST', body: form });
      setSession(data);
      go('Home');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="view-enter card mx-auto my-4 grid max-w-md gap-4 p-6 sm:p-7">
      <div>
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
          {signup ? 'New fan' : 'Sign in'}
        </span>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-950">
          {signup ? 'Create your fan account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          New accounts start as fans. Admin controls are granted in the Supabase <code>users</code> table.
        </p>
      </div>

      {signup && (
        <div className="grid gap-1.5">
          <label htmlFor="auth-name" className="text-sm font-semibold text-slate-800">Full name</label>
          <input
            id="auth-name"
            required
            className={fieldClass}
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </div>
      )}

      <div className="grid gap-1.5">
        <label htmlFor="auth-email" className="text-sm font-semibold text-slate-800">Email</label>
        <input
          id="auth-email"
          required
          className={fieldClass}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="auth-password" className="text-sm font-semibold text-slate-800">Password</label>
        {signup && <span id="password-hint" className="text-xs text-slate-500">Use at least 6 characters.</span>}
        <input
          id="auth-password"
          required
          minLength={6}
          className={fieldClass}
          type="password"
          autoComplete={signup ? 'new-password' : 'current-password'}
          aria-describedby={signup ? 'password-hint' : undefined}
          placeholder="••••••••"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
      </div>

      {error && <p className="text-sm font-semibold text-rose-700" role="alert">{error}</p>}

      <button type="submit" className={buttonClass} disabled={busy}>
        {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
      </button>
      <button
        type="button"
        className="text-sm font-semibold text-emerald-800 hover:underline"
        onClick={() => {
          setSignup(!signup);
          setError('');
        }}
      >
        {signup ? 'I already have an account' : 'Need an account? Sign up'}
      </button>
    </form>
  );
}

export function AdminBar({ token, onChange }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function run(restart) {
    setBusy(true);
    setMessage('');
    try {
      const data = await api('/api/matches/demo/simulate', {
        method: 'POST',
        token,
        body: restart ? { restart: true } : {},
      });
      setMessage(data.status === 'already running'
        ? 'The demo simulator is already running.'
        : 'Demo match active — a new ball is bowled every 3 seconds.');
      onChange?.();
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  return (
    <>
      <section className="flex flex-col gap-3 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/75 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-emerald-950">Admin controls</h2>
          <p className="text-xs text-emerald-900/80">Start the live simulator or reset the innings to 0/0.</p>
          {message && <p className="mt-1.5 text-xs font-semibold text-emerald-900" role="status">{message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <button type="button" className={`${buttonClass} w-full sm:w-auto`} disabled={busy} onClick={() => run(false)}>Start demo</button>
          <button type="button" className={`${quietButton} w-full sm:w-auto`} disabled={busy} onClick={() => setConfirmOpen(true)}>Restart demo</button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title="Restart the demo match?"
        description="This permanently clears all balls, predictions, chat messages, and AI commentary for the demo match. User accounts stay intact."
        confirmLabel="Restart innings"
        cancelLabel="Keep match"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          run(true);
        }}
      />
    </>
  );
}
