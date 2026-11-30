import { io } from 'socket.io-client';
import type { Ack, C2SEvent, C2SPayload, ChatMessage, LeagueInfo, MatchView } from '@mindlock/core';
import { useStore } from './store';

export const socket = io({ autoConnect: true, transports: ['websocket', 'polling'] });

interface Session {
  code: string;
  token: string;
  playerId: string;
}

// 탭마다 다른 플레이어로 테스트할 수 있도록 sessionStorage 사용 (새로고침해도 유지)
const KEY = 'mindlock.session';
export function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장 불가 환경 무시 */
  }
}
export function clearSession(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* 무시 */
  }
}

export function emit<E extends C2SEvent>(event: E, payload: C2SPayload<E>): Promise<Ack> {
  return new Promise((resolve) => {
    socket.timeout(6000).emit(event, payload, (err: Error | null, ack: Ack) => {
      resolve(err ? { ok: false, error: '서버 응답이 없습니다.' } : ack);
    });
  });
}

/** 요청을 보내고 실패하면 토스트로 에러 표시 */
export async function send<E extends C2SEvent>(event: E, payload: C2SPayload<E>): Promise<Ack> {
  const ack = await emit(event, payload);
  if (!ack.ok && ack.error) useStore.getState().setToast(ack.error);
  return ack;
}

socket.on('connect', async () => {
  useStore.getState().setConnected(true);
  const s = loadSession();
  if (s) {
    const ack = await emit('room:join', { code: s.code, token: s.token });
    if (!ack.ok) {
      clearSession();
      useStore.getState().setView(null);
    }
  }
});
socket.on('disconnect', () => useStore.getState().setConnected(false));
socket.on('state', (v: MatchView) => useStore.getState().setView(v));
socket.on('league', (l: LeagueInfo | null) => useStore.getState().setLeague(l));
socket.on('chat', (m: ChatMessage) => useStore.getState().addChat(m));
socket.on('chat:history', (m: ChatMessage[]) => useStore.getState().setChat(m));
