import { describe, expect, it } from 'vitest';
import { blindCard, debtAuction, findTriads, shadowBid, triadHunt, trustFund, GAME_LIST } from '../src/games';
import {
  addPlayer,
  botAction,
  configureShift,
  createMatch,
  gameAction,
  matchView,
  nextDeadline,
  setReady,
  skipPhase,
  startMatch,
  tick,
  updateSettings,
  type MatchState,
} from '../src/match';
import { clearShift, createLeague, leagueSeed, leagueStandings, recordResult, type League } from '../src/league';
import type { AnyGameModule } from '../src/types';
import { harness, leader, makeTeams } from './helpers';

const solo = () => makeTeams(1, 3);

function must(r: { ok: true; state: MatchState } | { ok: false; error: string }): MatchState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** 타임아웃만으로 끝까지 진행 → 기록 */
function runByTimeout(mod: AnyGameModule, seed: number, practice = false) {
  const h = harness(mod, solo(), seed, { mode: 'record', practice });
  let guard = 0;
  while (!mod.isFinished(h.state) && guard++ < 5000) h.timeout();
  return { h, rec: mod.recordScore(h.state, 't1') };
}

describe('v3 모의게임(짧은 버전)', () => {
  it('게임별 모의게임 길이', () => {
    expect(harness(shadowBid, makeTeams(2), 1, { practice: true }).state.totalRounds).toBe(3);
    expect(harness(debtAuction, makeTeams(2), 1, { practice: true }).state.deck.length).toBe(7); // 8장 중 1장 공개
    expect(harness(triadHunt, makeTeams(2), 1, { practice: true }).state.totalBoards).toBe(1);
    expect(harness(trustFund, makeTeams(2), 1, { practice: true }).state.totalRounds).toBe(2);
    expect(harness(blindCard, makeTeams(2), 1, { practice: true }).state.totalHands).toBe(3);
  });

  it('모든 게임에 초등학생용 설명이 있음', () => {
    for (const g of GAME_LIST) {
      expect(g.meta.oneLine.length).toBeGreaterThan(10);
      expect(g.meta.howTo.length).toBeGreaterThanOrEqual(5);
      expect(g.meta.recordHowTo.length).toBeGreaterThan(0);
    }
  });
});

