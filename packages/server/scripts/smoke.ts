/**
 * 실제 서버에 소켓 클라이언트 4개(2팀×2명)로 접속해 핵심 흐름을 검증하는 E2E 스모크 테스트.
 * 사용: 서버 실행 후 `npx tsx packages/server/scripts/smoke.ts`
 */
import { io, type Socket } from 'socket.io-client';
import { findTriads, type Ack, type ChatMessage, type LeagueInfo, type MatchView } from '@mindlock/core';

const URL = process.env.URL ?? 'http://localhost:3002'; // 운영 서버 리그 파일을 건드리지 않도록 기본은 테스트 서버
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (cond: boolean, msg: string) => {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) failures++;
};

interface Client {
  s: Socket;
  view: MatchView | null;
  chat: ChatMessage[];
  raw: string[];
  emit: (e: string, p: unknown) => Promise<Ack>;
}

function client(): Promise<Client> {
  return new Promise((resolve) => {
    const s = io(URL, { transports: ['websocket'] });
    const c: Client = {
      s,
      view: null,
      chat: [],
      raw: [],
      emit: (e, p) => new Promise((r) => s.emit(e, p, r)),
    };
    s.on('state', (v: MatchView) => {
      c.view = v;
      c.raw.push(JSON.stringify(v));
    });
    s.on('chat', (m: ChatMessage) => c.chat.push(m));
    s.on('connect', () => resolve(c));
  });
}

