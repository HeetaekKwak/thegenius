import { z } from 'zod';
import type { BaseGameState, GameModule, TeamId } from '../types';
import type { Rng } from '../rng';
import { makeHouses, rankByKeys } from './util';

export const BLIND_CARD_CONFIG = {
  hands: 8,
  practiceHands: 3,
  startChips: 20,
  ante: 1,
  maxBet: 5,
  decideMs: 30_000,
  revealMs: 8_500,
  fold10Penalty: 5,
};

const HOUSES = makeHouses(['신중이 봇', '승부사 봇', '균형이 봇']);

export type Decision = { fold: true } | { fold: false; bet: number };

interface HandResult {
  hand: number;
  cards: Record<TeamId, number>;
  decisions: Record<TeamId, Decision>;
  winners: TeamId[];
  deltas: Record<TeamId, number>;
  carryOut: number;
}

export interface BlindCardState extends BaseGameState {
  phase: 'decide' | 'reveal' | 'done';
  record: boolean;
  houses: TeamId[];
  totalHands: number;
  hand: number;
  teams: TeamId[];
  chips: Record<TeamId, number>;
  active: TeamId[];
  cards: Record<TeamId, number>;
  decisions: Record<TeamId, Decision>;
  pot: number;
  carry: number;
  last: HandResult | null;
}

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('fold') }),
  z.object({ type: z.literal('bet'), amount: z.number().int().min(1).max(BLIND_CARD_CONFIG.maxBet) }),
]);
export type BlindCardAction = z.infer<typeof actionSchema>;

export interface BlindCardView {
  phase: BlindCardState['phase'];
  record: boolean;
  hand: number;
  totalHands: number;
  maxBet: number;
  ante: number;
  teams: TeamId[];
  chips: Record<TeamId, number>;
  active: TeamId[];
  /** 자기 팀 카드는 결정 단계에서 null */
  cards: Record<TeamId, number | null>;
  decided: Record<TeamId, boolean>;
  myDecision: Decision | null;
  pot: number;
  last: HandResult | null;
}

/** 하우스 봇: 자기 눈에 보이는 카드(자기 것 제외)만 보고 고정 규칙으로 결정 */
function houseDecide(s: BlindCardState, h: TeamId): Decision {
  const chips = s.chips[h]!;
  if (chips < 1) return { fold: true };
  const maxOther = Math.max(...s.active.filter((t) => t !== h).map((t) => s.cards[t]!));
  const bet = (n: number): Decision => ({ fold: false, bet: Math.min(n, chips) });
  if (h === 'h1') return maxOther <= 5 ? bet(3) : maxOther <= 7 ? bet(1) : { fold: true }; // 신중이
  if (h === 'h2') return maxOther <= 6 ? bet(5) : maxOther <= 8 ? bet(2) : bet(1); // 승부사
  return maxOther <= 4 ? bet(4) : maxOther <= 7 ? bet(2) : { fold: true }; // 균형이
}

function startHand(s: BlindCardState, rng: Rng, now: number): void {
  const active = s.teams.filter((t) => s.chips[t]! >= BLIND_CARD_CONFIG.ante);
  const playerOut = s.record && !active.some((t) => !s.houses.includes(t));
  if (s.hand >= s.totalHands || active.length < 2 || playerOut) {
    s.phase = 'done';
    s.deadline = null;
    s.active = [];
    return;
  }
  s.hand += 1;
  s.active = active;
  for (const t of active) s.chips[t]! -= BLIND_CARD_CONFIG.ante;
  s.pot = s.carry + BLIND_CARD_CONFIG.ante * active.length;
  s.carry = 0;
  const deck = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  s.cards = Object.fromEntries(active.map((t) => [t, deck.pop()!]));
  s.decisions = {};
  for (const h of s.houses) if (active.includes(h)) s.decisions[h] = houseDecide(s, h);
  s.phase = 'decide';
  s.deadline = now + BLIND_CARD_CONFIG.decideMs;
}

