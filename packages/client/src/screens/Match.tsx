import { useEffect, useState } from 'react';
import type { AssetId } from '../assets';
import { useAssetUrl } from '../assets';
import { Chat } from '../components/Chat';
import { ProposalBoard, Scoreboard } from '../components/Scoreboard';
import { Cover, DECISION_LABEL, Icon, Logo, TeamEmblem, TeamTag, Timer, Trophy, teamOf, type TeamView } from '../components/common';
import { Bubble, Confetti, Countdown, Mascot, MascotTalk, Rays, ScoreNumber, StartFlash, useMatchFx, useMoodLine, usePlayingMood, type Mood } from '../fx';
import { GAME_VIEWS } from '../games';
import { clearSession, send } from '../socket';
import { sfx } from '../sound';
import { useMatch, useStore } from '../store';
import { Leaderboard } from './Leagues';

/** 내 팀의 이번 게임 순위 (1부터). 없으면 null */
function myRankOf(ranking: string[][], my: string | null): number | null {
  if (!my) return null;
  let pos = 0;
  for (const g of ranking) {
    if (g.includes(my)) return pos + 1;
    pos += g.length;
  }
  return null;
}

/** 순위 공개 간격(초) */
const REVEAL_STEP = 0.45;

/** 순위 공개 효과음: 한 줄마다 '휙', 마지막(1위)에 팡파르 */
function ResultReveal({ count }: { count: number }) {
  useEffect(() => {
    if (count === 0) {
      sfx('fanfare');
      return;
    }
    const timers = Array.from({ length: count }, (_, i) => setTimeout(() => sfx(i === count - 1 ? 'fanfare' : 'reveal'), i * REVEAL_STEP * 1000 + 150));
    return () => timers.forEach(clearTimeout);
  }, [count]);
  return null;
}

const MEDALS: { id: AssetId; emoji: string }[] = [
  { id: 'ui.medal-1', emoji: '🥇' },
  { id: 'ui.medal-2', emoji: '🥈' },
  { id: 'ui.medal-3', emoji: '🥉' },
];


