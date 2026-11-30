/**
 * 전체 게임 리허설: 실제 운영과 같은 흐름(설명 → 모의게임 → 본게임 → 결과)을 고른 게임(기본 5개) 모두 끝까지 돌린다.
 * 소켓 "참가자"들이 각자 자기 화면 정보만 보고, 서버 봇과 같은 판단 로직으로 사람처럼 지연을 두고 행동한다.
 *
 *  - 오피스 대항전: 6팀 × 사람 2명 + 팀마다 봇 1명 (재접속, 팀 채팅 비공개 확인 포함)
 *  - 시프트 기록전: A조 리허설(기록 저장 안 됨 확인) + B조 실전(리그 저장 확인)
 *
 * 사용 (실제 리그 파일을 건드리지 않도록 테스트 서버에서 실행 권장):
 *   PORT=3002 LEAGUE_FILE=/tmp/test-leagues.json npm start   (다른 터미널)
 *   URL=http://localhost:3002 npx tsx packages/server/scripts/rehearsal.ts
 * 환경변수: ONLY=office → 오피스만, CODE_FILE=경로 → 오피스 방 코드를 파일로 남김(브라우저 관찰용), JOIN_WAIT_MS=관찰자 입장 대기
 */
import { writeFileSync } from 'node:fs';
import { io, type Socket } from 'socket.io-client';
import { createRng, getGame, type Ack, type ChatMessage, type LeagueInfo, type MatchView } from '@mindlock/core';

const URL = process.env.URL ?? 'http://localhost:3002';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const ts = () => `${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s`;
let failures = 0;
const check = (cond: boolean, msg: string) => {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) failures++;
};

class Player {
  s!: Socket;
  view: MatchView | null = null;
  chat: ChatMessage[] = [];
  playerId = '';
  token = '';
  errors = new Map<string, number>();
  actions = 0;
  proposals = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private rng = createRng(Math.floor(Math.random() * 1e9));
  private lastKey = '';
  active = true;

  constructor(public name: string) {}

  connect(): Promise<void> {
    return new Promise((resolve) => {
      this.s = io(URL, { transports: ['websocket'], forceNew: true });
      this.s.on('state', (v: MatchView) => {
        this.view = v;
        this.schedule();
      });
      this.s.on('chat', (m: ChatMessage) => this.chat.push(m));
      this.s.on('connect', () => resolve());
    });
  }

  emit(e: string, p: unknown): Promise<Ack> {
    return new Promise((r) => this.s.emit(e, p, (a: Ack) => {
      if (!a.ok) this.errors.set(`${e}: ${a.error}`, (this.errors.get(`${e}: ${a.error}`) ?? 0) + 1);
      r(a);
    }));
  }

  remember(a: Ack) {
    if (a.playerId) this.playerId = a.playerId;
    if (a.token) this.token = a.token;
  }

  /** 사람처럼 0.2~0.9초 생각한 뒤 행동 */
  private schedule() {
    if (!this.active || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.act();
    }, 200 + Math.random() * 700);
  }

  private async act() {
    const v = this.view;
    if (!v || !this.active) return;
    if (v.phase === 'howto' && !v.ready.includes(v.me.playerId)) {
      await this.emit('match:ready', {});
      return;
    }
    if (v.phase !== 'playing' || !v.game || !v.me.teamId) return;
    const mod = getGame(v.game.id);
    if (!mod) return;
    const action = mod.bot(v.game.view as never, { playerId: v.me.playerId, teamId: v.me.teamId, isLeader: v.me.isLeader }, this.rng);
    if (action === null || action === undefined) return;
    // 같은 화면 상태에서 같은 행동을 반복하지 않음
    const key = JSON.stringify([v.game.view, action]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (v.currentGame?.decisionMode === 'LEADER' && !v.me.isLeader) {
      if (Math.random() < 0.4) {
        this.proposals++;
        await this.emit('game:propose', { action, label: '제안' });
      }
      return;
    }
    this.actions++;
    await this.emit('game:action', { action });
  }
}

interface Timing {
  game: string;
  howto: number;
  practice: number;
  real: number;
  result: number;
}

