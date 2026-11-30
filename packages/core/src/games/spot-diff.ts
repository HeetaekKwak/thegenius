import { z } from 'zod';
import type { BaseGameState, GameModule, PlayerId, TeamId } from '../types';
import { rankByKeys } from './util';
import PUZZLES from './spot-diff-puzzles.json';

/**
 * 달라진 그림 찾기 (기억력)
 * 라운드마다: 원본 그림 외우기 → 원본이 사라지고 달라진 그림이 나옴 → 팀이 달라진 곳에 동그라미 치기 → 채점·정답 공개
 * - 동그라미는 달라진 곳 개수만큼, 제한 시간 안에는 옮기기/지우기 가능 (팀원 누구나, 우리 팀에만 보임)
 * - 찾는 동안에는 정답 여부를 알려 주지 않고, 라운드가 끝나면 채점
 * - 순위: 맞힌 개수 합 → 시간 합(제출 시각, 미제출은 찾기 시간 전체)
 */
export const SPOT_DIFF_CONFIG = {
  memorizeMs: 60_000,
  findMs: 60_000,
  revealMs: 7_000,
  practiceMemorizeMs: 20_000,
  practiceFindMs: 30_000,
  /** 그림 비율 (가로/세로) — 거리 계산용 */
  aspect: 1.5,
  /** 정답 영역 바깥 여유 (그림 높이 비율). 마우스 오차 허용 */
  hitPad: 0.03,
  /** 기록전 보너스: 모두 맞히고 일찍 제출한 라운드의 남은 시간 10초당 +1 */
  timeBonusUnitMs: 10_000,
};

export interface SpotDiff {
  x: number;
  y: number;
  r: number;
  /** 정답 영역 [x0, y0, x1, y1] (그림 비율). 이 영역(+여유)을 누르면 정답 */
  box: [number, number, number, number];
  kind: 'missing' | 'added' | 'color' | 'shape' | 'moved';
  label: string;
}
export interface SpotPuzzle {
  id: string;
  title: string;
  diffs: SpotDiff[];
}

interface RawPuzzle {
  id: string;
  title: string;
  diffs: { x: number; y: number; r: number; kind: string; label: string; box: number[] }[];
}
const KINDS: SpotDiff['kind'][] = ['missing', 'added', 'color', 'shape', 'moved'];
/** JSON 문제 데이터를 검사하며 게임용으로 변환 (형식이 틀리면 서버 시작 때 바로 알 수 있게 오류) */
function strip(p: RawPuzzle): SpotPuzzle {
  return {
    id: p.id,
    title: p.title,
    diffs: p.diffs.map(({ x, y, r, kind, label, box }) => {
      if (box.length !== 4 || !KINDS.includes(kind as SpotDiff['kind'])) throw new Error(`spot-diff 문제 데이터 오류: ${p.id} ${label}`);
      return { x, y, r, kind: kind as SpotDiff['kind'], label, box: [box[0]!, box[1]!, box[2]!, box[3]!] };
    }),
  };
}
export const SPOT_PRACTICE: SpotPuzzle = strip(PUZZLES.practice);
export const SPOT_ROUNDS: SpotPuzzle[] = PUZZLES.rounds.map(strip);

/** 팀이 그림 위에 친 동그라미 */
interface Mark {
  id: number;
  x: number;
  y: number;
  playerId: PlayerId;
}
interface MarkResult {
  x: number;
  y: number;
  playerId: PlayerId;
  /** 맞힌 차이 번호 (틀렸으면 null) */
  diff: number | null;
}
interface RoundResult {
  puzzle: string;
  found: Record<TeamId, number[]>;
  marks: Record<TeamId, MarkResult[]>;
  /** 제출했으면 제출 시각, 아니면 찾기 시간 전체 */
  timeMs: Record<TeamId, number>;
}

export interface SpotDiffState extends BaseGameState {
  phase: 'memorize' | 'find' | 'reveal' | 'done';
  round: number;
  totalRounds: number;
  record: boolean;
  practice: boolean;
  teams: TeamId[];
  /** 이번 게임에서 풀 문제 순서 (시드로 섞음) */
  order: string[];
  findStart: number;
  findMs: number;
  memorizeMs: number;
  marks: Record<TeamId, Mark[]>;
  nextMarkId: number;
  /** 제출 완료 시각(찾기 시작부터 ms). 동그라미를 고치면 다시 null */
  submittedAt: Record<TeamId, number | null>;
  history: RoundResult[];
  totalFound: Record<TeamId, number>;
  totalTime: Record<TeamId, number>;
  bonus: Record<TeamId, number>;
}

