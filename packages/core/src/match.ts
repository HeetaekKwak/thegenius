import { createRng } from './rng';
import { GAME_LIST, GAME_METAS, getGame } from './games';
import type { Actor, AnyGameModule, BaseGameState, GameMeta, HouseTeam, PlayerId, RecordScore, TeamId, TeamInfo } from './types';

export const TEAM_PRESETS = [
  { name: '레드', color: '#f43f5e' },
  { name: '블루', color: '#3b82f6' },
  { name: '그린', color: '#22c55e' },
  { name: '옐로', color: '#eab308' },
  { name: '퍼플', color: '#a855f7' },
  { name: '오렌지', color: '#f97316' },
];

export const MATCH_CONFIG = {
  howtoSeconds: 90,
  practiceDoneMs: 10_000,
  resultMs: 12_000,
  minTeams: 2,
  maxTeams: 6,
  maxPerTeamOffice: 15,
  maxPerTeamShift: 40,
  maxPlayers: 100,
  officeDefaultTeams: 6,
};

/** 팀 수별 기본 순위 승점표 (index 0 = 1위) */
export function defaultPoints(teamCount: number): number[] {
  const table: Record<number, number[]> = {
    1: [0],
    2: [3, 0],
    3: [4, 2, 0],
    4: [5, 3, 1, 0],
    5: [5, 3, 2, 1, 0],
    6: [6, 4, 3, 2, 1, 0],
  };
  return table[teamCount] ?? table[6]!;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  teamId: TeamId | null;
  connected: boolean;
  isBot: boolean;
  joinOrder: number;
}

export interface TeamState {
  id: TeamId;
  name: string;
  color: string;
  /** 0부터. 팀 엠블럼 이미지 번호 */
  slot: number;
}

/** office = 오피스 동시 대항전, shift = 시프트 기록전 */
export type MatchMode = 'office' | 'shift';

export interface ShiftConfig {
  leagueCode: string;
  leagueName: string;
  slot: string;
  name: string;
  /** 리허설: 기록을 저장하지 않음 */
  rehearsal: boolean;
}

export interface MatchSettings {
  mode: MatchMode;
  teamCount: number;
  gameIds: string[];
  points: number[];
  /** 게임마다 모의게임 진행 여부 */
  practice: boolean;
  /** 게임 설명 화면 시간(초) */
  howtoSeconds: number;
  shift: ShiftConfig | null;
}

export interface RoundResult {
  gameId: string;
  ranking: TeamId[][];
  points: Record<TeamId, number>;
  /** 시프트 기록전 기록 */
  record: RecordScore | null;
}

export interface PracticeResult {
  gameId: string;
  ranking: TeamId[][];
  record: RecordScore | null;
}

export interface Proposal {
  playerId: PlayerId;
  label: string;
  action: unknown;
  stepKey: string;
  at: number;
}

/**
 * lobby → howto(설명) → playing(모의게임) → practiceDone → playing(본게임) → result → … → finished
 */
export type MatchPhase = 'lobby' | 'howto' | 'playing' | 'practiceDone' | 'result' | 'finished';

export interface MatchState {
  code: string;
  seed: number;
  hostId: PlayerId;
  phase: MatchPhase;
  settings: MatchSettings;
  players: Record<PlayerId, PlayerState>;
  teams: TeamState[];
  nextJoin: number;
  roundIndex: number;
  deadline: number | null;
  game: { id: string; state: BaseGameState; practice: boolean } | null;
  roster: TeamInfo[];
  scores: Record<TeamId, number>;
  history: RoundResult[];
  proposals: Record<TeamId, Proposal[]>;
  winners: TeamId[] | null;
  /** 설명 화면에서 "이해했어요"를 누른 플레이어 */
  ready: PlayerId[];
  practiceResult: PracticeResult | null;
}

export type Result = { ok: true; state: MatchState } | { ok: false; error: string };
const ok = (state: MatchState): Result => ({ ok: true, state });
const fail = (error: string): Result => ({ ok: false, error });

