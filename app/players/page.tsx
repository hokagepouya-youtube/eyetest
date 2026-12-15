import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import type { Player, Manager } from "@/lib/types";

const POSITION_ORDER = ["GK", "DEF", "MID", "FWD"];

const POSITION_META: Record<string, { label: string; color: string }> = {
  GK:  { label: "Goalkeepers", color: "#facc15" },
  DEF: { label: "Defenders",   color: "#60a5fa" },
  MID: { label: "Midfielders", color: "#4ade80" },
  FWD: { label: "Forwards",    color: "#f87171" },
};

function ratingColor(r: number) {
  if (r >= 8)   return "#4ade80";
  if (r >= 6.5) return "#facc15";
  if (r >= 5)   return "#fb923c";
  return "#f87171";
}

const RANK_STYLES: Record<number, { badge: string; text: string }> = {
  1: { badge: "#C9A84C", text: "#000" },
  2: { badge: "#A8A8A8", text: "#000" },
  3: { badge: "#9E6240", text: "#fff" },
};

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const isRankings = view === "rankings";

  const supabase = await createClient();
  const [{ data: players }, { data: managers }] = await Promise.all([
    supabase.from("players").select("*").eq("active", true).order("squad_number"),
    supabase.from("managers").select("*").eq("active", true),
  ]);

  const MIN_MATCHES = 5;

  // ── Rankings: fetch all community ratings (non-N/A) ──
  type RankedPlayer = Player & { season_avg: number; matches_rated: number };
  let rankedPlayers: RankedPlayer[] = [];
  let unqualifiedPlayers: RankedPlayer[] = [];

  if (isRankings && players) {
    // Fetch match_id so we can count distinct matches per player
    const { data: allRatings } = await supabase
      .from("player_ratings")
      .select("player_id, match_id, rating")
      .eq("is_na", false);

    if (allRatings) {
      // Group ratings by player → match → list of ratings
      const byPlayer: Record<string, Record<string, number[]>> = {};
      for (const r of allRatings) {
        if (r.rating == null) continue;
        if (!byPlayer[r.player_id]) byPlayer[r.player_id] = {};
        if (!byPlayer[r.player_id][r.match_id]) byPlayer[r.player_id][r.match_id] = [];
        byPlayer[r.player_id][r.match_id].push(Number(r.rating));
      }

      const playerMap = new Map<string, Player>(
        (players as Player[]).map((p) => [p.id, p])
      );

      const all: RankedPlayer[] = Object.entries(byPlayer)
        .map(([pid, matchMap]) => {
          const player = playerMap.get(pid);
          if (!player) return null;

          // Average each match first, then average those match-averages
          const matchAvgs = Object.values(matchMap).map(
            (ratings) => ratings.reduce((s, r) => s + r, 0) / ratings.length
          );
          const seasonAvg = matchAvgs.reduce((s, a) => s + a, 0) / matchAvgs.length;

          return {
            ...player,
            season_avg: Math.round(seasonAvg * 10) / 10,
            matches_rated: matchAvgs.length,
          };
        })
        .filter((p): p is RankedPlayer => p !== null)
        .sort((a, b) => b.season_avg - a.season_avg);

      rankedPlayers    = all.filter((p) => p.matches_rated >= MIN_MATCHES);
      unqualifiedPlayers = all
        .filter((p) => p.matches_rated < MIN_MATCHES)
        .sort((a, b) => b.season_avg - a.season_avg);
    }
  }

  const grouped = POSITION_ORDER.map((pos) => ({
    pos,
    meta: POSITION_META[pos],
    players: (players ?? []).filter((p: Player) => p.position === pos),
  })).filter((g) => g.players.length > 0);

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-1 h-8 shrink-0" style={{ background: "#DC052D" }} />
          <h1
            className="text-4xl text-white tracking-[0.18em] leading-none"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {isRankings ? "RANKINGS" : "SQUAD"}
          </h1>
          <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
          <span
            className="text-[12px] text-white/50 tracking-[0.25em] uppercase shrink-0"
            style={{ fontFamily: "var(--font-condensed)" }}
          >
            {players?.length ?? 0} players
          </span>
        </div>

        {/* Squad / Rankings toggle */}
        <div className="flex gap-2 pl-5">
          <Link
            href="/players"
            className="px-4 py-1.5 rounded-lg text-[10px] font-bold tracking-[0.2em] uppercase transition-all"
            style={{
              background: !isRankings ? "rgba(255,255,255,0.10)" : "transparent",
              border: `1px solid ${!isRankings ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.07)"}`,
              color: !isRankings ? "#fff" : "rgba(255,255,255,0.3)",
              fontFamily: "var(--font-condensed)",
            }}
          >
            Squad
          </Link>
          <Link
            href="/players?view=rankings"
            className="px-4 py-1.5 rounded-lg text-[10px] font-bold tracking-[0.2em] uppercase transition-all"
            style={{
              background: isRankings ? "rgba(255,255,255,0.10)" : "transparent",
              border: `1px solid ${isRankings ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.07)"}`,
              color: isRankings ? "#fff" : "rgba(255,255,255,0.3)",
              fontFamily: "var(--font-condensed)",
            }}
          >
            Rankings
          </Link>
        </div>
      </div>

      {/* ── Rankings view ── */}
      {isRankings && (
        <div>
          {rankedPlayers.length === 0 ? (
            <div className="text-center py-24">
              <p
                className="text-[48px] leading-none text-white/[0.05] tracking-[0.15em] mb-3"
                style={{ fontFamily: "var(--font-display)" }}
              >
                NO DATA
              </p>
              <p
                className="text-[11px] text-white/15 tracking-[0.3em] uppercase"
                style={{ fontFamily: "var(--font-condensed)" }}
              >
                Rate some players first
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {rankedPlayers.map((player, idx) => {
                const rank = idx + 1;
                const rankStyle = RANK_STYLES[rank];
                const posStyle = POSITION_META[player.position ?? "MID"] ?? POSITION_META.MID;

                return (
                  <Link key={player.id} href={`/players/${player.id}`}>
                    <div
                      className="flex items-center gap-5 rounded-xl px-5 py-4 group transition-all duration-200 hover:scale-[1.01]"
                      style={{
                        background: "#111111",
                        border: "1px solid rgba(255,255,255,0.05)",
                        boxShadow: rank <= 3 ? `0 0 20px ${ratingColor(player.season_avg)}18` : "none",
                      }}
                    >
                      {/* Rank */}
                      <div className="w-10 shrink-0 text-center">
                        {rankStyle ? (
                          <span
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[14px] font-bold"
                            style={{
                              background: rankStyle.badge,
                              color: rankStyle.text,
                              fontFamily: "var(--font-condensed)",
                            }}
                          >
                            {rank}
                          </span>
                        ) : (
                          <span
                            className="text-[16px] font-bold tabular-nums"
                            style={{
                              color: "rgba(255,255,255,0.35)",
                              fontFamily: "var(--font-condensed)",
                            }}
                          >
                            {rank}
                          </span>
                        )}
                      </div>

                      {/* Photo */}
                      <div
                        className="w-16 h-16 rounded-full overflow-hidden shrink-0"
                        style={{ background: "#1A1A1A", border: `1.5px solid ${posStyle.color}40` }}
                      >
                        {player.photo_url ? (
                          <img
                            src={player.photo_url}
                            alt={player.name}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: "center 10%" }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span
                              className="text-white/10 text-[12px]"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {player.squad_number ?? "?"}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Name + meta */}
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-white font-bold text-[16px] leading-tight tracking-[0.06em] truncate"
                          style={{ fontFamily: "var(--font-condensed)" }}
                        >
                          {player.name.toUpperCase()}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-sm tracking-widest"
                            style={{
                              color: posStyle.color,
                              background: `${posStyle.color}18`,
                              fontFamily: "var(--font-condensed)",
                            }}
                          >
                            {player.position ?? "—"}
                          </span>
                          <span
                            className="text-[11px] text-white/45 tracking-wider"
                            style={{ fontFamily: "var(--font-condensed)" }}
                          >
                            {player.matches_rated} {player.matches_rated === 1 ? "match" : "matches"}
                          </span>
                        </div>
                      </div>

                      {/* Season avg */}
                      <div className="text-right shrink-0">
                        <span
                          className="text-4xl tabular-nums leading-none"
                          style={{
                            fontFamily: "var(--font-display)",
                            color: ratingColor(player.season_avg),
                          }}
                        >
                          {player.season_avg.toFixed(1)}
                        </span>
                        <p
                          className="text-[11px] text-white/40 tracking-widest uppercase mt-0.5"
                          style={{ fontFamily: "var(--font-condensed)" }}
                        >
                          avg
                        </p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* ── Not yet qualified ── */}
          {unqualifiedPlayers.length > 0 && (
            <div className="mt-10">
              <div className="flex items-center gap-3 mb-4 pl-1">
                <div className="w-0.5 h-4 rounded-full shrink-0" style={{ background: "rgba(255,255,255,0.15)" }} />
                <span
                  className="text-[12px] font-bold tracking-[0.35em] uppercase"
                  style={{ color: "rgba(255,255,255,0.45)", fontFamily: "var(--font-condensed)" }}
                >
                  Not yet qualified
                </span>
                <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.05)" }} />
                <span
                  className="text-[11px] text-white/40 tracking-widest shrink-0"
                  style={{ fontFamily: "var(--font-condensed)" }}
                >
                  min. {MIN_MATCHES} matches required
                </span>
              </div>

              <div className="space-y-2">
                {unqualifiedPlayers.map((player) => {
                  const posStyle = POSITION_META[player.position ?? "MID"] ?? POSITION_META.MID;
                  return (
                    <Link key={player.id} href={`/players/${player.id}`}>
                      <div
                        className="flex items-center gap-5 rounded-xl px-5 py-4 group transition-all duration-200 hover:scale-[1.01]"
                        style={{
                          background: "#0D0D0D",
                          border: "1px solid rgba(255,255,255,0.04)",
                        }}
                      >
                        {/* No rank number — dashes instead */}
                        <div className="w-10 shrink-0 text-center">
                          <span
                            className="text-[14px]"
                            style={{ color: "rgba(255,255,255,0.18)", fontFamily: "var(--font-condensed)" }}
                          >
                            —
                          </span>
                        </div>

                        {/* Photo */}
                        <div
                          className="w-16 h-16 rounded-full overflow-hidden shrink-0"
                          style={{ background: "#1A1A1A", border: "1px solid rgba(255,255,255,0.08)" }}
                        >
                          {player.photo_url ? (
                            <img
                              src={player.photo_url}
                              alt={player.name}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: "center 10%" }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <span
                                className="text-white/10 text-[12px]"
                                style={{ fontFamily: "var(--font-display)" }}
                              >
                                {player.squad_number ?? "?"}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Name + meta */}
                        <div className="flex-1 min-w-0">
                          <p
                            className="font-bold text-[16px] leading-tight tracking-[0.06em] truncate"
                            style={{ color: "rgba(255,255,255,0.45)", fontFamily: "var(--font-condensed)" }}
                          >
                            {player.name.toUpperCase()}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span
                              className="text-[11px] font-bold px-2 py-0.5 rounded-sm tracking-widest"
                              style={{
                                color: posStyle.color,
                                background: `${posStyle.color}12`,
                                fontFamily: "var(--font-condensed)",
                              }}
                            >
                              {player.position ?? "—"}
                            </span>
                            <span
                              className="text-[11px] text-white/35 tracking-wider"
                              style={{ fontFamily: "var(--font-condensed)" }}
                            >
                              {player.matches_rated} / {MIN_MATCHES} matches
                            </span>
                          </div>
                        </div>

                        {/* Season avg — muted */}
                        <div className="text-right shrink-0">
                          <span
                            className="text-4xl tabular-nums leading-none"
                            style={{
                              fontFamily: "var(--font-display)",
                              color: "rgba(255,255,255,0.25)",
                            }}
                          >
                            {player.season_avg.toFixed(1)}
                          </span>
                          <p
                            className="text-[11px] text-white/30 tracking-widest uppercase mt-0.5"
                            style={{ fontFamily: "var(--font-condensed)" }}
                          >
                            avg
                          </p>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Squad grid view ── */}
      {!isRankings && (
        <>
          {grouped.map(({ pos, meta, players: groupPlayers }) => (
            <section key={pos} className="mb-10">
              <div className="flex items-center gap-3 mb-4 pl-1">
                <div className="w-0.5 h-4 rounded-full shrink-0" style={{ background: meta.color }} />
                <span
                  className="text-[10px] font-bold tracking-[0.35em] uppercase"
                  style={{ color: meta.color, fontFamily: "var(--font-condensed)" }}
                >
                  {meta.label}
                </span>
                <div className="flex-1 h-px" style={{ background: `${meta.color}18` }} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {groupPlayers.map((player: Player) => (
                  <Link key={player.id} href={`/players/${player.id}`}>
                    <div
                      className="relative overflow-hidden rounded-xl group cursor-pointer transition-all duration-200 hover:scale-[1.02]"
                      style={{
                        background: "#111111",
                        border: "1px solid rgba(255,255,255,0.05)",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
                      }}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-[2px] z-10"
                        style={{ background: meta.color, opacity: 0.7 }}
                      />
                      <div
                        className="relative overflow-hidden"
                        style={{ aspectRatio: "3/4", background: "#161616" }}
                      >
                        {player.photo_url ? (
                          <img
                            src={player.photo_url}
                            alt={player.name}
                            loading="lazy"
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span
                              className="text-white/[0.05] select-none"
                              style={{ fontFamily: "var(--font-display)", fontSize: "56px" }}
                            >
                              {player.squad_number ?? "?"}
                            </span>
                          </div>
                        )}
                        <div
                          className="absolute bottom-0 left-0 right-0 h-2/3 pointer-events-none"
                          style={{
                            background: "linear-gradient(to top, #111111 15%, rgba(17,17,17,0.5) 55%, transparent)",
                          }}
                        />
                        <div
                          className="absolute bottom-2 left-2.5 z-10 leading-none"
                          style={{
                            color: meta.color,
                            fontFamily: "var(--font-display)",
                            fontSize: "11px",
                            opacity: 0.6,
                          }}
                        >
                          {player.squad_number != null ? `#${player.squad_number}` : ""}
                        </div>
                      </div>
                      <div className="px-2.5 py-2.5">
                        <p
                          className="text-white text-[11px] font-bold leading-tight tracking-[0.06em] truncate"
                          style={{ fontFamily: "var(--font-condensed)" }}
                        >
                          {player.name.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}

          {/* Coaching staff */}
          {managers && managers.length > 0 && (
            <section className="mb-10">
              <div className="flex items-center gap-3 mb-4 pl-1">
                <div className="w-0.5 h-4 rounded-full shrink-0" style={{ background: "#C9A84C" }} />
                <span
                  className="text-[10px] font-bold tracking-[0.35em] uppercase"
                  style={{ color: "#C9A84C", fontFamily: "var(--font-condensed)" }}
                >
                  Coaching Staff
                </span>
                <div className="flex-1 h-px" style={{ background: "rgba(201,168,76,0.15)" }} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {(managers as Manager[]).map((manager) => (
                  <Link key={manager.id} href={`/players/manager/${manager.id}`}>
                    <div
                      className="relative overflow-hidden rounded-xl group cursor-pointer transition-all duration-200 hover:scale-[1.02]"
                      style={{
                        background: "#111111",
                        border: "1px solid rgba(255,255,255,0.05)",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
                      }}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-[2px] z-10"
                        style={{ background: "#C9A84C", opacity: 0.7 }}
                      />
                      <div
                        className="relative overflow-hidden"
                        style={{ aspectRatio: "3/4", background: "#161616" }}
                      >
                        {manager.photo_url ? (
                          <img
                            src={manager.photo_url}
                            alt={manager.name}
                            loading="lazy"
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span
                              className="text-white/[0.05] select-none"
                              style={{ fontFamily: "var(--font-display)", fontSize: "48px" }}
                            >
                              MGR
                            </span>
                          </div>
                        )}
                        <div
                          className="absolute bottom-0 left-0 right-0 h-2/3 pointer-events-none"
                          style={{
                            background: "linear-gradient(to top, #111111 15%, rgba(17,17,17,0.5) 55%, transparent)",
                          }}
                        />
                        <div
                          className="absolute bottom-2 left-2.5 z-10 leading-none text-[10px]"
                          style={{ color: "#C9A84C", fontFamily: "var(--font-display)", opacity: 0.6 }}
                        >
                          MGR
                        </div>
                      </div>
                      <div className="px-2.5 py-2.5">
                        <p
                          className="text-white text-[11px] font-bold leading-tight tracking-[0.06em] truncate"
                          style={{ fontFamily: "var(--font-condensed)" }}
                        >
                          {manager.name.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(!players || players.length === 0) && (
            <div className="text-center py-24">
              <p
                className="text-[72px] leading-none text-white/[0.05] tracking-[0.15em]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                NO PLAYERS
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
