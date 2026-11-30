import { describe, expect, it } from 'vitest';
import {
  blindCard,
  cardPenalty,
  debtAuction,
  debtScore,
  findTriads,
  isTriad,
  shadowBid,
  type ShadowBidState,
  type ShadowBidView,
  spotDiff,
  gradeMarks,
  SPOT_ROUNDS,
  SPOT_PRACTICE,
  type SpotDiffState,
  type SpotDiffView,
  triadHunt,
  trustFund,
} from '../src/games';
import { harness, leader, makeTeams, member } from './helpers';

describe('흑백전 (차례 진행)', () => {
  type H = ReturnType<typeof harness<ShadowBidState, unknown, ShadowBidView>>;
  const mk = (n: number, seed = 42) => harness(shadowBid, makeTeams(n), seed) as unknown as H;
  const tb0 = (h: H) => h.state.tables[0]!;
  /** 이번 판을 차례 순서대로: pick(팀) 블록을 낸다 */
  const playTurns = (h: H, pick: (team: string) => number) => {
    for (const tb of h.state.tables) while (!tb.done) {
      const t = tb.order[tb.turn]!;
      expect(h.act(leader(t), { type: 'play', tile: pick(t) })).toBeNull();
    }
  };

  it('한 팀씩 차례로 내고, 최고 숫자 팀 승리 / 동점이면 무승부', () => {
    const h = mk(3);
    const vals: Record<string, number> = { t1: 8, t2: 3, t3: 1 };
    playTurns(h, (t) => vals[t]!);
    expect(tb0(h).history[0]!.winner).toBe('t1');
    expect(h.state.phase).toBe('reveal');
    h.timeout();
    const v2: Record<string, number> = { t1: 5, t2: 5, t3: 0 };
    playTurns(h, (t) => v2[t]!);
    expect(tb0(h).history[1]!.winner).toBeNull();
  });

  it('첫 순서는 무작위, 다음 판은 승자부터 / 무승부면 직전 첫 순서 팀이 다시 먼저 / 나머지는 자리 순서', () => {
    const leaders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => tb0(mk(3, seed)).order[0]));
    expect(leaders.size).toBeGreaterThan(1); // 시드마다 첫 순서가 다름
    const h = mk(3);
    const first = tb0(h).order[0]!;
    const seats = tb0(h).teams;
    // 자리 순서대로 회전
    const i = seats.indexOf(first);
    expect(tb0(h).order).toEqual([...seats.slice(i), ...seats.slice(0, i)]);
    // 이번 판은 t2가 이기게
    playTurns(h, (t) => (t === 't2' ? 8 : t === 't1' ? 0 : 1));
    h.timeout();
    expect(tb0(h).order[0]).toBe('t2');
    // 무승부 → 직전 첫 순서(t2)가 다시 먼저
    playTurns(h, (t) => (t === 't3' ? 2 : 7));
    expect(tb0(h).history[1]!.winner).toBeNull();
    h.timeout();
    expect(tb0(h).order[0]).toBe('t2');
  });

  it('앞 팀이 낸 색은 바로 보이고 숫자는 숨김, 내 차례가 아니면 못 냄', () => {
    const h = mk(3);
    const [a, b2, c] = tb0(h).order as [string, string, string];
    expect(h.act(leader(b2), { type: 'play', tile: 4 })).toMatch(/차례/);
    h.act(leader(a), { type: 'play', tile: 7 });
    const v = h.view(b2);
    const t = v.tables[0]!;
    expect(t.turnTeamId).toBe(b2);
    expect(t.current[a]).toEqual({ color: 'white', value: null });
    expect(v.isMyTurn).toBe(true);
    expect(h.view(c).isMyTurn).toBe(false);
    expect(h.view(a).tables[0]!.current[a]).toEqual({ color: 'white', value: 7 });
    expect(JSON.stringify(v)).not.toMatch(/"hands"/);
  });

  it('불법 행동 거부: 팀원 제출, 중복 제출, 사용한 블록, 잘못된 값', () => {
    const h = mk(2);
    const [a, b2] = tb0(h).order as [string, string];
    expect(h.act(member(a), { type: 'play', tile: 8 })).toMatch(/팀장/);
    h.act(leader(a), { type: 'play', tile: 8 });
    expect(h.act(leader(a), { type: 'play', tile: 7 })).toMatch(/이미/);
    h.act(leader(b2), { type: 'play', tile: 0 });
    h.timeout();
    const lead = tb0(h).order[0]!;
    expect(h.act(leader(lead), { type: 'play', tile: lead === a ? 8 : 0 })).toMatch(/사용/);
    expect(h.act(leader(lead), { type: 'play', tile: 9 })).toBe('PARSE');
  });

  it('차례 시간 초과 시 가장 작은 블록 자동 제출, 9판 후 종료', () => {
    const h = mk(2);
    h.timeout(); // 첫 팀 시간 초과 → 0
    h.timeout(); // 둘째 팀 시간 초과 → 0 → 판정
    expect(tb0(h).history[0]!.plays).toEqual({ t1: 0, t2: 0 });
    expect(h.state.phase).toBe('reveal');
    for (let i = 0; i < 8; i++) {
      h.timeout(); // 공개 → 다음 판
      h.timeout();
      h.timeout();
    }
    h.timeout();
    expect(shadowBid.isFinished(h.state)).toBe(true);
    expect(shadowBid.getRanking(h.state)).toEqual([['t1', 't2']]);
  });

  it('종료 후 숫자 공개, 동률이면 최근 승리 순', () => {
    const h = mk(2);
    playTurns(h, (t) => (t === 't1' ? 8 : 0));
    h.timeout();
    playTurns(h, (t) => (t === 't1' ? 0 : 8));
    expect(shadowBid.getRanking(h.state)).toEqual([['t2'], ['t1']]);
    expect(h.view('t2').history[0]!.plays.t1!.value).toBeNull();
  });
});

