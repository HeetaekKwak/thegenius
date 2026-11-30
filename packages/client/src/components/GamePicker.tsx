import type { GameMeta } from '@mindlock/core';
import { Cover, DECISION_LABEL } from './common';

/** 게임 하나에 붙는 진행 시간(분): 본게임 + 설명 약 1.5분 + 결과 0.2분 + 모의게임 약 1.5분 (리허설 측정 기준, 사람 속도 감안) */
export function estimateMinutes(metas: GameMeta[], ids: string[], practice: boolean): number {
  return Math.round(
    ids.reduce((n, id) => {
      const g = metas.find((m) => m.id === id);
      if (!g) return n;
      return n + g.estMinutes + 1.7 + (practice ? 1.5 : 0);
    }, 0),
  );
}

/**
 * 진행할 게임 고르기 (오피스 로비, 시프트 리그 만들기 공용)
 * - 카드를 눌러 넣고 빼기, ▲▼로 순서 바꾸기
 * - 최소 1개는 남겨야 함
 */
export function GamePicker({
  metas,
  selected,
  onChange,
  editable = true,
  practice = true,
  title = '진행할 게임 고르기',
}: {
  metas: GameMeta[];
  selected: string[];
  onChange?: (ids: string[]) => void;
  editable?: boolean;
  practice?: boolean;
  title?: string;
}) {
  const set = (ids: string[]) => onChange?.(ids);
  const move = (i: number, d: number) => {
    const a = [...selected];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j]!, a[i]!];
    set(a);
  };
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      if (selected.length > 1) set(selected.filter((x) => x !== id));
    } else set([...selected, id]);
  };
  const rest = metas.filter((m) => !selected.includes(m.id));
  const minutes = estimateMinutes(metas, selected, practice);

  const card = (g: GameMeta, order: number | null) => {
    const on = order !== null;
    return (
      <div
        key={g.id}
        className={`relative flex items-center gap-2 rounded-xl border-2 p-2 transition ${on ? 'border-champagne-400/80 bg-champagne-950/40' : 'border-slate-700/80 bg-slate-900/50 opacity-75'}`}
      >
        {on && <span className="font-game flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-champagne-100 bg-gradient-to-b from-champagne-300 to-champagne-600 text-sm text-ink">{order}</span>}
        <Cover gameId={g.id} className="h-10 w-14 shrink-0 rounded-md" zoom={1.9} />
        <div className="min-w-0 flex-1">
          <div className="font-game truncate text-base text-champagne-50">{g.name}</div>
          <div className="truncate text-xs text-slate-300">{g.tagline.split(' · ')[0]}</div>
          <div className="truncate text-[11px] text-slate-400">
            {DECISION_LABEL[g.decisionMode]} · 약 {g.estMinutes}분
          </div>
        </div>
        {editable && on && (
          <div className="flex shrink-0 flex-col gap-0.5">
            <button className="btn px-1.5 py-0 text-[10px]" aria-label={`${g.name} 앞으로`} disabled={order === 1} onClick={() => move(order! - 1, -1)}>
              ▲
            </button>
            <button className="btn px-1.5 py-0 text-[10px]" aria-label={`${g.name} 뒤로`} disabled={order === selected.length} onClick={() => move(order! - 1, 1)}>
              ▼
            </button>
          </div>
        )}
        {editable && (
          <button
            className={`btn shrink-0 px-2 py-1 text-xs ${on ? '' : 'btn-primary'}`}
            disabled={on && selected.length <= 1}
            title={on && selected.length <= 1 ? '게임은 1개 이상 있어야 해요' : undefined}
            onClick={() => toggle(g.id)}
          >
            {on ? '빼기' : '+ 넣기'}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold text-slate-300">{title}</div>
        <div className="flex items-center gap-2">
          <span className="pill text-xs">
            <span className="rounded-full bg-champagne-500 px-1.5 text-ink">{selected.length}개</span>
            예상 약 <b className="font-game text-sm text-amber-300">{minutes}분</b>
          </span>
          {editable && rest.length > 0 && (
            <button className="btn px-2 py-1 text-xs" onClick={() => set([...selected, ...rest.map((g) => g.id)])}>
              전체 넣기
            </button>
          )}
        </div>
      </div>
      <div className="space-y-1.5">{selected.map((id, i) => metas.find((m) => m.id === id) && card(metas.find((m) => m.id === id)!, i + 1))}</div>
      {editable && rest.length > 0 && (
        <>
          <div className="pt-1 text-xs text-slate-400">넣을 수 있는 게임</div>
          <div className="space-y-1.5">{rest.map((g) => card(g, null))}</div>
        </>
      )}
      <div className="text-[11px] text-slate-400">예상 시간은 설명{practice ? '·모의게임' : ''}·결과 발표를 포함한 대략값입니다.</div>
    </div>
  );
}
