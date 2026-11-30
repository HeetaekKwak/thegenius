import type { DebtAuctionView as V } from '@mindlock/core';
import { Icon, TeamEmblem, TeamTag, teamOf } from '../components/common';
import { CENTER, ChipPile, FloatText, Flyer, GameTable, useSeatPoints, type SeatSpec } from './table';
import { KeyHint, NumberCard, PhaseBanner, useHotkeys, type CardSize, type GameViewProps } from './shared';

function DebtCard({ value, size = 'md' }: { value: number; size?: CardSize }) {
  return (
    <NumberCard
      assetId="debt-auction.card-front"
      fallbackClass="bg-gradient-to-b from-zinc-800 to-zinc-950 border-2 border-rose-500/70"
      value={`−${value}`}
      textClass="text-rose-400"
      size={size}
    />
  );
}

/** 연속 카드 묶음 표시 (가장 작은 값만 계산) */
function CardRow({ cards }: { cards: number[] }) {
  const groups: number[][] = [];
  for (const c of cards) {
    const g = groups[groups.length - 1];
    if (g && c === g[g.length - 1]! + 1) g.push(c);
    else groups.push([c]);
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {groups.map((g) => (
        <div key={g[0]} className={`flex gap-0.5 rounded-md ${g.length > 1 ? 'bg-emerald-900/40 p-0.5 ring-1 ring-emerald-500/40' : ''}`}>
          {g.map((c, i) => (
            <span key={c} className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold ${i === 0 ? 'bg-rose-900/70 text-rose-200' : 'bg-zinc-800 text-zinc-500 line-through'}`}>
              −{c}
            </span>
          ))}
        </div>
      ))}
      {cards.length === 0 && <span className="text-xs text-slate-500">카드 없음</span>}
    </div>
  );
}

export function DebtAuctionView({ view, match, decide }: GameViewProps<V>) {
  const turnTeam = teamOf(match, view.turnTeamId);
  const lastLog = view.log[view.log.length - 1];
  const myTurn = view.isMyTurn && view.phase === 'bidding';
  useHotkeys((e) => {
    if (!myTurn) return;
    if (e.code === 'KeyP' && (view.myChips ?? 0) > 0) {
      decide({ type: 'pass' }, '칩 내고 패스');
      return true;
    }
    if (e.code === 'KeyT') {
      decide({ type: 'take' }, `가져가기 (−${view.current}, +${view.pot}칩)`);
      return true;
    }
  });
  const my = match.me.teamId;
  const ids = view.order.length ? view.order : view.teams.map((t) => t.teamId);
  const pt = useSeatPoints(ids, my);
  const info = (t: string) => view.teams.find((x) => x.teamId === t);
  const seats: SeatSpec[] = ids.map((t) => {
    const team = teamOf(match, t);
    const ti = info(t);
    const turn = t === view.turnTeamId && view.phase === 'bidding';
    return {
      id: t,
      glow: turn ? 'turn' : t === my ? 'mine' : null,
      plate: (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-1.5">
            {team && <TeamEmblem team={team} size={20} />}
            <span className="font-game max-w-[7rem] truncate" style={{ color: team?.color }}>
              {team?.name}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-game text-base text-rose-300">−{ti?.penalty ?? 0}</span>
            <span className="text-slate-400">카드 {ti?.cards.length ?? 0}장</span>
            {ti?.chips !== null && ti?.chips !== undefined && (
              <span className="flex items-center gap-0.5 text-amber-300">
                <Icon id="ui.chip" emoji="🪙" size={13} />
                {ti.chips}
              </span>
            )}
          </div>
          {turn && <div className="font-game text-xs text-cyan-200">▶ 차례</div>}
        </div>
      ),
    };
  });
  // 최근 행동 연출: 패스 = 칩이 좌석 → 가운데, 가져가기 = 카드와 칩이 가운데 → 좌석
  const logKey = view.log.length;
  const actFx = lastLog ? (
    lastLog.type === 'pass' ? (
      <Flyer key={`p-${logKey}`} from={pt(lastLog.teamId).seat} to={CENTER} stay={false} dur={0.7}>
        <Icon id="ui.chip" emoji="🪙" size={28} />
      </Flyer>
    ) : (
      <>
        <Flyer key={`t-${logKey}`} from={CENTER} to={pt(lastLog.teamId).seat} stay={false} dur={0.9}>
          <DebtCard value={lastLog.card ?? 0} size="sm" />
        </Flyer>
        <FloatText key={`tf-${logKey}`} at={pt(lastLog.teamId).seat} tone="red" delay={0.5}>
          −{lastLog.card} / +{lastLog.pot}칩
        </FloatText>
      </>
    )
  ) : null;

  return (
    <div className="space-y-4">
      {view.phase === 'done' && <PhaseBanner tone="amber">경매 종료! 모든 칩이 공개되었습니다.</PhaseBanner>}
      <GameTable
        seats={seats}
        myId={my}
        center={
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <NumberCard assetId="debt-auction.card-back" fallbackClass="bg-gradient-to-br from-rose-950 to-violet-950 border-2 border-violet-700" size="sm" value={view.deckLeft} textClass="text-white/80 text-lg" />
              <span className="text-[10px] text-slate-400">남은 덱</span>
            </div>
            <div key={`cur-${view.current}-${view.deckLeft}`} className="deal-in">
              {view.current !== null ? <DebtCard value={view.current} size="lg" /> : <div className="text-slate-400">카드 없음</div>}
            </div>
            <div className="flex flex-col items-center">
              <ChipPile amount={view.pot} size={52} />
              <span className="font-game text-amber-300">{view.pot}칩</span>
            </div>
          </div>
        }
        overlay={actFx}
      />
      <div className="panel flex flex-col items-center gap-3 p-4 md:flex-row md:justify-center md:gap-6">
        {turnTeam && (
          <div className="text-center text-lg">
            <TeamTag team={turnTeam} /> 차례
          </div>
        )}
        {myTurn ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn" disabled={(view.myChips ?? 0) <= 0} onClick={() => decide({ type: 'pass' }, '칩 내고 패스')}>
                🪙 칩 1개 내고 패스
              </button>
              <button className="btn btn-danger" onClick={() => decide({ type: 'take' }, `가져가기 (−${view.current}, +${view.pot}칩)`)}>
                📥 가져가기 (카드 + 칩 {view.pot}개)
              </button>
            </div>
            {!match.me.isLeader && <div className="text-center text-xs text-slate-400">누르면 팀장에게 제안됩니다</div>}
            <KeyHint items={[['P', '패스'], ['T', '가져가기']]} />
          </div>
        ) : (
          view.phase === 'bidding' && <div className="text-center text-sm text-slate-400">다른 팀이 고민 중…</div>
        )}
        <div className="text-center text-sm">
          내 팀 칩: <span className="font-game text-xl text-amber-300">{view.myChips ?? '-'}</span>
        </div>
        {lastLog && (
          <div className="text-center text-xs text-slate-400">
            최근: {teamOf(match, lastLog.teamId)?.name} {lastLog.type === 'pass' ? '패스' : `−${lastLog.card} 가져감 (+${lastLog.pot}칩)`}
          </div>
        )}
      </div>

      <details className="panel space-y-2 p-4">
        <summary className="font-game cursor-pointer text-champagne-200">📜 팀별 카드 자세히 보기</summary>
        {view.teams.map((t) => (
          <div key={t.teamId} className={`rounded-lg border p-2 ${t.teamId === view.turnTeamId ? 'border-amber-500/60' : 'border-slate-800'}`}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <TeamTag team={teamOf(match, t.teamId)} size={18} />
              <span className="space-x-3 font-mono">
                <span className="text-rose-300">카드 −{t.penalty}</span>
                <span className="text-amber-300">칩 {t.chips ?? '?'}</span>
                <span className="font-bold">점수 {t.score ?? '?'}</span>
              </span>
            </div>
            <CardRow cards={t.cards} />
          </div>
        ))}
        <div className="text-xs text-slate-400">초록 묶음 = 연속 카드 (가장 작은 값만 계산). 다른 팀의 칩은 게임이 끝날 때까지 비공개입니다.</div>
      </details>
    </div>
  );
}
