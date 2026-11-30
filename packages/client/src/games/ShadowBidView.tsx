import { useEffect, useRef } from 'react';
import type { MatchView, ShadowBidTableView, ShadowBidView as V, TileColor } from '@mindlock/core';
import { TeamEmblem, TeamTag, Timer, teamOf } from '../components/common';
import { sfx } from '../sound';
import { KeyHint, PhaseBanner, digitOf, useHotkeys, type GameViewProps } from './shared';
import { FloatText, Flyer, GameTable, useSeatPoints, type SeatSpec } from './table';

/** 흑백 블록 크기(px): 가로, 세로, 글자 */
const BLOCK = { xs: [26, 30, 15], sm: [42, 48, 22], md: [58, 66, 32], lg: [74, 84, 42] } as const;
type BlockSize = keyof typeof BLOCK;

/** 입체 흑백 블록. value가 null이면 숫자를 숨김(색만 보임) */
export function Block({ color, value, size = 'md', onClick, disabled, win, title }: { color: TileColor; value: number | null; size?: BlockSize; onClick?: () => void; disabled?: boolean; win?: boolean; title?: string }) {
  const [w, h, f] = BLOCK[size];
  const cls = `sb-block ${color === 'black' ? 'sb-black' : 'sb-white'} ${onClick && !disabled ? 'sb-click' : ''} ${disabled ? 'sb-off' : ''} ${win ? 'sb-win' : ''}`;
  const inner = value === null ? <span className="sb-hidden">?</span> : value;
  const style = { width: w, height: h, fontSize: f };
  const label = title ?? `${color === 'black' ? '검정' : '흰색'} 블록${value === null ? '' : ` ${value}`}`;
  return onClick ? (
    <button type="button" className={cls} style={style} onClick={onClick} disabled={disabled} aria-label={label}>
      {inner}
    </button>
  ) : (
    <span className={cls} style={style} aria-label={label} role="img">
      {inner}
    </span>
  );
}

const STAGE_LABEL = { single: '', group: '조별 대결', final: '순위전' } as const;
const ORDINAL = ['1번째', '2번째', '3번째', '4번째', '5번째', '6번째'];

/** 남은 검정/흰색 블록 수 (색은 공개되므로 누구나 계산 가능) */
function colorsLeft(table: ShadowBidTableView, team: string) {
  let black = 5;
  let white = 4;
  const count = (c: TileColor | undefined) => {
    if (c === 'black') black--;
    if (c === 'white') white--;
  };
  for (const h of table.history) count(h.plays[team]?.color);
  count(table.current[team]?.color);
  return { black, white };
}

/** 작은 색 블록 (앞 팀이 낸 색 표시용) */
const Dot = ({ color }: { color: TileColor }) => (
  <span className={`sb-block ${color === 'black' ? 'sb-black' : 'sb-white'} align-middle`} style={{ width: 16, height: 18, borderRadius: 4 }} role="img" aria-label={color === 'black' ? '검정' : '흰색'} />
);