function makeOfficeTeams(n: number, prev: TeamState[] = []): TeamState[] {
  return Array.from({ length: n }, (_, i) => prev[i] ?? { id: `t${i + 1}`, name: `오피스 ${i + 1}`, color: TEAM_PRESETS[i]!.color, slot: i });
}

function cleanName(name: string, max: number): string | null {
  const n = name.trim().slice(0, max);
  return n.length > 0 ? n : null;
}

function teamSize(s: MatchState, teamId: TeamId): number {
  return Object.values(s.players).filter((p) => p.teamId === teamId).length;
}

function maxPerTeam(s: MatchState): number {
  return s.settings.mode === 'shift' ? MATCH_CONFIG.maxPerTeamShift : MATCH_CONFIG.maxPerTeamOffice;
}

function smallestTeam(s: MatchState): TeamId {
  return [...s.teams].sort((a, b) => teamSize(s, a.id) - teamSize(s, b.id))[0]!.id;
}

function sortedPlayers(s: MatchState): PlayerState[] {
  return Object.values(s.players).sort((a, b) => a.joinOrder - b.joinOrder);
}

// ───────────────────────── 로비 ─────────────────────────

export function createMatch(opts: { code: string; seed: number; host: { id: PlayerId; name: string } }): MatchState {
  const n = MATCH_CONFIG.officeDefaultTeams;
  const s: MatchState = {
    code: opts.code,
    seed: opts.seed >>> 0,
    hostId: opts.host.id,
    phase: 'lobby',
    settings: {
      mode: 'office',
      teamCount: n,
      gameIds: GAME_LIST.map((g) => g.meta.id),
      points: defaultPoints(n),
      practice: true,
      howtoSeconds: MATCH_CONFIG.howtoSeconds,
      shift: null,
    },
    players: {},
    teams: makeOfficeTeams(n),
    nextJoin: 0,
    roundIndex: 0,
    deadline: null,
    game: null,
    roster: [],
    scores: {},
    history: [],
    proposals: {},
    winners: null,
    ready: [],
    practiceResult: null,
  };
  const r = addPlayer(s, { id: opts.host.id, name: opts.host.name, isBot: false });
  return r.ok ? r.state : s;
}

export function addPlayer(s: MatchState, p: { id: PlayerId; name: string; isBot: boolean; teamId?: TeamId }): Result {
  if (s.phase !== 'lobby') return fail('이미 시작된 게임입니다.');
  if (Object.keys(s.players).length >= MATCH_CONFIG.maxPlayers) return fail('방이 가득 찼습니다.');
  const name = cleanName(p.name, 12);
  if (!name) return fail('이름을 입력하세요.');
  const d = structuredClone(s);
  const cap = maxPerTeam(d);
  const teamId = p.teamId && d.teams.some((t) => t.id === p.teamId) && teamSize(d, p.teamId) < cap ? p.teamId : smallestTeam(d);
  if (teamSize(d, teamId) >= cap) return fail('모든 팀 정원이 찼습니다.');
  d.players[p.id] = { id: p.id, name, teamId, connected: true, isBot: p.isBot, joinOrder: d.nextJoin++ };
  return ok(d);
}

export function removePlayer(s: MatchState, by: PlayerId, target: PlayerId): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 내보낼 수 없습니다.');
  if (by !== s.hostId && by !== target) return fail('호스트만 내보낼 수 있습니다.');
  if (!s.players[target]) return fail('없는 플레이어입니다.');
  const d = structuredClone(s);
  delete d.players[target];
  if (d.hostId === target) {
    const next = sortedPlayers(d).find((p) => !p.isBot);
    if (next) d.hostId = next.id;
  }
  return ok(d);
}

export function setConnected(s: MatchState, id: PlayerId, connected: boolean): MatchState {
  if (!s.players[id] || s.players[id]!.connected === connected) return s;
  const d = structuredClone(s);
  d.players[id]!.connected = connected;
  if (!connected && d.hostId === id) {
    const next = sortedPlayers(d).find((p) => !p.isBot && p.connected);
    if (next) d.hostId = next.id;
  }
  return d;
}

