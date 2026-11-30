import { useEffect, useRef, type ReactNode } from 'react';
import type { MatchView } from '@mindlock/core';
import { Asset, type AssetId } from '../assets';

export interface GameViewProps<V> {
  view: V;
  match: MatchView;
  act: (action: unknown) => void;
  /** 팀장이면 즉시 실행, 팀원이면 팀장에게 제안 */
  decide: (action: unknown, label: string) => void;
}

const SIZES = {
  xs: 'w-7 h-10 text-sm',
  sm: 'w-11 h-16 text-xl',
  md: 'w-16 h-24 text-3xl',
  lg: 'w-24 h-36 text-5xl',
  xl: 'w-32 h-48 text-6xl',
} as const;
export type CardSize = keyof typeof SIZES;

/**
 * 이미지 위에 숫자를 겹쳐 그리는 카드/타일.
 * 이미지(GPT 생성)가 없으면 fallbackClass 스타일의 박스로 그린다.
 */
export function NumberCard({
  assetId,
  fallbackClass,
  value,
  textClass,
  size = 'md',
  onClick,
  disabled,
  ring,
  dim,
  children,
}: {
  assetId: AssetId;
  fallbackClass: string;
  value?: ReactNode;
  textClass?: string;
  size?: CardSize;
  onClick?: () => void;
  disabled?: boolean;
  ring?: string;
  dim?: boolean;
  children?: ReactNode;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      className={`relative shrink-0 select-none ${SIZES[size]} ${onClick && !disabled ? 'cursor-pointer transition hover:-translate-y-1' : ''} ${disabled ? 'cursor-not-allowed' : ''} ${dim ? 'opacity-35' : ''}`}
      style={ring ? { filter: `drop-shadow(0 0 6px ${ring})` } : undefined}
    >
      <Asset
        id={assetId}
        className="absolute inset-0 h-full w-full object-contain"
        fallback={<div className={`absolute inset-0 rounded-lg ${fallbackClass}`} />}
      />
      {value !== undefined && (
        <span className={`absolute inset-0 flex items-center justify-center font-black ${textClass ?? ''}`}>{value}</span>
      )}
      {children}
    </Tag>
  );
}

export function PhaseBanner({ children, tone = 'violet' }: { children: ReactNode; tone?: 'violet' | 'amber' | 'cyan' | 'rose' }) {
  const tones = {
    violet: 'border-champagne-500/50 bg-champagne-950/60 text-champagne-50',
    amber: 'border-amber-500/50 bg-amber-950/40 text-amber-100',
    cyan: 'border-cyan-500/50 bg-cyan-950/40 text-cyan-100',
    rose: 'border-rose-500/50 bg-rose-950/40 text-rose-100',
  };
  return <div className={`pop rounded-xl border px-4 py-2 text-center font-bold ${tones[tone]}`}>{children}</div>;
}

/** 키 이벤트에서 숫자(0~9) 추출. IME(한글 입력) 상태와 무관하게 e.code 사용 */
export function digitOf(e: KeyboardEvent): number | null {
  const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
  return m ? Number(m[1]) : null;
}

/**
 * 게임 단축키 (game-ui-ux: 마우스 없이 키보드만으로 모든 조작 가능)
 * 채팅 입력 중이거나 Ctrl/Alt/Meta 조합이면 무시. handler가 true를 반환하면 기본 동작 취소.
 */
export function useHotkeys(handler: (e: KeyboardEvent) => boolean | void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (ref.current(e)) e.preventDefault();
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);
}

/** 단축키 안내 한 줄 */
export function KeyHint({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400">
      <span>⌨️ 키보드:</span>
      {items.map(([k, label]) => (
        <span key={k}>
          <span className="kbd">{k}</span> {label}
        </span>
      ))}
    </div>
  );
}