describe('v3 시프트 기록전 게임 수정', () => {
  it('같은 시드 + 같은 행동 = 같은 기록 (공정성)', () => {
    for (const g of GAME_LIST) {
      const a = runByTimeout(g, 777);
      const b = runByTimeout(g, 777);
      expect(a.rec, g.meta.id).toEqual(b.rec);
    }
  });

  it('흑백전 기록전: 하우스는 자기 차례에 자동으로 내고, 우리 팀만 내면 판정', () => {
    const h = harness(shadowBid, solo(), 5, { mode: 'record' });
    expect(h.state.teams).toEqual(['t1', 'h1', 'h2']);
    const tb = h.state.tables[0]!;
    // 우리 차례 앞의 하우스는 이미 냈음
    expect(tb.order[tb.turn]).toBe('t1');
    expect(Object.keys(tb.plays).sort()).toEqual(tb.order.slice(0, tb.order.indexOf('t1')).sort());
    expect(h.act(leader('t1'), { type: 'play', tile: 8 })).toBeNull();
    expect(h.state.phase).toBe('reveal');
    const v = h.view('t1');
    expect(v.history[0]!.plays.h1!.value).toBeNull(); // 하우스 숫자도 비공개
    expect(v.history[0]!.plays.h1!.color).toMatch(/black|white/);
    h.timeout();
    expect(h.state.tables[0]!.order[h.state.tables[0]!.turn]).toBe('t1');
    expect(shadowBid.houseTeams(h.state).map((x) => x.name)).toEqual(['하우스 A', '하우스 B']);
  });

  it('Debt Auction: 하우스 차례는 자동 진행, 항상 우리 차례에서 멈춤', () => {
    const h = harness(debtAuction, solo(), 9, { mode: 'record' });
    expect(h.state.order.length).toBe(4);
    let guard = 0;
    while (h.state.phase === 'bidding' && guard++ < 500) {
      expect(h.state.order[h.state.turn]).toBe('t1');
      expect(h.act(leader('t1'), { type: h.state.chips.t1! > 0 ? 'pass' : 'take' })).toBeNull();
    }
    expect(h.state.phase).toBe('done');
    expect(Object.values(h.state.cards).flat().length).toBe(24);
  });

  it('Triad Hunt: 혼자 플레이, 완료 성공 시 남은 시간 보너스', () => {
    const h = harness(triadHunt, solo(), 3, { mode: 'record' });
    for (const c of findTriads(h.state.board)) h.act(leader('t1'), { type: 'claim', cells: c });
    const before = h.state.scores.t1!;
    h.act(leader('t1'), { type: 'complete' }); // 경과 0초 → 90초 남음 → +9
    expect(h.state.scores.t1! - before).toBe(3 + 9);
    expect(h.state.lastBonus).toBe(9);
  });

  it('Trust Fund: 천사·여우·늑대의 고정 행동', () => {
    const h = harness(trustFund, makeTeams(1, 1), 1, { mode: 'record' });
    const vote = (n: number) => h.act({ playerId: 'p11', teamId: 't1', isLeader: true }, { type: 'vote', amount: n });
    expect(h.view('t1', 'p11').declarations.length).toBe(3);
    expect(trustFund.globalChatOpen(h.state)).toBe(false);
    h.act(leader('t1'), { type: 'skip' }); // 실제 팀이 1개라 바로 투자 단계
    expect(h.state.phase).toBe('invest');
    vote(0);
    expect(h.state.history[0]!.contrib).toEqual({ t1: 0, h1: 10, h2: 10, h3: 10 });
    h.timeout(); // reveal → 2라운드 협상
    h.timeout(); // → 투자
    vote(2);
    expect(h.state.history[1]!.contrib).toEqual({ t1: 2, h1: 10, h2: 0, h3: 0 });
    h.timeout();
    h.timeout();
    vote(10);
    // 천사는 우리가 2번 연속 2 이하로 내서 5개
    expect(h.state.history[2]!.contrib).toEqual({ t1: 10, h1: 5, h2: 2, h3: 0 });
  });

  it('Blind Card: 하우스는 미리 결정, 우리 팀 결정 시 판정, 우리 칩 소진 시 종료', () => {
    const h = harness(blindCard, solo(), 11, { mode: 'record' });
    expect(Object.keys(h.state.decisions).sort()).toEqual(['h1', 'h2', 'h3']);
    expect(h.view('t1').cards.t1).toBeNull();
    h.act(leader('t1'), { type: 'fold' });
    expect(h.state.phase).toBe('reveal');
    h.state.chips.t1 = 0;
    h.timeout();
    expect(h.state.phase).toBe('done');
  });
});

describe('v3 시프트 리그', () => {
  const mk = (sameSeed = true) =>
    createLeague({ code: 'LEAGUE', name: '테스트 리그', seed: 100, sameSeed, gameIds: ['shadow-bid', 'triad-hunt'], now: 0 }) as League;

  it('같은 시드/다른 시드', () => {
    const l = mk();
    expect(leagueSeed(l, 'A')).toBe(leagueSeed(l, 'D'));
    const l2 = mk(false);
    expect(leagueSeed(l2, 'A')).not.toBe(leagueSeed(l2, 'B'));
  });

  it('기록 비교 → 순위 승점, 덮어쓰기 금지, 초기화, 4시프트 완료 시 우승 확정', () => {
    let l = mk();
    const put = (slot: string, gameId: string, score: number) => {
      const r = recordResult(l, slot, gameId, { score, detail: '', at: 0 });
      if (r.ok) l = r.league;
      return r.ok;
    };
    expect(put('A', 'shadow-bid', 5)).toBe(true);
    expect(put('A', 'shadow-bid', 9)).toBe(false);
    put('B', 'shadow-bid', 7);
    put('C', 'shadow-bid', 7);
    put('D', 'shadow-bid', 1);
    let st = leagueStandings(l);
    expect(st.perGame[0]!.points).toEqual({ B: 5, C: 5, A: 1, D: 0 });
    expect(st.complete).toBe(false);
    expect(st.winners).toBeNull();
    put('A', 'triad-hunt', 10);
    put('B', 'triad-hunt', 3);
    put('C', 'triad-hunt', 4);
    put('D', 'triad-hunt', 2);
    st = leagueStandings(l);
    expect(st.totals).toEqual({ A: 6, B: 6, C: 8, D: 0 });
    expect(st.complete).toBe(true);
    expect(st.winners).toEqual(['C']);
    l = clearShift(l, 'C');
    expect(leagueStandings(l).complete).toBe(false);
  });
});