function resolve(s: BlindCardState, now: number): void {
  const deltas: Record<TeamId, number> = Object.fromEntries(s.active.map((t) => [t, -BLIND_CARD_CONFIG.ante]));
  let penalties = 0;
  for (const t of s.active) {
    const d = s.decisions[t]!;
    if (d.fold && s.cards[t] === 10) {
      const pen = Math.min(s.chips[t]!, BLIND_CARD_CONFIG.fold10Penalty);
      s.chips[t]! -= pen;
      deltas[t]! -= pen;
      penalties += pen;
    }
  }
  const goers = s.active.filter((t) => !s.decisions[t]!.fold);
  const betOf = (t: TeamId): number => {
    const d = s.decisions[t]!;
    return d.fold ? 0 : d.bet;
  };
  let winners: TeamId[] = [];
  let carryOut: number;
  if (goers.length === 0) {
    carryOut = s.pot + penalties;
  } else {
    const maxCard = Math.max(...goers.map((t) => s.cards[t]!));
    winners = goers.filter((t) => s.cards[t] === maxCard);
    const maxWinBet = Math.max(...winners.map(betOf));
    let transfer = 0;
    for (const t of goers) {
      if (winners.includes(t)) continue;
      const pay = Math.min(betOf(t), maxWinBet);
      s.chips[t]! -= pay;
      deltas[t]! -= pay;
      transfer += pay;
    }
    const total = s.pot + transfer;
    const each = Math.floor(total / winners.length);
    for (const w of winners) {
      s.chips[w]! += each;
      deltas[w]! += each;
    }
    carryOut = total - each * winners.length + penalties;
  }
  s.carry = carryOut;
  s.pot = 0;
  s.last = { hand: s.hand, cards: { ...s.cards }, decisions: structuredClone(s.decisions), winners, deltas, carryOut };
  s.phase = 'reveal';
  s.deadline = now + BLIND_CARD_CONFIG.revealMs;
}

