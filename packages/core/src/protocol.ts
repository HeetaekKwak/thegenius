import { z } from 'zod';

/** 클라이언트 → 서버 메시지 스키마. 서버는 모든 입력을 여기서 검증한다. */
const name = z.string().trim().min(1).max(12);

export const C2S = {
  'room:create': z.object({ name }),
  'room:join': z.object({
    code: z.string().trim().toUpperCase().length(5),
    name: name.optional(),
    token: z.string().max(64).optional(),
  }),
  'room:leave': z.object({}),
  'lobby:setTeam': z.object({ teamId: z.string().max(8), playerId: z.string().max(64).optional() }),
  'lobby:settings': z.object({
    teamCount: z.number().int().min(2).max(6).optional(),
    gameIds: z.array(z.string().max(32)).max(20).optional(),
    points: z.array(z.number().int().min(0).max(100)).max(6).optional(),
    practice: z.boolean().optional(),
    howtoSeconds: z.number().int().min(15).max(600).optional(),
  }),
  'lobby:shiftMode': z.object({
    leagueCode: z.string().trim().toUpperCase().length(6),
    slot: z.enum(['A', 'B', 'C', 'D']),
    rehearsal: z.boolean(),
  }),
  'lobby:officeMode': z.object({}),
  'match:ready': z.object({}),
  'league:create': z.object({
    name: z.string().trim().min(1).max(30),
    sameSeed: z.boolean(),
    gameIds: z.array(z.string().max(32)).min(1).max(20),
    shiftNames: z.array(z.string().max(12)).length(4),
  }),
  'league:watch': z.object({ code: z.string().trim().toUpperCase().length(6) }),
  'league:clear': z.object({
    code: z.string().trim().toUpperCase().length(6),
    adminKey: z.string().min(1).max(64),
    slot: z.enum(['A', 'B', 'C', 'D']),
  }),
  'lobby:renameTeam': z.object({ teamId: z.string().max(8), name: z.string().trim().min(1).max(10) }),
  'lobby:addBot': z.object({ teamId: z.string().max(8).optional() }),
  'lobby:kick': z.object({ playerId: z.string().max(64) }),
  'match:start': z.object({}),
  'match:skip': z.object({}),
  'game:action': z.object({ action: z.unknown() }),
  'game:propose': z.object({ action: z.unknown(), label: z.string().max(40) }),
  'chat:send': z.object({ channel: z.enum(['team', 'global']), text: z.string().trim().min(1).max(200) }),
} as const;

export type C2SEvent = keyof typeof C2S;
export type C2SPayload<E extends C2SEvent> = z.infer<(typeof C2S)[E]>;

export interface Ack {
  ok: boolean;
  error?: string;
  code?: string;
  playerId?: string;
  token?: string;
  adminKey?: string;
  data?: unknown;
}

/** 순위표 화면/시프트 방에 전달되는 리그 정보 */
export interface LeagueInfo {
  league: import('./league').League;
  standings: import('./league').LeagueStandings;
}

export interface ChatMessage {
  id: string;
  channel: 'team' | 'global' | 'system';
  teamId: string | null;
  playerId: string | null;
  name: string;
  text: string;
  at: number;
}
