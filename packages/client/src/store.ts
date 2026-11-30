import { create } from 'zustand';
import type { ChatMessage, LeagueInfo, MatchView } from '@mindlock/core';

interface Store {
  view: MatchView | null;
  chat: ChatMessage[];
  /** 서버 시각 - 클라이언트 시각 (타이머 보정) */
  offset: number;
  toast: string | null;
  connected: boolean;
  /** 시프트 방의 리그 정보 */
  league: LeagueInfo | null;
  /** 방 밖 화면: 리그 메뉴 */
  screen: 'home' | 'leagues';
  /** 색약 보조: 색 정보를 글자로도 표시 */
  colorLabels: boolean;
  toggleColorLabels: () => void;
  /** 효과음 / BGM (기본: 효과음 켬, BGM 끔) */
  sfxOn: boolean;
  bgmOn: boolean;
  toggleSfx: () => void;
  toggleBgm: () => void;
  /** 게임 채팅 패널 펼침 */
  chatOpen: boolean;
  toggleChat: () => void;
  /** 게임 중 우리 팀에 일어난 좋은/나쁜 일 (마스코트 반응, 효과음) */
  pulse: { kind: 'good' | 'bad'; at: number } | null;
  pushPulse: (kind: 'good' | 'bad') => void;
  setLeague: (l: LeagueInfo | null) => void;
  setScreen: (s: 'home' | 'leagues') => void;
  setView: (v: MatchView | null) => void;
  addChat: (m: ChatMessage) => void;
  setChat: (m: ChatMessage[]) => void;
  setToast: (t: string | null) => void;
  setConnected: (c: boolean) => void;
}

function loadFlag(key: string, def: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? def : v === '1';
  } catch {
    return def;
  }
}
function saveFlag(key: string, v: boolean): void {
  try {
    localStorage.setItem(key, v ? '1' : '0');
  } catch {
    /* 무시 */
  }
}

export const useStore = create<Store>((set) => ({
  view: null,
  chat: [],
  offset: 0,
  toast: null,
  connected: false,
  league: null,
  screen: new URLSearchParams(location.search).has('league') ? 'leagues' : 'home',
  colorLabels: (() => {
    try {
      return localStorage.getItem('mindlock.colorLabels') === '1';
    } catch {
      return false;
    }
  })(),
  toggleColorLabels: () =>
    set((st) => {
      try {
        localStorage.setItem('mindlock.colorLabels', st.colorLabels ? '0' : '1');
      } catch {
        /* 무시 */
      }
      return { colorLabels: !st.colorLabels };
    }),
  sfxOn: loadFlag('beolon.sfx', true),
  bgmOn: loadFlag('beolon.bgm', false),
  chatOpen: loadFlag('beolon.chat', true),
  toggleSfx: () => set((st) => (saveFlag('beolon.sfx', !st.sfxOn), { sfxOn: !st.sfxOn })),
  toggleBgm: () => set((st) => (saveFlag('beolon.bgm', !st.bgmOn), { bgmOn: !st.bgmOn })),
  toggleChat: () => set((st) => (saveFlag('beolon.chat', !st.chatOpen), { chatOpen: !st.chatOpen })),
  pulse: null,
  pushPulse: (kind) => set({ pulse: { kind, at: Date.now() } }),
  setLeague: (league) => set({ league }),
  setScreen: (screen) => set({ screen }),
  setView: (v) => set(v ? { view: v, offset: v.serverNow - Date.now() } : { view: null, chat: [] }),
  addChat: (m) => set((s) => ({ chat: [...s.chat.slice(-199), m] })),
  setChat: (chat) => set({ chat }),
  setToast: (toast) => set({ toast }),
  setConnected: (connected) => set({ connected }),
}));

/** 매치 화면 안에서만 사용 (view가 반드시 있음) */
export function useMatch(): MatchView {
  const v = useStore((s) => s.view);
  if (!v) throw new Error('no match view');
  return v;
}
