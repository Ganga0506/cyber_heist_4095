function ordinal(rank) {
  const suffix = rank % 100 >= 11 && rank % 100 <= 13
    ? "th"
    : { 1: "st", 2: "nd", 3: "rd" }[rank % 10] ?? "th";
  return `${rank}${suffix}`;
}

export function Leaderboard({ leaders, me, session, loading, error }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">THE AGENTS WHO CRACKED IT</p>
          <h1>Leaderboard<span className="accent">.</span></h1>
          <p>Solve puzzles to climb the rankings.</p>
        </div>
        <span className="badge">GLOBAL RANKINGS</span>
      </div>
      {error ? (
        <section className="panel leaderboard-me" role="status">{error}</section>
      ) : loading ? (
        <section className="panel leaderboard-me" role="status">Loading rankings…</section>
      ) : (
        <>
          {me && (
            <section className="panel leaderboard-me" aria-label="Your ranking">
              <p className="eyebrow">YOUR POSITION</p>
              <h2>You're {ordinal(me.rank)} of {me.total_players}</h2>
              <p>{me.rank_up_message}</p>
            </section>
          )}
          <section className="panel rankings">
            <div className="section-heading">
              <h2>Agent standings</h2>
              <span className="muted">Top 100 agents</span>
            </div>
            {!leaders.length ? (
              <div className="empty">No rankings available yet. Solve a puzzle to get started.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <caption className="sr-only">Agents ranked by puzzle progress</caption>
                  <thead>
                    <tr>
                      <th scope="col">Rank</th>
                      <th scope="col">Agent</th>
                      <th scope="col">Puzzles solved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaders.map((agent) => (
                      <tr className={agent.username === session?.user.username ? "your-row" : ""} key={agent.username}>
                        <td><span className="rank">{String(agent.rank).padStart(2, "0")}</span></td>
                        <th scope="row">
                          {agent.username}{" "}
                          {agent.username === session?.user.username && <span className="badge">YOU</span>}
                        </th>
                        <td>{agent.puzzles_solved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
