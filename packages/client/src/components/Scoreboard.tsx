import { useMatch } from '../store';
import { Icon, SectionTitle, TeamEmblem } from './common';
import { send } from '../socket';

export function Scoreboard() {
  const m = useMatch();
  const sorted = [...m.teams].sort((a, b) => b.score - a.score);
  if (m.settings.mode === 'shift') {
    const team = m.teams[0];
    return (
      <div className="space-y-3">
        <div className="panel p-3">
          <SectionTitle>⏱ 우리 시프트 기록</SectionTitle>
          {team && (
            <div className="mb-2 flex items-center gap-2">
              <TeamEmblem team={team} size={28} />
              <span className="font-bold" style={{ color: team.color }}>
                {team.name}
              </span>
              <span className="text-xs text-slate-400">{team.members.length}명</span>
            </div>
          )}
          <div className="space-y-1 text-sm">
            {m.settings.gameIds.map((g, i) => {
              const h = m.history.find((x) => x.gameId === g);
              return (
                <div key={g} className={`flex justify-between rounded-lg px-2 py-1 ${i === m.roundIndex && m.phase !== 'finished' ? 'bg-champagne-950/50' : 'bg-slate-800/50'}`}>
                  <span>{m.availableGames.find((x) => x.id === g)?.name}</span>
                  <span className="font-mono font-bold text-amber-300">{h?.record ? h.record.score : '-'}</span>
                </div>
              );
            })}
          </div>
        </div>
        {team && (
          <div className="panel p-3 text-xs">
            <div className="mb-1 font-bold text-slate-400">팀원</div>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5">
              {team.members.map((pid) => {
                const p = m.players.find((x) => x.id === pid);
                return p ? (
                  <span key={pid} className={`inline-flex items-center gap-0.5 ${p.connected ? 'text-slate-300' : 'text-slate-500 line-through'}`}>
                    {team.leaderId === pid && <Icon id="ui.crown" emoji="👑" size={12} />}
                    {p.name}
                    {pid === m.me.playerId && <span className="text-champagne-400">(나)</span>}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="panel p-3">
      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <Icon id="ui.point" emoji="⭐" size={16} /> 누적 승점
        </span>
      </SectionTitle>
      <div className="space-y-2">
        {sorted.map((t, i) => (
          <div
            key={t.id}
            className={`rounded-xl border p-2 ${t.id === m.me.teamId ? 'border-champagne-500/70 bg-champagne-950/30' : 'border-slate-800 bg-slate-900/50'}`}
          >
            <div className="flex items-center gap-2">
              <span className="w-4 text-center text-xs font-bold text-slate-400">{i + 1}</span>
              <TeamEmblem team={t} size={28} />
              <span className="flex-1 truncate font-bold" style={{ color: t.color }}>
                {t.name}
              </span>
              <span className="font-mono text-lg font-black text-amber-300">{t.score}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 pl-6 text-xs">
              {t.members.map((pid) => {
                const p = m.players.find((x) => x.id === pid);
                if (!p) return null;
                return (
                  <span key={pid} className={`inline-flex items-center gap-0.5 ${p.connected ? 'text-slate-300' : 'text-slate-500 line-through'}`}>
                    {t.leaderId === pid && <Icon id="ui.crown" emoji="👑" size={12} />}
                    {p.isBot && <Icon id="ui.bot" emoji="🤖" size={12} />}
                    {p.name}
                    {pid === m.me.playerId && <span className="text-champagne-400">(나)</span>}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 팀장 결정 게임에서 팀원 제안 목록 */
export function ProposalBoard() {
  const m = useMatch();
  if (m.phase !== 'playing' || m.currentGame?.decisionMode !== 'LEADER') return null;
  const team = m.teams.find((t) => t.id === m.me.teamId);
  return (
    <div className="panel p-3">
      <SectionTitle>💡 팀원 제안</SectionTitle>
      <div className="mb-2 text-xs text-slate-400">
        {m.me.isLeader ? '당신이 이번 게임의 팀장입니다. 제안을 눌러 바로 채택할 수 있어요.' : `팀장: ${m.players.find((p) => p.id === team?.leaderId)?.name ?? '-'} · 게임 화면에서 고르면 팀장에게 제안됩니다.`}
      </div>
      {m.proposals.length === 0 ? (
        <div className="text-xs text-slate-500">아직 제안이 없습니다.</div>
      ) : (
        <div className="space-y-1">
          {m.proposals.map((p) => (
            <div key={p.playerId} className="flex items-center gap-2 rounded-lg bg-slate-800/70 px-2 py-1 text-sm">
              <span className="text-slate-400">{m.players.find((x) => x.id === p.playerId)?.name}</span>
              <span className="flex-1 font-semibold">{p.label}</span>
              {m.me.isLeader && (
                <button className="btn btn-primary px-2 py-0.5 text-xs" onClick={() => void send('game:action', { action: p.action })}>
                  채택
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
