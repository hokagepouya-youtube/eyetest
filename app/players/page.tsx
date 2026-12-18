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

const MIN_MATCHES = 5;

function lastName(fullName: string): string {
  const parts = fullName.trim().split(" ");
  return parts[parts.length - 1];
}

type RankedPlayer = Player & { season_avg: number; matches_played: number };

function computeRankings(
  ratings: { player_id: string; match_id: string; rating: number | null }[] | null,
  playerMap: Map<string, Player>,
  appearancesMap: Record<string, number>
): { qualified: RankedPlayer[]; unqualified: RankedPlayer[] } {
  if (!ratings || ratings.length === 0) return { qualified: [], unqualified: [] };

  const byPlayer: Record<string, Record<string, number[]>> = {};
  for (const r of ratings) {
    if (r.rating == null) continue;
    if (!byPlayer[r.player_id]) byPlayer[r.player_id] = {};
    if (!byPlayer[r.player_id][r.match_id]) byPlayer[r.player_id][r.match_id] = [];
    byPlayer[r.player_id][r.match_id].push(Number(r.rating));
  }

  const all: RankedPlayer[] = Object.entries(byPlayer)
    .map(([pid, matchMap]) => {
      const player = playerMap.get(pid);
      if (!player) return null;
      const matchAvgs = Object.values(matchMap).map(
        (rs) => rs.reduce((s, r) => s + r, 0) / rs.length
      );
      const seasonAvg = matchAvgs.reduce((s, a) => s + a, 0) / matchAvgs.length;
      return {
        ...player,
        season_avg: Math.round(seasonAvg * 10) / 10,
        matches_played: appearancesMap[pid] ?? matchAvgs.length,
      };
    })
    .filter((p): p is RankedPlayer => p !== null)
    .sort((a, b) => b.season_avg - a.season_avg);

  return {
    qualified: all.filter((p) => p.matches_played >= MIN_MATCHES),
    unqualified: all
      .filter((p) => p.matches_played < MIN_MATCHES)
      .sort((a, b) => b.season_avg - a.season_avg),
  };
}

