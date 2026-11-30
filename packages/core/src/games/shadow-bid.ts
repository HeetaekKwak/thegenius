import { z } from 'zod';
import type { Rng } from '../rng';
import type { BaseGameState, GameModule, TeamId } from '../types';
import { makeHouses, rankByKeys } from './util';

/**
 * 흑백전 (몰래 낸 숫자 대결)
 * - 같은 테이블 안에서 한 팀씩 차례로 블록을 낸다. 낸 블록의 색은 바로 공개, 숫자는 비공개.
 *   뒤에 내는 팀은 앞 팀이 낸 색을 보고 결정할 수 있다.
 * - 첫 판의 첫 순서는 무작위, 그 뒤로는 직전 판 승자가 먼저(무승부면 직전 판 첫 순서 팀이 다시 먼저).
 *   나머지는 테이블 자리 순서대로 돈다.
 * - 3팀 이하 또는 기록전: 한 테이블에서 9판
 * - 4팀 이상: 두 조로 나눠 조별 9판 → 같은 조 순위끼리 1:1 순위전 9판 (결승, 3·4위전, 5·6위전 동시 진행)
 *   6팀 3+3, 5팀 3+2(짝 없는 A조 3위는 5위 확정), 4팀 2+2
 * - 여러 테이블은 각자 차례를 진행하고, 모든 테이블이 그 판을 마치면 함께 결과를 공개한다.
 */
export const SHADOW_BID_CONFIG = {
  rounds: 9,
  practiceRounds: 3,
  /** 한 팀의 차례 제한 시간 */
  turnMs: 20_000,
  /** 결과 공개 (승자 연출을 다 볼 수 있게) */
  revealMs: 6_500,
  /** 조별 → 순위전 사이 대진 발표 */
  stageMs: 9_000,
  tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  /** 이 팀 수 이상이면 토너먼트 */
  tournamentMinTeams: 4,
};

const HOUSES = makeHouses(['하우스 A', '하우스 B']);

export type TileColor = 'black' | 'white';
export const tileColor = (n: number): TileColor => (n % 2 === 0 ? 'black' : 'white');

interface RoundRecord {
  round: number;
  /** 이번 판에 낸 순서 */
  order: TeamId[];
  plays: Record<TeamId, number>;
  winner: TeamId | null;
}

export type StageKind = 'single' | 'group' | 'final';

interface Table {
  id: string;
  /** 화면 표시용: "A조", "결승", "3·4위전" … */
  label: string;
  /** 순위전이면 이 테이블 승자가 받을 순위 (1, 3, 5) */
  place: number | null;
  /** 테이블 자리 순서 (차례는 이 순서로 돈다) */
  teams: TeamId[];
  /** 이번 판에 먼저 낼 팀 */
  leader: TeamId;
  /** 이번 판 차례 순서와 현재 차례 */
  order: TeamId[];
  turn: number;
  turnDeadline: number | null;
  /** 이번 판에 낸 블록 */
  plays: Record<TeamId, number>;
  /** 이번 판을 다 냈는지 */
  done: boolean;
  history: RoundRecord[];
  wins: Record<TeamId, number>;
  lastWin: Record<TeamId, number>;
}

export interface ShadowBidState extends BaseGameState {
  phase: 'submit' | 'reveal' | 'stage' | 'done';
  stage: StageKind;
  round: number;
  totalRounds: number;
  record: boolean;
  practice: boolean;
  /** 기록전 하우스 봇 팀 ID */
  houses: TeamId[];
  /** 하우스 봇이 낼 블록 순서 (시드로 고정, 플레이어 행동과 무관) */
  houseSeq: Record<TeamId, number[]>;
  /** 참가한 모든 팀 (하우스 포함) */
  teams: TeamId[];
  /** 동률을 끝까지 가릴 때 쓰는 추첨 순서 (앞일수록 우선) */
  drawOrder: TeamId[];
  tables: Table[];
  /** 지난 단계(조별)의 테이블. 순위전 화면에서 조별 결과를 보여 주고, 최종 순위 계산에도 씀 */
  groupTables: Table[];
  /** 순위전에서 짝이 없어 순위가 확정된 팀 */
  byes: { teamId: TeamId; place: number }[];
  hands: Record<TeamId, number[]>;
}

const actionSchema = z.object({ type: z.literal('play'), tile: z.number().int().min(0).max(8) });
export type ShadowBidAction = z.infer<typeof actionSchema>;

export interface ShadowPlayView {
  color: TileColor;
  value: number | null;
}

