import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { SPOT_PRACTICE, SPOT_ROUNDS, type SpotDiffView as V, type SpotPuzzle } from '@mindlock/core';
import { useAssetUrl, type AssetId } from '../assets';
import { TeamTag, nameOf, teamOf } from '../components/common';
import { Mascot } from '../fx';
import { useStore } from '../store';
import { PhaseBanner, type GameViewProps } from './shared';

const PUZZLES: SpotPuzzle[] = [SPOT_PRACTICE, ...SPOT_ROUNDS];
const puzzleOf = (id: string) => PUZZLES.find((p) => p.id === id)!;

/* ---------- 이미지가 아직 없을 때: 코드로 그린 연습용 그림 ---------- */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rand(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const COLORS = ['#f43f5e', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#22d3ee', '#f5f5f4'];
type Shape = 'circle' | 'square' | 'triangle' | 'star';
const SHAPES: Shape[] = ['circle', 'square', 'triangle', 'star'];

function ShapeEl({ shape, x, y, s, color }: { shape: Shape; x: number; y: number; s: number; color: string }) {
  if (shape === 'circle') return <circle cx={x} cy={y} r={s / 2} fill={color} stroke="#0b0f1a" strokeWidth={4} />;
  if (shape === 'square') return <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={8} fill={color} stroke="#0b0f1a" strokeWidth={4} />;
  if (shape === 'triangle') return <polygon points={`${x},${y - s / 2} ${x + s / 2},${y + s / 2} ${x - s / 2},${y + s / 2}`} fill={color} stroke="#0b0f1a" strokeWidth={4} />;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? s / 4.5 : s / 2;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}`;
  }).join(' ');
  return <polygon points={pts} fill={color} stroke="#0b0f1a" strokeWidth={4} />;
}

function FallbackScene({ puzzle, variant }: { puzzle: SpotPuzzle; variant: 'a' | 'b' }) {
  const { deco, objs, bg } = useMemo(() => {
    const r = rand(hash(puzzle.id));
    const bg = [`hsl(${Math.floor(r() * 360)} 35% 22%)`, `hsl(${Math.floor(r() * 360)} 40% 12%)`];
    const deco: { shape: Shape; x: number; y: number; s: number; color: string }[] = [];
    for (let tries = 0; deco.length < 26 && tries < 800; tries++) {
      const x = 0.05 + r() * 0.9;
      const y = 0.06 + r() * 0.88;
      if (puzzle.diffs.some((d) => Math.hypot((x - d.x) * 1.5, y - d.y) < d.r + 0.07)) continue;
      if (deco.some((o) => Math.hypot((x - o.x / 1536) * 1.5, y - o.y / 1024) < 0.11)) continue;
      deco.push({ shape: SHAPES[Math.floor(r() * 4)]!, x: x * 1536, y: y * 1024, s: 50 + r() * 50, color: COLORS[Math.floor(r() * COLORS.length)]! });
    }
    const objs = puzzle.diffs.map((d) => {
      const shape = SHAPES[Math.floor(r() * 4)]!;
      const color = COLORS[Math.floor(r() * COLORS.length)]!;
      const alt = COLORS.find((c) => c !== color && r() > 0.5) ?? COLORS[(COLORS.indexOf(color) + 3) % COLORS.length]!;
      const altShape = SHAPES[(SHAPES.indexOf(shape) + 1 + Math.floor(r() * 3)) % 4]!;
      return { d, shape, color, alt, altShape, s: d.r * 1024 * 0.9 };
    });
    return { deco, objs, bg };
  }, [puzzle]);
  return (
    <svg viewBox="0 0 1536 1024" className="h-full w-full" role="img" aria-label={`${puzzle.title} 연습용 그림`}>
      <defs>
        <linearGradient id={`bg-${puzzle.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg[0]} />
          <stop offset="1" stopColor={bg[1]} />
        </linearGradient>
      </defs>
      <rect width="1536" height="1024" fill={`url(#bg-${puzzle.id})`} />
      {deco.map((o, i) => (
        <ShapeEl key={i} {...o} />
      ))}
      {objs.map(({ d, shape, color, alt, altShape, s }, i) => {
        const x = d.x * 1536;
        const y = d.y * 1024;
        if (variant === 'a') return d.kind === 'added' ? null : <ShapeEl key={i} shape={shape} x={x} y={y} s={s} color={color} />;
        if (d.kind === 'missing') return null;
        if (d.kind === 'color') return <ShapeEl key={i} shape={shape} x={x} y={y} s={s} color={alt} />;
        if (d.kind === 'shape') return <ShapeEl key={i} shape={altShape} x={x} y={y} s={s} color={color} />;
        if (d.kind === 'moved') return <ShapeEl key={i} shape={shape} x={x + s * 0.4} y={y} s={s} color={color} />;
        return <ShapeEl key={i} shape={shape} x={x} y={y} s={s} color={color} />;
      })}
    </svg>
  );
}

