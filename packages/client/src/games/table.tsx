import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Asset } from '../assets';
import { Icon } from '../components/common';

/**
 * 테이블형 게임 연출 공용 부품
 * - 팀 좌석을 타원으로 배치 (우리 팀은 항상 아래 가운데)
 * - Flyer: 좌석 ↔ 테이블 사이를 날아가는 카드/칩
 * - FlipCard: 공개 때 뒤집히는 카드
 * 좌표는 모두 테이블 상자 기준 %라서 화면 크기가 바뀌어도 그대로 맞는다.
 */
export interface Pt {
  x: number;
  y: number;
}

/** i번째 좌석의 위치. 우리 팀(myIndex)이 아래 가운데(90°) */
export function seatGeometry(i: number, n: number, myIndex: number) {
  const step = 360 / Math.max(n, 1);
  const deg = 90 + (i - Math.max(myIndex, 0)) * step;
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return {
    seat: { x: 50 + 41 * cos, y: 50 + 39 * sin } as Pt,
    slot: { x: 50 + 22 * cos, y: 50 + 19 * sin } as Pt,
  };
}

export const CENTER: Pt = { x: 50, y: 50 };

export interface SeatSpec {
  id: string;
  /** 좌석 명패 안 내용 (엠블럼, 이름, 점수 등) */
  plate: ReactNode;
  /** 좌석과 테이블 가운데 사이(카드 놓는 자리)에 그릴 것 */
  slot?: ReactNode;
  /** 지금 차례/우리 팀 강조 */
  glow?: 'turn' | 'mine' | 'win' | null;
}

export function GameTable({
  seats,
  myId,
  center,
  overlay,
  className = '',
  label,
  maxWidth = '860px',
}: {
  seats: SeatSpec[];
  myId: string | null;
  center?: ReactNode;
  /** 날아가는 카드/칩 등 (좌표는 seatGeometry 기준) */
  overlay?: ReactNode;
  className?: string;
  label?: ReactNode;
  /** 테이블 최대 폭 (CSS 값). 화면 높이에 맞추려면 calc/min 사용 */
  maxWidth?: string;
}) {
  const myIndex = seats.findIndex((s) => s.id === myId);
  return (
    <div className={`game-table relative mx-auto aspect-[16/10] w-full ${className}`} style={{ maxWidth }}>
      {/* 테이블 상판 */}
      <div className="absolute inset-[13%_15%]">
        <Asset
          id="table.felt"
          className="h-full w-full object-fill"
          fallback={<div className="table-felt h-full w-full rounded-[50%]" />}
        />
      </div>
      {label && <div className="absolute left-1/2 top-[15%] -translate-x-1/2 text-xs text-champagne-200/80">{label}</div>}
      {center && <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-center">{center}</div>}
      {seats.map((s, i) => {
        const g = seatGeometry(i, seats.length, myIndex);
        return (
          <div key={s.id}>
            {s.slot && (
              <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${g.slot.x}%`, top: `${g.slot.y}%` }}>
                {s.slot}
              </div>
            )}
            <div className={`seat-plate absolute -translate-x-1/2 -translate-y-1/2 ${s.glow ? `seat-${s.glow}` : ''}`} style={{ left: `${g.seat.x}%`, top: `${g.seat.y}%` }}>
              {s.plate}
            </div>
          </div>
        );
      })}
      {overlay}
    </div>
  );
}

/** 좌석 id → 좌표 계산기 (Flyer 출발/도착점용) */
export function useSeatPoints(ids: string[], myId: string | null) {
  const myIndex = ids.indexOf(myId ?? '');
  return (id: string) => {
    const i = ids.indexOf(id);
    return seatGeometry(i < 0 ? 0 : i, ids.length, myIndex);
  };
}

/** from → to 로 날아가서 to 에 머무는 요소. key를 바꾸면 다시 날아간다 */
export function Flyer({ from, to, children, delay = 0, dur = 0.65, stay = true }: { from: Pt; to: Pt; children: ReactNode; delay?: number; dur?: number; stay?: boolean }) {
  const style = {
    '--fx': `${from.x}%`,
    '--fy': `${from.y}%`,
    '--tx': `${to.x}%`,
    '--ty': `${to.y}%`,
    left: `${to.x}%`,
    top: `${to.y}%`,
    animationDelay: `${delay}s`,
    animationDuration: `${dur}s`,
  } as CSSProperties;
  return (
    <div className={`flyer pointer-events-none absolute ${stay ? '' : 'flyer-vanish'}`} style={style} aria-hidden>
      {children}
    </div>
  );
}

/** 공개 때 뒤집히는 카드: flipped가 true가 되면 delay 후 뒤집힘 */
export function FlipCard({ flipped, back, front, delay = 0, w, h }: { flipped: boolean; back: ReactNode; front: ReactNode; delay?: number; w: number; h: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!flipped) {
      setOn(false);
      return;
    }
    const t = setTimeout(() => setOn(true), 80 + delay * 1000);
    return () => clearTimeout(t);
  }, [flipped, delay]);
  return (
    <div className={`flip3d ${on ? 'on' : ''}`} style={{ width: w, height: h }}>
      <div className="flip3d-inner">
        <div className="face">{back}</div>
        <div className="face face-front">{front}</div>
      </div>
    </div>
  );
}

/** 칩 더미 (테이블 가운데 팟) */
export function ChipPile({ amount, size = 64 }: { amount: number; size?: number }) {
  return (
    <div className="flex flex-col items-center">
      <Asset
        id="table.chip-pile"
        className="object-contain"
        style={{ width: size, height: size }}
        fallback={
          <div className="relative" style={{ width: size, height: size * 0.8 }}>
            {Array.from({ length: Math.min(5, Math.max(1, Math.ceil(amount / 3))) }, (_, i) => (
              <span key={i} className="absolute left-1/2 -translate-x-1/2" style={{ bottom: i * (size * 0.1) }}>
                <Icon id="ui.chip" emoji="🪙" size={size * 0.55} />
              </span>
            ))}
          </div>
        }
      />
    </div>
  );
}

/** 좌석 위로 떠오르는 "+1승", "+5칩" 같은 글자 */
export function FloatText({ at, children, tone = 'gold', delay = 0 }: { at: Pt; children: ReactNode; tone?: 'gold' | 'red' | 'green'; delay?: number }) {
  const color = tone === 'red' ? 'text-rose-300' : tone === 'green' ? 'text-emerald-300' : 'text-champagne-100';
  return (
    <div className={`float-label font-game pointer-events-none absolute text-xl whitespace-nowrap ${color}`} style={{ left: `${at.x}%`, top: `${at.y - 8}%`, animationDelay: `${delay}s` }} aria-hidden>
      {children}
    </div>
  );
}