describe('Debt Auction', () => {
  it('연속 카드는 가장 작은 값만 계산', () => {
    expect(cardPenalty([20, 21, 22, 5])).toBe(25);
    expect(cardPenalty([])).toBe(0);
  });

  it('패스하면 칩이 팟으로, 가져가면 카드와 팟 획득 후 같은 팀이 다시 시작', () => {
    const h = harness(debtAuction, makeTeams(2));
    const [first, second] = h.state.order as [string, string];
    const card = h.state.current!;
    expect(h.act(leader(second), { type: 'pass' })).toMatch(/차례/);
    expect(h.act(leader(first), { type: 'pass' })).toBeNull();
    expect(h.state.pot).toBe(1);
    expect(h.act(leader(second), { type: 'take' })).toBeNull();
    expect(h.state.cards[second]).toEqual([card]);
    expect(h.state.chips[second]).toBe(12);
    expect(h.state.order[h.state.turn]).toBe(second);
  });

  it('칩이 없으면 패스 불가, 타임아웃은 강제로 가져감', () => {
    const h = harness(debtAuction, makeTeams(2));
    const team = h.state.order[0]!;
    h.state.chips[team] = 0;
    expect(h.act(leader(team), { type: 'pass' })).toMatch(/칩/);
    h.timeout();
    expect(h.state.cards[team]!.length).toBe(1);
  });

  it('끝까지 진행하면 종료되고 다른 팀 칩은 진행 중 비공개', () => {
    const h = harness(debtAuction, makeTeams(3));
    const v = h.view('t1');
    expect(v.teams.filter((t) => t.teamId !== 't1').every((t) => t.chips === null)).toBe(true);
    let guard = 0;
    while (!debtAuction.isFinished(h.state) && guard++ < 5000) h.timeout();
    expect(debtAuction.isFinished(h.state)).toBe(true);
    const total = Object.values(h.state.cards).flat().length;
    expect(total).toBe(33 - 9);
    const ranking = debtAuction.getRanking(h.state).flat();
    expect(ranking.length).toBe(3);
    const scores = ranking.map((t) => debtScore(h.state, t));
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });
});