export function setTeam(s: MatchState, playerId: PlayerId, teamId: TeamId, by: PlayerId = playerId): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 팀을 바꿀 수 없습니다.');
  if (by !== playerId && by !== s.hostId) return fail('호스트만 다른 사람의 팀을 바꿀 수 있습니다.');
  if (!s.players[playerId]) return fail('없는 플레이어입니다.');
  if (!s.teams.some((t) => t.id === teamId)) return fail('없는 팀입니다.');
  if (teamSize(s, teamId) >= maxPerTeam(s)) return fail('팀 정원이 찼습니다.');
  const d = structuredClone(s);
  d.players[playerId]!.teamId = teamId;
  return ok(d);
}

export function updateSettings(s: MatchState, by: PlayerId, patch: Partial<Omit<MatchSettings, 'mode' | 'shift'>>): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 설정을 바꿀 수 없습니다.');
  if (by !== s.hostId) return fail('호스트만 설정을 바꿀 수 있습니다.');
  const d = structuredClone(s);
  const office = d.settings.mode === 'office';
  if (!office && (patch.teamCount !== undefined || patch.gameIds !== undefined || patch.points !== undefined))
    return fail('시프트 기록전은 리그 설정(게임 목록)을 따릅니다.');
  if (patch.teamCount !== undefined) {
    const n = patch.teamCount;
    if (!Number.isInteger(n) || n < MATCH_CONFIG.minTeams || n > MATCH_CONFIG.maxTeams) return fail('팀 수는 2~6입니다.');
    d.teams = makeOfficeTeams(n, d.teams);
    d.settings.teamCount = n;
    d.settings.points = defaultPoints(n);
    for (const p of Object.values(d.players)) if (p.teamId && !d.teams.some((t) => t.id === p.teamId)) p.teamId = null;
    for (const p of sortedPlayers(d)) if (!p.teamId) p.teamId = smallestTeam(d);
  }
  if (patch.gameIds !== undefined) {
    const ids = patch.gameIds;
    if (ids.length === 0) return fail('게임을 1개 이상 선택하세요.');
    if (new Set(ids).size !== ids.length || ids.some((id) => !getGame(id))) return fail('잘못된 게임 목록입니다.');
    d.settings.gameIds = [...ids];
  }
  if (patch.points !== undefined) {
    const pts = patch.points;
    if (pts.length < d.settings.teamCount || pts.some((x) => !Number.isInteger(x) || x < 0 || x > 100))
      return fail('승점표는 팀 수만큼의 0~100 정수여야 합니다.');
    d.settings.points = pts.slice(0, d.settings.teamCount);
  }
  if (patch.practice !== undefined) d.settings.practice = patch.practice;
  if (patch.howtoSeconds !== undefined) {
    const sec = patch.howtoSeconds;
    if (!Number.isInteger(sec) || sec < 15 || sec > 600) return fail('설명 시간은 15~600초입니다.');
    d.settings.howtoSeconds = sec;
  }
  return ok(d);
}

/** 시프트 기록전 모드로 전환 (리그 정보는 서버가 검증해서 전달) */
export function configureShift(
  s: MatchState,
  by: PlayerId,
  cfg: { shift: ShiftConfig; gameIds: string[]; seed: number },
): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 모드를 바꿀 수 없습니다.');
  if (by !== s.hostId) return fail('호스트만 모드를 바꿀 수 있습니다.');
  const d = structuredClone(s);
  d.settings.mode = 'shift';
  d.settings.shift = { ...cfg.shift };
  d.settings.teamCount = 1;
  d.settings.gameIds = [...cfg.gameIds];
  d.settings.points = defaultPoints(1);
  d.seed = cfg.seed >>> 0;
  // 시프트 A~D는 팀 프리셋 1~4의 색과 엠블럼을 쓴다 (팀 이름 글자색 = 엠블럼 색)
  const slot = Math.max(0, 'ABCD'.indexOf(cfg.shift.slot));
  d.teams = [{ id: 't1', name: cfg.shift.name, color: TEAM_PRESETS[slot]!.color, slot }];
  for (const p of Object.values(d.players)) p.teamId = 't1';
  return ok(d);
}

