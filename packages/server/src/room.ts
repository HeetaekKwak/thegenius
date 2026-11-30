import { randomBytes, randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  addPlayer,
  botAction,
  configureOffice,
  configureShift,
  createMatch,
  gameAction,
  getGame,
  globalChatAllowed,
  leagueSeed,
  matchView,
  nextDeadline,
  propose,
  removePlayer,
  renameTeam,
  setConnected,
  setReady,
  setTeam,
  skipPhase,
  startMatch,
  tick,
  updateSettings,
  type ChatMessage,
  type MatchState,
  type Result,
} from '@mindlock/core';
import type { LeagueStore } from './leagues';

const BOT_INTERVAL_MS = 1200;
const CHAT_HISTORY = 100;
const ROOM_IDLE_MS = 30 * 60_000;
const BOT_NAMES = ['알파', '브라보', '찰리', '델타', '에코', '폭스', '골프', '호텔', '인디고', '줄리엣', '킬로', '리마'];

export const newId = (): string => randomBytes(9).toString('base64url');

export class Room {
  state: MatchState;
  /** socket.id → playerId */
  private sockets = new Map<string, string>();
  /** token → playerId (재접속용) */
  private tokens = new Map<string, string>();
  private chat: ChatMessage[] = [];
  private timer: NodeJS.Timeout | null = null;
  private botTimer: NodeJS.Timeout | null = null;
  private botCount = 0;
  /** 리그에 반영한 본게임 결과 수 */
  private savedRounds = 0;
  lastActive = Date.now();

  constructor(
    private io: Server,
    private leagues: LeagueStore,
    readonly code: string,
    host: { id: string; name: string },
  ) {
    this.state = createMatch({ code, seed: randomInt(2 ** 31), host });
    this.botTimer = setInterval(() => this.runBots(), BOT_INTERVAL_MS);
  }

  issueToken(playerId: string): string {
    const token = newId();
    this.tokens.set(token, playerId);
    return token;
  }

  playerForToken(token: string | undefined): string | null {
    if (!token) return null;
    const id = this.tokens.get(token);
    return id && this.state.players[id] ? id : null;
  }

  playerOf(socket: Socket): string | null {
    return this.sockets.get(socket.id) ?? null;
  }

  attach(socket: Socket, playerId: string): void {
    this.sockets.set(socket.id, playerId);
    void socket.join(this.code);
    this.state = setConnected(this.state, playerId, true);
    socket.emit('chat:history', this.chat.filter((m) => this.canSee(m, playerId)));
    this.lastActive = Date.now();
    this.commit();
  }

  detach(socket: Socket): void {
    const pid = this.sockets.get(socket.id);
    this.sockets.delete(socket.id);
    void socket.leave(this.code);
    if (pid && ![...this.sockets.values()].includes(pid)) {
      this.state = setConnected(this.state, pid, false);
      this.commit();
    }
  }

  get humanOnline(): number {
    return new Set(this.sockets.values()).size;
  }

  /** 엔진 결과를 반영하고 전원에게 상태 전송 */
  apply(r: Result): Result {
    if (r.ok) {
      const before = this.state;
      this.state = r.state;
      this.afterChange(before);
      this.commit();
    }
    return r;
  }

  join(name: string): Result & { playerId?: string } {
    const id = newId();
    const r = this.apply(addPlayer(this.state, { id, name, isBot: false }));
    return r.ok ? { ...r, playerId: id } : r;
  }

  addBot(by: string, teamId?: string): Result {
    if (by !== this.state.hostId) return { ok: false, error: '호스트만 봇을 추가할 수 있습니다.' };
    const name = `봇 ${BOT_NAMES[this.botCount % BOT_NAMES.length]}${this.botCount >= BOT_NAMES.length ? this.botCount : ''}`;
    this.botCount++;
    return this.apply(addPlayer(this.state, { id: `bot-${newId()}`, name, isBot: true, teamId }));
  }

  private shiftMode(by: string, p: { leagueCode: string; slot: string; rehearsal: boolean }): Result {
    const league = this.leagues.get(p.leagueCode);
    if (!league) return { ok: false, error: '리그 코드를 찾을 수 없습니다.' };
    const shift = league.shifts.find((s) => s.slot === p.slot)!;
    const r = this.apply(
      configureShift(this.state, by, {
        shift: { leagueCode: league.code, leagueName: league.name, slot: shift.slot, name: shift.name, rehearsal: p.rehearsal },
        gameIds: league.gameIds,
        seed: leagueSeed(league, shift.slot),
      }),
    );
    if (r.ok) {
      const done = Object.keys(shift.records).length;
      this.system(
        `시프트 기록전 설정: [${league.name}] ${shift.name}${p.rehearsal ? ' · 리허설(기록 저장 안 함)' : ''}` +
          (done > 0 && !p.rehearsal ? ` · ⚠ 이미 ${done}개 게임 기록이 있어 해당 게임은 저장되지 않습니다.` : ''),
      );
    }
    return r;
  }