describe('Triad Hunt', () => {
  it('조합 판정', () => {
    expect(isTriad(0, 1, 2)).toBe(true); // 같은 모양/색, 배경 모두 다름
    expect(isTriad(0, 13, 26)).toBe(true); // 모두 다름
    expect(isTriad(0, 1, 3)).toBe(false);
  });

  it('정답 +1, 중복/오답 −1, 완료 선언', () => {
    const h = harness(triadHunt, makeTeams(2));
    const sets = findTriads(h.state.board);
    expect(sets.length).toBeGreaterThanOrEqual(2);
    expect(h.act(member('t1'), { type: 'claim', cells: sets[0] })).toBeNull();
    expect(h.state.scores.t1).toBe(1);
    h.act(leader('t2'), { type: 'claim', cells: sets[0] });
    expect(h.state.scores.t2).toBe(-1);
    h.act(leader('t2'), { type: 'complete' });
    expect(h.state.scores.t2).toBe(-2);
    for (const c of sets.slice(1)) h.act(leader('t2'), { type: 'claim', cells: c });
    h.act(leader('t1'), { type: 'complete' });
    expect(h.state.scores.t1).toBe(4);
    expect(h.state.phase).toBe('between');
    expect(h.act(leader('t1'), { type: 'claim', cells: [0, 1, 1] })).toMatch(/지금은/);
  });

  it('3판 후 종료, 같은 카드 중복 선택 거부', () => {
    const h = harness(triadHunt, makeTeams(2));
    expect(h.act(leader('t1'), { type: 'claim', cells: [1, 1, 2] })).toMatch(/서로 다른/);
    for (let i = 0; i < 6; i++) h.timeout();
    expect(triadHunt.isFinished(h.state)).toBe(true);
    expect(triadHunt.getRanking(h.state)).toEqual([['t1', 't2']]);
  });
});

describe('Trust Fund', () => {
  it('팀원 투표 중앙값으로 결정하고 1.5배 분배', () => {
    const h = harness(trustFund, makeTeams(2, 3));
    expect(h.act(leader('t1'), { type: 'vote', amount: 5 })).toMatch(/투자/);
    h.act(leader('t1'), { type: 'skip' });
    h.act(leader('t2'), { type: 'skip' });
    expect(h.state.phase).toBe('invest');
    const vote = (pid: string, team: string, amount: number) =>
      h.act({ playerId: pid, teamId: team, isLeader: false }, { type: 'vote', amount });
    vote('p11', 't1', 10);
    vote('p12', 't1', 2);
    vote('p13', 't1', 6);
    vote('p21', 't2', 0);
    vote('p22', 't2', 0);
    vote('p23', 't2', 10);
    expect(h.state.phase).toBe('reveal');
    // t1 = 6, t2 = 0 → pool 9, share 4.5
    expect(h.state.totals.t1).toBe(4 + 4.5);
    expect(h.state.totals.t2).toBe(10 + 4.5);
  });

  it('다른 팀의 투표는 보이지 않음, 6라운드 후 종료', () => {
    const h = harness(trustFund, makeTeams(2));
    h.timeout();
    h.act({ playerId: 'p11', teamId: 't1', isLeader: true }, { type: 'vote', amount: 7 });
    const v2 = h.view('t2', 'p21');
    expect(JSON.stringify(v2)).not.toContain('p11');
    expect(v2.teamDecisionPreview).toBeNull();
    let guard = 0;
    while (!trustFund.isFinished(h.state) && guard++ < 100) h.timeout();
    expect(h.state.history.length).toBe(6);
    expect(trustFund.getRanking(h.state)[0]).toContain('t2');
  });
});

