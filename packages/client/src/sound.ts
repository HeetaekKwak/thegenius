import { useEffect } from 'react';
import { useStore } from './store';

/**
 * 사운드
 * - 효과음: 파일 없이 Web Audio로 합성 (지금 바로 동작)
 * - BGM: public/assets/audio/bgm-*.mp3 를 넣으면 재생. 파일이 없으면 조용히 무시
 * 브라우저 자동재생 정책 때문에 첫 클릭/키 입력 뒤부터 소리가 난다.
 */
export type Sfx = 'click' | 'select' | 'coin' | 'good' | 'bad' | 'tick' | 'count' | 'go' | 'reveal' | 'fanfare' | 'win' | 'pop';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const MASTER = 0.22;

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 1, slideTo?: number) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(MASTER * vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(start: number, dur: number, vol = 0.5, from = 400, to = 4000) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(MASTER * vol, t0 + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

const NOTE = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G6: 1568 };

const PLAY: Record<Sfx, () => void> = {
  click: () => tone(720, 0, 0.05, 'triangle', 0.5),
  select: () => tone(NOTE.A5, 0, 0.07, 'sine', 0.6),
  pop: () => tone(500, 0, 0.09, 'sine', 0.7, 900),
  coin: () => {
    tone(NOTE.B5, 0, 0.08, 'square', 0.35);
    tone(NOTE.E6, 0.07, 0.22, 'square', 0.35);
  },
  good: () => [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(f, i * 0.07, 0.18, 'triangle', 0.7)),
  bad: () => {
    tone(330, 0, 0.18, 'sawtooth', 0.35, 220);
    tone(220, 0.16, 0.28, 'sawtooth', 0.35, 140);
  },
  tick: () => tone(1100, 0, 0.04, 'square', 0.25),
  count: () => tone(660, 0, 0.16, 'triangle', 0.8),
  go: () => {
    tone(NOTE.C6, 0, 0.35, 'triangle', 0.8);
    tone(NOTE.E6, 0, 0.35, 'triangle', 0.5);
    tone(NOTE.G6, 0, 0.35, 'triangle', 0.4);
  },
  reveal: () => {
    noise(0, 0.35, 0.5, 300, 5000);
    tone(400, 0.05, 0.3, 'sine', 0.4, 900);
  },
  fanfare: () => [NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.5 : 0.14, 'triangle', 0.7)),
  win: () => {
    const seq = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.G5, NOTE.C6, NOTE.E6];
    seq.forEach((f, i) => tone(f, i * 0.12, i === seq.length - 1 ? 0.8 : 0.16, 'triangle', 0.7));
    noise(0.85, 0.6, 0.25, 2000, 8000);
  },
};

export function sfx(name: Sfx): void {
  if (!useStore.getState().sfxOn) return;
  try {
    PLAY[name]();
  } catch {
    /* 오디오 장치 없음 등은 무시 */
  }
}

/** 버튼을 누르면 공통 클릭음 (main.tsx에서 한 번 등록) */
export function installClickSound(): void {
  document.addEventListener(
    'pointerdown',
    (e) => {
      ac(); // 첫 사용자 입력에서 오디오 잠금 해제
      const b = (e.target as HTMLElement | null)?.closest('button');
      if (b && !b.disabled) sfx('click');
    },
    { capture: true },
  );
  document.addEventListener('keydown', () => ac(), { capture: true, once: true });
}

// ---------- BGM ----------
export type BgmTrack = 'lobby' | 'game' | 'result';
const bgm = typeof Audio !== 'undefined' ? new Audio() : null;
let currentTrack: BgmTrack | null = null;
const missing = new Set<BgmTrack>();
if (bgm) {
  bgm.loop = true;
  bgm.volume = 0.35;
  bgm.addEventListener('error', () => {
    if (currentTrack) missing.add(currentTrack);
  });
}

/** 지금 화면에 맞는 BGM을 튼다. 끄기 상태이거나 파일이 없으면 무음 */
export function useBgm(track: BgmTrack): void {
  const on = useStore((s) => s.bgmOn);
  useEffect(() => {
    if (!bgm) return;
    if (!on || missing.has(track)) {
      bgm.pause();
      return;
    }
    if (currentTrack !== track) {
      currentTrack = track;
      bgm.src = `/assets/audio/bgm-${track}.mp3`;
    }
    const tryPlay = () => void bgm.play().catch(() => undefined);
    tryPlay();
    // 자동재생이 막혔으면 첫 입력 때 다시 시도
    document.addEventListener('pointerdown', tryPlay, { once: true });
    return () => document.removeEventListener('pointerdown', tryPlay);
  }, [track, on]);
}