export interface ShadowBidTableView {
  id: string;
  label: string;
  place: number | null;
  mine: boolean;
  teams: { teamId: TeamId; wins: number; tilesLeft: number; submitted: boolean }[];
  /** 이번 판 차례 순서, 지금 차례인 팀(다 냈으면 null), 차례 마감 시각 */
  order: TeamId[];
  turnTeamId: TeamId | null;
  turnDeadline: number | null;
  /** 이번 판에 지금까지 낸 블록 (색은 공개, 숫자는 우리 팀 것만) */
  current: Record<TeamId, ShadowPlayView>;
  history: { round: number; order: TeamId[]; plays: Record<TeamId, ShadowPlayView>; winner: TeamId | null }[];
  /** 이 테이블의 현재 순위 (확정 전에는 잠정) */
  standing: TeamId[];
}

export interface ShadowBidView {
  phase: ShadowBidState['phase'];
  stage: StageKind;
  round: number;
  totalRounds: number;
  record: boolean;
  myHand: number[];
  mySubmitted: boolean;
  /** 지금 우리 팀 차례인가 */
  isMyTurn: boolean;
  /** 우리 테이블 (관전 중이면 null) */
  myTableId: string | null;
  /** 아래 두 값은 우리 테이블 기준 (마스코트 반응 등 기존 화면 호환) */
  teams: ShadowBidTableView['teams'];
  history: ShadowBidTableView['history'];
  tables: ShadowBidTableView[];
  groupTables: ShadowBidTableView[];
  byes: { teamId: TeamId; place: number }[];
  deadline: number | null;
}

function newTable(id: string, label: string, teams: TeamId[], place: number | null, rng: Rng): Table {
  return {
    id,
    label,
    place,
    teams,
    leader: rng.pick(teams),
    order: [],
    turn: 0,
    turnDeadline: null,
    plays: {},
    done: false,
    history: [],
    wins: Object.fromEntries(teams.map((t) => [t, 0])),
    lastWin: Object.fromEntries(teams.map((t) => [t, 0])),
  };
}

function tableOf(s: ShadowBidState, team: TeamId): Table | undefined {
  return s.tables.find((t) => t.teams.includes(team));
}

/** 테이블 안 순위 (승수 → 최근 승리). 동률 묶음 그대로 */
function tableRanking(tb: Table): TeamId[][] {
  return rankByKeys(tb.teams, (t) => [tb.wins[t]!, tb.lastWin[t]!]);
}

/** 시드 배정용 한 줄 순서: 완전 동률은 추첨 순서로 */
function strictOrder(s: ShadowBidState, tb: Table): TeamId[] {
  return tableRanking(tb).flatMap((g) => [...g].sort((a, b) => s.drawOrder.indexOf(a) - s.drawOrder.indexOf(b)));
}

const currentTeam = (tb: Table): TeamId | null => (tb.done ? null : (tb.order[tb.turn] ?? null));

/** 판 시작: 먼저 낼 팀부터 자리 순서대로 */
function startTableRound(s: ShadowBidState, tb: Table, now: number): void {
  const i = tb.teams.indexOf(tb.leader);
  tb.order = [...tb.teams.slice(i), ...tb.teams.slice(0, i)];
  tb.turn = 0;
  tb.plays = {};
  tb.done = false;
  tb.turnDeadline = now + SHADOW_BID_CONFIG.turnMs;
  autoHouse(s, tb, now);
}

/** 테이블의 판정: 가장 큰 숫자 1팀이 승리, 최고 숫자가 겹치면 무승부 */
function resolveTable(s: ShadowBidState, tb: Table): void {
  let max = -1;
  let top: TeamId[] = [];
  for (const t of tb.order) {
    const v = tb.plays[t]!;
    if (v > max) {
      max = v;
      top = [t];
    } else if (v === max) top.push(t);
  }
  const winner = top.length === 1 ? top[0]! : null;
  if (winner) {
    tb.wins[winner]! += 1;
    tb.lastWin[winner] = s.round;
    tb.leader = winner; // 다음 판은 승자부터
  }
  tb.history.push({ round: s.round, order: [...tb.order], plays: { ...tb.plays }, winner });
  tb.done = true;
  tb.turnDeadline = null;
}

function play(s: ShadowBidState, tb: Table, team: TeamId, tile: number, now: number): void {
  tb.plays[team] = tile;
  s.hands[team] = s.hands[team]!.filter((x) => x !== tile);
  tb.turn += 1;
  if (tb.turn >= tb.order.length) resolveTable(s, tb);
  else {
    tb.turnDeadline = now + SHADOW_BID_CONFIG.turnMs;
    autoHouse(s, tb, now);
  }
}

