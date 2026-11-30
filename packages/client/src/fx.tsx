import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { MatchView } from '@mindlock/core';
import { Asset, type AssetId } from './assets';
import { needsAction, outcomeOf } from './games/outcome';
import { sfx } from './sound';
import { useStore } from './store';

/* =========================================================
 * 베프핑 마스코트
 * 이미지(mascot/*)가 없으면 이모지 수달 + 표정 배지로 대체한다.
 * ========================================================= */
export type Mood = 'idle' | 'guide' | 'think' | 'turn' | 'cheer' | 'sad' | 'surprise' | 'ready' | 'celebrate' | 'wait';

const MOOD_BADGE: Record<Mood, string> = {
  idle: '👋',
  guide: '☝️',
  think: '🤔',
  turn: '👉',
  cheer: '🎉',
  sad: '💧',
  surprise: '❗',
  ready: '🔥',
  celebrate: '🏆',
  wait: '☕',
};

export const MOOD_LINES: Record<Mood, string[]> = {
  idle: ['어서 와요! 오늘은 우리 모두 한 팀!', '닉네임을 정하고 방에 들어가요!', '같이 머리를 맞대 봐요!'],
  guide: ['제가 설명해 줄게요!'],
  think: ['다른 팀은 뭘 낼까요…?', '팀 채팅으로 작전 회의!', '음… 신중하게!'],
  turn: ['지금 우리 차례예요!', '팀장님, 결정해 주세요!', '빨리 골라 봐요!'],
  cheer: ['좋아요! 바로 그거예요!', '우리 팀 최고!', '나이스!'],
  sad: ['괜찮아요, 다음에 만회해요!', '아깝다…!', '아직 끝나지 않았어요!'],
  surprise: ['시간이 얼마 안 남았어요!', '서둘러요!'],
  ready: ['이제 진짜 게임이에요! 준비됐죠?', '연습 끝! 실전이에요!'],
  celebrate: ['우승이에요! 최고의 팀!', '축하해요! 다 같이 해냈어요!'],
  wait: ['다른 사람들을 기다리는 중…', '팀을 고르고 잠깐만 기다려요!'],
};

/** 같은 표정이 유지되는 동안에는 같은 대사 */
export function useMoodLine(mood: Mood): string {
  return useMemo(() => {
    const lines = MOOD_LINES[mood];
    return lines[Math.floor(Math.random() * lines.length)]!;
  }, [mood]);
}

export function Mascot({ mood, size = 120, className = '' }: { mood: Mood; size?: number; className?: string }) {
  return (
    <div className={`mascot mascot-${mood} relative shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden>
      <Asset
        id={`mascot.${mood}` as AssetId}
        className="h-full w-full object-contain"
        fallback={
          <div className="relative flex h-full w-full items-center justify-center rounded-full border-2 border-champagne-500/70 bg-gradient-to-b from-[#7a5233] to-[#3b2614] shadow-[inset_0_-6px_0_rgba(0,0,0,0.25)]">
            <span style={{ fontSize: size * 0.55 }}>🦦</span>
            <span className="absolute -right-1 -top-1 rounded-full bg-slate-900/90 px-1" style={{ fontSize: size * 0.22 }}>
              {MOOD_BADGE[mood]}
            </span>
          </div>
        }
      />
    </div>
  );
}

/** 말풍선 (꼬리 방향: left = 마스코트가 왼쪽에 있음) */
export function Bubble({ children, tail = 'left', className = '' }: { children: ReactNode; tail?: 'left' | 'bottom'; className?: string }) {
  return (
    <div className={`bubble bubble-${tail} font-game ${className}`} role="status">
      {children}
    </div>
  );
}

/** 마스코트 + 말풍선 묶음 */
export function MascotTalk({ mood, text, size = 110, className = '' }: { mood: Mood; text?: ReactNode; size?: number; className?: string }) {
  const line = useMoodLine(mood);
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <Mascot mood={mood} size={size} />
      <Bubble className="flex-1">{text ?? line}</Bubble>
    </div>
  );
}

/** 게임 진행 중 마스코트 표정: 방금 일어난 일 > 시간 임박 > 우리 차례 > 기다림 */
export function usePlayingMood(m: MatchView): Mood {
  const pulse = useStore((s) => s.pulse);
  const offset = useStore((s) => s.offset);
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 500);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();
  if (pulse && now - pulse.at < 2600) return pulse.kind === 'good' ? 'cheer' : 'sad';
  if (m.deadline !== null && m.deadline - (now + offset) <= 5000 && m.deadline - (now + offset) > 0) return 'surprise';
  if (m.game && needsAction(m.game.id, m.game.view, m.me.teamId)) return 'turn';
  return 'think';
}

/* =========================================================
 * 연출
 * ========================================================= */

/** 숫자가 부드럽게 올라가는 애니메이션 */
export function useCountUp(value: number, ms = 700): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** 점수: 올라갈 때 숫자가 굴러가고 +N이 떠오름 */
export function ScoreNumber({ value, className = '' }: { value: number; className?: string }) {
  const shown = useCountUp(value);
  const prev = useRef(value);
  const [delta, setDelta] = useState<{ n: number; id: number } | null>(null);
  useEffect(() => {
    const d = value - prev.current;
    prev.current = value;
    if (d > 0) {
      setDelta({ n: d, id: Date.now() });
      const t = setTimeout(() => setDelta(null), 1300);
      return () => clearTimeout(t);
    }
  }, [value]);
  return (
    <span className={`relative inline-block font-game tabular-nums ${className}`}>
      {shown}
      {delta && (
        <span key={delta.id} className="float-up pointer-events-none absolute -top-3 left-full ml-1 text-sm text-emerald-300">
          +{delta.n}
        </span>
      )}
    </span>
  );
}

/** 축하 색종이 (CSS만 사용, 동작 줄이기 설정이면 표시 안 함) */
export function Confetti({ count = 60 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 2.2 + Math.random() * 1.6,
        color: ['#d9ad62', '#fff0b9', '#f43f5e', '#22d3ee', '#a855f7', '#22c55e'][i % 6],
        rot: Math.random() * 360,
        w: 6 + Math.random() * 6,
      })),
    [count],
  );
  return (
    <div className="confetti pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{ left: `${p.left}%`, background: p.color, width: p.w, height: p.w * 0.45, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)` }}
        />
      ))}
    </div>
  );
}