/** 우리 테이블: 한 팀씩 차례로 블록이 좌석에서 테이블로 나오고, 색은 바로 보임 */
function ShadowTable({ table, view, match }: { table: ShadowBidTableView; view: V; match: MatchView }) {
  const my = match.me.teamId;
  const ids = table.teams.map((t) => t.teamId);
  const pt = useSeatPoints(ids, my);
  const last = table.history[table.history.length - 1];
  const submitting = view.phase === 'submit';
  const revealing = (view.phase === 'reveal' || view.phase === 'done') && !!last;
  const order = submitting ? table.order : (last?.order ?? table.order);

  const seats: SeatSpec[] = table.teams.map((t) => {
    const team = teamOf(match, t.teamId);
    const left = colorsLeft(table, t.teamId);
    const turn = submitting && table.turnTeamId === t.teamId;
    const played = submitting ? table.current[t.teamId] : revealing ? last!.plays[t.teamId] : undefined;
    const won = revealing && last!.winner === t.teamId;
    const pos = order.indexOf(t.teamId);
    return {
      id: t.teamId,
      glow: won ? 'win' : turn ? 'turn' : t.teamId === my ? 'mine' : null,
      slot: played ? (
        <Block color={played.color} value={played.value} size="md" win={won} />
      ) : submitting ? (
        <div className="slot-empty">{turn ? '…' : ''}</div>
      ) : null,
      plate: (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-1.5">
            {pos >= 0 && <span className="font-game whitespace-nowrap rounded bg-slate-700 px-1 text-[10px] text-champagne-100">{ORDINAL[pos]}</span>}
            {team && <TeamEmblem team={team} size={20} />}
            <span className="font-game max-w-[6.5rem] truncate text-base" style={{ color: team?.color }}>
              {team?.name}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="font-game text-lg text-amber-300">{t.wins}승</span>
            <span title="남은 검정 / 흰색 블록">
              ⬛{left.black} ⬜{left.white}
            </span>
          </div>
          {submitting && (
            <div className={`text-[11px] ${turn ? 'font-game text-cyan-200' : 'text-slate-400'}`}>{turn ? '▶ 지금 차례' : played ? '✅ 냈어요' : '⌛ 기다리는 중'}</div>
          )}
        </div>
      ),
    };
  });

  // 이번 판에 낸 블록이 좌석 → 자리로 날아감 (낸 순간 한 번)
  const flyers = submitting
    ? Object.entries(table.current).map(([t, p]) => (
        <Flyer key={`fly-${table.id}-${view.round}-${t}`} from={pt(t).seat} to={pt(t).slot}>
          <Block color={p.color} value={p.value} size="md" />
        </Flyer>
      ))
    : null;
  const winFloat = revealing && last!.winner ? (
    <FloatText key={`win-${table.id}-${last!.round}`} at={pt(last!.winner).seat} delay={0.3}>
      +1승!
    </FloatText>
  ) : null;

  const turnTeam = teamOf(match, table.turnTeamId);
  const center = submitting ? (
    <>
      <div className="font-game text-2xl text-champagne-100">
        {view.round} <span className="text-base text-slate-400">/ {view.totalRounds}판</span>
      </div>
      {turnTeam && (
        <div className="font-game text-base" style={{ color: turnTeam.color }}>
          {turnTeam.id === my ? '우리 차례!' : `${turnTeam.name} 차례`}
        </div>
      )}
      <Timer deadline={table.turnDeadline} />
    </>
  ) : revealing ? (
    <div className="pop font-game text-xl">
      {last!.winner ? <span style={{ color: teamOf(match, last!.winner)?.color }}>{teamOf(match, last!.winner)?.name} 승리!</span> : <span className="text-cyan-200">무승부</span>}
      <div className="text-xs text-slate-400">{view.phase === 'done' ? '모든 숫자 공개' : last!.winner ? '다음 판은 이긴 팀부터' : '다음 판도 같은 팀부터'}</div>
    </div>
  ) : null;

  return (
    <GameTable
      seats={seats}
      myId={my}
      center={center}
      maxWidth="min(640px, calc((100vh - 330px) * 1.6))"
      label={view.stage !== 'single' ? `${STAGE_LABEL[view.stage]} · ${table.label}` : undefined}
      overlay={
        <>
          {flyers}
          {winFloat}
        </>
      }
    />
  );
}

