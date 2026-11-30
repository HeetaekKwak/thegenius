import type { BlindCardView, DebtAuctionView, ShadowBidView, SpotDiffView, TriadHuntView, TrustFundView } from '@mindlock/core';

/**
 * 게임 화면 상태에서 "우리 팀에 방금 일어난 일"과 "지금 우리가 할 차례인가"를 뽑는다.
 * 마스코트 반응과 효과음에만 쓰며, 게임 규칙에는 영향을 주지 않는다.
 * key가 바뀔 때마다 kind로 한 번 반응한다.
 */
export interface Outcome {
  key: string;
  kind: 'good' | 'bad' | null;
}

export function outcomeOf(gameId: string, view: unknown, my: string | null): Outcome {
  if (!my) return { key: '', kind: null };
  switch (gameId) {
    case 'shadow-bid': {
      const v = view as ShadowBidView;
      const last = v.history[v.history.length - 1];
      return { key: String(v.history.length), kind: !last?.winner ? null : last.winner === my ? 'good' : 'bad' };
    }
    case 'triad-hunt': {
      const v = view as TriadHuntView;
      const last = v.log[v.log.length - 1];
      return { key: String(v.log.length), kind: !last || last.teamId !== my ? null : last.delta > 0 ? 'good' : last.delta < 0 ? 'bad' : null };
    }
    case 'debt-auction': {
      const v = view as DebtAuctionView;
      const last = v.log[v.log.length - 1];
      return { key: String(v.log.length), kind: last?.teamId === my && last.type === 'take' ? (last.pot ?? 0) >= (last.card ?? 0) / 3 ? 'good' : 'bad' : null };
    }
    case 'trust-fund': {
      const v = view as TrustFundView;
      const last = v.history[v.history.length - 1];
      if (!last) return { key: '0', kind: null };
      const gain = last.share - (last.contrib[my] ?? 0);
      return { key: String(v.history.length), kind: gain >= 0 ? 'good' : 'bad' };
    }
    case 'blind-card': {
      const v = view as BlindCardView;
      const d = v.last?.deltas[my];
      return { key: String(v.last?.hand ?? 0), kind: d === undefined || d === 0 ? null : d > 0 ? 'good' : 'bad' };
    }
    case 'spot-diff': {
      // 라운드가 끝나 채점될 때 한 번 반응
      const v = view as SpotDiffView;
      const ok = v.myMarkResults?.filter((m) => m.correct).length;
      return { key: `${v.round}-${v.phase}`, kind: ok === undefined ? null : ok > 0 ? 'good' : 'bad' };
    }
    default:
      return { key: '', kind: null };
  }
}

/** 지금 우리 팀이 결정해야 하는 순간인가 (마스코트가 "우리 차례!"라고 알려 줌) */
export function needsAction(gameId: string, view: unknown, my: string | null): boolean {
  if (!my) return false;
  switch (gameId) {
    case 'shadow-bid':
      return (view as ShadowBidView).isMyTurn;
    case 'debt-auction':
      return (view as DebtAuctionView).isMyTurn;
    case 'blind-card': {
      const v = view as BlindCardView;
      return v.phase === 'decide' && v.active.includes(my) && !v.myDecision;
    }
    case 'trust-fund': {
      const v = view as TrustFundView;
      return v.phase === 'invest' && v.myVote === null;
    }
    case 'triad-hunt':
      return (view as TriadHuntView).phase === 'hunt';
    case 'spot-diff': {
      const v = view as SpotDiffView;
      return v.phase === 'find' && !v.mySubmitted;
    }
    default:
      return false;
  }
}