const pos = z.number().min(0).max(1);
const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('mark'), x: pos, y: pos }),
  z.object({ type: z.literal('move'), id: z.number().int(), x: pos, y: pos }),
  z.object({ type: z.literal('unmark'), id: z.number().int() }),
  z.object({ type: z.literal('submit') }),
]);
export type SpotDiffAction = z.infer<typeof actionSchema>;

export interface SpotDiffView {
  phase: SpotDiffState['phase'];
  round: number;
  totalRounds: number;
  record: boolean;
  puzzleId: string;
  title: string;
  /** 이번 문제의 달라진 곳 개수 = 칠 수 있는 동그라미 수 */
  diffCount: number;
  /** 우리 팀 동그라미 (정답 여부는 공개 전까지 모름). 다른 팀 동그라미는 비공개 */
  myMarks: { id: number; x: number; y: number; playerId: PlayerId }[];
  mySubmitted: boolean;
  /** 팀별 동그라미 개수와 제출 여부 (위치·정답 여부 없이) */
  progress: { teamId: TeamId; marks: number; submitted: boolean }[];
  /** 정답 공개 단계에서만: 모든 달라진 곳과 우리 동그라미 채점 결과 */
  answers: (SpotDiff & { foundBy: TeamId[] })[] | null;
  myMarkResults: { x: number; y: number; playerId: PlayerId; correct: boolean }[] | null;
  history: { puzzle: string; title: string; found: Record<TeamId, number>; diffCount: number; timeMs: Record<TeamId, number> }[];
  totalFound: Record<TeamId, number>;
  totalTime: Record<TeamId, number>;
  phaseEndsAt: number | null;
}

const puzzleById = (id: string): SpotPuzzle => (id === SPOT_PRACTICE.id ? SPOT_PRACTICE : SPOT_ROUNDS.find((p) => p.id === id)!);
const current = (s: SpotDiffState): SpotPuzzle => puzzleById(s.order[s.round - 1]!);

/** 동그라미가 정답 영역(+여유) 안인가 */
function hit(d: SpotDiff, x: number, y: number): boolean {
  const py = SPOT_DIFF_CONFIG.hitPad;
  const px = py / SPOT_DIFF_CONFIG.aspect;
  const [x0, y0, x1, y1] = d.box;
  return x >= x0 - px && x <= x1 + px && y >= y0 - py && y <= y1 + py;
}
const distTo = (d: SpotDiff, x: number, y: number) => Math.hypot((x - d.x) * SPOT_DIFF_CONFIG.aspect, y - d.y);

/**
 * 채점: 동그라미 하나는 차이 하나만, 차이 하나는 동그라미 하나만 맞힐 수 있다.
 * 영역이 겹치면 중심이 가까운 짝부터 맺는다.
 */
export function gradeMarks(diffs: SpotDiff[], marks: { x: number; y: number }[]): (number | null)[] {
  const pairs: { m: number; d: number; dist: number }[] = [];
  marks.forEach((mk, m) => diffs.forEach((df, d) => hit(df, mk.x, mk.y) && pairs.push({ m, d, dist: distTo(df, mk.x, mk.y) })));
  pairs.sort((a, b) => a.dist - b.dist);
  const res: (number | null)[] = marks.map(() => null);
  const used = new Set<number>();
  for (const p of pairs) if (res[p.m] === null && !used.has(p.d)) {
    res[p.m] = p.d;
    used.add(p.d);
  }
  return res;
}

function startRound(s: SpotDiffState, now: number): void {
  s.phase = 'memorize';
  s.deadline = now + s.memorizeMs;
  s.marks = Object.fromEntries(s.teams.map((t) => [t, []]));
  s.submittedAt = Object.fromEntries(s.teams.map((t) => [t, null]));
}

function endFind(s: SpotDiffState, now: number): void {
  const pz = current(s);
  const res: RoundResult = { puzzle: pz.id, found: {}, marks: {}, timeMs: {} };
  for (const t of s.teams) {
    const marks = s.marks[t]!;
    const graded = gradeMarks(pz.diffs, marks);
    const found = graded.filter((g): g is number => g !== null);
    const sub = s.submittedAt[t];
    res.found[t] = found;
    res.marks[t] = marks.map((m, i) => ({ x: m.x, y: m.y, playerId: m.playerId, diff: graded[i]! }));
    res.timeMs[t] = sub ?? s.findMs;
    s.totalFound[t]! += found.length;
    s.totalTime[t]! += res.timeMs[t]!;
    // 기록전 보너스: 모두 맞히고 일찍 제출한 라운드는 남은 시간 10초당 +1
    if (sub !== null && found.length === pz.diffs.length) s.bonus[t]! += Math.floor((s.findMs - sub) / SPOT_DIFF_CONFIG.timeBonusUnitMs);
  }
  s.history.push(res);
  s.phase = 'reveal';
  s.deadline = now + SPOT_DIFF_CONFIG.revealMs;
}