/** 문제 그림: 이미지(spot-diff.<id>-a/b)가 있으면 이미지, 없으면 코드로 그린 그림 */
function Scene({ puzzle, variant }: { puzzle: SpotPuzzle; variant: 'a' | 'b' }) {
  const url = useAssetUrl(`spot-diff.${puzzle.id}-${variant}` as AssetId);
  return url ? <img src={url} alt={`${puzzle.title} ${variant === 'a' ? '처음 그림' : '달라진 그림'}`} className="h-full w-full object-cover" draggable={false} /> : <FallbackScene puzzle={puzzle} variant={variant} />;
}

/** 남은 시간 막대 */
function TimeBar({ endsAt, totalMs, tone }: { endsAt: number | null; totalMs: number; tone: 'gold' | 'cyan' }) {
  const offset = useStore((s) => s.offset);
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 200);
    return () => clearInterval(t);
  }, []);
  if (endsAt === null) return null;
  const left = Math.max(0, endsAt - (Date.now() + offset));
  const pct = Math.min(100, (left / totalMs) * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full transition-[width] duration-200 ${tone === 'gold' ? 'bg-gradient-to-r from-champagne-600 to-champagne-300' : 'bg-gradient-to-r from-cyan-600 to-cyan-300'} ${left < 10_000 ? 'animate-pulse' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`font-game w-12 text-right text-xl ${left < 10_000 ? 'text-rose-300' : 'text-champagne-100'}`}>{Math.ceil(left / 1000)}초</span>
    </div>
  );
}