describe('Blind Card', () => {
  it('자기 팀 카드만 가려지고, 공개 후 보임', () => {
    const h = harness(blindCard, makeTeams(3));
    const v = h.view('t1');
    expect(v.cards.t1).toBeNull();
    expect(typeof v.cards.t2).toBe('number');
    expect(h.state.chips.t1).toBe(19);
  });

  it('최고 카드 승자가 팟과 베팅 차액을 가져감, 10 포기 벌금', () => {
    const h = harness(blindCard, makeTeams(3));
    h.state.cards = { t1: 9, t2: 4, t3: 10 };
    expect(h.act(member('t1'), { type: 'bet', amount: 3 })).toMatch(/팀장/);
    h.act(leader('t1'), { type: 'bet', amount: 3 });
    h.act(leader('t2'), { type: 'bet', amount: 5 });
    h.act(leader('t3'), { type: 'fold' });
    // 팟 3, t2는 min(5,3)=3 지불 → t1 +6
    expect(h.state.chips).toEqual({ t1: 19 + 6, t2: 19 - 3, t3: 19 - 5 });
    expect(h.state.carry).toBe(5);
    expect(h.state.last!.winners).toEqual(['t1']);
    expect(h.act(leader('t1'), { type: 'fold' })).toMatch(/지금은/);
  });

  it('칩 총량 보존, 8핸드 후 종료', () => {
    const h = harness(blindCard, makeTeams(4));
    let guard = 0;
    while (!blindCard.isFinished(h.state) && guard++ < 100) {
      const total = Object.values(h.state.chips).reduce((a, b) => a + b, 0) + h.state.pot + h.state.carry;
      expect(total).toBe(80);
      h.timeout();
    }
    expect(blindCard.isFinished(h.state)).toBe(true);
    expect(blindCard.getRanking(h.state).flat().sort()).toEqual(['t1', 't2', 't3', 't4']);
  });
});

