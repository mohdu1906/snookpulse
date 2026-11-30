// Pure read helpers over a match object `m`.

export const playerName = (m, pid) => (m && m.players[pid] ? m.players[pid].name : '?');

export const teamIndexOf = (m, pid) => (m.mode === 'team' ? m.teams.findIndex((t) => t.pids.includes(pid)) : -1);

export const teamTotal = (m, team) => team.pids.reduce((sum, id) => sum + m.stats[id].pts, 0);

/** Score that counts toward the target for whoever owns `pid` (team total in team mode). */
export const sideScore = (m, pid) => {
  const ti = teamIndexOf(m, pid);
  return ti >= 0 ? teamTotal(m, m.teams[ti]) : m.stats[pid].pts;
};

/**
 * Who plays next. Team mode alternates teams and rotates players inside each team;
 * individual mode follows the setup order.
 * @returns {{ pid: string, ti: number }}
 */
export function nextPlayer(m) {
  if (m.mode === 'team') {
    const ti = (teamIndexOf(m, m.active) + 1) % m.teams.length;
    const t = m.teams[ti];
    return { pid: t.pids[t.ptr % t.pids.length], ti };
  }
  const i = m.order.indexOf(m.active);
  return { pid: m.order[(i + 1) % m.order.length], ti: -1 };
}

/** Every player id in turn order (teams grouped). */
export const allPlayerIds = (m) => (m.mode === 'team' ? m.teams.flatMap((t) => t.pids) : m.order.slice());

export const hasActivity = (m) => !!m && m.log.some((e) => e.k === 'pot' || e.k === 'foul');
