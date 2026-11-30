import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomInt } from 'node:crypto';
import type { Server } from 'socket.io';
import {
  clearShift,
  createLeague,
  leagueStandings,
  recordResult,
  type League,
  type LeagueInfo,
  type ShiftRecord,
} from '@mindlock/core';

const here = dirname(fileURLToPath(import.meta.url));
const FILE = process.env.LEAGUE_FILE ?? resolve(here, '../data/leagues.json');
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface Stored {
  league: League;
  adminKey: string;
}

/** 시프트 기록전 리그 저장소 (JSON 파일 영구 저장) */
export class LeagueStore {
  private data = new Map<string, Stored>();

  constructor(private io: Server) {
    try {
      if (existsSync(FILE)) {
        const raw = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Stored>;
        for (const [k, v] of Object.entries(raw)) this.data.set(k, v);
      }
    } catch (e) {
      console.error('[leagues] 파일을 읽지 못했습니다:', e);
    }
  }

  private save(): void {
    mkdirSync(dirname(FILE), { recursive: true });
    const tmp = `${FILE}.tmp`;
    writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.data), null, 2));
    renameSync(tmp, FILE);
  }

  private newCode(): string {
    for (;;) {
      const c = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
      if (!this.data.has(c)) return c;
    }
  }

  create(opts: { name: string; sameSeed: boolean; gameIds: string[]; shiftNames: string[] }): { code: string; adminKey: string } | string {
    const code = this.newCode();
    const league = createLeague({ ...opts, code, seed: randomInt(2 ** 31), now: Date.now() });
    if (typeof league === 'string') return league;
    const adminKey = randomBytes(9).toString('base64url');
    this.data.set(code, { league, adminKey });
    this.save();
    return { code, adminKey };
  }

  get(code: string): League | null {
    return this.data.get(code)?.league ?? null;
  }

  info(code: string): LeagueInfo | null {
    const l = this.get(code);
    return l ? { league: l, standings: leagueStandings(l) } : null;
  }

  record(code: string, slot: string, gameId: string, rec: ShiftRecord): string | null {
    const st = this.data.get(code);
    if (!st) return '리그가 없습니다.';
    const r = recordResult(st.league, slot, gameId, rec);
    if (!r.ok) return r.error;
    st.league = r.league;
    this.save();
    this.broadcast(code);
    return null;
  }

  clear(code: string, adminKey: string, slot: string): string | null {
    const st = this.data.get(code);
    if (!st) return '리그가 없습니다.';
    if (st.adminKey !== adminKey) return '운영자 키가 올바르지 않습니다.';
    st.league = clearShift(st.league, slot);
    this.save();
    this.broadcast(code);
    return null;
  }

  broadcast(code: string): void {
    const info = this.info(code);
    if (info) this.io.to(`league:${code}`).emit('league', info);
  }
}