/** 하우스 봇 차례면 정해진 블록을 바로 낸다 */
function autoHouse(s: ShadowBidState, tb: Table, now: number): void {
  const t = currentTeam(tb);
  if (t && s.houses.includes(t)) play(s, tb, t, s.houseSeq[t]![s.round - 1]!, now);
}

/** 모든 테이블이 판을 마쳤으면 공개, 아니면 가장 빠른 차례 마감 시각으로 */
function syncPhase(s: ShadowBidState, now: number): void {
  if (s.tables.every((tb) => tb.done)) {
    s.phase = 'reveal';
    s.deadline = now + SHADOW_BID_CONFIG.revealMs;
    return;
  }
  s.deadline = Math.min(...s.tables.filter((tb) => !tb.done).map((tb) => tb.turnDeadline ?? Infinity));
}

function startRound(s: ShadowBidState, now: number): void {
  s.phase = 'submit';
  for (const tb of s.tables) startTableRound(s, tb, now);
  syncPhase(s, now);
}

/** 조별 → 순위전 대진 만들기 */
function buildFinals(s: ShadowBidState, rng: Rng): void {
  const [a, b] = s.tables as [Table, Table];
  const ao = strictOrder(s, a);
  const bo = strictOrder(s, b);
  const labels = ['결승', '3·4위전', '5·6위전'];
  const tables: Table[] = [];
  const byes: { teamId: TeamId; place: number }[] = [];
  for (let k = 0; k < Math.max(ao.length, bo.length); k++) {
    const x = ao[k];
    const y = bo[k];
    const place = 2 * k + 1;
    if (x && y) tables.push(newTable(`f${k + 1}`, labels[k] ?? `${place}·${place + 1}위전`, [x, y], place, rng));
    else if (x || y) byes.push({ teamId: (x ?? y)!, place });
  }
  s.groupTables = s.tables;
  s.tables = tables;
  s.byes = byes;
  s.stage = 'final';
  for (const t of s.teams) s.hands[t] = [...SHADOW_BID_CONFIG.tiles];
}

const showPlay = (v: number, team: TeamId, viewer: TeamId | null, reveal: boolean): ShadowPlayView => ({ color: tileColor(v), value: reveal || team === viewer ? v : null });

function tableView(s: ShadowBidState, tb: Table, viewer: TeamId | null, reveal: boolean): ShadowBidTableView {
  return {
    id: tb.id,
    label: tb.label,
    place: tb.place,
    mine: !!viewer && tb.teams.includes(viewer),
    teams: tb.teams.map((t) => ({
      teamId: t,
      wins: tb.wins[t]!,
      tilesLeft: s.hands[t]!.length,
      submitted: s.phase === 'submit' && t in tb.plays,
    })),
    order: [...tb.order],
    turnTeamId: s.phase === 'submit' ? currentTeam(tb) : null,
    turnDeadline: s.phase === 'submit' ? tb.turnDeadline : null,
    current: s.phase === 'submit' ? Object.fromEntries(Object.entries(tb.plays).map(([t, v]) => [t, showPlay(v, t, viewer, false)])) : {},
    history: tb.history.map((h) => ({
      round: h.round,
      order: [...h.order],
      winner: h.winner,
      plays: Object.fromEntries(Object.entries(h.plays).map(([t, v]) => [t, showPlay(v, t, viewer, reveal)])),
    })),
    standing: strictOrder(s, tb),
  };
}

