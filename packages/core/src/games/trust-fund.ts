import { z } from 'zod';
import type { BaseGameState, GameModule, PlayerId, TeamId } from '../types';
import { lowerMedian, makeHouses, rankByKeys, round2 } from './util';

export const TRUST_FUND_CONFIG = {
  rounds: 6,
  practiceRounds: 2,
  negotiateMs: 45_000,
  recordBriefingMs: 25_000,
  practiceNegotiateMs: 20_000,
  investMs: 25_000,
  revealMs: 9_500,
  endowment: 10,
  multiplier: 1.5,
};

const HOUSES = makeHouses(['천사 봇', '여우 봇', '늑대 봇']);

interface RoundRecord {
  round: number;
  contrib: Record<TeamId, number>;
  pool: number;
  share: number;
}

export interface TrustFundState extends BaseGameState {
  phase: 'negotiate' | 'invest' | 'reveal' | 'done';
  record: boolean;
  houses: TeamId[];
  totalRounds: number;
  negotiateMs: number;
  round: number;
  teams: TeamId[];
  members: Record<TeamId, PlayerId[]>;
  votes: Record<PlayerId, number>;
  skips: TeamId[];
  history: RoundRecord[];
  totals: Record<TeamId, number>;
}

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('vote'), amount: z.number().int().min(0).max(10) }),
  z.object({ type: z.literal('skip') }),
]);
export type TrustFundAction = z.infer<typeof actionSchema>;

export interface TrustFundView {
  phase: TrustFundState['phase'];
  record: boolean;
  round: number;
  totalRounds: number;
  endowment: number;
  multiplier: number;
  teams: TeamId[];
  myVote: number | null;
  teamVotes: { playerId: PlayerId; amount: number | null }[];
  teamDecisionPreview: number | null;
  skips: TeamId[];
  /** 기록전: 컴퓨터 팀의 발언 (거짓말일 수도 있음) */
  declarations: { teamId: TeamId; text: string }[];
  history: RoundRecord[];
  totals: Record<TeamId, number>;
}

const realTeams = (s: TrustFundState): TeamId[] => s.teams.filter((t) => !s.houses.includes(t));

function teamContribution(s: TrustFundState, t: TeamId): number {
  const vs = s.members[t]!.filter((p) => p in s.votes).map((p) => s.votes[p]!);
  return lowerMedian(vs);
}

/** 하우스 봇의 실제 투자액 (규칙 고정) */
function houseContribution(s: TrustFundState, h: TeamId): number {
  const me = realTeams(s)[0]!;
  const past = s.history.map((r) => r.contrib[me] ?? 0);
  const prev = past[past.length - 1];
  if (h === 'h1') {
    // 천사: 우리 팀이 2번 연속 2개 이하로 내면 서운해서 5개
    const sad = past.length >= 2 && past.slice(-2).every((c) => c <= 2);
    return sad ? 5 : 10;
  }
  if (h === 'h2') return s.round === 1 ? 10 : (prev ?? 10); // 여우: 따라 하기
  return s.round === 1 ? 10 : 0; // 늑대: 첫 판만 내고 이후 배신
}

function houseDeclaration(s: TrustFundState, h: TeamId): string {
  const c = houseContribution(s, h);
  if (h === 'h1') return c === 10 ? '저는 이번에도 10개 낼게요! 다 같이 부자 돼요 😇' : '음… 요즘 좀 서운해요. 이번엔 5개만 낼게요.';
  if (h === 'h2') return s.round === 1 ? '처음이니까 10개 낼게요. 그다음부턴 여러분 하기 나름!' : `지난번에 여러분이 ${c}개 냈죠? 저도 ${c}개 낼게요 🦊`;
  return '저도 10개 꼭 낼게요! 믿어 주세요 ^^';
}

function startInvest(s: TrustFundState, now: number): void {
  s.phase = 'invest';
  s.votes = {};
  s.deadline = now + TRUST_FUND_CONFIG.investMs;
}

