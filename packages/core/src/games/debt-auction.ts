import { z } from 'zod';
import type { BaseGameState, GameModule, TeamId } from '../types';
import { makeHouses, rankByKeys } from './util';

export const DEBT_AUCTION_CONFIG = {
  minCard: 3,
  maxCard: 35,
  removed: 9,
  practiceDeck: 8,
  startChips: 11,
  turnMs: 15_000,
};

const HOUSES = makeHouses(['짠돌이 봇', '욕심쟁이 봇', '계산왕 봇']);

interface LogEntry {
  teamId: TeamId;
  type: 'pass' | 'take';
  card?: number;
  pot?: number;
}

/** 카드 값은 양수(벌점 크기)로 저장하고, 화면에는 음수로 표시한다. */
export interface DebtAuctionState extends BaseGameState {
  phase: 'bidding' | 'done';
  record: boolean;
  houses: TeamId[];
  removedCount: number;
  order: TeamId[];
  turn: number;
  deck: number[];
  current: number | null;
  pot: number;
  chips: Record<TeamId, number>;
  cards: Record<TeamId, number[]>;
  log: LogEntry[];
}

const actionSchema = z.discriminatedUnion('type', [z.object({ type: z.literal('pass') }), z.object({ type: z.literal('take') })]);
export type DebtAuctionAction = z.infer<typeof actionSchema>;

export interface DebtAuctionView {
  phase: DebtAuctionState['phase'];
  record: boolean;
  current: number | null;
  pot: number;
  deckLeft: number;
  removedCount: number;
  turnTeamId: TeamId | null;
  isMyTurn: boolean;
  myChips: number | null;
  order: TeamId[];
  teams: { teamId: TeamId; cards: number[]; penalty: number; chips: number | null; score: number | null }[];
  log: LogEntry[];
}

/** 연속된 카드 묶음에서 가장 작은 값만 벌점으로 계산 */
export function cardPenalty(cards: number[]): number {
  const s = [...cards].sort((a, b) => a - b);
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    if (i === 0 || s[i] !== s[i - 1]! + 1) total += s[i]!;
  }
  return total;
}

export function debtScore(s: DebtAuctionState, t: TeamId): number {
  return s.chips[t]! - cardPenalty(s.cards[t]!);
}

function doPass(s: DebtAuctionState, team: TeamId, now: number): void {
  s.chips[team]! -= 1;
  s.pot += 1;
  s.log.push({ teamId: team, type: 'pass' });
  if (s.log.length > 40) s.log.shift();
  s.turn = (s.turn + 1) % s.order.length;
  s.deadline = now + DEBT_AUCTION_CONFIG.turnMs;
}

function doTake(s: DebtAuctionState, team: TeamId, now: number): void {
  s.cards[team]!.push(s.current!);
  s.chips[team]! += s.pot;
  s.log.push({ teamId: team, type: 'take', card: s.current!, pot: s.pot });
  if (s.log.length > 40) s.log.shift();
  s.pot = 0;
  s.current = s.deck.pop() ?? null;
  if (s.current === null) {
    s.phase = 'done';
    s.deadline = null;
  } else {
    s.deadline = now + DEBT_AUCTION_CONFIG.turnMs;
  }
}

/** 하우스 봇 결정 규칙 (무작위 없음 → 같은 시드면 항상 같은 조건) */
function houseTakes(s: DebtAuctionState, h: TeamId): boolean {
  const card = s.current!;
  const adjacent = s.cards[h]!.some((c) => Math.abs(c - card) === 1);
  if (s.chips[h]! <= 0) return true;
  if (h === 'h1') return adjacent || s.pot * 3 >= card; // 짠돌이: 칩이 꽤 쌓여야 가져감
  if (h === 'h2') return (adjacent && s.pot >= 1) || s.pot >= 5 || card <= 8; // 욕심쟁이: 칩 욕심
  return adjacent || card - s.pot <= 6; // 계산왕: 실질 손해가 작으면 가져감
}

function runHouses(s: DebtAuctionState, now: number): void {
  for (let guard = 0; guard < 2000 && s.phase === 'bidding'; guard++) {
    const t = s.order[s.turn]!;
    if (!s.houses.includes(t)) return;
    if (houseTakes(s, t)) doTake(s, t, now);
    else doPass(s, t, now);
  }
}