describe('흑백전 토너먼트', () => {
  /** 이번 판을 시간 초과로 끝까지 (차례마다 1번) + 공개 단계 넘기기 */
  const timeoutRound = (h: { state: ShadowBidState; timeout: () => void }) => {
    while (h.state.phase === 'submit') h.timeout();
    h.timeout();
  };
  /** 현재 단계의 모든 활성 팀 팀장이 손패에서 고른 타일을 낸다 */
  const playRound = (h: ReturnType<typeof harness<ShadowBidState, unknown, ShadowBidView>>, pick: (team: string, hand: number[]) => number) => {
    for (const tb of h.state.tables) while (!tb.done) {
      const t = tb.order[tb.turn]!;
      expect(h.act(leader(t), { type: 'play', tile: pick(t, h.state.hands[t]!) })).toBeNull();
    }
  };

  it('6팀: 3+3 조별 9판 → 대진 발표 → 결승·3·4위전·5·6위전 동시 1:1 → 6팀 모두 순위', () => {
    const h = harness(shadowBid, makeTeams(6)) as unknown as ReturnType<typeof harness<ShadowBidState, unknown, ShadowBidView>>;
    expect(h.state.stage).toBe('group');
    expect(h.state.tables.map((t) => t.teams.length)).toEqual([3, 3]);
    expect(new Set(h.state.tables.flatMap((t) => t.teams)).size).toBe(6);
    // 조별: 각 조의 첫 팀이 항상 큰 수를 내서 조 1위, 둘째가 2위가 되도록
    for (let r = 0; r < 9; r++) {
      playRound(h, (t, hand) => {
        const tb = h.state.tables.find((x) => x.teams.includes(t))!;
        const i = tb.teams.indexOf(t);
        return i === 0 ? Math.max(...hand) : i === 1 ? hand[Math.floor(hand.length / 2)]! : Math.min(...hand);
      });
      h.timeout(); // 공개 → 다음 라운드 (마지막은 대진 발표)
    }
    expect(h.state.phase).toBe('stage');
    expect(h.state.stage).toBe('final');
    expect(h.state.tables.map((t) => t.label)).toEqual(['결승', '3·4위전', '5·6위전']);
    expect(h.state.tables.every((t) => t.teams.length === 2)).toBe(true);
    // 조 순위(공개된 조별 결과) 같은 자리끼리 대진
    const [sa, sb] = h.view(null).groupTables.map((g) => g.standing) as [string[], string[]];
    expect(h.state.tables.map((t) => t.teams)).toEqual([0, 1, 2].map((k) => [sa[k], sb[k]]));
    expect(h.state.hands[sa[0]!]).toHaveLength(9); // 순위전은 카드를 새로 받음
    h.timeout(); // 대진 발표 → 순위전 1라운드
    expect(h.state.phase).toBe('submit');
    for (let r = 0; r < 9; r++) {
      // 테이블 첫 팀: 8,7,…,0 / 상대: 7,6,…,0 그리고 마지막에 8 → 첫 팀 8승 1패
      playRound(h, (t, hand) => {
        if (h.state.tables.find((x) => x.teams[0] === t)) return Math.max(...hand);
        const rest = hand.filter((x) => x !== 8);
        return rest.length ? Math.max(...rest) : 8;
      });
      h.timeout();
    }
    expect(shadowBid.isFinished(h.state)).toBe(true);
    const ranking = shadowBid.getRanking(h.state);
    expect(ranking.flat()).toHaveLength(6);
    // 순위전 각 경기의 승자(테이블 첫 팀)가 그 자리 순위
    expect(ranking.map((g) => g[0])).toEqual([sa[0], sb[0], sa[1], sb[1], sa[2], sb[2]]);
  });

  it('5팀: 3+2 조, 짝 없는 A조 3위는 5위 확정이고 순위전 타일을 낼 수 없음', () => {
    const h = harness(shadowBid, makeTeams(5));
    expect(h.state.tables.map((t) => t.teams.length)).toEqual([3, 2]);
    for (let i = 0; i < 9; i++) timeoutRound(h); // 조별 9판 모두 시간 초과
    expect(h.state.stage).toBe('final');
    expect(h.state.tables).toHaveLength(2);
    expect(h.state.byes).toHaveLength(1);
    const bye = h.state.byes[0]!;
    expect(bye.place).toBe(5);
    h.timeout();
    expect(h.act(leader(bye.teamId), { type: 'play', tile: 8 })).toMatch(/확정/);
    expect(h.view(bye.teamId).myTableId).toBeNull();
    for (let i = 0; i < 9; i++) timeoutRound(h);
    const ranking = shadowBid.getRanking(h.state);
    expect(ranking.flat()).toHaveLength(5);
    expect(ranking[ranking.length - 1]).toEqual([bye.teamId]);
  });

  it('4팀: 2+2 조 / 3팀 이하·기록전·모의게임은 순위전 없음', () => {
    expect(harness(shadowBid, makeTeams(4)).state.tables.map((t) => t.teams.length)).toEqual([2, 2]);
    expect(harness(shadowBid, makeTeams(3)).state.stage).toBe('single');
    const p = harness(shadowBid, makeTeams(6), 7, { practice: true });
    for (let i = 0; i < 3; i++) timeoutRound(p); // 모의게임 3판
    expect(p.state.phase).toBe('done');
    expect(shadowBid.getRanking(p.state).flat()).toHaveLength(6);
  });

  it('다른 테이블 숫자는 단계가 끝날 때까지 비공개, 조별 결과는 순위전에서 공개', () => {
    const h = harness(shadowBid, makeTeams(6));
    const [a, b] = h.state.tables;
    playRound(h as never, (_t, hand) => Math.max(...hand));
    const v = h.view(a!.teams[0]!);
    expect(v.myTableId).toBe('A');
    const other = v.tables.find((t) => t.id === 'B')!;
    expect(Object.values(other.history[0]!.plays).every((p) => p.value === null)).toBe(true);
    h.timeout(); // 1판 공개 넘기기
    for (let i = 0; i < 8; i++) timeoutRound(h);
    const v2 = h.view(a!.teams[0]!);
    expect(v2.groupTables.find((t) => t.id === 'B')!.history[0]!.plays[b!.teams[0]!]!.value).toBe(8);
  });
});