/** 호스트 화면 기준으로 단계 전환 시각을 기록 */
function trackPhases(host: Player, label: string) {
  const timings: Timing[] = [];
  const practiceSeen = new Set<string>();
  let lastPhase = '';
  let lastPractice: boolean | undefined;
  let since = Date.now();
  let cur: Timing | null = null;
  const tick = setInterval(() => {
    const v = host.view;
    if (!v) return;
    const practice = v.game?.practice;
    if (v.phase === lastPhase && practice === lastPractice) return;
    const now = Date.now();
    const dur = (now - since) / 1000;
    if (cur) {
      if (lastPhase === 'howto') cur.howto = dur;
      if (lastPhase === 'playing' && lastPractice) cur.practice += dur;
      if (lastPhase === 'practiceDone') cur.practice += dur;
      if (lastPhase === 'playing' && !lastPractice) cur.real = dur;
      if (lastPhase === 'result') cur.result = dur;
    }
    if (v.phase === 'howto') {
      cur = { game: v.currentGame?.name ?? '?', howto: 0, practice: 0, real: 0, result: 0 };
      timings.push(cur);
    }
    if (v.phase === 'playing' && practice && v.game) practiceSeen.add(v.game.id);
    console.log(`${ts()} [${label}] ${v.currentGame?.name ?? ''} → ${v.phase}${v.phase === 'playing' ? (practice ? ' (모의게임)' : ' (본게임)') : ''}`);
    lastPhase = v.phase;
    lastPractice = practice;
    since = now;
  }, 100);
  return { timings, practiceSeen, stop: () => clearInterval(tick) };
}

async function until(cond: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (cond()) return true;
    await wait(200);
  }
  return cond();
}

// GAMES=shadow-bid,blind-card 처럼 일부만 리허설 가능 (달라진 그림 찾기는 봇이 못 풀어서 기본 제외)
const ALL_GAMES = process.env.GAMES ? process.env.GAMES.split(',') : ['shadow-bid', 'debt-auction', 'triad-hunt', 'trust-fund', 'blind-card'];
const MAX_MS = 30 * 60_000;

