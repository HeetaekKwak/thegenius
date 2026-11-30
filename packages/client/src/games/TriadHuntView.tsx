import { useEffect, useState } from 'react';
import { cardAttrs, type TriadHuntView as V } from '@mindlock/core';
import { Asset, type AssetId } from '../assets';
import { TeamTag, nameOf, teamOf } from '../components/common';
import { useStore } from '../store';
import { KeyHint, PhaseBanner, digitOf, useHotkeys, type GameViewProps } from './shared';

const COLORS = ['#ff4d6d', '#22d3ee', '#fbbf24'];
const COLOR_NAMES = ['빨강', '하늘', '노랑'];
const SHAPE_NAMES = ['동그라미', '세모', '네모'];
const BG_NAMES = ['민무늬', '줄무늬', '점무늬'];
const BG_CSS = [
  { background: '#1e293b' },
  { background: 'repeating-linear-gradient(45deg, #1e293b 0 10px, #3b4a61 10px 20px)' },
  { background: 'radial-gradient(#94a3b8 2.5px, transparent 3px) 0 0 / 18px 18px, #1e293b' },
];

function ShapeSvg({ shape, color }: { shape: number; color: string }) {
  const common = { fill: color, stroke: 'white', strokeOpacity: 0.6, strokeWidth: 3, style: { filter: `drop-shadow(0 0 8px ${color})` } };
  return (
    <svg viewBox="0 0 100 100" className="h-[55%] w-[55%]">
      {shape === 0 && <circle cx="50" cy="50" r="38" {...common} />}
      {shape === 1 && <polygon points="50,10 92,86 8,86" {...common} />}
      {shape === 2 && <rect x="14" y="14" width="72" height="72" rx="6" {...common} />}
    </svg>
  );
}

/** 배경 카드 + 도형을 합성한 Triad 카드 */
export function TriadCard({ id, selected, owner, onClick, small, index }: { id: number; selected?: boolean; owner?: string; onClick?: () => void; small?: boolean; index?: number }) {
  const a = cardAttrs(id);
  const colorLabels = useStore((s) => s.colorLabels);
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`relative overflow-hidden rounded-xl transition ${small ? 'h-14 w-10' : 'aspect-[2/3] w-full'} ${selected ? 'scale-95 ring-4 ring-violet-400' : onClick ? 'hover:scale-[1.03]' : ''}`}
      style={owner ? { boxShadow: `0 0 0 3px ${owner}` } : undefined}
      aria-label={`${index !== undefined ? `${index + 1}번 ` : ''}${COLOR_NAMES[a.color]} ${SHAPE_NAMES[a.shape]}, ${BG_NAMES[a.bg]}`}
      aria-pressed={onClick ? !!selected : undefined}
    >
      <Asset
        id={`triad-hunt.bg-${a.bg}` as AssetId}
        className="absolute inset-0 h-full w-full object-cover"
        fallback={<div className="absolute inset-0 rounded-xl border border-slate-500/60" style={BG_CSS[a.bg]} />}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <Asset
          id={`triad-hunt.shape-${a.shape}-${a.color}` as AssetId}
          className="h-[60%] w-[60%] object-contain"
          fallback={<ShapeSvg shape={a.shape} color={COLORS[a.color]!} />}
        />
      </div>
      {index !== undefined && !small && <span className="kbd absolute left-1.5 top-1.5">{index + 1}</span>}
      {colorLabels && !small && (
        <span className="absolute inset-x-1 bottom-1.5 rounded bg-black/70 py-0.5 text-center text-xs font-bold text-white">
          {COLOR_NAMES[a.color]}·{BG_NAMES[a.bg]}
        </span>
      )}
    </button>
  );
}

const KIND_LABEL: Record<string, string> = {
  correct: '정답',
  wrong: '오답',
  dup: '중복',
  'complete-ok': '완료 성공',
  'complete-wrong': '완료 실패',
};