function RankingColumn({
  title,
  accentColor,
  qualified,
  unqualified,
  emptyMessage,
}: {
  title: string;
  accentColor: string;
  qualified: RankedPlayer[];
  unqualified: RankedPlayer[];
  emptyMessage: string;
}) {
  return (
    <div>
      {/* Column header */}
      <div
        className="flex items-center gap-2 mb-3 pb-2"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}
      >
        <div className="w-0.5 h-4 rounded-full shrink-0" style={{ background: accentColor }} />
        <span
          className="text-[11px] font-bold tracking-[0.3em] uppercase"
          style={{ color: accentColor, fontFamily: "var(--font-condensed)" }}
        >
          {title}
        </span>
      </div>

      {qualified.length === 0 ? (
        <div className="text-center py-12">
          <p
            className="text-[11px] text-white/25 tracking-[0.3em] uppercase"
            style={{ fontFamily: "var(--font-condensed)" }}
          >
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {qualified.map((player, idx) => {
            const rank = idx + 1;
            const rankStyle = RANK_STYLES[rank];
            const posStyle = POSITION_META[player.position ?? "MID"] ?? POSITION_META.MID;
            return (
              <Link key={player.id} href={`/players/${player.id}`}>
                <div
                  className="flex items-center gap-5 rounded-xl px-5 py-5 transition-all duration-200 hover:scale-[1.01]"
                  style={{
                    background: "#111111",
                    border: "1px solid rgba(255,255,255,0.05)",
                    boxShadow: rank <= 3 ? `0 0 20px ${ratingColor(player.season_avg)}18` : "none",
                  }}
                >
                  {/* Rank */}
                  <div className="w-14 shrink-0 text-center">
                    {rankStyle ? (
                      <span
                        className="inline-flex items-center justify-center w-12 h-12 rounded-full text-[20px] font-bold"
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
                        className="text-[26px] font-bold tabular-nums"
                        style={{ color: "rgba(255,255,255,0.35)", fontFamily: "var(--font-condensed)" }}
                      >
                        {rank}
                      </span>
                    )}
                  </div>

                  {/* Photo */}
                  <div
                    className="w-[88px] h-[88px] rounded-full overflow-hidden shrink-0"
                    style={{ background: "#1A1A1A", border: `2px solid ${posStyle.color}40` }}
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
                          className="text-white/10 text-[18px]"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {player.squad_number ?? "?"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Name + position + matches */}
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-white font-bold text-[22px] leading-tight tracking-[0.03em] truncate"
                      style={{ fontFamily: "var(--font-condensed)" }}
                    >
                      {player.name.toUpperCase()}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span
                        className="text-[13px] font-bold px-2 py-[2px] rounded-sm tracking-widest"
                        style={{
                          color: posStyle.color,
                          background: `${posStyle.color}18`,
                          fontFamily: "var(--font-condensed)",
                        }}
                      >
                        {player.position ?? "—"}
                      </span>
                      <span
                        className="text-[14px] text-white/40"
                        style={{ fontFamily: "var(--font-condensed)" }}
                      >
                        {player.matches_played}m
                      </span>
                    </div>
                  </div>

                  {/* Avg */}
                  <div className="shrink-0 text-right">
                    <span
                      className="text-5xl tabular-nums leading-none"
                      style={{ fontFamily: "var(--font-display)", color: ratingColor(player.season_avg) }}
                    >
                      {player.season_avg.toFixed(1)}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Not yet qualified */}
      {unqualified.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center gap-2 mb-2.5">
            <span
              className="text-[10px] font-bold tracking-[0.3em] uppercase"
              style={{ color: "rgba(255,255,255,0.3)", fontFamily: "var(--font-condensed)" }}
            >
              Not yet qualified
            </span>
            <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.04)" }} />
          </div>
          <div className="space-y-1.5">
            {unqualified.map((player) => {
              const posStyle = POSITION_META[player.position ?? "MID"] ?? POSITION_META.MID;
              return (
                <Link key={player.id} href={`/players/${player.id}`}>
                  <div
                    className="flex items-center gap-5 rounded-xl px-5 py-5 transition-all duration-200 hover:scale-[1.01]"
                    style={{ background: "#0D0D0D", border: "1px solid rgba(255,255,255,0.03)" }}
                  >
                    <div className="w-14 shrink-0 text-center">
                      <span
                        className="text-[26px]"
                        style={{ color: "rgba(255,255,255,0.18)", fontFamily: "var(--font-condensed)" }}
                      >
                        —
                      </span>
                    </div>
                    <div
                      className="w-[88px] h-[88px] rounded-full overflow-hidden shrink-0"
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
                          <span className="text-white/10 text-[18px]">{player.squad_number ?? "?"}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="font-bold text-[22px] leading-tight tracking-[0.03em] truncate"
                        style={{ color: "rgba(255,255,255,0.4)", fontFamily: "var(--font-condensed)" }}
                      >
                        {player.name.toUpperCase()}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span
                          className="text-[13px] font-bold px-2 py-[2px] rounded-sm"
                          style={{
                            color: posStyle.color,
                            background: `${posStyle.color}12`,
                            fontFamily: "var(--font-condensed)",
                          }}
                        >
                          {player.position ?? "—"}
                        </span>
                        <span className="text-[14px] text-white/30" style={{ fontFamily: "var(--font-condensed)" }}>
                          {player.matches_played}/{MIN_MATCHES}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <span
                        className="text-5xl tabular-nums leading-none"
                        style={{ fontFamily: "var(--font-display)", color: "rgba(255,255,255,0.22)" }}
                      >
                        {player.season_avg.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const isRankings = view === "rankings";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: players }, { data: managers }] = await Promise.all([
    supabase.from("players").select("*").eq("active", true).order("squad_number"),
    supabase.from("managers").select("*").eq("active", true),
  ]);

  let communityQualified: RankedPlayer[] = [];
  let communityUnqualified: RankedPlayer[] = [];
  let personalQualified: RankedPlayer[] = [];
  let personalUnqualified: RankedPlayer[] = [];

  if (isRankings && players) {
    const playerMap = new Map<string, Player>(
      (players as Player[]).map((p) => [p.id, p])
    );

    // Fetch ratings + lineup appearances all in parallel
    const [{ data: communityRatings }, { data: userRatings }, { data: lineupData }] = await Promise.all([
      supabase
        .from("player_ratings")
        .select("player_id, match_id, rating")
        .eq("is_na", false),
      user
        ? supabase
            .from("player_ratings")
            .select("player_id, match_id, rating")
            .eq("user_id", user.id)
            .eq("is_na", false)
        : Promise.resolve({ data: [] as { player_id: string; match_id: string; rating: number | null }[] }),
      supabase
        .from("match_lineups")
        .select("player_id")
        .neq("role", "unused"),
    ]);

    // Build appearances map: player_id → starts + sub appearances
    const appearancesMap: Record<string, number> = {};
    for (const l of lineupData ?? []) {
      appearancesMap[l.player_id] = (appearancesMap[l.player_id] ?? 0) + 1;
    }

    const community = computeRankings(communityRatings, playerMap, appearancesMap);
    communityQualified = community.qualified;
    communityUnqualified = community.unqualified;

    const personal = computeRankings(userRatings, playerMap, appearancesMap);
    personalQualified = personal.qualified;
    personalUnqualified = personal.unqualified;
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

      {/* ── Rankings view: side-by-side personal + community ── */}
      {isRankings && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <RankingColumn
            title="Your Rankings"
            accentColor="#60a5fa"
            qualified={personalQualified}
            unqualified={personalUnqualified}
            emptyMessage={user ? "Rate some players first" : "Sign in to see your rankings"}
          />
          <RankingColumn
            title="Community"
            accentColor="#DC052D"
            qualified={communityQualified}
            unqualified={communityUnqualified}
            emptyMessage="No ratings yet"
          />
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
                            fontSize: "30px",
                            opacity: 0.6,
                          }}
                        >
                          {player.squad_number != null ? `#${player.squad_number}` : ""}
                        </div>
                      </div>
                      <div className="px-3 py-3">
                        <p
                          className="text-white text-[20px] font-bold leading-tight tracking-[0.06em]"
                          style={{ fontFamily: "var(--font-condensed)" }}
                        >
                          {lastName(player.name).toUpperCase()}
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
                          className="absolute bottom-2 left-2.5 z-10 leading-none text-[28px]"
                          style={{ color: "#C9A84C", fontFamily: "var(--font-display)", opacity: 0.6 }}
                        >
                          MGR
                        </div>
                      </div>
                      <div className="px-3 py-3">
                        <p
                          className="text-white text-[20px] font-bold leading-tight tracking-[0.06em]"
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