async function office() {
  console.log(`\n===== 오피스 대항전 리허설 (6팀 × 사람 2명 + 봇 1명) =====`);
  const players = Array.from({ length: 12 }, (_, i) => new Player(`P${String(i + 1).padStart(2, '0')}`));
  await Promise.all(players.map((p) => p.connect()));
  const host = players[0]!;
  const created = await host.emit('room:create', { name: host.name });
  host.remember(created);
  const code = created.code!;
  check(created.ok, `오피스 방 생성 (${code})`);
  for (const p of players.slice(1)) p.remember(await p.emit('room:join', { code, name: p.name }));
  await wait(300);
  check(host.view!.teams.length === 6, '기본 6팀');
  await host.emit('lobby:settings', { gameIds: ALL_GAMES, practice: true });
  for (let i = 0; i < 12; i++) await players[i]!.emit('lobby:setTeam', { teamId: `t${(i % 6) + 1}` });
  for (let t = 1; t <= 6; t++) await host.emit('lobby:addBot', { teamId: `t${t}` });
  const offices = ['서울', '부산', '대전', '광주', '대구', '인천'];
  for (let t = 1; t <= 6; t++) await host.emit('lobby:renameTeam', { teamId: `t${t}`, name: `${offices[t - 1]}오피스` });
  await wait(300);
  check(host.view!.teams.every((t) => t.members.length === 3), '팀마다 3명(사람 2 + 봇 1)');
  if (process.env.CODE_FILE) {
    writeFileSync(process.env.CODE_FILE, code);
    const w = Number(process.env.JOIN_WAIT_MS ?? 8000);
    console.log(`${ts()} 관찰자 입장 대기 ${w / 1000}초 (코드 ${code})`);
    await wait(w);
  }

  const tr = trackPhases(host, '오피스');
  check((await host.emit('match:start', {})).ok, '게임 시작');

  // 재접속 테스트: 두 번째 게임 본게임 중 P05가 끊겼다가 같은 토큰으로 돌아옴
  let reconnectOk: boolean | null = null;
  let chatPrivate: boolean | null = null;
  void (async () => {
    const target = Math.min(1, ALL_GAMES.length - 1);
    await until(() => host.view?.roundIndex === target && host.view.phase === 'playing' && !host.view.game?.practice, MAX_MS);
    const p = players[4]!;
    const before = p.playerId;
    p.active = false;
    p.s.disconnect();
    await wait(3000);
    const mid = host.view?.players.find((x) => x.id === before);
    await p.connect();
    const r = await p.emit('room:join', { code, token: p.token });
    p.active = true;
    reconnectOk = r.ok && r.playerId === before && mid?.connected === false;
    // 팀 채팅 비공개: P01(t1)이 보낸 팀 채팅을 같은 팀 P07은 받고, 다른 팀 P02는 못 받아야 함
    const secret = `작전-${Math.random().toString(36).slice(2, 7)}`;
    await players[0]!.emit('chat:send', { channel: 'team', text: secret });
    await wait(800);
    const mate = players[6]!.chat.some((c) => c.text === secret);
    const other = players[1]!.chat.some((c) => c.text === secret);
    chatPrivate = mate && !other;
  })();

  const done = await until(() => host.view?.phase === 'finished', MAX_MS);
  tr.stop();
  const v = host.view!;
  check(done, `오피스: ${ALL_GAMES.length}개 게임 끝까지 진행 (최종 화면 도달)`);
  check(v.history.length === ALL_GAMES.length, `오피스: 게임 기록 ${ALL_GAMES.length}개 (${v.history.length})`);
  check(ALL_GAMES.every((g) => tr.practiceSeen.has(g)), `오피스: 모든 게임에서 모의게임 진행 (${tr.practiceSeen.size}/${ALL_GAMES.length})`);
  const sumOk = v.teams.every((t) => t.score === v.history.reduce((n, h) => n + (h.points[t.id] ?? 0), 0));
  check(sumOk, '오피스: 팀 누적 승점 = 게임별 승점 합');
  check(v.history.every((h) => Object.keys(h.points).length === 6 && h.ranking.flat().length === 6), '오피스: 매 게임 6팀 모두 순위와 승점 받음');
  const top = Math.max(...v.teams.map((t) => t.score));
  check(!!v.winners?.length && v.winners.every((w) => v.teams.find((t) => t.id === w)?.score === top), `오피스: 우승팀 = 최고 승점 팀 (${v.winners?.map((w) => v.teams.find((t) => t.id === w)?.name).join(', ')} ${top}점)`);
  check(reconnectOk === true, '오피스: 게임 중 연결 끊김 → 같은 토큰으로 재접속 성공');
  check(chatPrivate === true, '오피스: 팀 채팅은 우리 팀만 보임');

  console.log('\n[오피스] 최종 순위');
  [...v.teams].sort((a, b) => b.score - a.score).forEach((t, i) => console.log(`  ${i + 1}위 ${t.name.padEnd(6)} ${String(t.score).padStart(3)}점  (${v.history.map((h) => h.points[t.id]).join(' / ')})`));
  printTimings('오피스', tr.timings);
  printErrors('오피스', players);
  players.forEach((p) => p.s.disconnect());
}

async function shift(leagueCode: string, slot: 'A' | 'B', rehearsal: boolean) {
  const label = `시프트 ${slot}${rehearsal ? ' 리허설' : ' 실전'}`;
  const players = Array.from({ length: 6 }, (_, i) => new Player(`${slot}${i + 1}`));
  await Promise.all(players.map((p) => p.connect()));
  const host = players[0]!;
  const created = await host.emit('room:create', { name: host.name });
  host.remember(created);
  const code = created.code!;
  const sm = await host.emit('lobby:shiftMode', { leagueCode, slot, rehearsal });
  check(sm.ok, `${label}: 시프트 설정`);
  for (const p of players.slice(1)) p.remember(await p.emit('room:join', { code, name: p.name }));
  await wait(300);
  check(host.view!.teams.length === 1 && host.view!.teams[0]!.members.length === 6, `${label}: 6명 모두 한 팀`);
  const tr = trackPhases(host, label);
  check((await host.emit('match:start', {})).ok, `${label}: 게임 시작`);
  const done = await until(() => host.view?.phase === 'finished', MAX_MS);
  tr.stop();
  const v = host.view!;
  check(done, `${label}: ${ALL_GAMES.length}개 게임 끝까지 진행`);
  check(v.history.length === ALL_GAMES.length && v.history.every((h) => !!h.record), `${label}: 게임마다 기록 생성 (${v.history.length})`);
  check(ALL_GAMES.every((g) => tr.practiceSeen.has(g)), `${label}: 모든 게임에서 모의게임 진행`);
  console.log(`\n[${label}] 기록: ${v.history.map((h) => `${v.availableGames.find((g) => g.id === h.gameId)?.name} ${h.record?.detail}`).join(' | ')}`);
  printTimings(label, tr.timings);
  printErrors(label, players);
  players.forEach((p) => p.s.disconnect());
  return v;
}