export const blindCard: GameModule<BlindCardState, BlindCardAction, BlindCardView> = {
  meta: {
    id: 'blind-card',
    name: '내 카드만 몰라',
    tagline: '이마 카드 승부 · 남의 패는 보이고, 내 패만 안 보인다',
    decisionMode: 'LEADER',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 5,
    oneLine: '다른 팀 카드는 다 보이는데 우리 카드만 안 보여요! 이길 것 같으면 칩을 걸어요.',
    howTo: [
      { emoji: '🙈', title: '우리 카드만 안 보여요', text: '매 판 모든 팀이 1~10 숫자 카드를 1장씩 받아요. 우리 카드는 우리만 못 봐요!' },
      { emoji: '👀', title: '다른 팀 카드는 보여요', text: '다른 팀 카드는 다 보여요. 다른 팀 숫자가 작으면 우리가 이길 가능성이 높겠죠?' },
      { emoji: '🪙', title: '참가비 1개', text: '매 판 시작할 때 참가비로 칩 1개를 내요. 칩은 처음에 20개 있어요.' },
      { emoji: '🤔', title: '포기 또는 걸기', text: '"포기"하거나, 칩을 1~5개 "걸어요". 모든 팀이 동시에 골라요.' },
      { emoji: '🏆', title: '누가 이기나요?', text: '칩을 건 팀 중에서 숫자가 가장 큰 팀이 이겨요. 참가비를 다 가져가고, 진 팀에게서 건 만큼 칩을 받아요.' },
      { emoji: '⚠️', title: '조심!', text: '10을 들고 포기하면 벌금 칩 5개! 다른 팀이 모두 작은 숫자라면… 우리 카드가 10일지도 몰라요.' },
      { emoji: '🎯', title: '1등은?', text: '8판이 끝났을 때 칩을 가장 많이 가진 팀이 1등!' },
    ],
    recordHowTo: ['컴퓨터 팀 3개(신중이·승부사·균형이)와 겨뤄요. 컴퓨터도 우리 카드는 볼 수 있지만 자기 카드는 못 봐요.', '8판 뒤 우리 팀의 칩이 기록이에요. 칩이 다 떨어지면 거기서 끝나요.'],
    rules: [
      '각 팀은 칩 20개로 시작하고, 매 핸드 참가비 1개를 냅니다. 총 8핸드입니다.',
      '1~10 카드를 1장씩 받습니다. 다른 팀 카드는 모두 보이지만, 우리 팀 카드만 보이지 않습니다.',
      '모든 팀이 동시에 "포기" 또는 "베팅(1~5)"을 결정합니다. (팀장이 결정, 팀원은 제안)',
      '베팅한 팀 중 카드가 가장 높은 팀이 참가비 팟을 가져가고, 진 팀은 각각 min(자기 베팅, 승자 최고 베팅)만큼 승자에게 줍니다.',
      '10을 들고 포기하면 벌금 칩 5개! 벌금과 주인 없는 팟은 다음 핸드로 넘어갑니다.',
      '시간 초과 시 1개 베팅으로 처리됩니다. 최종 칩이 많은 순서로 순위를 매깁니다.',
    ],
  },
  parseAction: (raw) => {
    const r = actionSchema.safeParse(raw);
    return r.success ? r.data : null;
  },
  setup: ({ teams, now, rng, mode, practice }) => {
    const record = mode === 'record';
    const houses = record ? HOUSES.map((h) => h.id) : [];
    const ids = [...teams.map((t) => t.id), ...houses];
    const s: BlindCardState = {
      phase: 'decide',
      deadline: null,
      rng: 0,
      record,
      houses,
      totalHands: practice ? BLIND_CARD_CONFIG.practiceHands : BLIND_CARD_CONFIG.hands,
      hand: 0,
      teams: ids,
      chips: Object.fromEntries(ids.map((t) => [t, BLIND_CARD_CONFIG.startChips])),
      active: [],
      cards: {},
      decisions: {},
      pot: 0,
      carry: 0,
      last: null,
    };
    startHand(s, rng, now);
    return s;
  },
  validate: (s, a, actor) => {
    if (s.phase !== 'decide') return '지금은 결정할 수 없습니다.';
    if (!actor.isLeader) return '팀장만 결정할 수 있습니다. 제안 기능을 사용하세요.';
    if (!s.active.includes(actor.teamId) || s.houses.includes(actor.teamId)) return '이번 핸드에 참가하지 않았습니다.';
    if (actor.teamId in s.decisions) return '이미 결정했습니다.';
    if (a.type === 'bet' && a.amount > s.chips[actor.teamId]!) return '보유 칩보다 많이 베팅할 수 없습니다.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    s.decisions[actor.teamId] = a.type === 'fold' ? { fold: true } : { fold: false, bet: a.amount };
    if (s.active.every((t) => t in s.decisions)) resolve(s, now);
  },
  onTimeout: (s, { now, rng }) => {
    if (s.phase === 'decide') {
      for (const t of s.active) {
        if (!(t in s.decisions)) s.decisions[t] = s.chips[t]! >= 1 ? { fold: false, bet: 1 } : { fold: true };
      }
      resolve(s, now);
    } else if (s.phase === 'reveal') startHand(s, rng, now);
  },
  getView: (s, viewer) => {
    const hide = s.phase === 'decide';
    return {
      phase: s.phase,
      record: s.record,
      hand: s.hand,
      totalHands: s.totalHands,
      maxBet: BLIND_CARD_CONFIG.maxBet,
      ante: BLIND_CARD_CONFIG.ante,
      teams: [...s.teams],
      chips: { ...s.chips },
      active: [...s.active],
      cards: Object.fromEntries(Object.entries(s.cards).map(([t, c]) => [t, hide && t === viewer.teamId ? null : c])),
      // 하우스 결정 내용은 공개 전까지 비공개 (결정 여부만)
      decided: Object.fromEntries(s.active.map((t) => [t, t in s.decisions])),
      myDecision: viewer.teamId ? (s.decisions[viewer.teamId] ?? null) : null,
      pot: s.pot,
      last: s.last ? structuredClone(s.last) : null,
    };
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => rankByKeys(s.teams, (t) => [s.chips[t]!]),
  stepKey: (s) => `h${s.hand}-${s.phase}`,
  globalChatOpen: () => false,
  bot: (view, actor, rng) => {
    if (view.phase !== 'decide' || !actor.isLeader || view.myDecision || !view.active.includes(actor.teamId)) return null;
    const myChips = view.chips[actor.teamId] ?? 0;
    if (myChips < 1) return { type: 'fold' };
    const others = view.active.filter((t) => t !== actor.teamId).map((t) => view.cards[t] ?? 0);
    const maxOther = Math.max(...others);
    if (maxOther <= 4) return { type: 'bet', amount: Math.min(myChips, rng.int(3, 5)) };
    if (maxOther >= 9) return rng.next() < 0.7 ? { type: 'fold' } : { type: 'bet', amount: 1 };
    return { type: 'bet', amount: Math.min(myChips, rng.int(1, 2)) };
  },
  recordScore: (s, t) => ({ score: s.chips[t] ?? 0, detail: `칩 ${s.chips[t] ?? 0}개 (${s.hand}핸드)` }),
  houseTeams: (s) => HOUSES.filter((h) => s.houses.includes(h.id)),
};
