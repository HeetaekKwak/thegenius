import type { BlindCardView as V, Decision } from '@mindlock/core';
import { Icon, TeamEmblem, teamOf } from '../components/common';
import { KeyHint, NumberCard, PhaseBanner, digitOf, useHotkeys, type GameViewProps } from './shared';
import { CENTER, ChipPile, FlipCard, FloatText, Flyer, GameTable, useSeatPoints, type SeatSpec } from './table';

const decisionText = (d: Decision | undefined): string => (!d ? '' : d.fold ? '포기' : `베팅 ${d.bet}`);

type Sz = 'sm' | 'md';
function CardBack({ ring, size }: { ring?: string; size: Sz }) {
  return <NumberCard assetId="blind-card.card-back" fallbackClass="bg-gradient-to-br from-violet-800 to-indigo-950 border-2 border-cyan-400/60" size={size} value="?" textClass="text-cyan-200" ring={ring} />;
}
function CardFront({ value, ring, size }: { value: number; ring?: string; size: Sz }) {
  return (
    <NumberCard
      assetId="blind-card.card-front"
      fallbackClass="bg-gradient-to-b from-amber-50 to-amber-200 border-2 border-amber-400"
      size={size}
      value={value}
      textClass={value === 10 ? 'text-rose-600' : 'text-zinc-900'}
      ring={ring}
    />
  );
}

