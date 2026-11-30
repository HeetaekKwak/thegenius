import { useEffect, useState } from 'react';
import { GAME_METAS, type LeagueInfo } from '@mindlock/core';
import type { AssetId } from '../assets';
import { Icon, Logo, SectionTitle, Trophy } from '../components/common';
import { GamePicker } from '../components/GamePicker';
import { emit, send } from '../socket';
import { useStore } from '../store';

const adminKeyFor = (code: string): string | null => {
  try {
    return localStorage.getItem(`mindlock.admin.${code}`);
  } catch {
    return null;
  }
};
const saveAdminKey = (code: string, key: string) => {
  try {
    localStorage.setItem(`mindlock.admin.${code}`, key);
  } catch {
    /* 무시 */
  }
};

const MEDAL = ['ui.medal-1', 'ui.medal-2', 'ui.medal-3'].map((id, i) => <Icon key={id} id={id as AssetId} emoji={['🥇', '🥈', '🥉'][i]!} size={26} />);

/** 시프트 기록전 순위표 (리그 화면과 시프트 방에서 공용) */
export function Leaderboard({ info, compact = false, highlight }: { info: LeagueInfo; compact?: boolean; highlight?: string }) {
  const { league, standings } = info;
  const [adminKey, setAdminKey] = useState(() => adminKeyFor(league.code) ?? '');
  const nameOf = (slot: string) => league.shifts.find((s) => s.slot === slot)?.name ?? slot;
  const gameName = (id: string) => GAME_METAS.find((g) => g.id === id)?.name ?? id;
  const rankOf = (slot: string) => standings.order.indexOf(slot);

  return (
    <div className="space-y-3">
      {standings.complete && standings.winners ? (
        <div className="pop rounded-2xl border border-amber-500/50 bg-amber-950/40 p-4 text-center">
          <div className="text-sm font-bold tracking-widest text-amber-300">🏆 시프트 기록전 최종 우승</div>
          <div className="text-4xl font-black">{standings.winners.map(nameOf).join(', ')}</div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-center text-sm text-slate-300">
          잠정 순위 · 4개 시프트가 모든 게임을 마치면 우승이 확정됩니다
        </div>
      )}
      <div className="panel overflow-x-auto p-3">
        <table className="w-full text-center text-sm">
          <thead className="text-slate-400">
            <tr>
              <th className="text-left">순위</th>
              <th className="text-left">시프트</th>
              {league.gameIds.map((g) => (
                <th key={g} className="px-2">
                  {gameName(g)}
                </th>
              ))}
              <th>총 승점</th>
              <th>진행</th>
            </tr>
          </thead>
          <tbody>
            {standings.order.map((slot) => (
              <tr key={slot} className={`border-t border-slate-800 ${slot === highlight ? 'bg-champagne-950/40' : ''}`}>
                <td className="py-2 text-left text-lg">
                  {standings.played[slot] === 0 ? <span className="text-slate-500">-</span> : (MEDAL[rankOf(slot)] ?? <span className="text-slate-400">{rankOf(slot) + 1}</span>)}
                </td>
                <td className="text-left font-bold">{nameOf(slot)}</td>
                {standings.perGame.map((pg) => {
                  const rec = pg.records[slot];
                  return (
                    <td key={pg.gameId} className="px-2">
                      {rec ? (
                        <div>
                          <div className="font-mono font-bold">{rec.score}</div>
                          {!compact && <div className="text-[10px] text-slate-400">{rec.detail}</div>}
                          <div className="text-xs text-amber-300">+{pg.points[slot]}</div>
                        </div>
                      ) : (
                        <span className="text-slate-700">대기</span>
                      )}
                    </td>
                  );
                })}
                <td className="font-mono text-2xl font-black text-amber-300">{standings.totals[slot]}</td>
                <td className="text-xs text-slate-400">
                  {standings.played[slot]}/{league.gameIds.length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 text-xs text-slate-400">
          게임마다 기록이 높은 순서로 {league.points.join(' / ')}점을 줍니다. 기록이 같으면 공동 순위. 총점이 같으면 1위를 더 많이 한 시프트가 우승.
        </div>
      </div>
      {!compact && (
        <details className="panel p-3 text-sm">
          <summary className="cursor-pointer font-bold text-slate-400">운영자 메뉴</summary>
          <div className="mt-3 space-y-2">
            <div className="text-xs text-slate-400">
              리그 코드 <b className="font-mono text-cyan-300">{league.code}</b> · 시드 {league.sameSeed ? '모든 시프트 동일' : '시프트별 다름'}
            </div>
            <input className="input w-full font-mono text-xs" placeholder="운영자 키" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {league.shifts.map((s) => (
                <button
                  key={s.slot}
                  className="btn btn-danger text-xs"
                  disabled={!adminKey}
                  onClick={() => {
                    if (confirm(`${s.name}의 모든 기록을 지울까요? 되돌릴 수 없습니다.`)) void send('league:clear', { code: league.code, adminKey, slot: s.slot as 'A' });
                  }}
                >
                  {s.name} 기록 초기화
                </button>
              ))}
            </div>
          </div>
        </details>
      )}
    </div>
  );
}

function CreateLeague({ onCreated }: { onCreated: (code: string) => void }) {
  const [name, setName] = useState('시프트 기록전');
  const [shifts, setShifts] = useState(['A 시프트', 'B 시프트', 'C 시프트', 'D 시프트']);
  const [games, setGames] = useState(GAME_METAS.map((g) => g.id));
  const [sameSeed, setSameSeed] = useState(false);
  const [created, setCreated] = useState<{ code: string; adminKey: string } | null>(null);
  const setToast = useStore((s) => s.setToast);

  const create = async () => {
    const ack = await emit('league:create', { name, sameSeed, gameIds: games, shiftNames: shifts });
    if (!ack.ok || !ack.code || !ack.adminKey) return setToast(ack.error ?? '리그 생성 실패');
    saveAdminKey(ack.code, ack.adminKey);
    setCreated({ code: ack.code, adminKey: ack.adminKey });
  };

  if (created)
    return (
      <div className="panel space-y-3 p-5">
        <div className="text-lg font-bold text-emerald-300">✅ 리그가 만들어졌습니다</div>
        <div>
          리그 코드: <b className="font-mono text-3xl tracking-[0.25em] text-cyan-300">{created.code}</b>
        </div>
        <div className="text-sm">
          운영자 키: <b className="font-mono text-amber-300">{created.adminKey}</b>
          <div className="text-xs text-slate-400">기록 초기화에 필요합니다. 이 브라우저에 저장되었지만 따로 메모해 두세요.</div>
        </div>
        <div className="text-sm text-slate-300">
          각 시프트 진행 시: 방 만들기 → 로비에서 <b>시프트 기록전</b> 선택 → 리그 코드 입력 → 시프트 선택
        </div>
        <button className="btn btn-primary" onClick={() => onCreated(created.code)}>
          순위표 열기
        </button>
      </div>
    );

  return (
    <div className="panel space-y-4 p-5">
      <SectionTitle>새 시프트 기록전 리그</SectionTitle>
      <label className="block space-y-1">
        <span className="text-sm text-slate-400">리그 이름</span>
        <input className="input w-full" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
      </label>
      <div>
        <div className="mb-1 text-sm text-slate-400">시프트 이름 (4개)</div>
        <div className="grid grid-cols-2 gap-2">
          {shifts.map((s, i) => (
            <input
              key={i}
              className="input"
              value={s}
              maxLength={12}
              onChange={(e) => setShifts(shifts.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-slate-700/70 p-3">
        <GamePicker metas={GAME_METAS} selected={games} onChange={setGames} title="진행할 게임 고르기 (모든 시프트 동일, ▲▼ 순서)" />
      </div>
      <div className="space-y-1 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={!sameSeed} onChange={() => setSameSeed(false)} /> 시프트마다 다른 문제 (기본 · 먼저 한 시프트가 답을 알려 줄 걱정 없음)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={sameSeed} onChange={() => setSameSeed(true)} /> 모든 시프트 같은 문제 (운 요소 최소 · 시프트 간 정보 공유 금지 공지 필요)
        </label>
      </div>
      <button className="btn btn-primary w-full py-3" disabled={games.length === 0 || !name.trim()} onClick={() => void create()}>
        리그 만들기
      </button>
    </div>
  );
}

export function Leagues() {
  const setScreen = useStore((s) => s.setScreen);
  const info = useStore((s) => s.league);
  const setLeague = useStore((s) => s.setLeague);
  const connected = useStore((s) => s.connected);
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('league')?.toUpperCase() ?? '');
  const [watching, setWatching] = useState<string | null>(null);
  const setToast = useStore((s) => s.setToast);

  const watch = async (c: string) => {
    const ack = await emit('league:watch', { code: c });
    if (!ack.ok) return setToast(ack.error ?? '리그를 찾을 수 없습니다.');
    setLeague(ack.data as LeagueInfo);
    setWatching(c);
    history.replaceState(null, '', `/?league=${c}`);
  };

  useEffect(() => {
    if (connected && (watching ?? (code.length === 6 ? code : null))) void watch(watching ?? code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <header className="flex items-center gap-3">
        <Logo className="h-12" />
        <h1 className="text-2xl font-black">
          <Trophy className="h-7 w-7 align-middle" fallbackSize={24} /> 시프트 기록전
        </h1>
        <div className="flex-1" />
        <button
          className="btn"
          onClick={() => {
            setLeague(null);
            history.replaceState(null, '', '/');
            setScreen('home');
          }}
        >
          ← 처음으로
        </button>
      </header>
      <div className="panel flex flex-wrap items-center gap-2 p-3">
        <span className="text-sm text-slate-400">리그 코드로 순위표 보기</span>
        <input
          className="input w-40 font-mono uppercase tracking-[0.25em]"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && void watch(code)}
        />
        <button className="btn btn-primary" disabled={code.length !== 6} onClick={() => void watch(code)}>
          보기
        </button>
      </div>
      {watching && info && info.league.code === watching ? (
        <>
          <h2 className="text-xl font-bold">{info.league.name}</h2>
          <Leaderboard info={info} />
        </>
      ) : (
        <CreateLeague
          onCreated={(c) => {
            setCode(c);
            void watch(c);
          }}
        />
      )}
    </div>
  );
}
