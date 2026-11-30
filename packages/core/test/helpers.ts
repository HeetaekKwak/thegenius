import { createRng } from '../src/rng';
import type { Actor, BaseGameState, GameModule, PlayMode, TeamInfo } from '../src/types';

export function makeTeams(n: number, per = 2): TeamInfo[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `t${i + 1}`,
    name: `T${i + 1}`,
    color: '#fff',
    members: Array.from({ length: per }, (_, j) => `p${i + 1}${j + 1}`),
  }));
}

export const leader = (teamId: string): Actor => ({ playerId: `p${teamId.slice(1)}1`, teamId, isLeader: true });
export const member = (teamId: string): Actor => ({ playerId: `p${teamId.slice(1)}2`, teamId, isLeader: false });

/** 게임 모듈을 엔진 없이 직접 돌리는 테스트 하네스 */
export function harness<S extends BaseGameState, A, V>(
  mod: GameModule<S, A, V>,
  teams: TeamInfo[],
  seed = 42,
  opts: { mode?: PlayMode; practice?: boolean } = {},
) {
  const rng = createRng(seed);
  let now = 1_000_000;
  const state = mod.setup({ teams, now, rng, mode: opts.mode ?? 'live', practice: opts.practice ?? false });
  state.rng = rng.state;
  const h = {
    state,
    get now() {
      return now;
    },
    act(actor: Actor, raw: unknown): string | null {
      const a = mod.parseAction(raw);
      if (a === null) return 'PARSE';
      const err = mod.validate(h.state, a, actor);
      if (err) return err;
      const r = createRng(h.state.rng);
      mod.reduce(h.state, a, actor, { now, rng: r });
      h.state.rng = r.state;
      return null;
    },
    timeout(): void {
      now = h.state.deadline ?? now;
      const r = createRng(h.state.rng);
      mod.onTimeout(h.state, { now, rng: r });
      h.state.rng = r.state;
    },
    view(teamId: string | null, playerId = 'x') {
      return mod.getView(h.state, { playerId, teamId });
    },
  };
  return h;
}
