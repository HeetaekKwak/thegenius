import type { AnyGameModule, GameMeta } from '../types';
import { shadowBid } from './shadow-bid';
import { debtAuction } from './debt-auction';
import { triadHunt } from './triad-hunt';
import { trustFund } from './trust-fund';
import { blindCard } from './blind-card';
import { spotDiff } from './spot-diff';

/** 새 게임은 여기에 등록한다. 배열 순서 = 기본 진행 순서 */
export const GAME_LIST: AnyGameModule[] = [
  shadowBid as unknown as AnyGameModule,
  debtAuction as unknown as AnyGameModule,
  triadHunt as unknown as AnyGameModule,
  trustFund as unknown as AnyGameModule,
  blindCard as unknown as AnyGameModule,
  spotDiff as unknown as AnyGameModule,
];

export function getGame(id: string): AnyGameModule | undefined {
  return GAME_LIST.find((g) => g.meta.id === id);
}

export const GAME_METAS: GameMeta[] = GAME_LIST.map((g) => g.meta);

export * from './shadow-bid';
export * from './debt-auction';
export * from './triad-hunt';
export * from './trust-fund';
export * from './blind-card';
export * from './spot-diff';