describe('v3 매치 흐름', () => {
  function simulate(s: MatchState): MatchState {
    let now = 0;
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
        now = nextDeadline(s) ?? now + 1000;
        s = tick(s, now).state;
      } else now += 500;
    }
    return s;
  }

  it('설명 → (전원 준비) → 모의게임 → 모의 종료 → 본게임', () => {
    let s = createMatch({ code: 'ABCDE', seed: 1, host: { id: 'h', name: '호스트' } });
    s = must(updateSettings(s, 'h', { teamCount: 2 }));
    s = must(addPlayer(s, { id: 'b', name: '봇', isBot: true }));
    s = must(startMatch(s, 'h', 0));
    expect(s.phase).toBe('howto');
    expect(matchView(s, 'h', 0).currentGame?.howTo.length).toBeGreaterThan(0);
    s = must(setReady(s, 'h', 10)); // 사람은 호스트 1명 → 바로 시작
    expect(s.phase).toBe('playing');
    expect(s.game!.practice).toBe(true);
    expect(matchView(s, 'h', 0).game!.practice).toBe(true);
    s = must(skipPhase(s, 'h', 20)); // 연습 끝내기 → 본게임
    expect(s.phase).toBe('playing');
    expect(s.game!.practice).toBe(false);
    expect(s.history.length).toBe(0);
  });

  it('모의게임은 점수에 반영되지 않고, 본게임과 다른 시드', () => {
    let s = createMatch({ code: 'ABCDE', seed: 42, host: { id: 'h', name: '호스트' } });
    s = must(updateSettings(s, 'h', { teamCount: 2, gameIds: ['triad-hunt'] }));
    s = must(addPlayer(s, { id: 'b', name: '봇', isBot: true }));
    s = must(startMatch(s, 'h', 0));
    s = tick(s, 100_000).state;
    const practiceBoard = (s.game!.state as unknown as { board: number[] }).board;
    s = must(skipPhase(s, 'h', 100_001));
    const realBoard = (s.game!.state as unknown as { board: number[] }).board;
    expect(practiceBoard).not.toEqual(realBoard);
    expect(Object.values(s.scores).every((x) => x === 0)).toBe(true);
  });

  it('시프트 기록전 매치: 1팀 + 하우스 봇, 모든 게임 기록 생성', () => {
    let s = createMatch({ code: 'ABCDE', seed: 1, host: { id: 'h', name: '호스트' } });
    for (let i = 0; i < 3; i++) s = must(addPlayer(s, { id: `b${i}`, name: `봇${i}`, isBot: true }));
    s = must(
      configureShift(s, 'h', {
        shift: { leagueCode: 'LEAGUE', leagueName: '리그', slot: 'B', name: 'B 시프트', rehearsal: false },
        gameIds: GAME_LIST.map((g) => g.meta.id),
        seed: 999,
      }),
    );
    expect(s.teams.length).toBe(1);
    expect(Object.values(s.players).every((p) => p.teamId === 't1')).toBe(true);
    expect(updateSettings(s, 'h', { teamCount: 3 }).ok).toBe(false);
    s = must(startMatch(s, 'h', 0));
    s = simulate(s);
    expect(s.phase).toBe('finished');
    expect(s.history.length).toBe(GAME_LIST.length);
    for (const h of s.history) expect(typeof h.record?.score).toBe('number');
    expect(s.winners).toBeNull();
  });

  it('오피스 기본 구성: 6팀', () => {
    const s = createMatch({ code: 'ABCDE', seed: 1, host: { id: 'h', name: '호스트' } });
    expect(s.teams.map((t) => t.name)).toEqual(['오피스 1', '오피스 2', '오피스 3', '오피스 4', '오피스 5', '오피스 6']);
    expect(s.settings.points).toEqual([6, 4, 3, 2, 1, 0]);
  });
});