export function configureOffice(s: MatchState, by: PlayerId, seed: number): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 모드를 바꿀 수 없습니다.');
  if (by !== s.hostId) return fail('호스트만 모드를 바꿀 수 있습니다.');
  const d = structuredClone(s);
  const n = MATCH_CONFIG.officeDefaultTeams;
  d.settings = { ...d.settings, mode: 'office', shift: null, teamCount: n, points: defaultPoints(n), gameIds: GAME_LIST.map((g) => g.meta.id) };
  d.seed = seed >>> 0;
  d.teams = makeOfficeTeams(n);
  for (const p of Object.values(d.players)) p.teamId = null;
  for (const p of sortedPlayers(d)) p.teamId = smallestTeam(d);
  return ok(d);
}

export function renameTeam(s: MatchState, by: PlayerId, teamId: TeamId, name: string): Result {
  if (s.phase !== 'lobby') return fail('게임 중에는 팀 이름을 바꿀 수 없습니다.');
  if (s.settings.mode === 'shift') return fail('시프트 이름은 리그에서 정해집니다.');
  const team = s.teams.find((t) => t.id === teamId);
  if (!team) return fail('없는 팀입니다.');
  if (by !== s.hostId && s.players[by]?.teamId !== teamId) return fail('우리 팀 이름만 바꿀 수 있습니다.');
  const n = cleanName(name, 10);
  if (!n) return fail('팀 이름을 입력하세요.');
  const d = structuredClone(s);
  d.teams.find((t) => t.id === teamId)!.name = n;
  return ok(d);
}

export function startMatch(s: MatchState, by: PlayerId, now: number): Result {
  if (s.phase !== 'lobby') return fail('이미 시작했습니다.');
  if (by !== s.hostId) return fail('호스트만 시작할 수 있습니다.');
  const shift = s.settings.mode === 'shift';
  if (shift && !s.settings.shift) return fail('리그와 시프트를 먼저 선택하세요.');
  const n = s.teams.length;
  for (const t of s.teams) if (teamSize(s, t.id) === 0) return fail(`${t.name}에 플레이어가 없습니다. 봇을 추가하거나 팀 수를 줄이세요.`);
  if (!shift) {
    for (const id of s.settings.gameIds) {
      const g = getGame(id)!;
      if (n < g.meta.minTeams || n > g.meta.maxTeams) return fail(`${g.meta.name}은(는) ${g.meta.minTeams}~${g.meta.maxTeams}팀용입니다.`);
    }
  }
  const d = structuredClone(s);
  d.roster = d.teams.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    members: sortedPlayers(d).filter((p) => p.teamId === t.id).map((p) => p.id),
  }));
  d.scores = Object.fromEntries(d.teams.map((t) => [t.id, 0]));
  d.history = [];
  d.roundIndex = 0;
  enterHowto(d, now);
  return ok(d);
}

// ───────────────────────── 진행 ─────────────────────────

/** 팀장: 접속 중인 팀원 중 게임마다 순환. 아무도 없으면 전체 팀원 중 순환 */
export function getLeader(s: MatchState, teamId: TeamId): PlayerId | null {
  const members =
    s.phase === 'lobby'
      ? sortedPlayers(s).filter((p) => p.teamId === teamId).map((p) => p.id)
      : (s.roster.find((t) => t.id === teamId)?.members ?? []);
  if (members.length === 0) return null;
  const online = members.filter((id) => s.players[id]?.connected);
  const pool = online.length > 0 ? online : members;
  return pool[s.roundIndex % pool.length]!;
}

export function actorFor(s: MatchState, playerId: PlayerId): Actor | null {
  const p = s.players[playerId];
  if (!p || !p.teamId) return null;
  return { playerId, teamId: p.teamId, isLeader: getLeader(s, p.teamId) === playerId };
}