describe('달라진 그림 찾기', () => {
  type H = ReturnType<typeof harness<SpotDiffState, unknown, SpotDiffView>>;
  const mk = (n = 2, seed = 42, opts = {}) => harness(spotDiff, makeTeams(n), seed, opts) as unknown as H;
  const pzOf = (h: H) => [...SPOT_ROUNDS, SPOT_PRACTICE].find((p) => p.id === h.state.order[h.state.round - 1])!;
  const markDiff = (h: H, team: string, i: number, who = leader(team)) => {
    const d = pzOf(h).diffs[i]!;
    return h.act(who, { type: 'mark', x: d.x, y: d.y });
  };
  /** 어떤 정답 영역과도 먼 곳 */
  const farSpot = (h: H) => {
    for (let y = 0.02; y < 1; y += 0.05) for (let x = 0.02; x < 1; x += 0.05)
      if (pzOf(h).diffs.every((d) => x < d.box[0] - 0.06 || x > d.box[2] + 0.06 || y < d.box[1] - 0.08 || y > d.box[3] + 0.08)) return { x, y };
    throw new Error('no empty spot');
  };

  it('외우기 → 동그라미 치기 → 라운드 끝에 채점, 10라운드 후 맞힌 개수 → 시간 순 순위', () => {
    const h = mk();
    expect(h.state.phase).toBe('memorize');
    expect(h.state.totalRounds).toBe(10);
    expect(markDiff(h, 't1', 0)).toMatch(/시간이 아닙니다/);
    h.timeout(); // 찾기 시작
    const n = pzOf(h).diffs.length;
    for (let i = 0; i < n; i++) expect(markDiff(h, 't1', i, i % 2 ? member('t1') : leader('t1'))).toBeNull();
    markDiff(h, 't2', 0);
    expect(h.act(leader('t2'), { type: 'mark', ...farSpot(h) })).toBeNull();
    h.timeout(); // 시간 종료 → 채점
    expect(h.state.phase).toBe('reveal');
    expect(h.state.totalFound).toEqual({ t1: n, t2: 1 });
    const r2 = h.view('t2').myMarkResults!;
    expect(r2.map((m) => m.correct)).toEqual([true, false]);
    for (let r = 1; r < 10; r++) {
      h.timeout();
      h.timeout();
      h.timeout();
    }
    h.timeout();
    expect(spotDiff.isFinished(h.state)).toBe(true);
    expect(spotDiff.getRanking(h.state)).toEqual([['t1'], ['t2']]);
  });

  it('동그라미는 정답 수만큼만, 옮기기/지우기 가능, 지운 동그라미는 못 고침', () => {
    const h = mk();
    h.timeout();
    const n = pzOf(h).diffs.length;
    for (let i = 0; i < n; i++) h.act(leader('t1'), { type: 'mark', ...farSpot(h) });
    expect(h.act(leader('t1'), { type: 'mark', x: 0.5, y: 0.5 })).toMatch(/개까지/);
    const [m1, m2] = h.state.marks.t1;
    // 틀린 곳에 친 동그라미를 정답 위치로 옮김
    const d0 = pzOf(h).diffs[0]!;
    expect(h.act(member('t1'), { type: 'move', id: m1!.id, x: d0.x, y: d0.y })).toBeNull();
    expect(h.act(member('t1'), { type: 'unmark', id: m2!.id })).toBeNull();
    expect(h.state.marks.t1).toHaveLength(n - 1);
    expect(h.act(member('t1'), { type: 'move', id: m2!.id, x: 0.1, y: 0.1 })).toMatch(/지워진/);
    h.timeout();
    expect(h.state.totalFound.t1).toBe(1);
    expect(h.act(leader('t1'), { type: 'mark', x: 2, y: 0 })).toBe('PARSE');
  });

  it('찾는 동안에는 정답 여부·다른 팀 동그라미가 안 보이고, 한 곳에 여러 개 쳐도 1개만 인정', () => {
    const h = mk();
    h.timeout();
    markDiff(h, 't1', 0);
    markDiff(h, 't1', 0);
    const v1 = h.view('t1');
    expect(v1.answers).toBeNull();
    expect(v1.myMarkResults).toBeNull();
    expect(JSON.stringify(v1)).not.toMatch(/correct|foundBy/);
    const v2 = h.view('t2');
    expect(v2.myMarks).toHaveLength(0);
    expect(v2.progress.find((p) => p.teamId === 't1')!.marks).toBe(2);
    expect(JSON.stringify(v2)).not.toContain(String(pzOf(h).diffs[0]!.x));
    h.timeout();
    expect(h.state.totalFound.t1).toBe(1);
    expect(h.view('t1').myMarkResults!.filter((m) => m.correct)).toHaveLength(1);
    expect(h.view('t2').answers![0]!.foundBy).toEqual(['t1']);
  });

  it('영역이 겹치면 가까운 쪽부터 짝지어 채점 (텐트·마시멜로)', () => {
    const h = mk();
    h.state.order[0] = 'r07';
    h.timeout();
    const pz = pzOf(h);
    const tent = pz.diffs.findIndex((d) => d.label.includes('텐트'));
    const mallow = pz.diffs.findIndex((d) => d.label.includes('마시멜로'));
    const graded = gradeMarks(pz.diffs, [
      { x: pz.diffs[mallow]!.x, y: pz.diffs[mallow]!.y },
      { x: pz.diffs[tent]!.box[0] - 0.01, y: (pz.diffs[tent]!.box[1] + pz.diffs[tent]!.box[3]) / 2 },
    ]);
    expect(graded).toEqual([mallow, tent]);
  });

  it('제출 완료: 모두 제출하면 일찍 끝남, 고치면 제출이 풀림, 같은 개수면 일찍 제출한 팀이 앞섬', () => {
    const h = mk();
    h.timeout();
    markDiff(h, 't1', 0);
    markDiff(h, 't2', 0);
    expect(h.act(member('t1'), { type: 'submit' })).toBeNull();
    expect(h.act(member('t1'), { type: 'submit' })).toMatch(/이미/);
    markDiff(h, 't1', 1); // 고치면 제출 풀림
    expect(h.state.submittedAt.t1).toBeNull();
    h.act(leader('t1'), { type: 'submit' });
    expect(h.state.phase).toBe('find');
    h.act(leader('t2'), { type: 'submit' });
    expect(h.state.phase).toBe('reveal'); // 모두 제출 → 일찍 끝
    expect(spotDiff.getRanking(h.state)).toEqual([['t1'], ['t2']]); // t1 2곳, t2 1곳
    const g = mk(2, 9);
    g.timeout();
    markDiff(g, 't1', 0);
    markDiff(g, 't2', 0);
    g.act(leader('t1'), { type: 'submit' }); // t1만 제출 (0ms) → t2는 60초
    g.timeout();
    expect(spotDiff.getRanking(g.state)).toEqual([['t1'], ['t2']]);
  });

  it('모의게임은 연습 문제 1라운드(짧은 시간), 기록전 점수 = 맞힌 개수 + 시간 보너스', () => {
    const p = harness(spotDiff, makeTeams(2), 3, { practice: true });
    expect(p.state.order).toEqual([SPOT_PRACTICE.id]);
    expect(p.state.memorizeMs).toBe(20_000);
    const r = harness(spotDiff, makeTeams(1), 4, { mode: 'record' }) as unknown as H;
    r.timeout();
    const n = pzOf(r).diffs.length;
    for (let i = 0; i < n; i++) markDiff(r, 't1', i);
    r.act(leader('t1'), { type: 'submit' }); // 0ms에 모두 맞히고 제출 → 60초 남음 → +6
    expect(r.state.phase).toBe('reveal');
    expect(spotDiff.recordScore(r.state, 't1').score).toBe(n + 6);
  });
});