export const shadowBid: GameModule<ShadowBidState, ShadowBidAction, ShadowBidView> = {
  meta: {
    id: 'shadow-bid',
    name: '흑백전',
    tagline: '몰래 낸 숫자 대결 · 숫자는 숨기고 색만 드러난다',
    decisionMode: 'LEADER',
    minTeams: 2,
    maxTeams: 6,
    estMinutes: 8,
    oneLine: '숫자 블록을 한 팀씩 차례로 내서, 가장 큰 숫자를 낸 팀이 이기는 게임이에요! 앞 팀이 낸 색을 보고 작전을 세워요.',
    howTo: [
      { emoji: '⬛', title: '블록 9개 받기', text: '우리 팀은 0부터 8까지 숫자 블록 9개를 받아요. 짝수(0·2·4·6·8)는 까만 블록, 홀수(1·3·5·7)는 하얀 블록이에요.' },
      { emoji: '🔁', title: '한 팀씩 차례로', text: '같은 테이블의 팀들이 한 팀씩 차례로 블록 1개를 내요. 첫 판 순서는 무작위, 그다음 판은 이긴 팀부터 먼저 내요.' },
      { emoji: '👀', title: '색은 바로 보여요', text: '낸 블록은 색깔(까만색/하얀색)만 바로 공개돼요. 숫자는 비밀! 뒤에 내는 팀은 앞 팀의 색을 보고 결정할 수 있어요.' },
      { emoji: '🏆', title: '큰 숫자가 이겨요', text: '모두 내면 가장 큰 숫자를 낸 팀이 그 판을 이겨요. 제일 큰 숫자가 똑같으면 아무도 못 이겨요.' },
      { emoji: '🧠', title: '아껴 쓰기', text: '한 번 낸 블록은 다시 못 써요. 8을 처음에 써 버리면 나중엔 없어요. 언제 큰 숫자를 낼지 작전을 세워요!' },
      { emoji: '⚔️', title: '조별 → 순위전', text: '팀이 많으면 두 조로 나눠 같은 조끼리 9판, 그다음 조 1위끼리 결승, 2위끼리 3·4위전, 3위끼리 5·6위전을 1:1로 9판 해요.' },
      { emoji: '👑', title: '팀장이 내요', text: '블록은 팀장이 내요. 팀원은 블록을 눌러서 "이거 내자!" 하고 제안할 수 있어요.' },
    ],
    recordHowTo: ['컴퓨터 팀(하우스 A·B)과 한 테이블에서 차례로 9판 대결해요. 컴퓨터는 색을 보지 않고 미리 정해진 순서대로 블록을 내요.', '9판 중 몇 판을 이겼는지가 우리 시프트의 기록이에요.'],
    rules: [
      '각 팀은 0~8 숫자 블록 9개를 가집니다. 짝수는 검정, 홀수는 흰색 블록입니다.',
      '같은 테이블의 팀들이 한 팀씩 차례로 블록 1개를 냅니다. (팀장이 제출, 팀원은 제안)',
      '첫 판의 첫 순서는 무작위입니다. 다음 판부터는 직전 판 승자가 먼저 내고, 무승부면 직전 판에 먼저 낸 팀이 다시 먼저 냅니다. 나머지는 테이블 자리 순서대로 돕니다.',
      '낸 블록은 색깔이 바로 테이블 모두에게 공개되고, 숫자는 그 단계(조별 또는 순위전)가 끝나야 공개됩니다.',
      '모두 내면 가장 큰 숫자를 낸 팀이 1승! 최고 숫자가 겹치면 그 판은 무승부입니다.',
      '차례마다 20초. 시간이 지나면 남은 블록 중 가장 작은 숫자가 자동으로 나갑니다.',
      '4팀 이상: 두 조로 나눠 조별 9판 → 같은 조 순위끼리 1:1 순위전 9판. 순위전 첫 판 순서는 다시 무작위입니다.',
      '팀 수가 홀수라 짝이 없는 팀은 조 순위대로 순위가 확정됩니다(예: 5팀이면 A조 3위가 5위).',
      '테이블 순위: 승수 → 동률이면 더 최근 판에 이긴 팀 → 그래도 같으면 시작 때 추첨한 순서. 순위전이 비기면 두 팀이 같은 순위를 나눠 가집니다.',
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
    const drawOrder = rng.shuffle(ids);
    const tournament = !record && ids.length >= SHADOW_BID_CONFIG.tournamentMinTeams;
    let tables: Table[];
    if (tournament) {
      const half = Math.ceil(drawOrder.length / 2);
      tables = [newTable('A', 'A조', drawOrder.slice(0, half), null, rng), newTable('B', 'B조', drawOrder.slice(half), null, rng)];
    } else {
      tables = [newTable('main', '테이블', ids, null, rng)];
    }
    const s: ShadowBidState = {
      phase: 'submit',
      stage: tournament ? 'group' : 'single',
      deadline: null,
      rng: 0,
      round: 1,
      totalRounds: practice ? SHADOW_BID_CONFIG.practiceRounds : SHADOW_BID_CONFIG.rounds,
      record,
      practice: !!practice,
      houses,
      houseSeq: Object.fromEntries(houses.map((h) => [h, rng.shuffle(SHADOW_BID_CONFIG.tiles)])),
      teams: ids,
      drawOrder,
      tables,
      groupTables: [],
      byes: [],
      hands: Object.fromEntries(ids.map((t) => [t, [...SHADOW_BID_CONFIG.tiles]])),
    };
    startRound(s, now);
    return s;
  },
  validate: (s, a, actor) => {
    if (s.phase !== 'submit') return '지금은 블록을 낼 수 없습니다.';
    if (!actor.isLeader) return '팀장만 블록을 낼 수 있습니다. 제안 기능을 사용하세요.';
    if (!(actor.teamId in s.hands) || s.houses.includes(actor.teamId)) return '참가 팀이 아닙니다.';
    const tb = tableOf(s, actor.teamId);
    if (!tb) return '이번 단계에는 경기가 없습니다. 순위가 확정되었어요.';
    if (actor.teamId in tb.plays) return '이미 이번 판 블록을 냈습니다.';
    if (currentTeam(tb) !== actor.teamId) return '아직 우리 차례가 아닙니다. 앞 팀이 내기를 기다려 주세요.';
    if (!s.hands[actor.teamId]!.includes(a.tile)) return '이미 사용한 블록입니다.';
    return null;
  },
  reduce: (s, a, actor, { now }) => {
    play(s, tableOf(s, actor.teamId)!, actor.teamId, a.tile, now);
    syncPhase(s, now);
  },
  onTimeout: (s, { now, rng }) => {
    if (s.phase === 'submit') {
      // 차례 시간이 끝난 테이블: 그 팀의 가장 작은 블록을 자동으로
      for (const tb of s.tables) {
        const t = currentTeam(tb);
        if (t && tb.turnDeadline !== null && tb.turnDeadline <= now) play(s, tb, t, Math.min(...s.hands[t]!), now);
      }
      syncPhase(s, now);
    } else if (s.phase === 'reveal') {
      if (s.round < s.totalRounds) {
        s.round += 1;
        startRound(s, now);
      } else if (s.stage === 'group' && !s.practice) {
        // 조별 끝 → 대진 발표
        buildFinals(s, rng);
        s.round = 1;
        s.phase = 'stage';
        s.deadline = now + SHADOW_BID_CONFIG.stageMs;
      } else {
        s.phase = 'done';
        s.deadline = null;
      }
    } else if (s.phase === 'stage') {
      startRound(s, now);
    }
  },
  getView: (s, viewer) => {
    const v = viewer.teamId;
    const done = s.phase === 'done';
    const mine = v ? tableOf(s, v) : undefined;
    const tables = s.tables.map((tb) => tableView(s, tb, v, done));
    const myView = tables.find((t) => t.mine);
    return {
      phase: s.phase,
      stage: s.stage,
      round: s.round,
      totalRounds: s.totalRounds,
      record: s.record,
      myHand: v && s.hands[v] && mine ? [...s.hands[v]!] : [],
      mySubmitted: !!v && !!mine && s.phase === 'submit' && v in mine.plays,
      isMyTurn: !!v && !!mine && s.phase === 'submit' && currentTeam(mine) === v,
      myTableId: mine?.id ?? null,
      teams: myView?.teams ?? [],
      history: myView?.history ?? [],
      tables,
      // 조별 단계가 끝났으므로 조별 숫자는 모두 공개
      groupTables: s.groupTables.map((tb) => tableView(s, tb, v, true)),
      byes: s.byes,
      deadline: s.deadline,
    };
  },
  isFinished: (s) => s.phase === 'done',
  getRanking: (s) => {
    if (s.stage !== 'final') {
      if (s.tables.length === 1) return tableRanking(s.tables[0]!);
      // 모의게임의 조별: 테이블 성적을 합쳐서
      return rankByKeys(s.teams, (t) => {
        const tb = tableOf(s, t)!;
        return [tb.wins[t]!, tb.lastWin[t]!];
      });
    }
    // 순위전: place 순서대로, 각 경기 승자 → 패자. 짝 없는 팀은 확정 순위 자리에
    const slots: { place: number; groups: TeamId[][] }[] = [
      ...s.tables.map((tb) => ({ place: tb.place!, groups: tableRanking(tb) })),
      ...s.byes.map((b) => ({ place: b.place, groups: [[b.teamId]] })),
    ];
    return slots.sort((a, b) => a.place - b.place).flatMap((x) => x.groups);
  },
  // 차례가 바뀔 때마다 팀원 제안을 새로 받도록 차례까지 포함
  stepKey: (s) => `${s.stage}-r${s.round}-${s.phase}-${s.tables.map((t) => t.turn).join('.')}`,
  globalChatOpen: () => false,
  bot: (view, actor, rng) => {
    if (!view.isMyTurn || !actor.isLeader || view.myHand.length === 0) return null;
    return { type: 'play', tile: rng.pick(view.myHand) };
  },
  recordScore: (s, t) => {
    const tb = tableOf(s, t) ?? s.tables[0]!;
    const w = tb.wins[t] ?? 0;
    return { score: w, detail: `${w}승 / ${s.totalRounds}판` };
  },
  houseTeams: (s) => HOUSES.filter((h) => s.houses.includes(h.id)),
};