export function TriadHuntView({ view, match, act }: GameViewProps<V>) {
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => {
    setSel([]);
  }, [view.boardNo, view.phase]);

  useHotkeys((e) => {
    if (view.phase !== 'hunt') return;
    const d = digitOf(e);
    if (d !== null && d >= 1 && d <= 9) {
      toggle(d - 1);
      return true;
    }
    if (e.code === 'Escape') {
      setSel([]);
      return true;
    }
    if (e.code === 'KeyC') {
      act({ type: 'complete' });
      return true;
    }
  });

  const toggle = (i: number) => {
    if (view.phase !== 'hunt') return;
    const next = sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i];
    if (next.length === 3) {
      act({ type: 'claim', cells: next });
      setSel([]);
    } else setSel(next);
  };

  const lastFound = view.found[view.found.length - 1];
  const foundKey = view.found.length;
  const lastLog = view.log[view.log.length - 1];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-game whitespace-nowrap text-xl">
            보드 <span className="text-champagne-300">{view.boardNo}</span> / {view.totalBoards}
          </div>
          <div className="text-sm text-slate-400">모양·색·배경이 각각 "모두 같거나 모두 다른" 3장을 고르세요</div>
        </div>
        {view.phase === 'between' && (
          <PhaseBanner tone={view.completedBy ? 'amber' : 'cyan'}>
            {view.completedBy ? (
              <>
                <TeamTag team={teamOf(match, view.completedBy)} /> 완료 선언 성공! +3
              </>
            ) : (
              '시간 종료!'
            )}{' '}
            {view.missed.length > 0 ? `놓친 조합 ${view.missed.length}개` : ''}
          </PhaseBanner>
        )}
        {view.phase === 'done' && <PhaseBanner tone="amber">모든 보드 종료!</PhaseBanner>}
        <div className="panel relative mx-auto grid w-full grid-cols-3 gap-3 p-4" style={{ maxWidth: 'min(28rem, 48vh)' }}>
          {view.board.map((id, i) => {
            // 방금 찾은 조합의 카드는 빛나며 맥박
            const justFound = lastFound?.cells.includes(i);
            return (
              <div key={`${view.boardNo}-${i}`} className="deal-in" style={{ animationDelay: `${i * 0.07}s` }}>
                <div key={justFound ? `f-${foundKey}` : 'n'} className={`rounded-xl ${justFound ? 'found-pulse' : ''}`}>
                  <TriadCard id={id} index={i} selected={sel.includes(i)} owner={justFound ? teamOf(match, lastFound!.teamId)?.color : undefined} onClick={view.phase === 'hunt' ? () => toggle(i) : undefined} />
                </div>
              </div>
            );
          })}
          {lastLog && (
            <div key={`log-${view.log.length}`} className={`float-label font-game pointer-events-none absolute left-1/2 top-1/2 text-3xl ${lastLog.delta > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {nameOf(match, lastLog.playerId)} {KIND_LABEL[lastLog.kind]} {lastLog.delta > 0 ? `+${lastLog.delta}` : lastLog.delta}
            </div>
          )}
        </div>
        <div className="flex justify-center gap-2">
          <button className="btn" disabled={sel.length === 0} onClick={() => setSel([])}>
            선택 해제
          </button>
          <button className="btn btn-primary" disabled={view.phase !== 'hunt'} onClick={() => act({ type: 'complete' })}>
            ✋ 완료 선언 (남은 조합 없음)
          </button>
        </div>
        <KeyHint items={[['1~9', '카드 선택'], ['Esc', '선택 해제'], ['C', '완료 선언']]} />
        {view.phase === 'between' && view.missed.length > 0 && (
          <div className="panel p-3">
            <div className="mb-2 text-sm font-bold text-slate-400">놓친 조합</div>
            <div className="flex flex-wrap gap-3">
              {view.missed.map((cells) => (
                <div key={cells.join('-')} className="flex gap-1">
                  {cells.map((c) => (
                    <TriadCard key={c} id={view.board[c]!} small />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="panel space-y-1.5 p-3">
          <div className="text-sm font-bold text-slate-400">팀 점수</div>
          {[...view.teams]
            .sort((a, b) => view.scores[b]! - view.scores[a]!)
            .map((t) => (
              <div key={t} className="flex items-center justify-between">
                <TeamTag team={teamOf(match, t)} size={18} />
                <span className="font-mono text-lg font-black text-amber-300">{view.scores[t]}</span>
              </div>
            ))}
        </div>
        <div className="panel p-3">
          <div className="mb-2 text-sm font-bold text-slate-400">찾은 조합 ({view.found.length})</div>
          <div className="space-y-2">
            {view.found.map((f) => (
              <div key={f.cells.join('-')} className="flex items-center gap-1">
                {f.cells.map((c) => (
                  <TriadCard key={c} id={view.board[c]!} small owner={teamOf(match, f.teamId)?.color} />
                ))}
                <span className="ml-1 text-xs text-slate-400">{nameOf(match, f.playerId)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel max-h-48 overflow-y-auto p-3 text-xs">
          {[...view.log].reverse().map((l, i) => (
            <div key={i} className="flex justify-between">
              <span style={{ color: teamOf(match, l.teamId)?.color }}>{nameOf(match, l.playerId)}</span>
              <span className={l.delta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {KIND_LABEL[l.kind]} {l.delta > 0 ? `+${l.delta}` : l.delta}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