function currentModule(s: MatchState): AnyGameModule | null {
  return s.game ? (getGame(s.game.id) ?? null) : null;
}

export function pointsForRanking(ranking: TeamId[][], table: number[]): Record<TeamId, number> {
  const out: Record<TeamId, number> = {};
  let pos = 0;
  for (const group of ranking) {
    for (const t of group) out[t] = table[pos] ?? 0;
    pos += group.length;
  }
  return out;
}

function computeWinners(s: MatchState): TeamId[] {
  const firsts = (t: TeamId) => s.history.filter((h) => h.ranking[0]?.includes(t)).length;
  const ids = s.teams.map((t) => t.id);
  const best = Math.max(...ids.map((t) => s.scores[t]!));
  let top = ids.filter((t) => s.scores[t] === best);
  const bestFirsts = Math.max(...top.map(firsts));
  top = top.filter((t) => firsts(t) === bestFirsts);
  return top;
}

function enterHowto(d: MatchState, now: number): void {
  d.phase = 'howto';
  d.ready = [];
  d.practiceResult = null;
  d.deadline = now + d.settings.howtoSeconds * 1000;
}

function startGame(d: MatchState, now: number, practice: boolean): void {
  const id = d.settings.gameIds[d.roundIndex]!;
  const mod = getGame(id)!;
  // 모의게임은 다른 시드 → 본게임(기록전) 문제가 미리 드러나지 않음
  const base = practice ? (d.seed ^ 0x5bd1e995) >>> 0 : d.seed;
  const rng = createRng(base + d.roundIndex * 7919);
  const state = mod.setup({ teams: d.roster, now, rng, mode: d.settings.mode === 'shift' ? 'record' : 'live', practice });
  state.rng = rng.state;
  d.game = { id, state, practice };
  d.phase = 'playing';
  d.deadline = null;
  d.proposals = {};
}

function recordOf(d: MatchState, mod: AnyGameModule, state: BaseGameState): RecordScore | null {
  return d.settings.mode === 'shift' ? mod.recordScore(state, d.roster[0]!.id) : null;
}

function checkFinish(d: MatchState, now: number): void {
  const mod = currentModule(d);
  if (!mod || !d.game || !mod.isFinished(d.game.state)) return;
  const ranking = mod.getRanking(d.game.state);
  const record = recordOf(d, mod, d.game.state);
  if (d.game.practice) {
    d.practiceResult = { gameId: d.game.id, ranking, record };
    d.phase = 'practiceDone';
    d.deadline = now + MATCH_CONFIG.practiceDoneMs;
    return;
  }
  if (d.settings.mode === 'shift') {
    const t = d.roster[0]!.id;
    d.history.push({ gameId: d.game.id, ranking: [[t]], points: { [t]: 0 }, record });
  } else {
    const points = pointsForRanking(ranking, d.settings.points);
    for (const [t, p] of Object.entries(points)) d.scores[t] = (d.scores[t] ?? 0) + p;
    d.history.push({ gameId: d.game.id, ranking, points, record: null });
  }
  d.phase = 'result';
  d.deadline = now + MATCH_CONFIG.resultMs;
}

function advance(d: MatchState, now: number): void {
  d.roundIndex += 1;
  if (d.roundIndex >= d.settings.gameIds.length) {
    d.phase = 'finished';
    d.deadline = null;
    d.winners = d.settings.mode === 'office' ? computeWinners(d) : null;
    return;
  }
  enterHowto(d, now);
}

function step(d: MatchState, now: number): void {
  if (d.phase === 'howto') startGame(d, now, d.settings.practice);
  else if (d.phase === 'practiceDone') startGame(d, now, false);
  else if (d.phase === 'result') advance(d, now);
  else if (d.phase === 'playing' && d.game) {
    const mod = currentModule(d)!;
    const rng = createRng(d.game.state.rng);
    mod.onTimeout(d.game.state, { now, rng });
    d.game.state.rng = rng.state;
    checkFinish(d, now);
  }
}

