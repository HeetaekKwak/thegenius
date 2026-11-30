import type { ShadowBidState } from '../src/games/shadow-bid';
import { describe, expect, it } from 'vitest';
import {
  addPlayer,
  botAction,
  createMatch,
  gameAction,
  matchView,
  nextDeadline,
  pointsForRanking,
  propose,
  setConnected,
  startMatch,
  tick,
  updateSettings,
  type MatchState,
} from '../src/match';
import { GAME_LIST } from '../src/games';

function must(r: { ok: true; state: MatchState } | { ok: false; error: string }): MatchState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function setupMatch(teamCount: number, perTeam: number): MatchState {
  let s = createMatch({ code: 'ABCDE', seed: 7, host: { id: 'host', name: '호스트' } });
  s = must(updateSettings(s, 'host', { teamCount }));
  for (let i = 0; i < teamCount * perTeam - 1; i++) s = must(addPlayer(s, { id: `b${i}`, name: `봇${i}`, isBot: true }));
  return s;
}

/** 봇끼리 매치 전체를 진행한다 */
function simulate(s: MatchState, start: number): MatchState {
  let now = start;
  let seed = 1;
  for (let guard = 0; guard < 20000 && s.phase !== 'finished'; guard++) {
    let acted = false;
    for (const p of Object.values(s.players)) {
      const a = botAction(s, p.id, seed++);
      if (a !== null) {
        const r = gameAction(s, p.id, a, now);
        if (r.ok) {
          s = r.state;
          acted = true;
        }
      }
    }
    if (!acted) {
      const dl = nextDeadline(s);
      now = dl ?? now + 1000;
      s = tick(s, now).state;
    } else now += 500;
  }
  return s;
}

describe('매치 엔진', () => {
  it('순위 승점: 동순위는 같은 높은 승점', () => {
    expect(pointsForRanking([['a'], ['b', 'c'], ['d']], [5, 3, 1, 0])).toEqual({ a: 5, b: 3, c: 3, d: 0 });
  });

  it('빈 팀이 있으면 시작 불가', () => {
    let s = createMatch({ code: 'ABCDE', seed: 1, host: { id: 'h', name: 'h' } });
    s = must(updateSettings(s, 'h', { teamCount: 3 }));
    const r = startMatch(s, 'h', 0);
    expect(r.ok).toBe(false);
  });

  it('호스트만 설정/시작 가능', () => {
    const s = setupMatch(2, 2);
    expect(updateSettings(s, 'b0', { teamCount: 3 }).ok).toBe(false);
    expect(startMatch(s, 'b0', 0).ok).toBe(false);
  });

  for (const teamCount of [2, 4, 6]) {
    it(`${teamCount}팀 봇 매치: 모든 게임 진행 → 탈락 없이 승점 누적 → 우승팀 결정`, () => {
      let s = setupMatch(teamCount, 2);
      s = must(startMatch(s, 'host', 0));
      s = simulate(s, 0);
      expect(s.phase).toBe('finished');
      expect(s.history.length).toBe(GAME_LIST.length);
      for (const h of s.history) expect(h.ranking.flat().sort()).toEqual(s.teams.map((t) => t.id).sort());
      const sum: Record<string, number> = {};
      for (const h of s.history) for (const [t, p] of Object.entries(h.points)) sum[t] = (sum[t] ?? 0) + p;
      expect(sum).toEqual(s.scores);
      const best = Math.max(...Object.values(s.scores));
      expect(s.winners!.length).toBeGreaterThan(0);
      for (const w of s.winners!) expect(s.scores[w]).toBe(best);
      const v = matchView(s, 'host', 0);
      expect(v.phase).toBe('finished');
      expect(v.winners).toEqual(s.winners);
    });
  }

  it('팀장이 접속을 끊으면 다음 팀원에게 이양, 제안 기능', () => {
    let s = setupMatch(2, 2);
    s = must(startMatch(s, 'host', 0));
    s = tick(s, 100_000).state; // 설명 → 모의게임 (Shadow Bid)
    expect(s.phase).toBe('playing');
    // 흑백전은 차례 진행: 지금 차례인 팀으로 확인
    const sb = s.game!.state as unknown as ShadowBidState;
    const team = sb.tables[0]!.order[sb.tables[0]!.turn]!;
    const v = matchView(s, 'host', 0);
    const leaderId = v.teams.find((t) => t.id === team)!.leaderId!;
    const other = s.roster.find((t) => t.id === team)!.members.find((m) => m !== leaderId)!;
    expect(must(propose(s, other, { type: 'play', tile: 4 }, '4번 내자', 1)).proposals[team]!.length).toBe(1);
    expect(gameAction(s, other, { type: 'play', tile: 4 }, 1).ok).toBe(false);
    s = setConnected(s, leaderId, false);
    expect(gameAction(s, other, { type: 'play', tile: 4 }, 1).ok).toBe(true);
  });
});
