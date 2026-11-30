import { getGame } from './games';
import { rankByKeys } from './games/util';

/**
 * 시프트 기록전 리그 (순수 함수). 저장은 서버가 담당한다.
 * - 같은 리그의 모든 시프트는 같은 게임 목록과 같은 시드(기본)로 플레이한다.
 * - 게임별로 시프트 기록을 비교해 순위 승점을 주고, 합계로 우승을 정한다.
 */
export interface ShiftRecord {
  score: number;
  detail: string;
  at: number;
}

export interface LeagueShift {
  slot: string;
  name: string;
  records: Record<string, ShiftRecord>;
}

export interface League {
  code: string;
  name: string;
  seed: number;
  /** true = 모든 시프트 같은 시드(공정), false = 시프트마다 다른 시드 */
  sameSeed: boolean;
  gameIds: string[];
  points: number[];
  shifts: LeagueShift[];
  createdAt: number;
}

export const LEAGUE_SLOTS = ['A', 'B', 'C', 'D'];
export const DEFAULT_LEAGUE_POINTS = [5, 3, 1, 0];

export function createLeague(opts: {
  code: string;
  name: string;
  seed: number;
  sameSeed: boolean;
  gameIds: string[];
  shiftNames?: string[];
  points?: number[];
  now: number;
}): League | string {
  const name = opts.name.trim().slice(0, 30);
  if (!name) return '리그 이름을 입력하세요.';
  if (opts.gameIds.length === 0 || opts.gameIds.some((g) => !getGame(g)) || new Set(opts.gameIds).size !== opts.gameIds.length)
    return '게임 목록이 올바르지 않습니다.';
  return {
    code: opts.code,
    name,
    seed: opts.seed >>> 0,
    sameSeed: opts.sameSeed,
    gameIds: [...opts.gameIds],
    points: opts.points ?? DEFAULT_LEAGUE_POINTS,
    shifts: LEAGUE_SLOTS.map((slot, i) => ({
      slot,
      name: (opts.shiftNames?.[i] ?? '').trim().slice(0, 12) || `${slot} 시프트`,
      records: {},
    })),
    createdAt: opts.now,
  };
}

/** 시프트가 플레이할 때 쓰는 매치 시드 */
export function leagueSeed(l: League, slot: string): number {
  const i = Math.max(0, LEAGUE_SLOTS.indexOf(slot));
  return l.sameSeed ? l.seed : (l.seed + (i + 1) * 104_729) >>> 0;
}

/** 기록 저장. 이미 기록이 있으면 덮어쓰지 않는다. */
export function recordResult(
  l: League,
  slot: string,
  gameId: string,
  rec: ShiftRecord,
): { ok: true; league: League } | { ok: false; error: string } {
  const shift = l.shifts.find((s) => s.slot === slot);
  if (!shift) return { ok: false, error: '없는 시프트입니다.' };
  if (!l.gameIds.includes(gameId)) return { ok: false, error: '리그에 없는 게임입니다.' };
  if (shift.records[gameId]) return { ok: false, error: '이미 기록이 있습니다. (운영자가 순위표에서 초기화할 수 있습니다)' };
  const next = structuredClone(l);
  next.shifts.find((s) => s.slot === slot)!.records[gameId] = rec;
  return { ok: true, league: next };
}

export function clearShift(l: League, slot: string): League {
  const next = structuredClone(l);
  const s = next.shifts.find((x) => x.slot === slot);
  if (s) s.records = {};
  return next;
}

export interface LeagueStandings {
  perGame: {
    gameId: string;
    ranking: string[][];
    points: Record<string, number>;
    records: Record<string, ShiftRecord | null>;
  }[];
  totals: Record<string, number>;
  played: Record<string, number>;
  complete: boolean;
  /** 4개 시프트가 모두 끝났을 때만 확정 */
  winners: string[] | null;
  /** 잠정 순위 (총점 → 1위 횟수) */
  order: string[];
}

export function leagueStandings(l: League): LeagueStandings {
  const slots = l.shifts.map((s) => s.slot);
  const totals: Record<string, number> = Object.fromEntries(slots.map((s) => [s, 0]));
  const firsts: Record<string, number> = Object.fromEntries(slots.map((s) => [s, 0]));
  const perGame = l.gameIds.map((gameId) => {
    const records: Record<string, ShiftRecord | null> = {};
    for (const s of l.shifts) records[s.slot] = s.records[gameId] ?? null;
    const recorded = slots.filter((s) => records[s]);
    const ranking = rankByKeys(recorded, (s) => [records[s]!.score]);
    const points: Record<string, number> = {};
    let pos = 0;
    for (const group of ranking) {
      for (const s of group) {
        points[s] = l.points[pos] ?? 0;
        totals[s]! += points[s]!;
        if (pos === 0) firsts[s]! += 1;
      }
      pos += group.length;
    }
    return { gameId, ranking, points, records };
  });
  const played = Object.fromEntries(l.shifts.map((s) => [s.slot, Object.keys(s.records).length]));
  const complete = l.shifts.every((s) => l.gameIds.every((g) => s.records[g]));
  const order = [...slots].sort((a, b) => totals[b]! - totals[a]! || firsts[b]! - firsts[a]!);
  let winners: string[] | null = null;
  if (complete) {
    const best = totals[order[0]!]!;
    const top = slots.filter((s) => totals[s] === best);
    const bestFirsts = Math.max(...top.map((s) => firsts[s]!));
    winners = top.filter((s) => firsts[s] === bestFirsts);
  }
  return { perGame, totals, played, complete, winners, order };
}