export function nextDeadline(s: MatchState): number | null {
  if (s.phase === 'howto' || s.phase === 'practiceDone' || s.phase === 'result') return s.deadline;
  if (s.phase === 'playing') return s.game?.state.deadline ?? null;
  return null;
}

/** 마감 시각이 지난 페이즈를 진행시킨다 */
export function tick(s: MatchState, now: number): { state: MatchState; changed: boolean } {
  let d: MatchState | null = null;
  for (let i = 0; i < 50; i++) {
    const cur: MatchState = d ?? s;
    const dl = nextDeadline(cur);
    if (dl === null || dl > now) break;
    d = d ?? structuredClone(s);
    step(d, now);
  }
  return d ? { state: d, changed: true } : { state: s, changed: false };
}

/** 호스트 넘기기: 설명/모의게임 종료/결과 화면, 그리고 진행 중인 모의게임 */
export function skipPhase(s: MatchState, by: PlayerId, now: number): Result {
  if (by !== s.hostId) return fail('호스트만 넘길 수 있습니다.');
  const d = structuredClone(s);
  if (d.phase === 'playing' && d.game?.practice) {
    startGame(d, now, false);
    return ok(d);
  }
  if (d.phase !== 'howto' && d.phase !== 'practiceDone' && d.phase !== 'result') return fail('지금은 넘길 수 없습니다.');
  step(d, now);
  return ok(d);
}

/** 설명 화면 "이해했어요". 접속 중인 사람 전원이 누르면 바로 다음 단계 */
export function setReady(s: MatchState, playerId: PlayerId, now: number): Result {
  if (s.phase !== 'howto') return fail('지금은 준비 단계가 아닙니다.');
  if (!s.players[playerId]) return fail('참가자가 아닙니다.');
  if (s.ready.includes(playerId)) return ok(s);
  const d = structuredClone(s);
  d.ready.push(playerId);
  const humans = Object.values(d.players).filter((p) => !p.isBot && p.connected);
  if (humans.length > 0 && humans.every((p) => d.ready.includes(p.id))) step(d, now);
  return ok(d);
}

export function gameAction(s: MatchState, playerId: PlayerId, raw: unknown, now: number): Result {
  if (s.phase !== 'playing' || !s.game) return fail('지금은 게임 중이 아닙니다.');
  const actor = actorFor(s, playerId);
  if (!actor) return fail('참가자가 아닙니다.');
  const mod = currentModule(s)!;
  const action = mod.parseAction(raw);
  if (action === null) return fail('잘못된 행동입니다.');
  const err = mod.validate(s.game.state, action, actor);
  if (err) return fail(err);
  const d = structuredClone(s);
  const g = d.game!;
  const rng = createRng(g.state.rng);
  mod.reduce(g.state, action, actor, { now, rng });
  g.state.rng = rng.state;
  checkFinish(d, now);
  return ok(d);
}

export function propose(s: MatchState, playerId: PlayerId, raw: unknown, label: string, now: number): Result {
  if (s.phase !== 'playing' || !s.game) return fail('지금은 게임 중이 아닙니다.');
  const actor = actorFor(s, playerId);
  if (!actor) return fail('참가자가 아닙니다.');
  const mod = currentModule(s)!;
  if (mod.meta.decisionMode !== 'LEADER') return fail('이 게임은 제안 기능을 쓰지 않습니다.');
  if (mod.parseAction(raw) === null) return fail('잘못된 제안입니다.');
  const d = structuredClone(s);
  const stepKey = mod.stepKey(d.game!.state);
  const list = (d.proposals[actor.teamId] ?? []).filter((p) => p.playerId !== playerId && p.stepKey === stepKey);
  list.push({ playerId, label: label.slice(0, 40), action: raw, stepKey, at: now });
  d.proposals[actor.teamId] = list.slice(-10);
  return ok(d);
}

// ───────────────────────── 시야(View) ─────────────────────────