export const debtAuction: GameModule<DebtAuctionState, DebtAuctionAction, DebtAuctionView> = {
  meta: {
    id: 'debt-auction',
    name: '빚 떠넘기기',
    tagline: '마이너스 카드 경매 · 빚을 떠넘겨라, 칩이 바닥나기 전에',
    decisionMode: 'LEADER',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 6,
    oneLine: '마이너스(벌점) 카드를 칩으로 피하는 게임! 벌점을 적게 받는 팀이 이겨요.',
    howTo: [
      { emoji: '🪙', title: '칩 11개', text: '우리 팀은 칩 11개를 받아요. 칩 1개는 1점이에요.' },
      { emoji: '🟥', title: '벌점 카드', text: '가운데에 −3부터 −35까지 벌점 카드가 한 장씩 나와요. −35는 엄청 나쁜 카드예요!' },
      { emoji: '🤔', title: '둘 중 하나 고르기', text: '우리 차례가 되면 ① 칩 1개를 내고 넘기거나 ② 카드를 가져가요. 카드를 가져가면 그동안 쌓인 칩도 몽땅 가져와요!' },
      { emoji: '🔗', title: '이어지는 숫자는 이득', text: '−20, −21, −22처럼 이어지는 숫자를 모으면 제일 작은 벌점(−20) 하나만 계산해요.' },
      { emoji: '💡', title: '칩을 아껴요', text: '칩이 다 떨어지면 무조건 카드를 가져가야 해요. 다른 팀이 칩을 몇 개 가졌는지는 비밀이에요.' },
      { emoji: '👑', title: '팀장이 결정', text: '팀장이 버튼을 눌러요. 팀원은 버튼을 눌러 팀장에게 제안할 수 있어요.' },
      { emoji: '🎯', title: '1등은?', text: '끝나면 (카드 점수 + 남은 칩)이 가장 높은 팀이 1등!' },
    ],
    recordHowTo: ['성격이 다른 컴퓨터 팀 3개(짠돌이·욕심쟁이·계산왕)와 겨뤄요. 컴퓨터 차례는 바로 지나가요.', '우리 팀의 최종 점수(카드 + 칩)가 기록이에요.'],
    rules: [
      '−3 ~ −35 마이너스 카드 중 9장을 몰래 빼고 시작합니다. 각 팀은 칩 11개를 받습니다.',
      '카드 1장이 공개되면, 차례인 팀은 칩 1개를 내고 패스하거나, 카드와 쌓인 칩을 모두 가져갑니다.',
      '카드를 가져간 팀이 다음 카드의 첫 차례가 됩니다.',
      '연속된 숫자 카드(예: −20, −21, −22)는 절댓값이 가장 작은 카드(−20)만 계산됩니다.',
      '최종 점수 = 카드 합계 + 남은 칩. 다른 팀의 칩 개수는 비공개입니다.',
      '시간 초과 시 칩이 있으면 자동 패스, 없으면 자동으로 가져갑니다.',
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
    const all: number[] = [];
    for (let v = DEBT_AUCTION_CONFIG.minCard; v <= DEBT_AUCTION_CONFIG.maxCard; v++) all.push(v);
    const shuffled = rng.shuffle(all);
    const deck = practice ? shuffled.slice(0, DEBT_AUCTION_CONFIG.practiceDeck) : shuffled.slice(DEBT_AUCTION_CONFIG.removed);
    const current = deck.pop()!;
    const s: DebtAuctionState = {
      phase: 'bidding',
      deadline: now + DEBT_AUCTION_CONFIG.turnMs,
      rng: 0,
      record,
      houses,
      removedCount: all.length - deck.length - 1,
      order: rng.shuffle(ids),
      turn: 0,
      deck,
      current,
      pot: 0,
      chips: Object.fromEntries(ids.map((t) => [t, DEBT_AUCTION_CONFIG.startChips])),
      cards: Object.fromEntries(ids.map((t) => [t, []])),
      log: [],
    };
    runHouses(s, now);
    return s;
  },
  validate: (s, a, actor) => {
    if (s.phase !== 'bidding') return '경매가 끝났습니다.';
    if (!actor.isLeader) return '팀장만 결정할 수 있습니다. 제안 기능을 사용하세요.';
    if (s.order[s.turn] !== actor.teamId) return '우리 팀 차례가 아닙니다.';
    if (a.type === 'pass' && s.chips[actor.teamId]! <= 0) return '칩이 없어서 카드를 가져가야 합니다.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    if (a.type === 'pass') doPass(s, actor.teamId, now);
    else doTake(s, actor.teamId, now);
    runHouses(s, now);
  },
  onTimeout: (s, { now }) => {
    if (s.phase !== 'bidding') return;
    const team = s.order[s.turn]!;
    if (s.chips[team]! > 0) doPass(s, team, now);
    else doTake(s, team, now);
    runHouses(s, now);
  },
  getView: (s, viewer) => {
    const done = s.phase === 'done';
    const turnTeamId = done ? null : s.order[s.turn]!;
    return {
      phase: s.phase,
      record: s.record,
      current: s.current,
      pot: s.pot,
      deckLeft: s.deck.length,
      removedCount: s.removedCount,
      turnTeamId,
      isMyTurn: turnTeamId !== null && turnTeamId === viewer.teamId,
      myChips: viewer.teamId && viewer.teamId in s.chips ? s.chips[viewer.teamId]! : null,
      order: [...s.order],
      teams: s.order.map((t) => {
        const visible = done || t === viewer.teamId;
        return {
          teamId: t,
          cards: [...s.cards[t]!].sort((a, b) => a - b),
          penalty: cardPenalty(s.cards[t]!),
          chips: visible ? s.chips[t]! : null,
          score: visible ? debtScore(s, t) : null,
        };
      }),
      log: s.log.slice(-8),
    };
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => rankByKeys(s.order, (t) => [debtScore(s, t), s.chips[t]!]),
  stepKey: (s) => `c${s.deck.length}-t${s.turn}-p${s.pot}`,
  globalChatOpen: () => false,
  bot: (view, actor) => {
    if (!view.isMyTurn || !actor.isLeader || view.current === null) return null;
    const mine = view.teams.find((t) => t.teamId === actor.teamId)?.cards ?? [];
    const adjacent = mine.some((c) => Math.abs(c - view.current!) === 1);
    const chips = view.myChips ?? 0;
    if (chips === 0 || view.pot * 2 >= view.current || (adjacent && view.pot >= 1)) return { type: 'take' };
    return { type: 'pass' };
  },
  recordScore: (s, t) => ({ score: debtScore(s, t), detail: `카드 −${cardPenalty(s.cards[t]!)} · 칩 ${s.chips[t]}` }),
  houseTeams: (s) => HOUSES.filter((h) => s.houses.includes(h.id)),
};
