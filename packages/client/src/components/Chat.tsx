import { useEffect, useRef, useState } from 'react';
import { useMatch, useStore } from '../store';
import { send } from '../socket';
import { nameOf, teamOf } from './common';

export function Chat() {
  const m = useMatch();
  const chat = useStore((s) => s.chat);
  const globalOpen = m.phase !== 'playing' || !!m.game?.globalChatOpen;
  const [tab, setTab] = useState<'team' | 'global'>(m.phase === 'lobby' ? 'global' : 'team');
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (m.phase === 'playing' && m.game?.globalChatOpen) setTab('global');
    if (m.phase === 'playing' && !m.game?.globalChatOpen) setTab('team');
  }, [m.phase, m.game?.globalChatOpen]);

  const list = chat.filter((c) => c.channel === 'system' || c.channel === tab);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [list.length, tab]);

  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    const ack = await send('chat:send', { channel: tab, text: t });
    if (ack.ok) setText('');
  };

  return (
    <div className="panel flex min-h-0 flex-1 flex-col p-3">
      <div className="mb-2 flex gap-1">
        <button className={`btn flex-1 text-sm ${tab === 'team' ? 'btn-primary' : ''}`} onClick={() => setTab('team')} disabled={!m.me.teamId}>
          팀 채팅
        </button>
        <button className={`btn flex-1 text-sm ${tab === 'global' ? 'btn-primary' : ''}`} onClick={() => setTab('global')}>
          전체 {globalOpen ? '' : '🔒'}
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-sm">
        {list.map((c) => {
          if (c.channel === 'system')
            return (
              <div key={c.id} className="rounded-md bg-champagne-950/50 px-2 py-1 text-xs text-champagne-200">
                {c.text}
              </div>
            );
          const team = teamOf(m, m.players.find((p) => p.id === c.playerId)?.teamId);
          return (
            <div key={c.id} className="break-words">
              <span className="font-semibold" style={{ color: team?.color ?? '#cbd5e1' }}>
                {c.playerId ? nameOf(m, c.playerId) : c.name}
              </span>
              <span className="text-slate-400">: </span>
              <span>{c.text}</span>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {tab === 'global' && !globalOpen && <div className="mt-2 text-xs text-slate-400">지금은 전체 채팅이 닫혀 있습니다.</div>}
      <form
        className="mt-2 flex gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          className="input min-w-0 flex-1 text-sm"
          value={text}
          maxLength={200}
          onChange={(e) => setText(e.target.value)}
          placeholder={tab === 'team' ? '우리 팀만 보는 채팅' : '모두에게 보이는 채팅'}
          disabled={tab === 'global' && !globalOpen}
        />
        <button className="btn btn-primary text-sm" disabled={tab === 'global' && !globalOpen}>
          전송
        </button>
      </form>
    </div>
  );
}
