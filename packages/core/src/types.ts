import type { Rng } from './rng';

export type TeamId = string;
export type PlayerId = string;

/** 매치 시작 시 고정되는 팀 정보 */
export interface TeamInfo {
  id: TeamId;
  name: string;
  color: string;
  members: PlayerId[];
}

/** 게임 행동을 하는 주체 */
export interface Actor {
  playerId: PlayerId;
  teamId: TeamId;
  isLeader: boolean;
}

/** 화면을 보는 주체 (teamId가 null이면 관전자) */
export interface Viewer {
  playerId: PlayerId;
  teamId: TeamId | null;
}

export type DecisionMode = 'LEADER' | 'VOTE' | 'INDIVIDUAL';

/** 초등학생 눈높이 설명 카드 한 장 */
export interface HowToStep {
  emoji: string;
  title: string;
  text: string;
}

export interface GameMeta {
  id: string;
  name: string;
  tagline: string;
  decisionMode: DecisionMode;
  minTeams: number;
  maxTeams: number;
  estMinutes: number;
  /** 자세한 규칙 (어른용) */
  rules: string[];
  /** 한 줄 요약 (초등학생 눈높이) */
  oneLine: string;
  /** 단계별 설명 카드 (초등학생 눈높이) */
  howTo: HowToStep[];
  /** 시프트 기록전에서 달라지는 점 */
  recordHowTo: string[];
}

export interface GameCtx {
  now: number;
  rng: Rng;
}

/** live = 오피스 동시 대항전, record = 시프트 기록전(하우스 봇 상대/혼자) */
export type PlayMode = 'live' | 'record';

export interface SetupCtx extends GameCtx {
  teams: TeamInfo[];
  mode: PlayMode;
  /** 모의게임(짧은 버전) 여부 */
  practice: boolean;
}

/** 기록전에서 함께 플레이하는 컴퓨터 팀 */
export interface HouseTeam {
  id: TeamId;
  name: string;
  color: string;
}

export interface RecordScore {
  score: number;
  detail: string;
}

/** 모든 게임 상태가 공통으로 갖는 필드 */
export interface BaseGameState {
  phase: string;
  /** 현재 페이즈의 마감 시각(ms). null이면 시간 제한 없음 */
  deadline: number | null;
  /** 엔진이 관리하는 RNG 상태 */
  rng: number;
}

/**
 * 게임 모듈 인터페이스. reduce/onTimeout은 엔진이 넘겨준 복사본(draft)을 직접 수정한다.
 * (메서드 문법으로 선언해 레지스트리에서 AnyGameModule로 다룰 수 있게 한다)
 */
export interface GameModule<S extends BaseGameState, A, V> {
  meta: GameMeta;
  parseAction(raw: unknown): A | null;
  setup(ctx: SetupCtx): S;
  validate(state: S, action: A, actor: Actor): string | null;
  reduce(draft: S, action: A, actor: Actor, ctx: GameCtx): void;
  onTimeout(draft: S, ctx: GameCtx): void;
  getView(state: S, viewer: Viewer): V;
  isFinished(state: S): boolean;
  /** 순위 그룹 배열. 같은 그룹 = 동순위. 예: [[a],[b,c],[d]] */
  getRanking(state: S): TeamId[][];
  /** 제안(proposal)을 무효화하는 단위. 라운드/턴이 바뀌면 값이 바뀌어야 한다 */
  stepKey(state: S): string;
  globalChatOpen(state: S): boolean;
  /** 봇 행동. 봇은 자기 팀의 view만 보고 판단한다 (치팅 방지) */
  bot(view: V, actor: Actor, rng: Rng): A | null;
  /** 시프트 기록전 기록 (높을수록 좋음) */
  recordScore(state: S, teamId: TeamId): RecordScore;
  /** 기록전 하우스 봇 팀 목록 (오피스 모드에서는 빈 배열) */
  houseTeams(state: S): HouseTeam[];
}

export type AnyGameModule = GameModule<BaseGameState, unknown, unknown>;