/** ① 게임 설명 (초등학생 눈높이) + 준비 완료 */
function HowTo() {
  const m = useMatch();
  const g = m.currentGame!;
  const shift = m.settings.mode === 'shift';
  const humans = m.players.filter((p) => !p.isBot && p.connected);
  const readyCount = humans.filter((p) => m.ready.includes(p.id)).length;
  const iReady = m.ready.includes(m.me.playerId);
  return (
    <div className="flex flex-col lg:h-full">
    <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
    <div className="pop mx-auto max-w-5xl space-y-4 pb-4">
      <div className="panel-gold relative overflow-hidden rounded-2xl">
        <Cover gameId={g.id} className="h-56 w-full" />
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/30 to-transparent p-5">
          <div>
            <span className="ribbon text-sm">
              GAME {m.roundIndex + 1} / {m.totalRounds} · 게임 설명
            </span>
          </div>
          <div className="gold-text font-game mt-1 text-5xl">{g.name}</div>
        </div>
      </div>

      <MascotTalk mood="guide" size={120} text={<span className="text-xl">{g.oneLine}</span>} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {g.howTo.map((s, i) => (
          <div key={s.title} className="panel flex gap-3 p-4">
            <div className="flex flex-col items-center gap-1">
              <span className="font-game flex h-8 w-8 items-center justify-center rounded-full border-2 border-champagne-100 bg-gradient-to-b from-champagne-300 to-champagne-600 text-base text-ink shadow-[0_2px_0_#6e4f28]">{i + 1}</span>
              <span className="text-4xl">{s.emoji}</span>
            </div>
            <div>
              <div className="font-game mb-1 text-xl text-champagne-100">{s.title}</div>
              <div className="leading-relaxed text-slate-200">{s.text}</div>
            </div>
          </div>
        ))}
      </div>

      {shift && (
        <div className="rounded-2xl border border-amber-500/50 bg-amber-950/30 p-4">
          <div className="mb-1 font-black text-amber-300">⏱ 시프트 기록전에서는 이렇게 달라요</div>
          <ul className="list-disc space-y-1 pl-5 text-amber-50">
            {g.recordHowTo.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-lg bg-champagne-950/70 px-3 py-1 font-bold text-champagne-200">{DECISION_LABEL[g.decisionMode]}</span>
        {g.decisionMode === 'LEADER' && (
          <span className="rounded-lg bg-amber-950/60 px-3 py-1 text-amber-200">
            👑 우리 팀장: <b>{m.players.find((p) => p.id === teamOf(m, m.me.teamId)?.leaderId)?.name}</b>
            {m.me.isLeader && ' (당신!)'}
          </span>
        )}
        {m.settings.practice && <span className="rounded-lg bg-emerald-950/60 px-3 py-1 text-emerald-200">🧪 설명이 끝나면 먼저 모의게임으로 연습해요. 점수에 안 들어가요!</span>}
      </div>

      <details className="panel p-4">
        <summary className="cursor-pointer font-bold text-slate-400">📋 자세한 규칙 보기</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-300">
          {g.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </details>
    </div>
    </div>
      <div className="sticky bottom-0 z-30 -mx-1 shrink-0 rounded-t-xl border-t border-champagne-800/60 bg-slate-950/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.5)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-3">
          <button className="btn btn-primary btn-cta" autoFocus disabled={iReady} onClick={() => void send('match:ready', {})}>
            {iReady ? '✅ 준비 완료! 다른 사람을 기다려요' : '✋ 이해했어요!'}
          </button>
          <span className="text-slate-300">
            준비 <b className="text-emerald-300">{readyCount}</b> / {humans.length}명
          </span>
          <Timer deadline={m.deadline} big />
          {m.me.isHost && (
            <button className="btn" onClick={() => void send('match:skip', {})}>
              바로 시작 (호스트)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** ③ 모의게임 종료 */
function PracticeDone() {
  const m = useMatch();
  const pr = m.practiceResult;
  const shift = m.settings.mode === 'shift';
  return (
    <div className="pop mx-auto max-w-2xl space-y-5 text-center">
      <div className="flex items-center justify-center gap-3">
        <Mascot mood="ready" size={130} />
        <Bubble className="text-left text-lg">{useMoodLine('ready')}</Bubble>
      </div>
      <div className="gold-text font-game text-5xl">연습 끝!</div>
      {pr && (
        <div className="panel p-4">
          <div className="mb-2 text-sm text-slate-400">모의게임 결과 (점수에 반영되지 않아요)</div>
          {shift && pr.record ? (
            <div className="text-2xl font-bold">연습 기록: {pr.record.detail}</div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              {pr.ranking.flatMap((group, gi) =>
                group.map((t) => (
                  <span key={t} className="rounded-lg bg-slate-800 px-3 py-1">
                    {gi + 1}위 <TeamTag team={teamOf(m, t)} size={16} />
                  </span>
                )),
              )}
            </div>
          )}
        </div>
      )}
      <div className="font-game rounded-2xl border-2 border-rose-500/60 bg-rose-950/40 p-4 text-2xl text-rose-100">
        🎮 이제 {shift ? '기록 도전' : '진짜 게임'}이 시작돼요! 이번엔 {shift ? '기록이 저장돼요' : '점수에 들어가요'}!
      </div>
      <div className="flex items-center justify-center gap-3">
        <Timer deadline={m.deadline} big />
        {m.me.isHost && (
          <button className="btn btn-primary" onClick={() => void send('match:skip', {})}>
            바로 시작
          </button>
        )}
      </div>
    </div>
  );
}

function RoundResult() {
  const m = useMatch();
  const league = useStore((s) => s.league);
  const last = m.history[m.history.length - 1];
  if (!last) return null;
  const meta = m.availableGames.find((g) => g.id === last.gameId);
  const shift = m.settings.mode === 'shift' ? m.settings.shift : null;
  const rows = last.ranking.flatMap((group, gi) => {
    const rank = last.ranking.slice(0, gi).reduce((n, g) => n + g.length, 0) + 1;
    return group.map((t) => ({ t, rank, tie: group.length > 1 }));
  });
  const myRank = myRankOf(last.ranking, m.me.teamId);
  const good = shift ? true : myRank !== null && myRank <= Math.ceil(rows.length / 2);
  return (
    <div className="pop mx-auto max-w-3xl space-y-4">
      <ResultReveal count={shift ? 0 : rows.length} />
      {!shift && myRank === 1 && <Confetti />}
      <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-center sm:gap-4">
        <Mascot mood={good ? 'cheer' : 'sad'} size={110} />
        <div>
          <span className="ribbon text-sm">GAME {m.history.length} 결과</span>
          <div className="gold-text font-game mt-1 text-5xl">{meta?.name}</div>
          {!shift && myRank !== null && <div className="font-game mt-1 text-lg text-champagne-100">우리 팀 {myRank}위! {good ? '잘했어요!' : '다음 게임에서 만회해요!'}</div>}
        </div>
      </div>
      {shift && last.record ? (
        <>
          <div className="panel-gold p-6 text-center">
            <div className="text-sm text-slate-400">{shift.name}의 기록</div>
            <div className="gold-text font-game text-7xl">{last.record.score}</div>
            <div className="text-lg text-slate-200">{last.record.detail}</div>
            <div className="mt-2 text-sm">{shift.rehearsal ? '🧪 리허설이라 저장하지 않았어요' : '💾 리그에 저장되었습니다 (채팅의 저장 안내 확인)'}</div>
          </div>
          {league && !shift.rehearsal && <Leaderboard info={league} compact highlight={shift.slot} />}
        </>
      ) : (
        <div className="panel-gold space-y-2 p-5">
          {rows.map(({ t, rank, tie }, i) => {
            const team = teamOf(m, t)!;
            const medal = MEDALS[rank - 1];
            // 아래 순위부터 한 줄씩 공개
            const delay = (rows.length - 1 - i) * REVEAL_STEP;
            return (
              <div
                key={t}
                className={`reveal-row relative flex items-center gap-3 rounded-xl bg-slate-800/60 p-3 ${rank === 1 ? 'rank-1' : ''} ${t === m.me.teamId ? 'ring-2 ring-champagne-300/70' : ''}`}
                style={{ animationDelay: `${delay}s` }}
              >
                <span className="medal-disc">{medal ? <Icon id={medal.id} emoji={medal.emoji} size={34} /> : <span className="font-game text-2xl text-slate-400">{rank}</span>}</span>
                <TeamEmblem team={team} size={40} />
                <span className="font-game flex-1 text-xl" style={{ color: team.color }}>
                  {team.name} {tie && <span className="text-xs text-slate-400">(공동)</span>}
                  {t === m.me.teamId && <span className="ml-1 text-sm text-champagne-200">← 우리 팀</span>}
                </span>
                <span className="gold-text font-game text-3xl">+{last.points[t]}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-center gap-3">
        <span className="text-slate-400">{m.roundIndex + 1 >= m.totalRounds ? '최종 결과 발표까지' : '다음 게임 설명까지'}</span>
        <Timer deadline={m.deadline} />
        {m.me.isHost && (
          <button className="btn btn-primary" onClick={() => void send('match:skip', {})}>
            넘기기
          </button>
        )}
      </div>
    </div>
  );
}

function Final() {
  const m = useMatch();
  const league = useStore((s) => s.league);
  const shift = m.settings.mode === 'shift' ? m.settings.shift : null;
  const leave = () => {
    clearSession();
    useStore.getState().setView(null);
    location.href = '/';
  };
  if (shift) {
    return (
      <div className="pop mx-auto max-w-4xl space-y-6">
        <div className="text-center">
          <Confetti count={70} />
          <div className="flex justify-center">
            <Mascot mood="celebrate" size={120} />
          </div>
          <div className="gold-text font-game text-5xl">{shift.name} 모든 게임 완료!</div>
          <div className="text-slate-400">{shift.rehearsal ? '리허설이라 기록은 저장되지 않았습니다.' : '최종 우승은 4개 시프트가 모두 끝나면 확정됩니다.'}</div>
        </div>
        <div className="panel p-4">
          <table className="w-full text-center">
            <thead className="text-sm text-slate-400">
              <tr>
                <th className="text-left">게임</th>
                <th>기록</th>
                <th>내용</th>
              </tr>
            </thead>
            <tbody>
              {m.history.map((h) => (
                <tr key={h.gameId} className="border-t border-slate-800">
                  <td className="py-2 text-left font-bold">{m.availableGames.find((g) => g.id === h.gameId)?.name}</td>
                  <td className="font-mono text-2xl font-black text-amber-300">{h.record?.score}</td>
                  <td className="text-sm text-slate-300">{h.record?.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {league && !shift.rehearsal && <Leaderboard info={league} highlight={shift.slot} compact />}
        <div className="text-center">
          <button className="btn btn-primary px-8 py-3" onClick={leave}>
            처음으로
          </button>
        </div>
      </div>
    );
  }
  const sorted = [...m.teams].sort((a, b) => b.score - a.score);
  const winners = m.winners ?? [];
  const iWon = !!m.me.teamId && winners.includes(m.me.teamId);
  const myPlace = sorted.findIndex((t) => t.id === m.me.teamId) + 1;
  const finalMood: Mood = iWon ? 'celebrate' : myPlace > 0 && myPlace <= 3 ? 'cheer' : 'sad';
  // 시상대: 2위-1위-3위 순서로 배치
  const podium = [sorted[1], sorted[0], sorted[2]];
  return (
    <div className="pop mx-auto max-w-5xl space-y-4">
      <Confetti count={90} />
      <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="relative flex h-32 w-32 items-center justify-center">
            <Rays size={260} />
            <Trophy className="h-28 w-28" fallbackSize={88} />
          </div>
          <span className="ribbon relative text-base">FINAL WINNER</span>
          <div className="font-game flex flex-wrap justify-center gap-4 text-4xl">
            {winners.map((w) => (
              <TeamTag key={w} team={teamOf(m, w)} size={48} />
            ))}
          </div>
          {winners.length > 1 && <div className="text-slate-300">공동 우승!</div>}
          <MascotTalk mood={finalMood} size={84} className="mt-2 w-full max-w-md text-left" text={iWon ? undefined : myPlace > 0 ? `우리 팀 최종 ${myPlace}위! 모두 수고했어요!` : undefined} />
        </div>
        <Podium teams={podium} />
      </div>

      <details className="panel overflow-x-auto p-4">
        <summary className="font-game cursor-pointer text-lg text-champagne-200">📊 게임별 점수표 보기</summary>
        <table className="w-full text-center">
          <thead className="text-sm text-slate-400">
            <tr>
              <th className="text-left">순위</th>
              <th className="text-left">팀</th>
              {m.history.map((h, i) => (
                <th key={i} className="px-1">
                  {m.availableGames.find((g) => g.id === h.gameId)?.name}
                </th>
              ))}
              <th>총 승점</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((t, i) => (
              <tr key={t.id} className="border-t border-slate-800">
                <td className="py-2 text-left font-bold text-slate-400">{i + 1}</td>
                <td className="text-left">
                  <TeamTag team={t} />
                </td>
                {m.history.map((h, j) => (
                  <td key={j} className="font-mono">
                    {h.points[t.id]}
                  </td>
                ))}
                <td className="font-mono text-2xl font-black text-amber-300">{t.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <div className="text-center">
        <button className="btn btn-primary px-8 py-3" onClick={leave}>
          처음으로
        </button>
      </div>
    </div>
  );
}

function GameStage() {
  const m = useMatch();
  if (!m.game) return null;
  const View = GAME_VIEWS[m.game.id];
  if (!View) return <div>알 수 없는 게임: {m.game.id}</div>;
  const act = (action: unknown) => void send('game:action', { action });
  const decide = (action: unknown, label: string) => {
    if (m.me.isLeader) act(action);
    else {
      void send('game:propose', { action, label });
      useStore.getState().setToast(`팀장에게 제안했습니다: ${label}`);
    }
  };
  return (
    <div className="space-y-3">
      {m.game.practice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-dashed border-emerald-500/70 bg-emerald-950/40 px-4 py-2">
          <span className="font-bold text-emerald-200">🧪 모의게임(연습) 중: 점수에 반영되지 않아요. 마음껏 눌러 보세요!</span>
          {m.me.isHost && (
            <button className="btn text-sm" onClick={() => void send('match:skip', {})}>
              연습 끝내고 본게임 시작
            </button>
          )}
        </div>
      )}
      <View view={m.game.view as never} match={m} act={act} decide={decide} />
    </div>
  );
}

/** 색약 보조: 색 정보를 글자로도 표시 (game-ui-ux: 색만으로 정보 전달 금지) */
function ColorLabelToggle() {
  const on = useStore((s) => s.colorLabels);
  const toggle = useStore((s) => s.toggleColorLabels);
  return (
    <button className={`btn px-2 py-1 text-xs ${on ? 'btn-primary' : ''}`} aria-pressed={on} onClick={toggle} title="카드 색을 글자로도 보여줍니다">
      🎨 색 이름 {on ? '켜짐' : '꺼짐'}
    </button>
  );
}

/**
 * 시상대 (2위-1위-3위). ui/podium 이미지가 있으면 그 위에 엠블럼과 순위를 얹고,
 * 없으면 코드로 그린 시상대를 쓴다.
 * 블록 좌표(%)는 podium 이미지(1536x1024)의 실제 블록 위치를 측정한 값: left/width = 가로, top = 윗면, front = 앞면 시작
 */
const PODIUM_SLOTS = [
  { left: 7.3, width: 28.1, top: 40, front: 45, place: 2 },
  { left: 35.6, width: 28.8, top: 20, front: 25, place: 1 },
  { left: 64.6, width: 28.1, top: 52, front: 57, place: 3 },
];
const REVEAL_DELAY = [0.5, 1, 0];

function Podium({ teams }: { teams: (TeamView | undefined)[] }) {
  const img = useAssetUrl('ui.podium');
  if (!img) {
    const heights = ['h-24', 'h-36', 'h-16'];
    return (
      <div className="flex items-end justify-center gap-3">
        {teams.map((t, i) =>
          t ? (
            <div key={t.id} className="reveal-row flex w-32 flex-col items-center gap-1" style={{ animationDelay: `${REVEAL_DELAY[i]}s` }}>
              <TeamEmblem team={t} size={i === 1 ? 64 : 48} />
              <span className="font-game max-w-full truncate text-lg" style={{ color: t.color }}>
                {t.name}
              </span>
              <div className={`font-game flex w-full items-start justify-center rounded-t-xl border-2 border-champagne-300/70 bg-gradient-to-b from-champagne-600/70 to-champagne-950 pt-2 text-3xl text-champagne-50 ${heights[i]}`}>
                {PODIUM_SLOTS[i]!.place}
              </div>
            </div>
          ) : (
            <div key={i} className="w-32" />
          ),
        )}
      </div>
    );
  }
  return (
    <div className="relative mx-auto mt-14 aspect-[3/2] w-full max-w-[460px]">
      <img src={img} alt="" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
      {PODIUM_SLOTS.map((slot, i) => {
        const t = teams[i];
        return (
          <div key={slot.place} className="absolute inset-y-0" style={{ left: `${slot.left}%`, width: `${slot.width}%` }}>
            <div className="gold-text font-game absolute inset-x-0 text-center text-[clamp(1.5rem,6vw,3rem)] leading-none" style={{ top: `${slot.front + 6}%` }}>
              {slot.place}
            </div>
            {t && (
              <div className="reveal-row absolute inset-x-0 flex flex-col items-center gap-1" style={{ bottom: `${100 - slot.top + 2}%`, animationDelay: `${REVEAL_DELAY[i]}s` }}>
                <TeamEmblem team={t} size={slot.place === 1 ? 60 : 46} />
                <span className="font-game max-w-full truncate px-1 text-lg" style={{ color: t.color }}>
                  {t.name}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 효과음 / BGM 켜고 끄기 */
export function SoundToggles() {
  const sfxOn = useStore((s) => s.sfxOn);
  const bgmOn = useStore((s) => s.bgmOn);
  const toggleSfx = useStore((s) => s.toggleSfx);
  const toggleBgm = useStore((s) => s.toggleBgm);
  return (
    <div className="flex gap-1">
      <button className={`btn px-2 py-1 text-xs ${sfxOn ? 'btn-primary' : ''}`} aria-pressed={sfxOn} onClick={toggleSfx} title="효과음 켜기/끄기">
        {sfxOn ? '🔊' : '🔇'} 효과음
      </button>
      <button className={`btn px-2 py-1 text-xs ${bgmOn ? 'btn-primary' : ''}`} aria-pressed={bgmOn} onClick={toggleBgm} title="배경음악 켜기/끄기 (음악 파일이 있을 때)">
        🎵 BGM
      </button>
    </div>
  );
}

/** 게임 중 왼쪽 아래 베프핑: 상황에 따라 표정과 대사가 바뀜 */
function MascotDock() {
  const m = useMatch();
  const mood = usePlayingMood(m);
  const line = useMoodLine(mood);
  return (
    <div className="panel hidden items-center gap-2 p-3 lg:flex">
      <Mascot mood={mood} size={84} />
      <Bubble className="flex-1 text-sm">{line}</Bubble>
    </div>
  );
}

/** 접힌 채팅: 새 메시지 수와 팀원 제안 수 표시 */
function ChatCollapsed() {
  const chat = useStore((s) => s.chat);
  const toggle = useStore((s) => s.toggleChat);
  const m = useMatch();
  // 접은 순간 이후에 온 메시지만 센다
  const [base] = useState(() => chat.length);
  const unread = chat.slice(base).filter((c) => c.channel !== 'system').length;
  const proposals = m.phase === 'playing' && m.currentGame?.decisionMode === 'LEADER' ? m.proposals.length : 0;
  return (
    <button className="btn flex h-full min-h-24 w-full flex-col items-center justify-start gap-2 px-1 py-3 text-sm" onClick={toggle} aria-label={`채팅 펼치기, 새 메시지 ${unread}개`}>
      <span className="text-2xl">💬</span>
      <span className="[writing-mode:vertical-rl]">채팅 펼치기</span>
      {unread > 0 && <span className="unread rounded-full bg-rose-500 px-1.5 text-xs text-white">{unread}</span>}
      {proposals > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-xs text-ink">💡{proposals}</span>}
    </button>
  );
}

export function Match() {
  const m = useMatch();
  useMatchFx(m);
  const chatOpen = useStore((s) => s.chatOpen);
  const toggleChat = useStore((s) => s.toggleChat);
  const gameDeadline = m.phase === 'playing' ? m.deadline : null;
  const shift = m.settings.mode === 'shift' ? m.settings.shift : null;
  const myTeam = teamOf(m, m.me.teamId);
  const myRank = myTeam ? [...m.teams].sort((a, b) => b.score - a.score).findIndex((t) => t.id === myTeam.id) + 1 : 0;
  return (
    <div className="flex min-h-full flex-col lg:h-full">
      <Countdown m={m} />
      <StartFlash m={m} />
      <header className="flex flex-wrap items-center gap-3 border-b-2 border-champagne-700/60 bg-gradient-to-b from-[#1c1824] to-[#0b0d16] px-4 py-2 shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
        <Logo className="h-9" />
        <span className="pill text-xs text-slate-200">
          <span className="rounded-full bg-slate-800 px-1.5">{shift ? '⏱' : '🏢'}</span>
          {shift ? `시프트 기록전 · ${shift.name}${shift.rehearsal ? ' · 리허설' : ''}` : '오피스 대항전'}
        </span>
        {m.phase !== 'finished' && m.currentGame && (
          <div className="flex items-center gap-2">
            <span className="ribbon py-0.5 text-sm">
              GAME {m.roundIndex + 1}/{m.totalRounds}
            </span>
            <span className="font-game text-lg text-champagne-100">{m.currentGame.name}</span>
            {m.game?.practice && m.phase === 'playing' && <span className="font-game rounded-md bg-emerald-700 px-2 py-0.5 text-xs">🧪 모의게임</span>}
          </div>
        )}
        <div className="flex-1" />
        {myTeam && !shift && (
          <span className="pill text-sm" title="우리 팀 누적 승점과 현재 순위">
            <Icon id="ui.point" emoji="⭐" size={20} />
            <ScoreNumber value={myTeam.score} className="text-lg text-amber-300" />
            <span className="text-xs text-slate-400">승점 · {myRank}위</span>
          </span>
        )}
        {gameDeadline !== null && <Timer deadline={gameDeadline} big />}
        <SoundToggles />
        <ColorLabelToggle />
        <span className="text-sm text-slate-400">
          방 <span className="font-mono text-cyan-300">{m.code}</span>
        </span>
      </header>
      <div className={`grid flex-1 gap-3 p-3 lg:min-h-0 ${chatOpen ? 'lg:grid-cols-[260px_1fr_320px]' : 'lg:grid-cols-[260px_1fr_64px]'}`}>
        <aside className="order-2 flex flex-col gap-3 lg:order-1 lg:overflow-y-auto">
          <Scoreboard />
          {m.phase === 'playing' && <MascotDock />}
        </aside>
        <main className={`order-1 min-w-0 lg:order-2 ${m.phase === 'howto' ? 'lg:min-h-0 lg:overflow-hidden' : 'lg:overflow-y-auto'}`}>
          {m.phase === 'howto' && <HowTo />}
          {m.phase === 'playing' && <GameStage />}
          {m.phase === 'practiceDone' && <PracticeDone />}
          {m.phase === 'result' && <RoundResult />}
          {m.phase === 'finished' && <Final />}
        </main>
        <aside className="order-3 flex min-h-96 flex-col gap-3 lg:min-h-0">
          {chatOpen ? (
            <>
              <button className="btn hidden self-end px-2 py-0.5 text-xs lg:block" onClick={toggleChat} aria-label="채팅 접기">
                채팅 접기 ▶
              </button>
              <ProposalBoard />
              <Chat />
            </>
          ) : (
            <>
              <div className="lg:hidden">
                <ProposalBoard />
              </div>
              <div className="hidden h-full lg:block">
                <ChatCollapsed />
              </div>
              <div className="flex min-h-96 flex-col lg:hidden">
                <Chat />
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
