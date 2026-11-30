import { z } from 'zod';
import type { BaseGameState, GameModule, PlayerId, TeamId } from '../types';
import type { Rng } from '../rng';
import { rankByKeys } from './util';

export const TRIAD_HUNT_CONFIG = {
  boards: 3,
  practiceBoards: 1,
  boardMs: 90_000,
  practiceBoardMs: 60_000,
  betweenMs: 6_000,
  minSets: 2,
  correct: 1,
  wrong: -1,
  completeOk: 3,
  completeWrong: -1,
  /** 기록전: 완료 선언 성공 시 남은 시간 N ms당 +1 */
  timeBonusUnitMs: 10_000,
};

/** 카드 ID 0~26 = 모양(0~2) × 색(0~2) × 배경(0~2) */
export function cardAttrs(id: number): { shape: number; color: number; bg: number } {
  return { shape: Math.floor(id / 9), color: Math.floor(id / 3) % 3, bg: id % 3 };
}

/** 각 속성이 모두 같거나 모두 다른지 = 값 합이 3의 배수 */
export function isTriad(a: number, b: number, c: number): boolean {
  const x = cardAttrs(a);
  const y = cardAttrs(b);
  const z2 = cardAttrs(c);
  return (
    (x.shape + y.shape + z2.shape) % 3 === 0 &&
    (x.color + y.color + z2.color) % 3 === 0 &&
    (x.bg + y.bg + z2.bg) % 3 === 0
  );
}

/** 보드에서 가능한 모든 조합(셀 인덱스 오름차순) */
export function findTriads(board: number[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < board.length; i++)
    for (let j = i + 1; j < board.length; j++)
      for (let k = j + 1; k < board.length; k++) if (isTriad(board[i]!, board[j]!, board[k]!)) out.push([i, j, k]);
  return out;
}

const keyOf = (cells: number[]): string => [...cells].sort((a, b) => a - b).join('-');

interface Found {
  cells: number[];
  teamId: TeamId;
  playerId: PlayerId;
}

interface LogEntry {
  playerId: PlayerId;
  teamId: TeamId;
  kind: 'correct' | 'wrong' | 'dup' | 'complete-ok' | 'complete-wrong';
  delta: number;
}

export interface TriadHuntState extends BaseGameState {
  phase: 'hunt' | 'between' | 'done';
  record: boolean;
  totalBoards: number;
  boardMs: number;
  boardNo: number;
  board: number[];
  found: Found[];
  missed: number[][];
  scores: Record<TeamId, number>;
  teams: TeamId[];
  log: LogEntry[];
  completedBy: TeamId | null;
  lastBonus: number;
}

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('claim'), cells: z.array(z.number().int().min(0).max(8)).length(3) }),
  z.object({ type: z.literal('complete') }),
]);
export type TriadHuntAction = z.infer<typeof actionSchema>;

export type TriadHuntView = Omit<TriadHuntState, 'rng' | 'deadline' | 'boardMs'>;

function newBoard(rng: Rng): number[] {
  const all = Array.from({ length: 27 }, (_, i) => i);
  for (let tries = 0; tries < 500; tries++) {
    const board = rng.shuffle(all).slice(0, 9);
    if (findTriads(board).length >= TRIAD_HUNT_CONFIG.minSets) return board;
  }
  return rng.shuffle(all).slice(0, 9);
}

function endBoard(s: TriadHuntState, now: number): void {
  const foundKeys = new Set(s.found.map((f) => keyOf(f.cells)));
  s.missed = findTriads(s.board).filter((c) => !foundKeys.has(keyOf(c)));
  s.phase = 'between';
  s.deadline = now + TRIAD_HUNT_CONFIG.betweenMs;
}

function addScore(s: TriadHuntState, actor: { playerId: PlayerId; teamId: TeamId }, kind: LogEntry['kind'], delta: number): void {
  s.scores[actor.teamId]! += delta;
  s.log.push({ playerId: actor.playerId, teamId: actor.teamId, kind, delta });
  if (s.log.length > 30) s.log.splice(0, s.log.length - 30);
}

