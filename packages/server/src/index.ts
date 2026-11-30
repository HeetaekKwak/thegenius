import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { C2S, type Ack, type C2SEvent } from '@mindlock/core';
import { Room, newId } from './room';
import { LeagueStore } from './leagues';

const PORT = Number(process.env.PORT ?? 3001);
const rooms = new Map<string, Room>();
const socketRoom = new Map<string, Room>();

const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: true } });
const leagues = new LeagueStore(io);

app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));
// 프로덕션: 빌드된 클라이언트 정적 서빙
const here = dirname(fileURLToPath(import.meta.url));
const clientDist = resolve(here, '../../client/dist');
// GPT 이미지를 public/assets에 넣으면 재빌드 없이 새로고침만으로 반영되도록 원본 폴더를 먼저 서빙
app.use('/assets', express.static(resolve(here, '../../client/public/assets')));
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/socket\.io|\/assets\/).*/, (_req, res) => res.sendFile(resolve(clientDist, 'index.html')));
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(): string {
  for (;;) {
    const c = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    if (!rooms.has(c)) return c;
  }
}

type Handler = (socket: Socket, payload: never) => Ack;

function leaveCurrent(socket: Socket): void {
  const room = socketRoom.get(socket.id);
  if (room) room.detach(socket);
  socketRoom.delete(socket.id);
}

const handlers: Partial<Record<C2SEvent, Handler>> = {
  'room:create': (socket, { name }: { name: string }) => {
    leaveCurrent(socket);
    const code = newCode();
    const hostId = newId();
    const room = new Room(io, leagues, code, { id: hostId, name });
    rooms.set(code, room);
    socketRoom.set(socket.id, room);
    const token = room.issueToken(hostId);
    room.attach(socket, hostId);
    room.system(`방이 만들어졌습니다. 초대 코드: ${code}`);
    return { ok: true, code, playerId: hostId, token };
  },
  'room:join': (socket, { code, name, token }: { code: string; name?: string; token?: string }) => {
    const room = rooms.get(code);
    if (!room) return { ok: false, error: '방을 찾을 수 없습니다. 코드를 확인하세요.' };
    leaveCurrent(socket);
    const existing = room.playerForToken(token);
    if (existing) {
      socketRoom.set(socket.id, room);
      room.attach(socket, existing);
      return { ok: true, code, playerId: existing, token };
    }
    if (!name) return { ok: false, error: '이름을 입력하세요.' };
    const r = room.join(name);
    if (!r.ok || !r.playerId) return { ok: false, error: r.ok ? '입장 실패' : r.error };
    socketRoom.set(socket.id, room);
    const newToken = room.issueToken(r.playerId);
    room.attach(socket, r.playerId);
    room.system(`${name} 님이 입장했습니다.`);
    return { ok: true, code, playerId: r.playerId, token: newToken };
  },
  'league:create': (_socket, p: { name: string; sameSeed: boolean; gameIds: string[]; shiftNames: string[] }) => {
    const r = leagues.create(p);
    return typeof r === 'string' ? { ok: false, error: r } : { ok: true, code: r.code, adminKey: r.adminKey };
  },
  'league:watch': (socket, { code }: { code: string }) => {
    const info = leagues.info(code);
    if (!info) return { ok: false, error: '리그를 찾을 수 없습니다.' };
    void socket.join(`league:${code}`);
    return { ok: true, data: info };
  },
  'league:clear': (_socket, { code, adminKey, slot }: { code: string; adminKey: string; slot: string }) => {
    const err = leagues.clear(code, adminKey, slot);
    return err ? { ok: false, error: err } : { ok: true };
  },
  'chat:send': (socket, { channel, text }: { channel: 'team' | 'global'; text: string }) => {
    const room = socketRoom.get(socket.id);
    const pid = room?.playerOf(socket);
    if (!room || !pid) return { ok: false, error: '방에 없습니다.' };
    const err = room.sendChat(pid, channel, text);
    return err ? { ok: false, error: err } : { ok: true };
  },
};

io.on('connection', (socket) => {
  for (const event of Object.keys(C2S) as C2SEvent[]) {
    socket.on(event, (raw: unknown, ack?: (a: Ack) => void) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      const parsed = C2S[event].safeParse(raw ?? {});
      if (!parsed.success) return reply({ ok: false, error: '잘못된 요청 형식입니다.' });
      try {
        const h = handlers[event];
        if (h) return reply(h(socket, parsed.data as never));
        const room = socketRoom.get(socket.id);
        const pid = room?.playerOf(socket);
        if (!room || !pid) return reply({ ok: false, error: '방에 없습니다.' });
        const r = room.handle(event, pid, parsed.data as Record<string, unknown>);
        if (event === 'room:leave' && r.ok) leaveCurrent(socket);
        reply(r.ok ? { ok: true } : { ok: false, error: r.error });
      } catch (e) {
        console.error(`[${event}]`, e);
        reply({ ok: false, error: '서버 오류가 발생했습니다.' });
      }
    });
  }
  socket.on('disconnect', () => leaveCurrent(socket));
});

setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.idle) {
      room.dispose();
      rooms.delete(code);
    }
  }
}, 60_000);

http.listen(PORT, () => console.log(`BEOL:ON server listening on http://localhost:${PORT}`));