/** 정답 표시: 정답 영역을 감싸는 둥근 테두리 (그림 위 %) */
function Ring({ box, color, dashed, label, pop }: { box: [number, number, number, number]; color: string; dashed?: boolean; label?: string; pop?: boolean }) {
  const pad = 0.012;
  const [x0, y0, x1, y1] = box;
  return (
    <div
      className={`pointer-events-none absolute rounded-[40%] ${pop ? 'pop' : ''}`}
      style={{
        left: `${(x0 - pad) * 100}%`,
        top: `${(y0 - pad * 1.5) * 100}%`,
        width: `${(x1 - x0 + pad * 2) * 100}%`,
        height: `${(y1 - y0 + pad * 3) * 100}%`,
        border: `4px ${dashed ? 'dashed' : 'solid'} ${color}`,
        boxShadow: dashed ? undefined : `0 0 14px ${color}`,
      }}
    >
      {label && <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-xs text-white">{label}</span>}
    </div>
  );
}

/** 우리 팀이 친 동그라미: 끌면 옮기기, 그냥 누르면 지우기 */
function MarkDot({ mark, color, name, editable, boxRef, onMove, onRemove }: {
  mark: { id: number; x: number; y: number };
  color: string;
  name: string;
  editable: boolean;
  boxRef: RefObject<HTMLDivElement | null>;
  onMove: (x: number, y: number) => void;
  onRemove: () => void;
}) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ cx: number; cy: number; moved: boolean } | null>(null);
  const toPos = (e: PointerEvent<HTMLDivElement>) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const x = drag?.x ?? mark.x;
  const y = drag?.y ?? mark.y;
  return (
    <div
      className={`mark-dot absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${editable ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: '9%', aspectRatio: '1', border: `4px solid ${color}`, boxShadow: `0 0 0 2px rgba(0,0,0,0.55), 0 0 14px ${color}`, touchAction: 'none' }}
      title={editable ? '끌어서 옮기기 · 누르면 지우기' : undefined}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if (!editable) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { cx: e.clientX, cy: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        if (Math.hypot(e.clientX - start.current.cx, e.clientY - start.current.cy) > 6) start.current.moved = true;
        if (start.current.moved) setDrag(toPos(e));
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        const moved = start.current.moved;
        start.current = null;
        if (moved) {
          const p = toPos(e);
          setDrag(null);
          onMove(p.x, p.y);
        } else onRemove();
      }}
    >
      <span className="pointer-events-none absolute left-1/2 top-full mt-0.5 -translate-x-1/2 whitespace-nowrap rounded bg-black/75 px-1 text-[10px] text-white">{name}</span>
    </div>
  );
}

export function SpotDiffView({ view, match, act }: GameViewProps<V>) {
  const my = match.me.teamId;
  const myTeam = teamOf(match, my);
  const puzzle = puzzleOf(view.puzzleId);
  const box = useRef<HTMLDivElement>(null);
  const isPractice = !!match.game?.practice;
  const memorizeMs = isPractice ? 20_000 : 60_000;
  const findMs = isPractice ? 30_000 : 60_000;
  const full = view.myMarks.length >= view.diffCount;
  const color = myTeam?.color ?? '#22d3ee';

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (view.phase !== 'find' || !box.current) return;
    if (full) {
      useStore.getState().setToast(`동그라미는 ${view.diffCount}개까지예요. 옮기거나 지운 뒤 다시 쳐 주세요.`);
      return;
    }
    const rect = box.current.getBoundingClientRect();
    act({ type: 'mark', x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)), y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)) });
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="ribbon py-0.5 text-sm">{isPractice ? '연습' : `라운드 ${view.round} / ${view.totalRounds}`}</span>
        <span className="font-game text-xl text-champagne-100">{view.title}</span>
      </div>
      <span className={`font-game rounded-full px-3 py-1 text-base ${view.phase === 'memorize' ? 'bg-champagne-500 text-ink' : view.phase === 'find' ? 'bg-cyan-500 text-ink' : 'bg-slate-700 text-slate-100'}`}>
        {view.phase === 'memorize' ? '👀 외우는 시간' : view.phase === 'find' ? `⭕ 달라진 곳 ${view.diffCount}곳에 동그라미` : view.phase === 'reveal' ? '✅ 채점 결과' : '🏁 끝'}
      </span>
    </div>
  );

  if (view.phase === 'reveal' && view.answers) {
    const results = view.myMarkResults ?? [];
    const correct = results.filter((m) => m.correct).length;
    return (
      <div className="space-y-3">
        {header}
        <PhaseBanner tone={correct > 0 ? 'amber' : 'rose'}>
          우리 팀 {correct} / {view.answers.length}곳 맞힘 {results.length > correct ? `· 틀린 동그라미 ${results.length - correct}개` : ''}
        </PhaseBanner>
        <div className="grid gap-3 md:grid-cols-2">
          {(['a', 'b'] as const).map((v) => (
            <div key={v} className="space-y-1">
              <div className="font-game text-center text-champagne-200">{v === 'a' ? '처음 그림' : '달라진 그림 + 우리 동그라미'}</div>
              <div className="relative aspect-[3/2] overflow-hidden rounded-xl border-2 border-champagne-500/50">
                <Scene puzzle={puzzle} variant={v} />
                {view.answers!.map((a, i) => {
                  const got = !!my && a.foundBy.includes(my);
                  return <Ring key={i} box={a.box} color={got ? '#22c55e' : '#f43f5e'} dashed={!got} pop />;
                })}
                {v === 'b' &&
                  results.map((m, i) => (
                    <span
                      key={i}
                      className="pop font-game absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-lg text-white"
                      style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: '7%', aspectRatio: '1', background: m.correct ? 'rgba(22,163,74,0.9)' : 'rgba(225,29,72,0.9)', boxShadow: '0 0 0 2px #fff' }}
                    >
                      {m.correct ? '✔' : '✕'}
                    </span>
                  ))}
              </div>
            </div>
          ))}
        </div>
        <div className="panel grid gap-1 p-3 text-sm sm:grid-cols-2">
          {view.answers.map((a, i) => {
            const got = !!my && a.foundBy.includes(my);
            return (
              <div key={i} className="flex items-center gap-2">
                <span>{got ? '✅' : '❌'}</span>
                <span className={got ? 'text-emerald-200' : 'text-rose-200'}>{a.label}</span>
                <span className="ml-auto text-xs text-slate-400">{a.foundBy.length}팀 맞힘</span>
              </div>
            );
          })}
        </div>
        <ScoreBoard view={view} match={match} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {header}
      {view.phase === 'memorize' && <TimeBar endsAt={view.phaseEndsAt} totalMs={memorizeMs} tone="gold" />}
      {view.phase === 'find' && <TimeBar endsAt={view.phaseEndsAt} totalMs={findMs} tone="cyan" />}
      {view.phase === 'done' && <PhaseBanner tone="amber">모든 라운드 끝!</PhaseBanner>}

      {view.phase !== 'done' && (
        <div className="mx-auto w-full" style={{ maxWidth: 'min(920px, calc((100vh - 270px) * 1.5))' }}>
          <div
            ref={box}
            onClick={onClick}
            className={`relative aspect-[3/2] select-none overflow-hidden rounded-2xl border-[3px] ${view.phase === 'find' ? `border-cyan-400/80 ${full ? 'cursor-not-allowed' : 'cursor-crosshair'}` : 'border-champagne-400/80'} shadow-[0_10px_30px_rgba(0,0,0,0.5)]`}
            role={view.phase === 'find' ? 'button' : undefined}
            aria-label={view.phase === 'find' ? '달라진 곳을 눌러 동그라미를 치세요' : '처음 그림을 외우세요'}
          >
            <div key={`${view.puzzleId}-${view.phase}`} className="deal-in pointer-events-none h-full w-full">
              <Scene puzzle={puzzle} variant={view.phase === 'memorize' ? 'a' : 'b'} />
            </div>
            {view.phase === 'find' &&
              view.myMarks.map((m) => (
                <MarkDot
                  key={m.id}
                  mark={m}
                  color={color}
                  name={nameOf(match, m.playerId)}
                  editable
                  boxRef={box}
                  onMove={(x, y) => act({ type: 'move', id: m.id, x, y })}
                  onRemove={() => act({ type: 'unmark', id: m.id })}
                />
              ))}
          </div>
        </div>
      )}

      {view.phase === 'memorize' && (
        <div className="flex items-center justify-center gap-3">
          <Mascot mood="guide" size={70} />
          <div className="bubble bubble-left font-game text-base">팀원끼리 구역을 나눠 외워요! 시간이 끝나면 그림이 바뀌어요.</div>
        </div>
      )}
      {view.phase === 'find' && (
        <div className={`panel flex flex-wrap items-center justify-center gap-3 p-3 ${view.mySubmitted ? 'ring-2 ring-emerald-400/70' : ''}`}>
          <span className="font-game text-lg">우리 동그라미</span>
          <div className="flex gap-1.5">
            {Array.from({ length: view.diffCount }, (_, i) => (
              <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full border-[3px]" style={{ borderColor: i < view.myMarks.length ? color : '#475569', background: i < view.myMarks.length ? `${color}33` : undefined }} />
            ))}
          </div>
          <span className="font-game text-base text-slate-300">
            {view.myMarks.length} / {view.diffCount}
          </span>
          <button className={`btn ${view.mySubmitted ? '' : 'btn-primary'}`} disabled={view.mySubmitted} onClick={() => act({ type: 'submit' })}>
            {view.mySubmitted ? '✅ 제출함 (고치면 풀려요)' : '✅ 제출 완료'}
          </button>
          <span className="w-full text-center text-xs text-slate-400">그림을 누르면 동그라미 · 동그라미를 끌면 옮기기 · 동그라미를 누르면 지우기 · 정답은 라운드가 끝나면 알려 줘요</span>
        </div>
      )}
      <ScoreBoard view={view} match={match} />
    </div>
  );
}

function ScoreBoard({ view, match }: { view: V; match: GameViewProps<V>['match'] }) {
  const teams = [...view.progress].sort((a, b) => (view.totalFound[b.teamId] ?? 0) - (view.totalFound[a.teamId] ?? 0) || (view.totalTime[a.teamId] ?? 0) - (view.totalTime[b.teamId] ?? 0));
  return (
    <div className="panel overflow-x-auto p-3">
      <table className="w-full text-center text-sm">
        <thead className="text-slate-400">
          <tr>
            <th className="text-left">팀</th>
            {view.phase === 'find' && <th>이번 라운드</th>}
            <th>맞힌 개수 합</th>
            <th>시간 합</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((p) => (
            <tr key={p.teamId} className="border-t border-slate-800">
              <td className="py-1 text-left">
                <TeamTag team={teamOf(match, p.teamId)} size={18} />
              </td>
              {view.phase === 'find' && (
                <td className="font-game">
                  ⭕ {p.marks} / {view.diffCount} {p.submitted && <span className="text-emerald-300">· 제출</span>}
                </td>
              )}
              <td className="font-game text-lg text-amber-300">{view.totalFound[p.teamId] ?? 0}</td>
              <td className="font-mono text-slate-300">{Math.round((view.totalTime[p.teamId] ?? 0) / 1000)}초</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
