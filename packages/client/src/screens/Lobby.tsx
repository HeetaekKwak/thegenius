import { useEffect, useState } from 'react';
import type { LeagueInfo } from '@mindlock/core';
import { Chat } from '../components/Chat';
import { Icon, Logo, SectionTitle, TeamEmblem, type TeamView } from '../components/common';
import { clearSession, emit, send } from '../socket';
import { MascotTalk } from '../fx';
import { GamePicker } from '../components/GamePicker';
import { SoundToggles } from './Match';
import { useMatch, useStore } from '../store';

function TeamCard({ team }: { team: TeamView }) {
  const m = useMatch();
  const mine = m.me.teamId === team.id;
  const shift = m.settings.mode === 'shift';
  const canRename = !shift && (mine || m.me.isHost);
  const [name, setName] = useState(team.name);
  useEffect(() => {
    setName(team.name);
  }, [team.name]);

  return (
    <div className="panel flex flex-col p-3" style={{ borderColor: mine ? team.color : undefined }}>
      <div className="mb-2 flex items-center gap-2">
        <TeamEmblem team={team} size={36} />
        {canRename ? (
          <input
            className="input min-w-0 flex-1 py-1 font-bold"
            style={{ color: team.color }}
            value={name}
            maxLength={10}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== team.name && void send('lobby:renameTeam', { teamId: team.id, name })}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <span className="flex-1 font-bold" style={{ color: team.color }}>
            {team.name} {shift && <span className="text-xs text-slate-400">({team.members.length}명)</span>}
          </span>
        )}
      </div>
      <div className={`min-h-16 flex-1 ${shift ? 'grid grid-cols-2 content-start gap-1 sm:grid-cols-3' : 'space-y-1'}`}>
        {team.members.map((pid) => {
          const p = m.players.find((x) => x.id === pid);
          if (!p) return null;
          return (
            <div key={pid} className="flex items-center gap-1.5 rounded-lg bg-slate-800/60 px-2 py-1 text-sm">
              {p.isBot && <Icon id="ui.bot" emoji="🤖" size={16} />}
              <span className={`flex-1 truncate ${p.connected ? '' : 'text-slate-400'}`}>
                {p.name} {pid === m.me.playerId && <span className="text-champagne-400">(나)</span>}
                {pid === m.hostId && <span className="ml-1 text-xs text-amber-400">호스트</span>}
              </span>
              {m.me.isHost && pid !== m.me.playerId && (
                <button className="text-xs text-slate-400 hover:text-rose-400" onClick={() => void send('lobby:kick', { playerId: pid })}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1">
        {!mine && !shift && (
          <button className="btn flex-1 text-sm" onClick={() => void send('lobby:setTeam', { teamId: team.id })}>
            이 팀으로
          </button>
        )}
        {m.me.isHost && (
          <button className="btn flex-1 text-sm" onClick={() => void send('lobby:addBot', { teamId: team.id })}>
            + 봇
          </button>
        )}
      </div>
    </div>
  );
}

function GameList({ editable }: { editable: boolean }) {
  const m = useMatch();
  return (
    <GamePicker
      metas={m.availableGames}
      selected={m.settings.gameIds}
      editable={editable}
      practice={m.settings.practice}
      title={editable ? '진행할 게임 고르기 (누르면 넣고 빼기, ▲▼ 순서)' : '진행할 게임'}
      onChange={(gameIds) => void send('lobby:settings', { gameIds })}
    />
  );
}

/** 설명/모의게임 설정 (오피스·시프트 공통) */
function FlowSettings() {
  const m = useMatch();
  const isHost = m.me.isHost;
  return (
    <div className="space-y-2">
      <SectionTitle>게임 진행 방식</SectionTitle>
      <div className="rounded-lg bg-slate-800/50 p-2 text-xs text-slate-300">
        게임마다: 📖 설명 → {m.settings.practice ? '🧪 모의게임 → ' : ''}🎮 {m.settings.mode === 'shift' ? '기록 도전' : '본게임'} → 📊 결과
      </div>
      <label className="flex items-center justify-between gap-2 text-sm">
        <span>🧪 게임 전 모의게임 (점수 미반영)</span>
        <input type="checkbox" disabled={!isHost} checked={m.settings.practice} onChange={(e) => void send('lobby:settings', { practice: e.target.checked })} />
      </label>
      <label className="flex items-center justify-between gap-2 text-sm">
        <span>📖 설명 화면 시간</span>
        <select className="input py-1 text-sm" disabled={!isHost} value={m.settings.howtoSeconds} onChange={(e) => void send('lobby:settings', { howtoSeconds: Number(e.target.value) })}>
          {[30, 60, 90, 120, 180, 300].map((s) => (
            <option key={s} value={s}>
              {s}초
            </option>
          ))}
        </select>
      </label>
      <div className="text-xs text-slate-400">설명 화면에서 모두 "이해했어요"를 누르면 시간이 남아도 바로 시작합니다.</div>
    </div>
  );
}

function OfficeSettings() {
  const m = useMatch();
  const isHost = m.me.isHost;
  return (
    <div className="panel space-y-4 p-4">
      <div>
        <SectionTitle>팀(오피스) 수</SectionTitle>
        <div className="flex gap-1">
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} disabled={!isHost} className={`btn flex-1 ${m.settings.teamCount === n ? 'btn-primary' : ''}`} onClick={() => void send('lobby:settings', { teamCount: n })}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <GameList editable={isHost} />
      <div>
        <SectionTitle>순위별 승점</SectionTitle>
        <div className="flex gap-1">
          {m.settings.points.map((p, i) => (
            <label key={i} className="flex flex-1 flex-col items-center text-xs text-slate-400">
              {i + 1}위
              <input
                type="number"
                min={0}
                max={100}
                disabled={!isHost}
                className="input w-full px-1 py-1 text-center font-mono text-sm text-amber-300"
                value={p}
                onChange={(e) => {
                  const pts = [...m.settings.points];
                  pts[i] = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                  void send('lobby:settings', { points: pts });
                }}
              />
            </label>
          ))}
        </div>
        <div className="mt-1 text-xs text-slate-400">동점 팀은 같은 순위로 높은 승점. 탈락 없이 모든 게임 승점 합계로 우승!</div>
      </div>
      <FlowSettings />
    </div>
  );
}

function ShiftSettings() {
  const m = useMatch();
  const isHost = m.me.isHost;
  const cfg = m.settings.mode === 'shift' ? m.settings.shift : null;
  const [code, setCode] = useState(cfg?.leagueCode ?? '');
  const [info, setInfo] = useState<LeagueInfo | null>(null);
  const [slot, setSlot] = useState(cfg?.slot ?? 'A');
  const [rehearsal, setRehearsal] = useState(cfg?.rehearsal ?? false);
  const setToast = useStore((s) => s.setToast);

  const load = async () => {
    const ack = await emit('league:watch', { code });
    if (!ack.ok) return setToast(ack.error ?? '리그를 찾을 수 없습니다.');
    setInfo(ack.data as LeagueInfo);
  };

  return (
    <div className="panel space-y-4 p-4">
      {cfg ? (
        <div className="rounded-xl border border-champagne-500/50 bg-champagne-950/40 p-3">
          <div className="text-xs text-champagne-300">현재 설정</div>
          <div className="text-lg font-black">{cfg.name}</div>
          <div className="text-sm text-slate-300">
            리그: {cfg.leagueName} <span className="font-mono text-cyan-300">({cfg.leagueCode})</span>
          </div>
          {cfg.rehearsal ? (
            <div className="mt-1 text-sm font-bold text-amber-300">🧪 리허설 모드: 기록이 저장되지 않습니다</div>
          ) : (
            <div className="mt-1 text-sm text-emerald-300">💾 본게임 기록이 리그에 저장됩니다</div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-amber-500/50 bg-amber-950/30 p-3 text-sm text-amber-200">
          리그 코드를 입력하고 이번에 플레이할 시프트를 선택하세요. 리그가 없다면 홈 화면의 "시프트 기록전 리그 만들기"에서 먼저 만드세요.
        </div>
      )}
      {isHost && (
        <div className="space-y-2">
          <SectionTitle>리그 / 시프트 선택</SectionTitle>
          <div className="flex gap-2">
            <input className="input w-full font-mono uppercase tracking-[0.25em]" placeholder="리그 코드 6자리" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn" disabled={code.length !== 6} onClick={() => void load()}>
              불러오기
            </button>
          </div>
          {info && (
            <>
              <div className="text-sm font-bold">{info.league.name}</div>
              <div className="grid grid-cols-2 gap-1">
                {info.league.shifts.map((s) => (
                  <button key={s.slot} className={`btn text-sm ${slot === s.slot ? 'btn-primary' : ''}`} onClick={() => setSlot(s.slot)}>
                    {s.name}
                    <span className="ml-1 text-xs opacity-70">
                      (기록 {Object.keys(s.records).length}/{info.league.gameIds.length})
                    </span>
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={rehearsal} onChange={(e) => setRehearsal(e.target.checked)} /> 🧪 리허설 (예행연습 · 기록 저장 안 함)
              </label>
              <button className="btn btn-primary w-full" onClick={() => void send('lobby:shiftMode', { leagueCode: code, slot: slot as 'A', rehearsal })}>
                이 시프트로 설정
              </button>
            </>
          )}
        </div>
      )}
      {cfg && <GameList editable={false} />}
      <FlowSettings />
    </div>
  );
}

export function Lobby() {
  const m = useMatch();
  const setToast = useStore((s) => s.setToast);
  const link = `${location.origin}/?room=${m.code}`;
  const [tab, setTab] = useState<'office' | 'shift'>(m.settings.mode);
  useEffect(() => {
    setTab(m.settings.mode);
  }, [m.settings.mode]);
  const shiftTab = tab === 'shift';
  const shiftActive = m.settings.mode === 'shift';
  const leave = async () => {
    await send('room:leave', {});
    clearSession();
    useStore.getState().setView(null);
  };
  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center gap-4">
        <Logo className="h-12" />
        <div className="panel flex items-center gap-3 px-4 py-2">
          <span className="text-sm text-slate-400">초대 코드</span>
          <span className="font-mono text-2xl font-black tracking-[0.3em] text-cyan-300">{m.code}</span>
          <button
            className="btn text-sm"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              setToast('초대 링크를 복사했습니다!');
            }}
          >
            링크 복사
          </button>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-900/70 p-1">
          <button
            className={`btn text-sm ${!shiftTab ? 'btn-primary' : ''}`}
            disabled={!m.me.isHost}
            onClick={() => {
              setTab('office');
              if (shiftActive) void send('lobby:officeMode', {});
            }}
          >
            🏢 오피스 대항전
          </button>
          <button className={`btn text-sm ${shiftTab ? 'btn-primary' : ''}`} disabled={!m.me.isHost} onClick={() => setTab('shift')}>
            ⏱ 시프트 기록전
          </button>
        </div>
        <div className="flex-1" />
        <SoundToggles />
        <button className="btn text-sm" onClick={() => void leave()}>
          나가기
        </button>
        {m.me.isHost ? (
          <button className="btn btn-primary btn-cta" disabled={shiftTab && !shiftActive} onClick={() => void send('match:start', {})}>
            ▶ 게임 시작
          </button>
        ) : (
          <span className="font-game text-lg text-champagne-200">호스트가 시작하기를 기다리는 중…</span>
        )}
      </header>
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_420px_300px]">
        <div className="space-y-3">
          <MascotTalk
            mood={m.me.teamId ? 'wait' : 'idle'}
            size={96}
            text={
              shiftTab
                ? '시프트 기록전! 우리 시프트가 다 같이 한 팀이 되어 컴퓨터 팀과 겨루고, 기록을 다른 시프트와 비교해요.'
                : m.me.teamId
                  ? '좋아요! 다른 사람들이 팀을 고를 때까지 잠깐만 기다려요.'
                  : '오피스 대항전! 아래에서 우리 오피스 팀을 골라 "이 팀으로"를 눌러 주세요.'
            }
          />
          <div className={`grid content-start gap-3 ${shiftActive ? '' : 'sm:grid-cols-2 2xl:grid-cols-3'}`}>
            {m.teams.map((t) => (
              <TeamCard key={t.id} team={t} />
            ))}
          </div>
        </div>
        {shiftTab ? <ShiftSettings /> : <OfficeSettings />}
        <div className="flex min-h-80 flex-col">
          <Chat />
        </div>
      </div>
    </div>
  );
}