export const triadHunt: GameModule<TriadHuntState, TriadHuntAction, TriadHuntView> = {
  meta: {
    id: 'triad-hunt',
    name: '세쌍둥이 찾기',
    tagline: '세 장 짝 맞추기 · 셋이 모이면 답이 된다',
    decisionMode: 'INDIVIDUAL',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 5,
    oneLine: "카드 9장 중에서 '규칙에 맞는 3장'을 빨리 찾는 게임이에요!",
    howTo: [
      { emoji: '🔺', title: '카드의 3가지 특징', text: '카드에는 모양(동그라미·세모·네모), 색(빨강·하늘·노랑), 배경(민무늬·줄무늬·점무늬)이 있어요.' },
      { emoji: '✅', title: '정답 규칙', text: '3장을 골랐을 때 모양이 "셋 다 같거나 셋 다 달라야" 해요. 색도, 배경도 똑같이요!' },
      { emoji: '⭕', title: '정답 예시', text: '빨간 동그라미(민무늬) + 빨간 동그라미(줄무늬) + 빨간 동그라미(점무늬) → 모양 같음, 색 같음, 배경 모두 다름 → 정답!' },
      { emoji: '❌', title: '오답 예시', text: '빨강 + 빨강 + 노랑 → 둘만 같고 하나만 달라요. 이러면 틀려요!' },
      { emoji: '⚡', title: '누구나 참여', text: '팀원 누구나 카드 3장을 눌러서 낼 수 있어요. 맞으면 +1, 틀리거나 이미 나온 답이면 −1!' },
      { emoji: '✋', title: '완료 선언', text: '정답이 더 없을 것 같으면 "완료 선언"을 눌러요. 맞으면 +3점, 틀리면 −1점이에요.' },
      { emoji: '🎯', title: '1등은?', text: '판이 3번 나와요. 모든 판의 점수를 더해서 가장 높은 팀이 1등!' },
    ],
    recordHowTo: ['우리 팀 혼자 풀어요. 모든 시프트가 똑같은 카드 판을 받아요.', '완료 선언에 성공하면 남은 시간 10초마다 보너스 +1점! 최종 점수가 기록이에요.'],
    rules: [
      '카드는 모양(원·삼각형·사각형), 색(3종), 배경(3종) 세 가지 속성을 가집니다.',
      '3×3 보드에서 각 속성이 "모두 같거나 모두 다른" 카드 3장을 찾으면 정답(+1)!',
      '오답이거나 이미 나온 조합을 내면 −1점입니다. 팀원 누구나 자유롭게 제출할 수 있습니다.',
      '남은 조합이 없다고 생각되면 "완료 선언": 맞으면 +3점 후 다음 판, 틀리면 −1점.',
      '총 3판, 판당 90초. 점수는 팀 합산입니다.',
    ],
  },
  parseAction: (raw) => {
    const r = actionSchema.safeParse(raw);
    return r.success ? r.data : null;
  },
  setup: ({ teams, now, rng, mode, practice }) => {
    const ids = teams.map((t) => t.id);
    const boardMs = practice ? TRIAD_HUNT_CONFIG.practiceBoardMs : TRIAD_HUNT_CONFIG.boardMs;
    return {
      phase: 'hunt',
      deadline: now + boardMs,
      rng: 0,
      record: mode === 'record',
      totalBoards: practice ? TRIAD_HUNT_CONFIG.practiceBoards : TRIAD_HUNT_CONFIG.boards,
      boardMs,
      boardNo: 1,
      board: newBoard(rng),
      found: [],
      missed: [],
      scores: Object.fromEntries(ids.map((t) => [t, 0])),
      teams: ids,
      log: [],
      completedBy: null,
      lastBonus: 0,
    };
  },
  validate: (s, a, actor) => {
    if (s.phase !== 'hunt') return '지금은 제출할 수 없습니다.';
    if (!(actor.teamId in s.scores)) return '참가 팀이 아닙니다.';
    if (a.type === 'claim' && new Set(a.cells).size !== 3) return '서로 다른 카드 3장을 골라야 합니다.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    if (a.type === 'claim') {
      const key = keyOf(a.cells);
      if (s.found.some((f) => keyOf(f.cells) === key)) addScore(s, actor, 'dup', TRIAD_HUNT_CONFIG.wrong);
      else if (isTriad(s.board[a.cells[0]!]!, s.board[a.cells[1]!]!, s.board[a.cells[2]!]!)) {
        s.found.push({ cells: [...a.cells].sort((x, y) => x - y), teamId: actor.teamId, playerId: actor.playerId });
        addScore(s, actor, 'correct', TRIAD_HUNT_CONFIG.correct);
      } else addScore(s, actor, 'wrong', TRIAD_HUNT_CONFIG.wrong);
      return;
    }
    const foundKeys = new Set(s.found.map((f) => keyOf(f.cells)));
    const remaining = findTriads(s.board).filter((c) => !foundKeys.has(keyOf(c)));
    if (remaining.length === 0) {
      const bonus = s.record ? Math.floor(Math.max(0, (s.deadline ?? now) - now) / TRIAD_HUNT_CONFIG.timeBonusUnitMs) : 0;
      s.lastBonus = bonus;
      addScore(s, actor, 'complete-ok', TRIAD_HUNT_CONFIG.completeOk + bonus);
      s.completedBy = actor.teamId;
      endBoard(s, now);
    } else addScore(s, actor, 'complete-wrong', TRIAD_HUNT_CONFIG.completeWrong);
  },
  onTimeout: (s, { now, rng }) => {
    if (s.phase === 'hunt') endBoard(s, now);
    else if (s.phase === 'between') {
      if (s.boardNo >= s.totalBoards) {
        s.phase = 'done';
        s.deadline = null;
        return;
      }
      s.boardNo += 1;
      s.board = newBoard(rng);
      s.found = [];
      s.missed = [];
      s.completedBy = null;
      s.lastBonus = 0;
      s.phase = 'hunt';
      s.deadline = now + s.boardMs;
    }
  },
  getView: (s) => {
    const { rng: _rng, deadline: _d, boardMs: _b, ...rest } = s;
    return structuredClone(rest);
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => rankByKeys(s.teams, (t) => [s.scores[t]!]),
  stepKey: (s) => `b${s.boardNo}-${s.phase}`,
  globalChatOpen: () => false,
  bot: (view, _actor, rng) => {
    if (view.phase !== 'hunt') return null;
    const foundKeys = new Set(view.found.map((f) => keyOf(f.cells)));
    const remaining = findTriads(view.board).filter((c) => !foundKeys.has(keyOf(c)));
    if (remaining.length > 0 && rng.next() < 0.12) return { type: 'claim', cells: rng.pick(remaining) };
    if (remaining.length === 0 && rng.next() < 0.25) return { type: 'complete' };
    return null;
  },
  recordScore: (s, t) => ({ score: s.scores[t] ?? 0, detail: `${s.scores[t] ?? 0}점 (${s.totalBoards}판)` }),
  houseTeams: () => [],
};