export function BlindCardView({ view, match, decide }: GameViewProps<V>) {
  const myTeam = match.me.teamId;
  const myActive = !!myTeam && view.active.includes(myTeam);
  const myChips = myTeam ? (view.chips[myTeam] ?? 0) : 0;
  const reveal = view.phase === 'reveal' || view.phase === 'done';
  const last = view.last;
  const canDecide = view.phase === 'decide' && myActive && !view.myDecision;
  useHotkeys((e) => {
    if (!canDecide) return;
    if (e.code === 'KeyF') {
      decide({ type: 'fold' }, '포기');
      return true;
    }
    const d = digitOf(e);
    if (d !== null && d >= 1 && d <= view.maxBet && d <= myChips) {
      decide({ type: 'bet', amount: d }, `베팅 ${d}`);
      return true;
    }
  });

  // 좌석: 이번 핸드에 참가한 팀 (공개 중에는 그 핸드 참가 팀)
  const ids = reveal && last ? Object.keys(last.cards) : view.active;
  const allIds = [...ids, ...view.teams.filter((t) => !ids.includes(t))];
  const pt = useSeatPoints(allIds, myTeam);
  // 팀이 5개 이상이면 카드끼리 겹치지 않게 작은 카드
  const sz: Sz = allIds.length >= 5 ? 'sm' : 'md';
  const [cw, ch] = sz === 'sm' ? [44, 64] : [64, 96];

  const seats: SeatSpec[] = allIds.map((t) => {
    const team = teamOf(match, t);
    const inHand = ids.includes(t);
    const mine = t === myTeam;
    const card = reveal && last ? last.cards[t] : view.cards[t];
    const d = reveal && last ? last.decisions[t] : undefined;
    const won = reveal && !!last?.winners.includes(t);
    let slot = null;
    if (inHand) {
      if (mine && !reveal) slot = <CardBack size={sz} ring="#a78bfa" />;
      else if (mine && reveal && card !== undefined && card !== null)
        slot = <FlipCard key={`mine-${view.hand}`} flipped w={cw} h={ch} back={<CardBack size={sz} />} front={<CardFront size={sz} value={card} ring={won ? '#fbbf24' : undefined} />} />;
      else if (card !== undefined && card !== null) slot = <CardFront size={sz} value={card} ring={won ? '#fbbf24' : undefined} />;
    }
    return {
      id: t,
      glow: won ? 'win' : mine ? 'mine' : null,
      slot,
      plate: (
        <div className={`flex flex-col items-center gap-0.5 ${inHand ? '' : 'opacity-50'}`}>
          <div className="flex items-center gap-1.5">
            {team && <TeamEmblem team={team} size={20} />}
            <span className="font-game max-w-[7rem] truncate" style={{ color: team?.color }}>
              {team?.name}
            </span>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Icon id="ui.chip" emoji="🪙" size={16} />
            <b className="font-game text-amber-300">{view.chips[t]}</b>
            {mine && <span className="text-[11px] text-slate-400">(우리 카드 안 보임)</span>}
          </div>
          {!inHand && <div className="text-[11px] text-slate-400">칩 부족 · 쉬는 중</div>}
          {view.phase === 'decide' && inHand && <div className="text-[11px] text-slate-400">{view.decided[t] ? '✅ 결정 완료' : '🤔 고민 중'}</div>}
          {d && <div className={`font-game text-sm ${d.fold ? 'text-slate-400' : 'text-cyan-300'}`}>{decisionText(d)}</div>}
        </div>
      ),
    };
  });

  // 결정한 팀: 칩이 좌석에서 테이블로 (금액은 공개 전까지 비밀)
  const betFlyers =
    view.phase === 'decide'
      ? ids.filter((t) => view.decided[t]).map((t) => (
          <Flyer key={`bet-${view.hand}-${t}`} from={pt(t).seat} to={{ x: (pt(t).slot.x + CENTER.x) / 2, y: (pt(t).slot.y + CENTER.y) / 2 }}>
            <Icon id="ui.chip" emoji="🪙" size={26} />
          </Flyer>
        ))
      : null;
  // 공개: 팟이 이긴 팀에게
  const winFlyers =
    reveal && last
      ? last.winners.map((w, i) => (
          <Flyer key={`win-${last.hand}-${w}`} from={CENTER} to={pt(w).seat} delay={0.9 + i * 0.1} dur={0.8} stay={false}>
            <ChipPile amount={8} size={54} />
          </Flyer>
        ))
      : null;
  const deltaFloats =
    reveal && last
      ? Object.entries(last.deltas)
          .filter(([, v]) => v !== 0)
          .map(([t, v]) => (
            <FloatText key={`d-${last.hand}-${t}`} at={pt(t).seat} tone={v > 0 ? 'gold' : 'red'} delay={1.3}>
              {v > 0 ? `+${v}칩` : `${v}칩`}
            </FloatText>
          ))
      : null;

  const center =
    view.phase === 'decide' ? (
      <>
        <ChipPile amount={view.pot} size={64} />
        <div className="font-game text-lg">
          팟 <span className="text-amber-300">{view.pot}</span>
        </div>
      </>
    ) : reveal && last ? (
      <div className="pop font-game text-lg">
        {last.winners.length ? (
          <>
            {last.winners.map((w) => (
              <div key={w} style={{ color: teamOf(match, w)?.color }}>
                {teamOf(match, w)?.name} 승리!
              </div>
            ))}
          </>
        ) : (
          <span className="text-cyan-200">아무도 안 걸어서 팟 이월</span>
        )}
        {last.carryOut > 0 && <div className="text-xs text-slate-400">이월 {last.carryOut}칩</div>}
      </div>
    ) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="font-game text-xl">
          핸드 <span className="text-champagne-300">{view.hand}</span> / {view.totalHands}
        </div>
        <div className="text-sm text-slate-400">다른 팀 카드는 보이고, 우리 카드만 안 보여요</div>
      </div>
      {view.phase === 'done' && <PhaseBanner tone="amber">게임 종료!</PhaseBanner>}

      <GameTable
        seats={seats}
        myId={myTeam}
        center={center}
        overlay={
          <>
            {betFlyers}
            {winFlyers}
            {deltaFloats}
          </>
        }
      />

      {view.phase === 'decide' && myActive && (
        <div className="panel p-4">
          {view.myDecision ? (
            <div className="text-center text-lg">
              우리 팀 결정: <b>{decisionText(view.myDecision)}</b>, 다른 팀을 기다리는 중…
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-center text-sm text-slate-300">
                {match.me.isLeader ? '다른 팀 카드를 보고 결정하세요' : '버튼을 누르면 팀장에게 제안합니다'} · 10을 들고 포기하면 벌금 5칩!
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button className="btn" onClick={() => decide({ type: 'fold' }, '포기')}>
                  🏳 포기
                </button>
                {Array.from({ length: view.maxBet }, (_, i) => i + 1).map((n) => (
                  <button key={n} className="btn btn-primary w-20" disabled={n > myChips} onClick={() => decide({ type: 'bet', amount: n }, `베팅 ${n}`)}>
                    베팅 {n}
                  </button>
                ))}
              </div>
              <KeyHint items={[['F', '포기'], ['1~5', '베팅']]} />
            </div>
          )}
        </div>
      )}
      {view.phase === 'decide' && !myActive && <div className="text-center text-slate-400">칩이 부족해 이번 핸드에 참가하지 못했습니다.</div>}
    </div>
  );
}