export const spotDiff: GameModule<SpotDiffState, SpotDiffAction, SpotDiffView> = {
  meta: {
    id: 'spot-diff',
    name: '달라진 그림 찾기',
    tagline: '1분 외우고, 무엇이 바뀌었는지 찾아라',
    decisionMode: 'INDIVIDUAL',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 22,
    oneLine: '그림을 1분 동안 잘 외워 두세요! 그림이 살짝 바뀌면, 달라진 곳에 팀원들과 함께 동그라미를 쳐요.',
    howTo: [
      { emoji: '👀', title: '1분 동안 외우기', text: '처음 그림이 1분 동안 나와요. 무엇이 어디에 있는지, 무슨 색인지 잘 외워 두세요.' },
      { emoji: '🧩', title: '나눠서 외우기', text: '팀원끼리 "나는 왼쪽 위", "나는 오른쪽 아래"처럼 구역을 나눠 외우면 훨씬 잘 찾아요!' },
      { emoji: '🔄', title: '그림이 바뀌어요', text: '1분이 지나면 처음 그림은 사라지고, 몇 군데가 살짝 달라진 그림이 나와요.' },
      { emoji: '⭕', title: '동그라미 치기', text: '달라진 곳을 누르면 동그라미가 생겨요. 달라진 곳 개수만큼만 칠 수 있어요. 팀원 누구나 칠 수 있고 우리 팀 화면에 같이 보여요.' },
      { emoji: '✏️', title: '고칠 수 있어요', text: '시간 안에는 동그라미를 끌어서 옮기거나, 다시 눌러서 지울 수 있어요. 팀 채팅으로 상의해서 고쳐요!' },
      { emoji: '🤫', title: '정답은 나중에', text: '맞았는지는 바로 알려 주지 않아요. 라운드가 끝나면 맞힌 동그라미와 틀린 동그라미를 보여 줘요.' },
      { emoji: '🏆', title: '1등은?', text: '10라운드 동안 가장 많이 맞힌 팀이 1등! 개수가 같으면 "제출 완료"를 더 빨리 누른 팀이 이겨요.' },
    ],
    recordHowTo: ['우리 시프트 혼자 10라운드를 풀어요. 컴퓨터 팀은 없어요.', '기록 = 맞힌 개수 + 시간 보너스 (모두 맞히고 일찍 제출한 라운드는 남은 시간 10초마다 +1).'],
    rules: [
      '10라운드. 라운드마다 원본 그림 60초 → 달라진 그림 60초 → 채점·정답 공개 7초.',
      '달라진 곳은 1~3라운드 3곳, 4~7라운드 4곳, 8~10라운드 5곳이고, 그 개수만큼 동그라미를 칠 수 있습니다.',
      '달라진 그림이 나오면 원본은 볼 수 없습니다(기억력 게임).',
      '팀원 누구나 동그라미를 치고, 옮기고, 지울 수 있습니다. 우리 팀 동그라미는 우리 팀에만 보입니다.',
      '찾는 동안에는 정답 여부를 알려 주지 않습니다. 라운드가 끝나면 동그라미마다 맞음/틀림을 공개합니다.',
      '동그라미 하나는 한 곳만 맞힐 수 있습니다. 한 곳에 동그라미를 여러 개 쳐도 하나만 인정됩니다.',
      '"제출 완료"를 누르면 그 시각이 기록됩니다(동그라미를 고치면 제출이 풀림). 모든 팀이 제출하면 라운드가 일찍 끝납니다.',
      '순위: 맞힌 개수 합 → 같으면 시간 합(제출한 라운드는 제출 시각, 안 한 라운드는 60초)이 짧은 팀.',
    ],
  },
  parseAction: (raw) => {
    const r = actionSchema.safeParse(raw);
    return r.success ? r.data : null;
  },
  setup: ({ teams, now, rng, mode, practice }) => {
    const ids = teams.map((t) => t.id);
    const order = practice ? [SPOT_PRACTICE.id] : rng.shuffle(SPOT_ROUNDS.map((p) => p.id));
    const s: SpotDiffState = {
      phase: 'memorize',
      deadline: null,
      rng: 0,
      round: 1,
      totalRounds: order.length,
      record: mode === 'record',
      practice: !!practice,
      teams: ids,
      order,
      findStart: 0,
      findMs: practice ? SPOT_DIFF_CONFIG.practiceFindMs : SPOT_DIFF_CONFIG.findMs,
      memorizeMs: practice ? SPOT_DIFF_CONFIG.practiceMemorizeMs : SPOT_DIFF_CONFIG.memorizeMs,
      marks: {},
      nextMarkId: 1,
      submittedAt: {},
      history: [],
      totalFound: Object.fromEntries(ids.map((t) => [t, 0])),
      totalTime: Object.fromEntries(ids.map((t) => [t, 0])),
      bonus: Object.fromEntries(ids.map((t) => [t, 0])),
    };
    startRound(s, now);
    return s;
  },
  validate: (s, a, actor) => {
    if (s.phase !== 'find') return '지금은 동그라미를 칠 시간이 아닙니다.';
    if (!s.teams.includes(actor.teamId)) return '참가 팀이 아닙니다.';
    const marks = s.marks[actor.teamId]!;
    if (a.type === 'mark' && marks.length >= current(s).diffs.length) return `동그라미는 ${current(s).diffs.length}개까지예요. 다른 동그라미를 옮기거나 지워 주세요.`;
    if ((a.type === 'move' || a.type === 'unmark') && !marks.some((m) => m.id === a.id)) return '이미 지워진 동그라미입니다.';
    if (a.type === 'submit' && s.submittedAt[actor.teamId] !== null) return '이미 제출했어요.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    const t = actor.teamId;
    const marks = s.marks[t]!;
    if (a.type === 'submit') {
      s.submittedAt[t] = now - s.findStart;
      if (s.teams.every((x) => s.submittedAt[x] !== null)) endFind(s, now);
      return;
    }
    if (a.type === 'mark') marks.push({ id: s.nextMarkId++, x: a.x, y: a.y, playerId: actor.playerId });
    if (a.type === 'move') {
      const m = marks.find((x) => x.id === a.id)!;
      m.x = a.x;
      m.y = a.y;
      m.playerId = actor.playerId;
    }
    if (a.type === 'unmark') s.marks[t] = marks.filter((x) => x.id !== a.id);
    // 동그라미를 고치면 제출이 풀림
    s.submittedAt[t] = null;
  },
  onTimeout: (s, { now }) => {
    if (s.phase === 'memorize') {
      s.phase = 'find';
      s.findStart = now;
      s.deadline = now + s.findMs;
    } else if (s.phase === 'find') {
      endFind(s, now);
    } else if (s.phase === 'reveal') {
      if (s.round >= s.totalRounds) {
        s.phase = 'done';
        s.deadline = null;
      } else {
        s.round += 1;
        startRound(s, now);
      }
    }
  },
  getView: (s, viewer) => {
    const t = viewer.teamId;
    const reveal = s.phase === 'reveal' || s.phase === 'done';
    const last = s.history[s.history.length - 1];
    const pz = reveal && last ? puzzleById(last.puzzle) : current(s);
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: s.totalRounds,
      record: s.record,
      puzzleId: pz.id,
      title: pz.title,
      diffCount: pz.diffs.length,
      myMarks: !reveal && t && s.marks[t] ? s.marks[t]!.map((m) => ({ ...m })) : [],
      mySubmitted: !!t && s.submittedAt[t] !== null && s.submittedAt[t] !== undefined,
      progress: s.teams.map((x) => ({ teamId: x, marks: s.marks[x]?.length ?? 0, submitted: s.submittedAt[x] !== null && s.submittedAt[x] !== undefined })),
      answers: reveal && last ? pz.diffs.map((d, i) => ({ ...d, foundBy: s.teams.filter((x) => last.found[x]!.includes(i)) })) : null,
      myMarkResults: reveal && last && t && last.marks[t] ? last.marks[t]!.map((m) => ({ x: m.x, y: m.y, playerId: m.playerId, correct: m.diff !== null })) : null,
      history: s.history.map((h) => ({
        puzzle: h.puzzle,
        title: puzzleById(h.puzzle).title,
        diffCount: puzzleById(h.puzzle).diffs.length,
        found: Object.fromEntries(s.teams.map((x) => [x, h.found[x]!.length])),
        timeMs: { ...h.timeMs },
      })),
      totalFound: { ...s.totalFound },
      totalTime: { ...s.totalTime },
      phaseEndsAt: s.deadline,
    };
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => rankByKeys(s.teams, (t) => [s.totalFound[t]!, -s.totalTime[t]!]),
  stepKey: (s) => `r${s.round}-${s.phase}`,
  globalChatOpen: () => false,
  // 봇은 정답 위치를 모르므로 이 게임에는 참여하지 않는다
  bot: () => null,
  recordScore: (s, t) => {
    const found = s.totalFound[t] ?? 0;
    const total = s.order.reduce((n, id) => n + puzzleById(id).diffs.length, 0);
    const bonus = s.bonus[t] ?? 0;
    return { score: found + bonus, detail: `${found}/${total}곳 · 시간 보너스 ${bonus}` };
  },
  houseTeams: () => [],
};
