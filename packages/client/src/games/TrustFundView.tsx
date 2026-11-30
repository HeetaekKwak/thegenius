import type { TrustFundView as V } from '@mindlock/core';
import { Asset } from '../assets';
import { Icon, TeamEmblem, TeamTag, nameOf, teamOf } from '../components/common';
import { CENTER, FloatText, Flyer, GameTable, useSeatPoints, type SeatSpec } from './table';
import { KeyHint, PhaseBanner, digitOf, useHotkeys, type GameViewProps } from './shared';

export function TrustFundView({ view, match, act }: GameViewProps<V>) {
  const last = view.history[view.history.length - 1];
  const teams = view.teams;
  const iSkipped = match.me.teamId ? view.skips.includes(match.me.teamId) : false;
  const votedCount = view.teamVotes.filter((v) => v.amount !== null).length;
  useHotkeys((e) => {
    if (view.phase === 'invest') {
      const d = digitOf(e);
      if (d !== null) {
        act({ type: 'vote', amount: d });
        return true;
      }
      if (e.code === 'KeyT') {
        act({ type: 'vote', amount: 10 });
        return true;
      }
    }
    if (view.phase === 'negotiate' && e.code === 'KeyS' && match.me.isLeader && !iSkipped) {
      act({ type: 'skip' });
      return true;
    }
  });
  const my = match.me.teamId;
  const pt = useSeatPoints(teams, my);
  const revealing = (view.phase === 'reveal' || view.phase === 'done') && !!last;
  const decl = (t: string) => view.declarations.find((d) => d.teamId === t)?.text;
  const seats: SeatSpec[] = teams.map((t) => {
    const team = teamOf(match, t);
    const said = decl(t);
    return {
      id: t,
      glow: t === my ? 'mine' : null,
      slot: said && view.phase === 'negotiate' ? <div className="bubble pop max-w-[11rem] text-xs">{said}</div> : undefined,
      plate: (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-1.5">
            {team && <TeamEmblem team={team} size={20} />}
            <span className="font-game max-w-[7rem] truncate" style={{ color: team?.color }}>
              {team?.name}
            </span>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Icon id="ui.chip" emoji="🪙" size={15} />
            <b className="font-game text-amber-300">{view.totals[t]}</b>
            <span className="text-[11px] text-slate-400">누적</span>
          </div>
          {view.phase === 'invest' && <div className="text-[11px] text-slate-400">🤫 투자 결정 중</div>}
          {revealing && <div className="font-game text-sm text-cyan-200">투자 {last!.contrib[t]}</div>}
        </div>
      ),
    };
  });
  // 공개: 각 팀 투자금이 금고로 → 잠시 뒤 배당이 모든 팀에게
  const revealFx = revealing ? (
    <>
      {teams.map((t) => (
        <Flyer key={`in-${last!.round}-${t}`} from={pt(t).seat} to={CENTER} stay={false} dur={0.9}>
          <span className="font-game flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-cyan-100">
            <Icon id="ui.chip" emoji="🪙" size={18} />
            {last!.contrib[t]}
          </span>
        </Flyer>
      ))}
      {teams.map((t) => (
        <Flyer key={`out-${last!.round}-${t}`} from={CENTER} to={pt(t).seat} delay={1.6} stay={false} dur={0.9}>
          <Icon id="ui.chip" emoji="🪙" size={24} />
        </Flyer>
      ))}
      {teams.map((t) => {
        const net = last!.share - last!.contrib[t]!;
        return (
          <FloatText key={`net-${last!.round}-${t}`} at={pt(t).seat} delay={2.3} tone={net >= 0 ? 'green' : 'red'}>
            +{last!.share} ({net >= 0 ? `+${net}` : net})
          </FloatText>
        );
      })}
    </>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="font-game text-xl">
          라운드 <span className="text-champagne-300">{view.round}</span> / {view.totalRounds}
        </div>
        <div className="text-sm text-slate-400">
          칩 {view.endowment}개 중 공동 기금 투자 → ×{view.multiplier} 후 균등 분배
        </div>
      </div>

      {view.phase === 'negotiate' && !view.record && <PhaseBanner tone="cyan">🤝 협상 시간: 전체 채팅이 열렸습니다. 다른 팀과 약속을 나눠 보세요.</PhaseBanner>}
      {view.phase === 'negotiate' && view.record && <PhaseBanner tone="cyan">🤖 컴퓨터 팀들의 말을 듣고, 팀 채팅으로 작전을 세우세요. 진짜일까요?</PhaseBanner>}
      {view.phase === 'invest' && <PhaseBanner tone="violet">🗳 투자 투표: 팀원 모두 투표하세요. 중앙값이 우리 팀 결정입니다.</PhaseBanner>}
      {view.phase === 'reveal' && last && (
        <PhaseBanner tone="amber">
          공개! 기금 {last.pool}칩 → 팀당 {last.share}칩 배당
        </PhaseBanner>
      )}
      {view.phase === 'done' && <PhaseBanner tone="amber">게임 종료!</PhaseBanner>}

      <GameTable
        seats={seats}
        myId={my}
        center={
          <div className="flex flex-col items-center">
            <Asset
              id="trust-fund.vault"
              className="h-28 w-28 object-contain"
              fallback={<div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-violet-500/60 bg-gradient-to-b from-violet-900/60 to-slate-900 text-5xl">🏦</div>}
            />
            {revealing ? (
              <div className="pop font-game text-base text-champagne-100">
                기금 {last!.pool}칩 → 팀당 <span className="text-amber-300">{last!.share}</span>
              </div>
            ) : (
              <div className="text-xs text-slate-300">공동 기금 ×{view.multiplier}</div>
            )}
          </div>
        }
        overlay={revealFx}
      />
      <div className="panel p-5">
        <div>
          {view.phase === 'negotiate' && (
            <div className="space-y-3">
              <div className="text-sm text-slate-300">
                {view.record ? '작전 회의 중…' : `협상 종료 요청: ${view.skips.length} / ${teams.length} 팀 ${view.skips.map((t) => teamOf(match, t)?.name).join(', ')}`}
              </div>
              {match.me.isLeader && (
                <button className="btn btn-primary" disabled={iSkipped} onClick={() => act({ type: 'skip' })}>
                  {iSkipped ? '다른 팀 대기 중…' : view.record ? '작전 회의 끝! 바로 투자하기' : '협상 종료하고 바로 투자'}
                </button>
              )}
            </div>
          )}
          {view.phase === 'invest' && (
            <div className="space-y-3">
              <div className="text-sm text-slate-300">내 투표 (공동 기금에 낼 칩 수)</div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: view.endowment + 1 }, (_, n) => (
                  <button key={n} className={`btn w-11 font-mono ${view.myVote === n ? 'btn-primary' : ''}`} onClick={() => act({ type: 'vote', amount: n })}>
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-sm">
                {view.teamVotes.map((v) => (
                  <span key={v.playerId} className="rounded-lg bg-slate-800 px-2 py-1">
                    {nameOf(match, v.playerId)}: <b className="font-mono">{v.amount ?? '…'}</b>
                  </span>
                ))}
              </div>
              <div className="text-sm text-slate-300">
                팀원 투표 <b className="text-emerald-300">{votedCount}</b> / {view.teamVotes.length}명 완료
              </div>
              <KeyHint items={[['0~9', '투표'], ['T', '10개']]} />
              <div className="text-sm">
                현재 우리 팀 결정(중앙값): <b className="font-mono text-xl text-amber-300">{view.teamDecisionPreview ?? '-'}</b>
              </div>
            </div>
          )}
          {(view.phase === 'reveal' || view.phase === 'done') && <div className="text-center text-sm text-slate-400">공개 결과는 위 테이블에서 확인하세요.</div>}
        </div>
      </div>

      <details className="panel overflow-x-auto p-4">
        <summary className="font-game cursor-pointer text-champagne-200">📜 라운드별 투자 기록</summary>
        <table className="w-full text-center text-sm">
          <thead className="text-slate-400">
            <tr>
              <th className="text-left">팀</th>
              {Array.from({ length: view.totalRounds }, (_, i) => (
                <th key={i}>R{i + 1}</th>
              ))}
              <th>
                <span className="inline-flex items-center gap-1">
                  <Icon id="ui.chip" emoji="🪙" size={14} /> 누적
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {[...teams]
              .sort((a, b) => view.totals[b]! - view.totals[a]!)
              .map((t) => (
                <tr key={t} className="border-t border-slate-800">
                  <td className="py-1 text-left">
                    <TeamTag team={teamOf(match, t)} size={18} />
                  </td>
                  {Array.from({ length: view.totalRounds }, (_, i) => (
                    <td key={i} className="font-mono">
                      {view.history[i]?.contrib[t] ?? <span className="text-slate-700">·</span>}
                    </td>
                  ))}
                  <td className="font-mono text-lg font-black text-amber-300">{view.totals[t]}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