export interface MatchView {
  code: string;
  phase: MatchPhase;
  serverNow: number;
  deadline: number | null;
  hostId: PlayerId;
  settings: MatchSettings;
  me: { playerId: PlayerId; teamId: TeamId | null; isHost: boolean; isLeader: boolean };
  players: Omit<PlayerState, 'joinOrder'>[];
  teams: (TeamState & { leaderId: PlayerId | null; score: number; members: PlayerId[] })[];
  roundIndex: number;
  totalRounds: number;
  currentGame: GameMeta | null;
  game: {
    id: string;
    practice: boolean;
    stepKey: string;
    globalChatOpen: boolean;
    houseTeams: HouseTeam[];
    view: unknown;
  } | null;
  history: RoundResult[];
  winners: TeamId[] | null;
  proposals: Proposal[];
  ready: PlayerId[];
  practiceResult: PracticeResult | null;
  availableGames: GameMeta[];
}

export function matchView(s: MatchState, viewerId: PlayerId, now: number): MatchView {
  const me = s.players[viewerId];
  const teamId = me?.teamId ?? null;
  const metaMod = s.phase === 'lobby' ? null : (getGame(s.settings.gameIds[Math.min(s.roundIndex, s.settings.gameIds.length - 1)]!) ?? null);
  const gameMod = currentModule(s);
  const stepKey = gameMod && s.game ? gameMod.stepKey(s.game.state) : '';
  const inLobby = s.phase === 'lobby';
  const showGame = s.phase === 'playing' || s.phase === 'result' || s.phase === 'practiceDone';
  return {
    code: s.code,
    phase: s.phase,
    serverNow: now,
    deadline: nextDeadline(s),
    hostId: s.hostId,
    settings: structuredClone(s.settings),
    me: { playerId: viewerId, teamId, isHost: s.hostId === viewerId, isLeader: teamId ? getLeader(s, teamId) === viewerId : false },
    players: sortedPlayers(s).map(({ joinOrder: _j, ...p }) => ({ ...p })),
    teams: s.teams.map((t) => ({
      ...t,
      leaderId: getLeader(s, t.id),
      score: s.scores[t.id] ?? 0,
      members: inLobby ? sortedPlayers(s).filter((p) => p.teamId === t.id).map((p) => p.id) : (s.roster.find((r) => r.id === t.id)?.members ?? []),
    })),
    roundIndex: s.roundIndex,
    totalRounds: s.settings.gameIds.length,
    currentGame: s.phase === 'finished' ? null : (metaMod?.meta ?? null),
    game:
      s.game && gameMod && showGame
        ? {
            id: s.game.id,
            practice: s.game.practice,
            stepKey,
            globalChatOpen: gameMod.globalChatOpen(s.game.state),
            houseTeams: gameMod.houseTeams(s.game.state),
            view: gameMod.getView(s.game.state, { playerId: viewerId, teamId }),
          }
        : null,
    history: structuredClone(s.history),
    winners: s.winners ? [...s.winners] : null,
    proposals: teamId ? (s.proposals[teamId] ?? []).filter((p) => p.stepKey === stepKey) : [],
    ready: [...s.ready],
    practiceResult: s.practiceResult ? structuredClone(s.practiceResult) : null,
    availableGames: GAME_METAS,
  };
}

/** 전체 채팅 허용 여부 */
export function globalChatAllowed(s: MatchState): boolean {
  if (s.phase !== 'playing') return true;
  const mod = currentModule(s);
  return !!(mod && s.game && mod.globalChatOpen(s.game.state));
}

/** 봇 1명의 다음 행동 (없으면 null) */
export function botAction(s: MatchState, botId: PlayerId, rngSeed: number): unknown | null {
  if (s.phase !== 'playing' || !s.game) return null;
  const actor = actorFor(s, botId);
  const mod = currentModule(s);
  if (!actor || !mod) return null;
  const view = mod.getView(s.game.state, { playerId: botId, teamId: actor.teamId });
  return mod.bot(view, actor, createRng(rngSeed));
}
