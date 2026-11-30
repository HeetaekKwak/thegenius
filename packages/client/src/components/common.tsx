import { useEffect, useState, type ReactNode } from 'react';
import type { MatchView } from '@mindlock/core';
import { Asset, teamEmblemId, type AssetId } from '../assets';
import { useStore } from '../store';
import { sfx } from '../sound';

export type TeamView = MatchView['teams'][number];

/** 팀 찾기: 실제 팀 + 기록전 하우스 봇 팀(slot = -1) */
export function teamOf(m: MatchView, id: string | null | undefined): TeamView | undefined {
  const t = m.teams.find((x) => x.id === id);
  if (t) return t;
  const h = m.game?.houseTeams.find((x) => x.id === id);
  return h ? { ...h, slot: -1, leaderId: null, score: 0, members: [] } : undefined;
}

export function nameOf(m: MatchView, pid: string | null | undefined): string {
  return m.players.find((p) => p.id === pid)?.name ?? '?';
}

export function TeamEmblem({ team, size = 32 }: { team: TeamView; size?: number }) {
  if (team.slot < 0)
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-slate-700" style={{ width: size, height: size }}>
        <Icon id="ui.bot" emoji="🤖" size={size * 0.75} />
      </span>
    );
  return (
    <Asset
      id={teamEmblemId(team.slot)}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
      fallback={
        <div
          className="flex shrink-0 items-center justify-center rounded-full font-black text-white"
          style={{ width: size, height: size, background: team.color, fontSize: size * 0.45, boxShadow: `0 0 12px ${team.color}88` }}
        >
          {team.name.slice(0, 1)}
        </div>
      }
    />
  );
}

export function TeamTag({ team, size = 20 }: { team: TeamView | undefined; size?: number }) {
  if (!team) return null;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: team.color }}>
      <TeamEmblem team={team} size={size} />
      {team.name}
    </span>
  );
}

/** 작은 아이콘: 이미지가 없으면 이모지로 대체 */
export function Icon({ id, emoji, size = 20, className = '' }: { id: AssetId; emoji: string; size?: number; className?: string }) {
  return (
    <Asset
      id={id}
      className={`inline-block object-contain ${className}`}
      style={{ width: size, height: size }}
      fallback={
        <span className={`inline-block text-center leading-none ${className}`} style={{ width: size, fontSize: size * 0.85 }}>
          {emoji}
        </span>
      }
    />
  );
}

export function Timer({ deadline, big = false }: { deadline: number | null; big?: boolean }) {
  const offset = useStore((s) => s.offset);
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 250);
    return () => clearInterval(t);
  }, []);
  if (deadline === null) return null;
  const left = Math.max(0, deadline - (Date.now() + offset));
  const sec = Math.ceil(left / 1000);
  const urgent = sec <= 5;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono font-bold tabular-nums ${big ? 'text-2xl' : 'text-base'} ${urgent ? 'bg-rose-600/30 text-rose-300' : 'bg-slate-800 text-cyan-300'}`}
    >
      ⏱ {sec}s
    </span>
  );
}

export function Toast() {
  const toast = useStore((s) => s.toast);
  const setToast = useStore((s) => s.setToast);
  useEffect(() => {
    if (!toast) return;
    sfx('pop');
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast, setToast]);
  if (!toast) return null;
  return (
    <div className="pop font-game fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border-2 border-champagne-400 bg-[#1c1824]/95 px-5 py-3 text-lg text-champagne-50 shadow-[0_6px_0_rgba(0,0,0,0.4)]" role="status">
      {toast}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h3 className="text-sm font-bold tracking-wide text-slate-400">{children}</h3>
      {right}
    </div>
  );
}

/** 트로피 이미지 (없으면 이모지) */
export function Trophy({ className = '', fallbackSize = 64 }: { className?: string; fallbackSize?: number }) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`}>
      <Asset
        id="ui.trophy"
        className="h-full w-full object-contain"
        fallback={
          <span className="flex h-full w-full items-center justify-center" style={{ fontSize: fallbackSize }}>
            🏆
          </span>
        }
      />
    </span>
  );
}

export const BRAND = { name: 'BEOL:ON', slogan: 'ONE TEAM. GAME ON.' } as const;

export function Logo({ className = 'h-16' }: { className?: string }) {
  return (
    <Asset
      id="brand.logo"
      alt={BRAND.name}
      className={`${className} w-auto object-contain`}
      fallback={
        <div className={`${className} flex items-center font-black tracking-[0.12em] glow-text`}>
          <span className="bg-gradient-to-b from-champagne-100 to-champagne-500 bg-clip-text text-transparent" style={{ fontSize: '2.2em' }}>
            {BRAND.name}
          </span>
        </div>
      }
    />
  );
}

/** 게임 커버. 커버 그림은 가운데에 모여 있으므로 확대해 가운데 띠를 보여 주고, 가장자리는 배경으로 녹인다 */
export function Cover({ gameId, className, zoom = 2.2 }: { gameId: string; className: string; zoom?: number }) {
  const fade = 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 60%, transparent 100%)';
  return (
    <div className={`${className} relative overflow-hidden bg-[#15121b]`}>
      <Asset
        id={`cover.${gameId}` as AssetId}
        className="absolute left-1/2 top-1/2 h-auto max-w-none -translate-x-1/2 -translate-y-1/2"
        style={{ height: `${zoom * 100}%`, width: 'auto', maskImage: fade, WebkitMaskImage: fade }}
        fallback={<div className="absolute inset-0 bg-gradient-to-br from-champagne-900 via-slate-900 to-cyan-900" />}
      />
    </div>
  );
}

export const DECISION_LABEL: Record<string, string> = {
  LEADER: '👑 팀장 결정 · 팀원은 제안',
  VOTE: '🗳 팀원 전원 투표 (중앙값)',
  INDIVIDUAL: '⚡ 개인 플레이 · 팀 합산',
};