async function main() {
  const host = await client();
  const created = await host.emit('room:create', { name: '호스트' });
  check(created.ok && created.code?.length === 5, `방 생성 (코드 ${created.code})`);
  const code = created.code!;

  const others = await Promise.all([client(), client(), client()]);
  const names = ['영희', '철수', '민수'];
  for (let i = 0; i < 3; i++) {
    const r = await others[i]!.emit('room:join', { code, name: names[i] });
    check(r.ok, `${names[i]} 입장`);
  }
  await wait(200);
  const all = [host, ...others];
  check(Object.keys(host.view!.players).length === 4, '로비 인원 4명');

  check(host.view!.teams.length === 6, '오피스 기본 6팀');
  await host.emit('lobby:settings', { teamCount: 2 });
  // 팀 배치: 호스트+영희 = t1, 철수+민수 = t2
  await host.emit('lobby:setTeam', { teamId: 't1' });
  await others[0]!.emit('lobby:setTeam', { teamId: 't1' });
  await others[1]!.emit('lobby:setTeam', { teamId: 't2' });
  await others[2]!.emit('lobby:setTeam', { teamId: 't2' });
  const bad = await others[0]!.emit('lobby:settings', { teamCount: 3 });
  check(!bad.ok, '호스트가 아니면 설정 변경 거부');
  const badPayload = await host.emit('lobby:settings', { teamCount: 99 });
  check(!badPayload.ok, 'zod 검증: 잘못된 팀 수 거부');
  await host.emit('lobby:settings', { gameIds: ['shadow-bid', 'trust-fund'] });
  await host.emit('lobby:renameTeam', { teamId: 't1', name: '번개팀' });
  await wait(150);
  check(host.view!.teams[0]!.name === '번개팀', '팀 이름 변경');

  const start = await host.emit('match:start', {});
  check(start.ok, '게임 시작');
  await wait(100);
  check(host.view!.phase === 'howto', '게임 설명 화면 진입');
  check((host.view!.currentGame?.howTo.length ?? 0) >= 5, '초등학생용 설명 카드 제공');
  for (const c of all) await c.emit('match:ready', {});
  await wait(150);
  check(host.view!.phase === 'playing' && host.view!.game?.id === 'shadow-bid' && host.view!.game.practice, '전원 "이해했어요" → 모의게임 시작');

  // 팀 채팅 격리
  await others[1]!.emit('chat:send', { channel: 'team', text: '우리팀 비밀: 8부터 내자' });
  await wait(150);
  check(others[2]!.chat.some((m) => m.text.includes('비밀')), '같은 팀은 팀 채팅 수신');
  check(!host.chat.some((m) => m.text.includes('비밀')) && !others[0]!.chat.some((m) => m.text.includes('비밀')), '다른 팀은 팀 채팅 수신 안 함');
  const g = await host.emit('chat:send', { channel: 'global', text: 'hi' });
  check(!g.ok, 'Shadow Bid 중 전체 채팅 닫힘');

  // 팀장/팀원 구분, 제안
  const leaderOf = (team: string) => all.find((c) => c.view!.me.teamId === team && c.view!.me.isLeader)!;
  const memberOf = (team: string) => all.find((c) => c.view!.me.teamId === team && !c.view!.me.isLeader)!;
  const l1 = leaderOf('t1');
  const m1 = memberOf('t1');
  const l2 = leaderOf('t2');
  const notLeader = await m1.emit('game:action', { action: { type: 'play', tile: 8 } });
  check(!notLeader.ok, '팀원은 직접 제출 불가');
  const prop = await m1.emit('game:propose', { action: { type: 'play', tile: 6 }, label: '타일 6' });
  check(prop.ok, '팀원 제안 성공');
  await wait(150);
  check(l1.view!.proposals.some((p) => p.label === '타일 6'), '팀장이 제안을 봄');
  check(l2.view!.proposals.length === 0, '다른 팀은 제안을 못 봄');

  // 흑백전은 차례 진행: 첫 순서는 무작위이므로 순서대로 낸다 (t1은 6, t2는 2)
  const order = (l1.view!.game!.view as { tables: { order: string[] }[] }).tables[0]!.order;
  const outOfTurn = await leaderOf(order[1]!).emit('game:action', { action: { type: 'play', tile: 2 } });
  check(!outOfTurn.ok, '흑백전: 내 차례가 아니면 낼 수 없음');
  for (const team of order) {
    await leaderOf(team).emit('game:action', { action: { type: 'play', tile: team === 't1' ? 6 : 2 } });
    await wait(150);
  }
  // 숨은 정보: t2 플레이어가 받은 어떤 패킷에도 손패가 드러나면 안 됨
  const t2Raw = memberOf('t2').raw.map((r) => JSON.parse(r) as MatchView).filter((v) => v.game?.id === 'shadow-bid');
  const leak = t2Raw.some((v) => JSON.stringify(v.game?.view).includes('"hands"'));
  check(t2Raw.length > 0 && !leak, `흑백전: 상대 팀 손패가 패킷에 없음 (${t2Raw.length}개 패킷 검사)`);
  const hv = memberOf('t2').view!.game!.view as { history: { plays: Record<string, { color: string; value: number | null }>; winner: string }[] };
  check(hv.history[0]!.plays.t1!.value === null && hv.history[0]!.plays.t1!.color === 'black', '상대 타일은 색만 공개');
  check(hv.history[0]!.winner === 't1', '라운드 승자 판정 (6 > 2)');

  // 재접속
  const token = created.token!;
  host.s.disconnect();
  await wait(200);
  const re = await client();
  const rj = await re.emit('room:join', { code, token });
  await wait(150);
  check(rj.ok && re.view?.me.playerId === created.playerId, '토큰으로 재접속 (같은 플레이어 복귀)');

  // 호스트 연습 종료 → 본게임
  const curHost = [re, ...others].find((c) => c.view!.me.isHost)!;
  check(!re.view!.me.isHost, '호스트가 나가면 다른 사람에게 호스트 이양');
  await curHost.emit('match:skip', {});
  await wait(150);
  check(curHost.view!.phase === 'playing' && curHost.view!.game?.practice === false, '호스트가 모의게임 종료 → 본게임');
  for (const c of [re, ...others]) c.s.disconnect();

  // ── 시프트 기록전 E2E ──
  const op = await client();
  const lg = await op.emit('league:create', { name: '스모크 리그', sameSeed: true, gameIds: ['triad-hunt'], shiftNames: ['A', 'B', 'C', 'D'] });
  check(lg.ok && lg.code?.length === 6 && !!lg.adminKey, `리그 생성 (${lg.code})`);
  const sh = await op.emit('room:create', { name: '시프트장' });
  const p2 = await client();
  await p2.emit('room:join', { code: sh.code, name: '시프트원' });
  const sm = await op.emit('lobby:shiftMode', { leagueCode: lg.code, slot: 'B', rehearsal: false });
  await wait(150);
  check(sm.ok && op.view!.settings.mode === 'shift' && op.view!.teams.length === 1, '시프트 모드: 전원 한 팀');
  check(p2.view!.me.teamId === 't1', '참가자도 시프트 팀 소속');
  await op.emit('match:start', {});
  await op.emit('match:skip', {}); // 설명 → 모의게임
  await wait(100);
  await op.emit('match:skip', {}); // 모의게임 → 기록 도전
  await wait(150);
  check(op.view!.game?.practice === false && op.view!.game?.id === 'triad-hunt', '기록 도전(본게임) 시작');
  for (let b = 0; b < 3; b++) {
    const board = (op.view!.game!.view as { board: number[] }).board;
    for (const cells of findTriads(board)) await op.emit('game:action', { action: { type: 'claim', cells } });
    await op.emit('game:action', { action: { type: 'complete' } });
    await wait(150);
    await wait(6400); // 판 사이 대기 (6초)
  }
  await wait(300);
  check(op.view!.phase === 'result' && (op.view!.history[0]?.record?.score ?? 0) > 9, `기록 생성: ${op.view!.history[0]?.record?.detail}`);
  const watch = await op.emit('league:watch', { code: lg.code });
  const info = watch.data as LeagueInfo;
  check(!!info.league.shifts.find((s) => s.slot === 'B')?.records['triad-hunt'], '리그 파일에 B 시프트 기록 저장');
  const clr = await op.emit('league:clear', { code: lg.code, adminKey: 'wrong', slot: 'B' });
  check(!clr.ok, '잘못된 운영자 키로 초기화 거부');
  op.s.disconnect();
  p2.s.disconnect();
  console.log(failures === 0 ? '\n모든 스모크 테스트 통과' : `\n실패 ${failures}건`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
