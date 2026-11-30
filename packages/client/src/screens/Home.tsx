import { useState } from 'react';
import { BRAND, Logo } from '../components/common';
import { Bubble, Mascot, useMoodLine } from '../fx';
import { emit, saveSession } from '../socket';
import { useStore } from '../store';

export function Home() {
  const params = new URLSearchParams(location.search);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('mindlock.name') ?? '';
    } catch {
      return '';
    }
  });
  const [code, setCode] = useState(params.get('room')?.toUpperCase() ?? '');
  const [busy, setBusy] = useState(false);
  const setToast = useStore((s) => s.setToast);
  const connected = useStore((s) => s.connected);
  const line = useMoodLine('idle');

  const remember = () => {
    try {
      localStorage.setItem('mindlock.name', name.trim());
    } catch {
      /* 무시 */
    }
  };

  const create = async () => {
    if (!name.trim()) return setToast('이름을 입력하세요.');
    setBusy(true);
    remember();
    const ack = await emit('room:create', { name: name.trim() });
    setBusy(false);
    if (!ack.ok || !ack.code || !ack.token || !ack.playerId) return setToast(ack.error ?? '방 만들기 실패');
    saveSession({ code: ack.code, token: ack.token, playerId: ack.playerId });
  };

  const join = async () => {
    if (!name.trim()) return setToast('이름을 입력하세요.');
    if (code.trim().length !== 5) return setToast('초대 코드 5자리를 입력하세요.');
    setBusy(true);
    remember();
    const ack = await emit('room:join', { code: code.trim().toUpperCase(), name: name.trim() });
    setBusy(false);
    if (!ack.ok || !ack.code || !ack.token || !ack.playerId) return setToast(ack.error ?? '입장 실패');
    saveSession({ code: ack.code, token: ack.token, playerId: ack.playerId });
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-4 lg:flex-row lg:gap-8">
      <div className="flex flex-col items-center gap-2 lg:order-2 lg:w-72">
        <Bubble tail="bottom" className="text-center text-lg">{line}</Bubble>
        <Mascot mood="idle" size={200} className="mt-2 max-lg:-my-8 max-lg:scale-[0.65]" />
      </div>
      <div className="panel-gold w-full max-w-md space-y-6 p-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo className="h-24" />
          <div className="text-sm font-black tracking-[0.35em] text-champagne-300">{BRAND.slogan}</div>
          <p className="text-slate-400">팀을 이뤄 두뇌 게임을 연달아 치르고, 순위 승점으로 우승을 가리는 팀 대항전</p>
        </div>
        <label className="block space-y-1">
          <span className="text-sm text-slate-400">닉네임</span>
          <input className="input w-full" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder="최대 12자" />
        </label>
        <button className="btn btn-primary btn-cta w-full" disabled={busy || !connected} onClick={() => void create()}>
          새 방 만들기
        </button>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />또는<div className="h-px flex-1 bg-slate-800" />
        </div>
        <div className="flex gap-2">
          <input
            className="input w-full font-mono uppercase tracking-[0.3em]"
            value={code}
            maxLength={5}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="초대 코드"
            onKeyDown={(e) => e.key === 'Enter' && void join()}
          />
          <button className="btn shrink-0" disabled={busy || !connected} onClick={() => void join()}>
            입장
          </button>
        </div>
        {!connected && <div className="text-center text-sm text-amber-400">서버에 연결 중…</div>}
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
          <div className="rounded-lg border border-slate-800 p-2">
            <div className="font-bold text-slate-200">🏢 오피스 대항전</div>
            6팀이 한 방에서 동시에 대결. 방을 만들면 기본으로 설정돼요.
          </div>
          <div className="rounded-lg border border-slate-800 p-2">
            <div className="font-bold text-slate-200">⏱ 시프트 기록전</div>
            시프트마다 따로 플레이하고 기록으로 순위를 가려요.
          </div>
        </div>
        <button className="btn w-full" onClick={() => useStore.getState().setScreen('leagues')}>
          ⏱ 시프트 기록전 리그 만들기 / 순위표 보기
        </button>
      </div>
    </div>
  );
}