  handle(event: string, playerId: string, payload: Record<string, unknown>): Result {
    const now = Date.now();
    const s = this.state;
    this.lastActive = now;
    switch (event) {
      case 'lobby:setTeam':
        return this.apply(setTeam(s, (payload.playerId as string | undefined) ?? playerId, payload.teamId as string, playerId));
      case 'lobby:settings':
        return this.apply(updateSettings(s, playerId, payload));
      case 'lobby:renameTeam':
        return this.apply(renameTeam(s, playerId, payload.teamId as string, payload.name as string));
      case 'lobby:addBot':
        return this.addBot(playerId, payload.teamId as string | undefined);
      case 'lobby:kick':
        return this.apply(removePlayer(s, playerId, payload.playerId as string));
      case 'lobby:shiftMode':
        return this.shiftMode(playerId, payload as { leagueCode: string; slot: string; rehearsal: boolean });
      case 'lobby:officeMode':
        return this.apply(configureOffice(s, playerId, randomInt(2 ** 31)));
      case 'room:leave':
        if (s.phase === 'lobby') return this.apply(removePlayer(s, playerId, playerId));
        return { ok: true, state: s };
      case 'match:start': {
        const r = this.apply(startMatch(s, playerId, now));
        if (r.ok)
          this.system(
            this.state.settings.mode === 'shift'
              ? '시프트 기록전 시작! 게임마다 설명 → 모의게임 → 기록 도전 순서로 진행됩니다.'
              : '오피스 대항전 시작! 모든 게임의 순위 승점 합계로 우승팀을 가립니다.',
          );
        return r;
      }
      case 'match:skip':
        return this.apply(skipPhase(s, playerId, now));
      case 'match:ready':
        return this.apply(setReady(s, playerId, now));
      case 'game:action':
        return this.apply(gameAction(s, playerId, payload.action, now));
      case 'game:propose':
        return this.apply(propose(s, playerId, payload.action, payload.label as string, now));
      default:
        return { ok: false, error: '알 수 없는 요청입니다.' };
    }
  }

  sendChat(playerId: string, channel: 'team' | 'global', text: string): string | null {
    const p = this.state.players[playerId];
    if (!p) return '참가자가 아닙니다.';
    if (channel === 'team' && !p.teamId) return '팀이 없습니다.';
    if (channel === 'global' && !globalChatAllowed(this.state)) return '지금은 전체 채팅이 닫혀 있습니다. 팀 채팅만 가능합니다.';
    this.pushChat({ id: newId(), channel, teamId: channel === 'team' ? p.teamId : null, playerId, name: p.name, text, at: Date.now() });
    return null;
  }

  system(text: string): void {
    this.pushChat({ id: newId(), channel: 'system', teamId: null, playerId: null, name: '시스템', text, at: Date.now() });
  }

  private canSee(m: ChatMessage, playerId: string): boolean {
    return m.channel !== 'team' || this.state.players[playerId]?.teamId === m.teamId;
  }

  private pushChat(m: ChatMessage): void {
    this.chat.push(m);
    if (this.chat.length > CHAT_HISTORY) this.chat.shift();
    for (const [sid, pid] of this.sockets) {
      if (this.canSee(m, pid)) this.io.to(sid).emit('chat', m);
    }
  }

  /** 상태 전환 후처리: 시프트 기록 저장, 우승 안내 */
  private afterChange(before: MatchState): void {
    const after = this.state;
    if (before.phase === 'lobby' && after.phase !== 'lobby') this.savedRounds = 0;
    const shift = after.settings.mode === 'shift' ? after.settings.shift : null;
    while (this.savedRounds < after.history.length) {
      const h = after.history[this.savedRounds]!;
      this.savedRounds++;
      if (!shift || !h.record) continue;
      const gameName = getGame(h.gameId)?.meta.name ?? h.gameId;
      if (shift.rehearsal) {
        this.system(`🧪 리허설 기록 (저장 안 함): ${gameName} ${h.record.detail}`);
        continue;
      }
      const err = this.leagues.record(shift.leagueCode, shift.slot, h.gameId, { score: h.record.score, detail: h.record.detail, at: Date.now() });
      this.system(err ? `⚠ ${gameName} 기록 저장 안 됨: ${err}` : `💾 ${gameName} 기록 저장: ${h.record.detail}`);
    }
    if (before.phase !== 'finished' && after.phase === 'finished' && after.winners) {
      const names = after.winners.map((w) => after.teams.find((t) => t.id === w)?.name ?? w).join(', ');
      this.system(`🏆 최종 우승: ${names}!`);
    }
  }

  /** 상태 전송 + 다음 마감 타이머 예약 */
  private commit(): void {
    const now = Date.now();
    const shift = this.state.settings.mode === 'shift' ? this.state.settings.shift : null;
    const league = shift ? this.leagues.info(shift.leagueCode) : null;
    for (const [sid, pid] of this.sockets) {
      this.io.to(sid).emit('state', matchView(this.state, pid, now));
      this.io.to(sid).emit('league', league);
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const dl = nextDeadline(this.state);
    if (dl !== null) this.timer = setTimeout(() => this.onTimer(), Math.max(0, dl - now) + 20);
  }

  private onTimer(): void {
    const before = this.state;
    const { state, changed } = tick(this.state, Date.now());
    if (changed) {
      this.state = state;
      this.afterChange(before);
    }
    this.commit();
  }

  private runBots(): void {
    if (this.state.phase !== 'playing') return;
    const bots = Object.values(this.state.players).filter((p) => p.isBot);
    let changed = false;
    for (const b of bots) {
      const a = botAction(this.state, b.id, randomInt(2 ** 31));
      if (a === null) continue;
      const before = this.state;
      const r = gameAction(this.state, b.id, a, Date.now());
      if (r.ok) {
        this.state = r.state;
        this.afterChange(before);
        changed = true;
      }
    }
    if (changed) this.commit();
  }

  get idle(): boolean {
    return this.humanOnline === 0 && Date.now() - this.lastActive > ROOM_IDLE_MS;
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.botTimer) clearInterval(this.botTimer);
  }
}