/** 이번 판 순서와 앞 팀이 낸 색 */
function OrderStrip({ table, match }: { table: ShadowBidTableView; match: MatchView }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm">
      <span className="text-slate-400">이번 판 순서</span>
      {table.order.map((t, i) => {
        const team = teamOf(match, t);
        const p = table.current[t];
        const now = table.turnTeamId === t;
        return (
          <span key={t} className="flex items-center gap-1">
            {i > 0 && <span className="text-slate-500">→</span>}
            <span className={`flex items-center gap-1 rounded-lg px-2 py-0.5 ${now ? 'bg-cyan-900/70 ring-1 ring-cyan-400' : 'bg-slate-800/70'}`}>
              <span className="font-game" style={{ color: team?.color }}>
                {team?.name}
              </span>
              {p ? <Dot color={p.color} /> : now ? <span className="text-cyan-200">…</span> : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** 다른 테이블 실시간 현황 */
function OtherTables({ view, match }: { view: V; match: MatchView }) {
  const others = view.tables.filter((t) => !t.mine);
  if (others.length === 0 && view.byes.length === 0) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {others.map((tb) => (
        <div key={tb.id} className="panel p-2.5 text-sm">
          <div className="font-game mb-1 flex items-center justify-between text-champagne-200">
            <span>{tb.label}</span>
            <span className="text-xs text-slate-400">{tb.history.length}판 끝</span>
          </div>
          {tb.teams.map((t) => (
            <div key={t.teamId} className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <TeamTag team={teamOf(match, t.teamId)} size={16} />
                {tb.turnTeamId === t.teamId && <span className="text-xs text-cyan-200">▶</span>}
              </span>
              <span className="flex items-center gap-1.5">
                {tb.current[t.teamId] && <Dot color={tb.current[t.teamId]!.color} />}
                <span className="font-game text-amber-300">{t.wins}승</span>
              </span>
            </div>
          ))}
        </div>
      ))}
      {view.byes.map((b) => (
        <div key={b.teamId} className="panel p-2.5 text-sm">
          <div className="font-game mb-1 text-champagne-200">{b.place}위 확정</div>
          <TeamTag team={teamOf(match, b.teamId)} size={16} />
          <div className="text-xs text-slate-400">짝이 없어 순위전을 관전해요</div>
        </div>
      ))}
    </div>
  );
}

/** 조별 → 순위전 대진 발표 */
function Bracket({ view, match }: { view: V; match: MatchView }) {
  return (
    <div className="pop space-y-4">
      <div className="text-center">
        <span className="ribbon text-base">조별 대결 결과 · 순위전 대진</span>
        <div className="mt-2 flex items-center justify-center gap-2 text-sm text-slate-300">
          블록을 새로 받고 곧 순위전이 시작돼요 (첫 순서는 무작위) <Timer deadline={view.deadline} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {view.groupTables.map((g) => (
          <div key={g.id} className="panel-gold p-4">
            <div className="font-game mb-2 text-xl text-champagne-100">{g.label}</div>
            {g.standing.map((t, i) => (
              <div key={t} className="reveal-row flex items-center justify-between rounded-lg px-2 py-1" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
                <span className="flex items-center gap-2">
                  <span className="font-game w-6 text-champagne-300">{i + 1}위</span>
                  <TeamTag team={teamOf(match, t)} size={20} />
                </span>
                <span className="font-game text-amber-300">{g.teams.find((x) => x.teamId === t)?.wins}승</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="panel space-y-2 p-4">
        {view.tables.map((tb, i) => (
          <div key={tb.id} className={`reveal-row flex items-center gap-3 rounded-xl p-3 ${tb.place === 1 ? 'rank-1' : 'bg-slate-800/60'}`} style={{ animationDelay: `${1.2 + i * 0.4}s` }}>
            <span className="font-game w-20 text-lg text-champagne-200">{tb.label}</span>
            <TeamTag team={teamOf(match, tb.teams[0]!.teamId)} size={26} />
            <span className="font-game text-xl text-slate-400">VS</span>
            <TeamTag team={teamOf(match, tb.teams[1]!.teamId)} size={26} />
            {tb.mine && <span className="ml-auto rounded-md bg-champagne-500 px-2 py-0.5 text-sm text-ink">우리 경기</span>}
          </div>
        ))}
        {view.byes.map((b) => (
          <div key={b.teamId} className="flex items-center gap-3 rounded-xl bg-slate-800/40 p-3 text-slate-300">
            <span className="font-game w-20 text-lg">{b.place}위 확정</span>
            <TeamTag team={teamOf(match, b.teamId)} size={22} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShadowBidView({ view, match, decide }: GameViewProps<V>) {
  const myTable = view.tables.find((t) => t.mine);
  const canPlay = view.isMyTurn;
  useHotkeys((e) => {
    const d = digitOf(e);
    if (d !== null && canPlay && view.myHand.includes(d)) {
      decide({ type: 'play', tile: d }, `블록 ${d}`);
      return true;
    }
  });
  // 우리 차례가 오면 알림음
  const wasTurn = useRef(false);
  useEffect(() => {
    if (view.isMyTurn && !wasTurn.current) sfx('select');
    wasTurn.current = view.isMyTurn;
  }, [view.isMyTurn]);

  if (view.phase === 'stage') return <Bracket view={view} match={match} />;
  const bye = view.byes.find((b) => b.teamId === match.me.teamId);
  // 우리보다 먼저 낸 팀들의 색
  const before = myTable && view.phase === 'submit' ? myTable.order.filter((t) => myTable.current[t] && t !== match.me.teamId) : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {view.stage !== 'single' && <span className="ribbon py-0.5 text-sm">{STAGE_LABEL[view.stage]}</span>}
          <span className="font-game text-xl">
            {myTable?.label && view.stage !== 'single' ? `${myTable.label} · ` : ''}
            {Math.min(view.round, view.totalRounds)} / {view.totalRounds}판
          </span>
        </div>
        <div className="text-sm text-slate-400">한 팀씩 차례로 · 앞 팀이 낸 색을 보고 결정 · 숫자는 비밀</div>
      </div>

      {view.phase === 'done' && <PhaseBanner tone="amber">게임 종료! 모든 숫자가 공개되었습니다.</PhaseBanner>}
      {bye && <PhaseBanner tone="cyan">🎖 우리 팀은 {bye.place}위 확정! 순위전을 관전해요.</PhaseBanner>}
      {myTable && view.phase === 'submit' && <OrderStrip table={myTable} match={match} />}

      {myTable && <ShadowTable table={myTable} view={view} match={match} />}
      {myTable && (
        <div className={`panel p-4 ${canPlay ? 'ring-2 ring-cyan-400/80' : ''}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-game text-lg text-champagne-100">우리 팀 블록</span>
            <span className="text-sm">
              {view.phase !== 'submit' ? (
                ''
              ) : canPlay ? (
                <span className="font-game text-cyan-200">
                  ▶ 우리 차례! {before.length > 0 && <>앞 팀이 낸 색: {before.map((t) => <span key={t} className="mx-0.5"><Dot color={myTable.current[t]!.color} /></span>)} · </>}
                  {match.me.isLeader ? '낼 블록을 고르세요' : '블록을 누르면 팀장에게 제안해요'}
                </span>
              ) : view.mySubmitted ? (
                <span className="text-slate-400">✅ 냈어요, 다른 팀을 기다리는 중…</span>
              ) : (
                <span className="text-slate-400">⌛ 앞 팀이 내는 중… 낸 색을 보고 작전을 세워요</span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5 pb-1.5">
            {view.myHand.map((n, i) => (
              <div key={`${view.stage}-${n}`} className="deal-in" style={{ animationDelay: `${i * 0.04}s` }}>
                <Block color={n % 2 === 0 ? 'black' : 'white'} value={n} size="lg" disabled={!canPlay} onClick={() => decide({ type: 'play', tile: n }, `블록 ${n}`)} />
              </div>
            ))}
            {view.myHand.length === 0 && <span className="text-slate-400">남은 블록 없음</span>}
          </div>
          <div className="mt-2">
            <KeyHint items={[['0~8', match.me.isLeader ? '블록 내기 (우리 차례에)' : '블록 제안 (우리 차례에)']]} />
          </div>
        </div>
      )}

      <OtherTables view={view} match={match} />

      {myTable && (
        <details className="panel overflow-x-auto p-4">
          <summary className="font-game cursor-pointer text-champagne-200">📜 판별 기록 보기</summary>
          <table className="mt-2 w-full border-separate border-spacing-1 text-sm">
            <thead>
              <tr className="text-slate-400">
                <th className="text-left">팀</th>
                <th>승</th>
                {Array.from({ length: view.totalRounds }, (_, i) => (
                  <th key={i} className="w-9">
                    {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {myTable.teams.map((t) => (
                <tr key={t.teamId}>
                  <td className="whitespace-nowrap pr-2">
                    <TeamTag team={teamOf(match, t.teamId)} size={18} />
                  </td>
                  <td className="text-center font-mono text-lg font-black text-amber-300">{t.wins}</td>
                  {Array.from({ length: view.totalRounds }, (_, i) => {
                    const h = myTable.history[i];
                    const p = h?.plays[t.teamId];
                    return (
                      <td key={i} className="text-center">
                        {p ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <Block color={p.color} value={p.value} size="xs" win={h?.winner === t.teamId} />
                            <span className="text-[9px] text-slate-500">{(h?.order.indexOf(t.teamId) ?? 0) + 1}번째</span>
                          </div>
                        ) : (
                          <span className="text-slate-700">·</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 text-xs text-slate-400">금색으로 빛나는 블록 = 그 판 승리. 상대가 남긴 검정/흰색 개수와 낸 순서를 보고 추리해 보세요.</div>
        </details>
      )}
    </div>
  );
}