/** 우승/1위 뒤에서 도는 빛줄기 */
export function Rays({ size = 320, className = '' }: { size?: number; className?: string }) {
  return (
    <div className={`rays pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${className}`} style={{ width: size, height: size }} aria-hidden>
      <Asset
        id="fx.rays"
        className="h-full w-full object-contain"
        fallback={<div className="h-full w-full rounded-full" style={{ background: 'repeating-conic-gradient(rgba(255,240,185,0.22) 0 10deg, transparent 10deg 30deg)', maskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, #000 20%, transparent 70%)' }} />}
      />
    </div>
  );
}

/** 남은 시간(ms). 서버 시각 보정 포함 */
function useLeft(deadline: number | null): number | null {
  const offset = useStore((s) => s.offset);
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 100);
    return () => clearInterval(t);
  }, []);
  return deadline === null ? null : deadline - (Date.now() + offset);
}

/**
 * 3·2·1 카운트다운: 설명/연습끝 화면의 마지막 3초에 화면 가운데 표시.
 * 클릭은 막지 않는다(pointer-events: none). 게임 시간은 빼앗지 않는다.
 */
export function Countdown({ m }: { m: MatchView }) {
  const active = m.phase === 'howto' || m.phase === 'practiceDone';
  const left = useLeft(active ? m.deadline : null);
  const n = left !== null && left > 0 && left <= 3000 ? Math.ceil(left / 1000) : null;
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (n !== null && n !== last.current) sfx('count');
    last.current = n;
  }, [n]);
  if (n === null) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/30" aria-live="assertive">
      <span key={n} className="countdown font-game">
        {n}
      </span>
    </div>
  );
}

/** 게임(연습 포함) 시작 순간 "START!" */
export function StartFlash({ m }: { m: MatchView }) {
  const [show, setShow] = useState<string | null>(null);
  const prev = useRef(m.phase);
  const prevPractice = useRef(m.game?.practice);
  useEffect(() => {
    const started = m.phase === 'playing' && (prev.current !== 'playing' || prevPractice.current !== m.game?.practice);
    prev.current = m.phase;
    prevPractice.current = m.game?.practice;
    if (!started) return;
    setShow(m.game?.practice ? '연습 START!' : 'GAME START!');
    sfx('go');
    const t = setTimeout(() => setShow(null), 1100);
    return () => clearTimeout(t);
  }, [m.phase, m.game?.practice]);
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center" aria-live="assertive">
      <span className="start-flash font-game">{show}</span>
    </div>
  );
}

/**
 * 매치 전반의 효과음 + 마스코트 반응 트리거
 * - 단계 전환, 남은 5초 째깍, 우리 팀 결과(좋음/나쁨)
 */
export function useMatchFx(m: MatchView): void {
  const pushPulse = useStore((s) => s.pushPulse);
  const prevPhase = useRef(m.phase);
  useEffect(() => {
    if (prevPhase.current !== m.phase) {
      if (m.phase === 'howto') sfx('reveal');
      if (m.phase === 'practiceDone') sfx('pop');
      if (m.phase === 'finished') sfx('win');
    }
    prevPhase.current = m.phase;
  }, [m.phase]);

  // 우리 팀 결과
  const out = m.phase === 'playing' && m.game ? outcomeOf(m.game.id, m.game.view, m.me.teamId) : { key: '', kind: null };
  const prevKey = useRef(out.key);
  useEffect(() => {
    if (out.key !== prevKey.current && out.kind) {
      pushPulse(out.kind);
      sfx(out.kind === 'good' ? 'good' : 'bad');
    }
    prevKey.current = out.key;
  }, [out.key, out.kind, pushPulse]);

  // 게임 중 마지막 5초 째깍
  const left = useLeft(m.phase === 'playing' ? m.deadline : null);
  const sec = left !== null && left > 0 && left <= 5000 ? Math.ceil(left / 1000) : null;
  const prevSec = useRef<number | null>(null);
  useEffect(() => {
    if (sec !== null && sec !== prevSec.current) sfx('tick');
    prevSec.current = sec;
  }, [sec]);
}