function printTimings(label: string, list: Timing[]) {
  console.log(`[${label}] 게임별 소요 시간(초): 설명 / 모의게임 / 본게임 / 결과`);
  let total = 0;
  for (const t of list) {
    const sum = t.howto + t.practice + t.real + t.result;
    total += sum;
    console.log(`  ${t.game.padEnd(13)} ${t.howto.toFixed(0).padStart(4)} / ${t.practice.toFixed(0).padStart(4)} / ${t.real.toFixed(0).padStart(4)} / ${t.result.toFixed(0).padStart(3)}  = ${(sum / 60).toFixed(1)}분`);
  }
  console.log(`  합계 ${(total / 60).toFixed(1)}분`);
}

function printErrors(label: string, players: Player[]) {
  const all = new Map<string, number>();
  for (const p of players) for (const [k, n] of p.errors) all.set(k, (all.get(k) ?? 0) + n);
  const acts = players.reduce((n, p) => n + p.actions, 0);
  const props = players.reduce((n, p) => n + p.proposals, 0);
  console.log(`[${label}] 행동 ${acts}회, 팀장 제안 ${props}회, 서버가 거절한 요청 ${[...all.values()].reduce((a, b) => a + b, 0)}회`);
  for (const [k, n] of [...all.entries()].sort((a, b) => b[1] - a[1])) console.log(`   - ${k} ×${n}`);
}

async function main() {
  console.log(`리허설 서버: ${URL}`);
  const admin = new Player('admin');
  await admin.connect();
  const lg = await admin.emit('league:create', { name: '리허설 리그', sameSeed: false, gameIds: ALL_GAMES, shiftNames: ['A조', 'B조', 'C조', 'D조'] });
  check(lg.ok, `리그 생성 (${lg.code})`);
  const leagueCode = lg.code!;
  let info: LeagueInfo | null = null;
  admin.s.on('league', (l: LeagueInfo) => (info = l));
  await admin.emit('league:watch', { code: leagueCode });

  // ONLY=office 이면 오피스만 (화면 점검용으로 빠르게)
  const officeOnly = process.env.ONLY === 'office';
  await Promise.all(officeOnly ? [office()] : [office(), shift(leagueCode, 'A', true), shift(leagueCode, 'B', false)]);
  await wait(800);
  const li = info as LeagueInfo | null;
  if (!officeOnly) {
    console.log('\n===== 리그 저장 확인 =====');
    check(!!li, '리그 정보 수신');
  }
  if (li && !officeOnly) {
    const st = li.standings;
    check(st.played.A === 0, `A조(리허설) 기록 저장 안 됨 (저장된 게임 ${st.played.A})`);
    check(st.played.B === ALL_GAMES.length, `B조(실전) ${ALL_GAMES.length}개 게임 기록 저장 (저장된 게임 ${st.played.B})`);
    check(!li.standings.winners?.length, '4개 시프트가 다 끝나지 않아 최종 우승은 미확정');
  }
  admin.s.disconnect();
  console.log(`\n총 소요 ${((Date.now() - t0) / 60000).toFixed(1)}분`);
  console.log(failures === 0 ? '🎉 리허설 통과: 모든 점검 항목 정상' : `❌ 실패 ${failures}건`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