function resolve(s: TrustFundState, now: number): void {
  const contrib: Record<TeamId, number> = {};
  let sum = 0;
  for (const t of s.teams) {
    contrib[t] = s.houses.includes(t) ? houseContribution(s, t) : teamContribution(s, t);
    sum += contrib[t]!;
  }
  const pool = round2(sum * TRUST_FUND_CONFIG.multiplier);
  const share = round2(pool / s.teams.length);
  for (const t of s.teams) s.totals[t] = round2(s.totals[t]! + (TRUST_FUND_CONFIG.endowment - contrib[t]!) + share);
  s.history.push({ round: s.round, contrib, pool, share });
  s.phase = 'reveal';
  s.deadline = now + TRUST_FUND_CONFIG.revealMs;
}

export const trustFund: GameModule<TrustFundState, TrustFundAction, TrustFundView> = {
  meta: {
    id: 'trust-fund',
    name: '믿음의 금고',
    tagline: '다 같이 투자 · 함께 키울 것인가, 혼자 챙길 것인가',
    decisionMode: 'VOTE',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 9,
    oneLine: '다 같이 칩을 모으면 불어나지만, 혼자만 안 내면 더 이득?! 믿음과 배신의 게임이에요.',
    howTo: [
      { emoji: '🪙', title: '매 판 칩 10개', text: '매 판마다 우리 팀은 칩 10개를 받아요.' },
      { emoji: '🏦', title: '공동 저금통', text: '칩을 "공동 저금통"에 넣을 수 있어요. 저금통의 칩은 1.5배로 불어나서 모든 팀이 똑같이 나눠 가져요.' },
      { emoji: '😇', title: '모두 넣으면?', text: '4팀이 모두 10개씩 넣으면 40개 → 60개가 되어 팀마다 15개! 모두 이득이에요.' },
      { emoji: '😈', title: '우리만 안 넣으면?', text: '다른 팀만 넣고 우리는 안 넣으면, 우리 칩 10개를 지키면서 나눠 주는 칩까지 받아요. 하지만 모두가 그러면 모두 손해!' },
      { emoji: '🗣', title: '먼저 이야기하기', text: '넣기 전에 다른 팀과 채팅으로 약속할 수 있어요. 약속을 지킬지 말지는 자유예요.' },
      { emoji: '🗳', title: '팀원 모두 투표', text: '팀원 모두 몇 개 넣을지 투표해요. 투표한 숫자들의 가운데 값으로 정해져요.' },
      { emoji: '🎯', title: '1등은?', text: '6판이 끝났을 때 칩을 가장 많이 가진 팀이 1등!' },
    ],
    recordHowTo: [
      '성격이 다른 컴퓨터 팀 3개(천사·여우·늑대)와 함께해요.',
      '매 판 컴퓨터가 "이번엔 몇 개 낼게요" 하고 말해요. 그런데 진짜일까요? 누가 거짓말쟁이인지 알아내세요!',
      '6판 뒤 우리 팀의 칩이 기록이에요.',
    ],
    rules: [
      '6라운드 동안 매 라운드 각 팀은 칩 10개를 받습니다.',
      '협상(45초): 전체 채팅이 열립니다. 다른 팀과 약속하거나… 속이세요.',
      '투자(25초): 팀원 모두가 공동 기금에 낼 칩 수(0~10)를 투표합니다. 팀원 투표의 중앙값이 팀의 결정입니다.',
      '공동 기금은 1.5배가 되어 모든 팀에 똑같이 나눠집니다. 내지 않은 칩은 그대로 팀 소유입니다.',
      '누적 칩이 많은 순서로 순위를 매깁니다. 모든 팀장이 "협상 종료"를 누르면 바로 투자로 넘어갑니다.',
    ],
  },
  parseAction: (raw) => {
    const r = actionSchema.safeParse(raw);
    return r.success ? r.data : null;
  },
  setup: ({ teams, now, mode, practice }) => {
    const record = mode === 'record';
    const houses = record ? HOUSES.map((h) => h.id) : [];
    const ids = [...teams.map((t) => t.id), ...houses];
    const negotiateMs = practice ? TRUST_FUND_CONFIG.practiceNegotiateMs : record ? TRUST_FUND_CONFIG.recordBriefingMs : TRUST_FUND_CONFIG.negotiateMs;
    return {
      phase: 'negotiate',
      deadline: now + negotiateMs,
      rng: 0,
      record,
      houses,
      totalRounds: practice ? TRUST_FUND_CONFIG.practiceRounds : TRUST_FUND_CONFIG.rounds,
      negotiateMs,
      round: 1,
      teams: ids,
      members: Object.fromEntries([...teams.map((t) => [t.id, [...t.members]]), ...houses.map((h) => [h, []])]),
      votes: {},
      skips: [],
      history: [],
      totals: Object.fromEntries(ids.map((t) => [t, 0])),
    };
  },
  validate: (s, a, actor) => {
    if (!(actor.teamId in s.totals) || s.houses.includes(actor.teamId)) return '참가 팀이 아닙니다.';
    if (a.type === 'vote') {
      if (s.phase !== 'invest') return '지금은 투자 투표 시간이 아닙니다.';
      return null;
    }
    if (s.phase !== 'negotiate') return '지금은 협상 시간이 아닙니다.';
    if (!actor.isLeader) return '팀장만 협상 종료를 요청할 수 있습니다.';
    if (s.skips.includes(actor.teamId)) return '이미 협상 종료를 요청했습니다.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    if (a.type === 'skip') {
      s.skips.push(actor.teamId);
      if (s.skips.length >= realTeams(s).length) startInvest(s, now);
      return;
    }
    s.votes[actor.playerId] = a.amount;
    const allVoted = realTeams(s).every((t) => s.members[t]!.every((p) => p in s.votes));
    if (allVoted) resolve(s, now);
  },
  onTimeout: (s, { now }) => {
    if (s.phase === 'negotiate') startInvest(s, now);
    else if (s.phase === 'invest') resolve(s, now);
    else if (s.phase === 'reveal') {
      if (s.round >= s.totalRounds) {
        s.phase = 'done';
        s.deadline = null;
      } else {
        s.round += 1;
        s.phase = 'negotiate';
        s.skips = [];
        s.votes = {};
        s.deadline = now + s.negotiateMs;
      }
    }
  },
  getView: (s, viewer) => {
    const team = viewer.teamId && viewer.teamId in s.members ? viewer.teamId : null;
    const members = team ? s.members[team]! : [];
    const anyVoted = members.some((p) => p in s.votes);
    const showDecl = s.record && (s.phase === 'negotiate' || s.phase === 'invest');
    return {
      phase: s.phase,
      record: s.record,
      round: s.round,
      totalRounds: s.totalRounds,
      endowment: TRUST_FUND_CONFIG.endowment,
      multiplier: TRUST_FUND_CONFIG.multiplier,
      teams: [...s.teams],
      myVote: s.votes[viewer.playerId] ?? null,
      teamVotes: members.map((p) => ({ playerId: p, amount: s.votes[p] ?? null })),
      teamDecisionPreview: team && anyVoted ? teamContribution(s, team) : null,
      skips: [...s.skips],
      declarations: showDecl ? s.houses.map((h) => ({ teamId: h, text: houseDeclaration(s, h) })) : [],
      history: structuredClone(s.history),
      totals: { ...s.totals },
    };
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => rankByKeys(s.teams, (t) => [s.totals[t]!]),
  stepKey: (s) => `r${s.round}-${s.phase}`,
  globalChatOpen: (s) => s.phase === 'negotiate' && !s.record,
  bot: (view, actor, rng) => {
    if (view.phase === 'negotiate' && actor.isLeader && !view.skips.includes(actor.teamId) && rng.next() < 0.3) return { type: 'skip' };
    if (view.phase === 'invest' && view.myVote === null) return { type: 'vote', amount: rng.int(0, 10) };
    return null;
  },
  recordScore: (s, t) => ({ score: s.totals[t] ?? 0, detail: `칩 ${s.totals[t] ?? 0}개 (${s.totalRounds}판)` }),
  houseTeams: (s) => HOUSES.filter((h) => s.houses.includes(h.id)),
};
