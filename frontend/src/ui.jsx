import { useEffect, useRef } from 'react';
import { ballClass, ballText, battingCard, overTotals, oversText, projectedScore } from './stats.js';

export function BallMark({ size = 'md' }) {
  const dim = size === 'sm' ? 'size-8' : 'size-10';
  const icon = size === 'sm' ? 'size-5' : 'size-6';
  return (
    <span className={`grid ${dim} shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-900 text-white shadow-sm ring-1 ring-emerald-950/10`}>
      <svg viewBox="0 0 32 32" className={icon} aria-hidden="true">
        <circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
        <path d="M7.5 12c5 2.5 12 2.5 17 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
        <path d="M7.5 20c5-2.5 12-2.5 17 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
      </svg>
    </span>
  );
}

export function Ball({ outcome, animate = false }) {
  return (
    <span
      className={`ball-pill shrink-0 ${ballClass(outcome)} ${animate ? 'ball-enter' : ''}`}
      title={outcome === 'W' ? 'Wicket' : outcome === 'wd' ? 'Wide' : outcome === 'nb' ? 'No-ball' : `${outcome} runs`}
    >
      {ballText(outcome)}
    </span>
  );
}

export function Notice({ title, body, tone = 'plain', action = null }) {
  const toneClass = tone === 'error'
    ? 'border-rose-200 bg-rose-50/90 text-rose-950'
    : tone === 'good'
      ? 'border-emerald-200 bg-emerald-50/90 text-emerald-950'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50/90 text-amber-950'
        : 'border-[var(--border)] bg-white text-slate-900';
  return (
    <div className={`rounded-2xl border px-4 py-3.5 shadow-xs ${toneClass}`}>
      <p className="font-semibold">{title}</p>
      {body && <p className="mt-1 text-sm opacity-85">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ count = 3 }) {
  return (
    <div className="space-y-3 p-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <div className="skeleton size-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-1/3" />
            <div className="skeleton h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

function HeroStat({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 backdrop-blur-xs sm:rounded-2xl sm:px-3 sm:py-2.5">
      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-100/80 sm:text-[11px] sm:tracking-[0.1em]">{label}</p>
      <p className="font-display text-base font-bold tabular-nums text-white sm:text-xl">{value}</p>
    </div>
  );
}

export function ScoreHero({ match, ball, phase, compact = false }) {
  const score = ball?.score;
  const runs = score?.runs ?? 0;
  const wickets = score?.wickets ?? 0;
  const legal = score?.legal ?? 0;
  const progress = Math.min(100, (legal / 120) * 100);
  const striker = score?.batters?.[score.striker - 1];
  const partner = score?.batters?.[score.nonStriker - 1];
  const projected = phase === 'live' ? projectedScore(score) : null;
  const phaseLabel = phase === 'live' ? 'Live' : phase === 'completed' ? 'Final' : 'Pre-match';
  const batting = match?.team_a || 'Mumbai Mavericks';
  const bowling = match?.team_b || 'Delhi Dynamos';
  const runRate = score?.runRate != null ? Number(score.runRate).toFixed(2) : '0.00';

  return (
    <section className="hero-board" aria-label="Match scoreboard">
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 bg-black/15 px-3.5 py-2 sm:px-6 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-100 sm:text-[11px] sm:tracking-[0.16em]">T20 · 1st innings</span>
          {match?.id && (
            <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-100 sm:inline">
              Match {match.id}
            </span>
          )}
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${
          phase === 'live'
            ? 'bg-rose-500/90 text-white shadow-xs'
            : phase === 'completed'
              ? 'bg-white/20 text-white'
              : 'bg-emerald-950/50 text-emerald-100'
        }`}>
          <span className={`size-1.5 rounded-full bg-white ${phase === 'live' ? 'live-dot' : ''}`} />
          {phaseLabel}
        </span>
      </div>

      <div className={`relative z-10 ${compact ? 'px-3.5 py-3 sm:px-6 sm:py-3.5' : 'px-3.5 py-4 sm:px-6 sm:py-6'}`}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-emerald-100/90 sm:text-sm">
          <span className="text-white">{batting}</span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-200/70 sm:text-xs">vs</span>
          <span>{bowling}</span>
        </div>

        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1
              key={`${runs}-${wickets}`}
              className={`font-display font-extrabold leading-none tracking-tight text-white tabular-nums ${compact ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-7xl'}`}
            >
              {runs}<span className="mx-0.5 text-emerald-300/60 sm:mx-1">/</span>{wickets}
            </h1>
            {compact && (
              <span className="text-xs font-semibold tabular-nums text-emerald-100 sm:text-sm">
                {score?.overs || '0.0'} ov · RR {runRate}
              </span>
            )}
          </div>

          {!compact && (
            <div className={`grid w-full gap-2 sm:w-auto sm:flex-1 sm:max-w-md ${projected != null ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
              <HeroStat label="Overs" value={score?.overs || '0.0'} />
              <HeroStat label="Run rate" value={runRate} />
              <HeroStat label="Extras" value={score?.extras ?? 0} />
              {projected != null && <HeroStat label="Projected" value={projected} />}
            </div>
          )}
        </div>

        {!compact && (striker || ball?.bowler) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs sm:mt-4 sm:gap-2 sm:text-sm">
            {striker && (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 font-medium text-white backdrop-blur-xs sm:px-3">
                <span className="size-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
                <strong className="truncate font-bold">{striker.name}*</strong>
                <span className="shrink-0 tabular-nums text-emerald-100">{striker.runs} ({striker.balls})</span>
              </span>
            )}
            {partner && (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1 text-emerald-50 sm:px-3">
                <span className="truncate">{partner.name}</span>
                <span className="shrink-0 tabular-nums text-emerald-200/80">{partner.runs} ({partner.balls})</span>
              </span>
            )}
            {ball?.bowler && (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-black/15 px-2.5 py-1 text-emerald-100 sm:px-3">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-300">Bowl</span>
                <span className="truncate font-semibold text-white">{ball.bowler}</span>
              </span>
            )}
          </div>
        )}

        <div className={compact ? 'mt-3' : 'mt-4 sm:mt-5'}>
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75 sm:text-[11px]">
            <span>Innings progress</span>
            <span className="tabular-nums">{legal} / 120 balls</span>
          </div>
          <div
            className="relative h-2 overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-label="Innings progress"
            aria-valuenow={legal}
            aria-valuemin={0}
            aria-valuemax={120}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-white transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          {!compact && (
            <div className="mt-1 flex justify-between text-[10px] font-semibold tabular-nums text-emerald-200/60" aria-hidden="true">
              <span>0</span>
              <span>5 ov</span>
              <span>10 ov</span>
              <span>15 ov</span>
              <span>20 ov</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function OverMomentumChart({ balls }) {
  const totals = overTotals(balls);
  if (!totals.length) return null;
  const maxRuns = Math.max(12, ...totals.map((item) => item.runs));
  const bestOver = totals.reduce((best, item) => (item.runs > best.runs ? item : best), totals[0]);

  return (
    <figure className="card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-slate-900">Over momentum</h2>
        <figcaption className="text-xs font-medium text-slate-500">
          Best: Over {bestOver.over} ({bestOver.runs} runs)
        </figcaption>
      </div>
      <div className="flex h-28 items-end gap-1.5 overflow-x-auto pb-1 soft-scroll" role="img" aria-label={`Bar chart showing runs scored across ${totals.length} overs`}>
        {totals.map((item) => {
          const pct = Math.max(8, Math.round((item.runs / maxRuns) * 100));
          const isBig = item.runs >= 11;
          const isWicket = item.wickets > 0;
          return (
            <div key={item.over} className="group flex min-w-[2rem] flex-1 flex-col items-center gap-1">
              <span className="text-[11px] font-bold tabular-nums text-slate-600">{item.runs}</span>
              <div className="flex h-20 w-full items-end justify-center rounded-lg bg-slate-100/80 p-0.5">
                <div
                  className={`relative w-full max-w-[1.6rem] rounded-md transition-[height] duration-300 ${
                    isWicket
                      ? 'bg-gradient-to-t from-rose-600 to-rose-400'
                      : isBig
                        ? 'bg-gradient-to-t from-emerald-800 to-emerald-500'
                        : 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                  }`}
                  style={{ height: `${pct}%` }}
                  title={`Over ${item.over}: ${item.runs} runs${item.wickets ? `, ${item.wickets} wkt` : ''}`}
                />
              </div>
              <span className="text-[10px] font-semibold tabular-nums text-slate-400">{item.over}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-emerald-500" />Steady over</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-emerald-800" />11+ runs</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-rose-500" />Wicket over</span>
      </div>
    </figure>
  );
}

export function BattingTable({ score }) {
  const rows = battingCard(score);
  if (!rows.length) {
    return <Notice title="Yet to bat" body="The batting scorecard updates automatically as soon as the first ball is bowled." />;
  }
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <h2 id="batting-table-heading" className="font-display text-lg font-bold text-slate-900">Batting</h2>
        <span className="text-xs font-semibold tabular-nums text-slate-500">
          {score.runs}/{score.wickets} ({score.overs || '0.0'})
        </span>
      </div>
      <div tabIndex="0" role="region" aria-labelledby="batting-table-heading" className="table-wrapper soft-scroll">
        <table className="data-table">
          <caption className="visually-hidden">Batting scorecard</caption>
          <thead className="text-[11px] uppercase tracking-wider text-slate-500 sm:text-xs">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold sm:px-5">Batter</th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold sm:px-2.5">R</th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold sm:px-2.5">B</th>
              <th scope="col" className="hidden px-2.5 py-2.5 text-right font-semibold sm:table-cell">4s</th>
              <th scope="col" className="hidden px-2.5 py-2.5 text-right font-semibold sm:table-cell">6s</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold sm:px-5">SR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((batter) => {
              const strikeRate = batter.balls ? ((batter.runs / batter.balls) * 100).toFixed(1) : '0.0';
              const isStriker = batter.n === score.striker;
              const atCrease = !batter.out && (isStriker || batter.n === score.nonStriker);
              return (
                <tr key={batter.name} className="border-t border-slate-100">
                  <th scope="row" className="border-t border-slate-100 px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3">
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      {isStriker && <span className="size-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />}
                      <span>{batter.name}{isStriker ? '*' : ''}</span>
                      <span className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        batter.out
                          ? 'bg-slate-100 text-slate-500'
                          : atCrease
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'hidden'
                      }`}>
                        {batter.out ? 'out' : atCrease ? 'not out' : ''}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium tabular-nums text-slate-400 sm:hidden">
                      {batter.fours || 0}×4 · {batter.sixes || 0}×6
                    </span>
                  </th>
                  <td className="border-t border-slate-100 px-2 py-2.5 text-right font-bold tabular-nums text-slate-950 sm:px-2.5 sm:py-3">{batter.runs}</td>
                  <td className="border-t border-slate-100 px-2 py-2.5 text-right tabular-nums text-slate-600 sm:px-2.5 sm:py-3">{batter.balls}</td>
                  <td className="hidden border-t border-slate-100 px-2.5 py-3 text-right tabular-nums text-slate-600 sm:table-cell">{batter.fours || 0}</td>
                  <td className="hidden border-t border-slate-100 px-2.5 py-3 text-right tabular-nums text-slate-600 sm:table-cell">{batter.sixes || 0}</td>
                  <td className="border-t border-slate-100 px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">{strikeRate}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border)] bg-slate-50/70 px-4 py-2.5 text-xs font-medium text-slate-600 sm:px-5">
        <span>Extras: <strong className="tabular-nums text-slate-900">{score.extras || 0}</strong></span>
        <span>Total: <strong className="tabular-nums text-slate-900">{score.runs}/{score.wickets}</strong></span>
      </div>
    </div>
  );
}

export function BowlingTable({ rows }) {
  if (!rows.length) return null;
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <h2 id="bowling-table-heading" className="font-display text-lg font-bold text-slate-900">Bowling</h2>
      </div>
      <div tabIndex="0" role="region" aria-labelledby="bowling-table-heading" className="table-wrapper soft-scroll">
        <table className="data-table">
          <caption className="visually-hidden">Bowling figures</caption>
          <thead className="text-[11px] uppercase tracking-wider text-slate-500 sm:text-xs">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold sm:px-5">Bowler</th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold sm:px-2.5">O</th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold sm:px-2.5">R</th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold sm:px-2.5">W</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold sm:px-5">Econ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((bowler) => {
              const economy = bowler.balls ? ((bowler.runs * 6) / bowler.balls).toFixed(2) : '–';
              return (
                <tr key={bowler.name}>
                  <th scope="row" className="border-t border-slate-100 px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3">{bowler.name}</th>
                  <td className="border-t border-slate-100 px-2 py-2.5 text-right tabular-nums text-slate-600 sm:px-2.5 sm:py-3">{oversText(bowler.balls)}</td>
                  <td className="border-t border-slate-100 px-2 py-2.5 text-right tabular-nums text-slate-700 sm:px-2.5 sm:py-3">{bowler.runs}</td>
                  <td className="border-t border-slate-100 px-2 py-2.5 text-right font-bold tabular-nums text-slate-950 sm:px-2.5 sm:py-3">{bowler.wickets}</td>
                  <td className="border-t border-slate-100 px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">{economy}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, onCancel, destructive = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = ref.current;
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = '';
    if (choice === 'confirm') onConfirm?.();
    else onCancel?.();
  }

  return (
    <dialog ref={ref} aria-labelledby="confirm-dialog-title" onClose={handleClose}>
      <div className="p-5 sm:p-6">
        <h1 id="confirm-dialog-title" className="font-display text-xl font-bold text-slate-950">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="submit" value="cancel" autoFocus className={quietButton}>{cancelLabel}</button>
          <button
            type="submit"
            value="confirm"
            className={destructive
              ? 'tap rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50'
              : buttonClass}
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
}

export const buttonClass = 'tap inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50';
export const quietButton = 'tap inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
export const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/12';
