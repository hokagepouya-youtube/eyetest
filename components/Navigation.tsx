"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

function getInitials(email: string): string {
  const username = email.split("@")[0];
  const parts = username.split(/[._-]/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return username.slice(0, 2).toUpperCase();
}

const MatchIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const SquadIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
  </svg>
);

const AdminIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
  </svg>
);

const SignOutIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
    <polyline points="16 17 21 12 16 7"/>
    <line x1="21" y1="12" x2="9" y2="12"/>
  </svg>
);

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      if (user) {
        supabase
          .from("profiles")
          .select("is_admin, display_name")
          .eq("id", user.id)
          .single()
          .then(({ data }) => {
            setIsAdmin(data?.is_admin ?? false);
            setDisplayName(data?.display_name ?? null);
          });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const newUser = session?.user ?? null;
      setUser(newUser);
      if (!newUser) {
        setIsAdmin(false);
        setDisplayName(null);
      } else {
        supabase
          .from("profiles")
          .select("is_admin, display_name")
          .eq("id", newUser.id)
          .single()
          .then(({ data }) => {
            setIsAdmin(data?.is_admin ?? false);
            setDisplayName(data?.display_name ?? null);
          });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  }

  if (pathname.startsWith("/auth")) return null;

  const navLinks = [
    { href: "/", label: "Match", icon: <MatchIcon /> },
    { href: "/players", label: "Squad", icon: <SquadIcon /> },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: <AdminIcon /> }] : []),
  ];

  const initials = user ? getInitials(user.email ?? "") : "?";
  const name = displayName ?? user?.email?.split("@")[0] ?? "";

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 h-screen"
        style={{ background: "#DC052D", borderRight: "1px solid rgba(0,0,0,0.2)" }}
      >
        {/* Logo */}
        <Link href="/" className="flex flex-col px-5 pt-7 pb-5">
          <div className="flex items-center gap-2.5">
            <img src="/EyeTest.png" alt="EyeTest" className="h-7 w-auto object-contain shrink-0" />
            <span
              className="text-[20px] text-white tracking-[0.18em] leading-none"
              style={{ fontFamily: "var(--font-display)" }}
            >
              EYE<span style={{ color: "rgba(255,255,255,0.5)", margin: "0 2px" }}>·</span>TEST
            </span>
          </div>
          <span
            className="text-[9px] tracking-[0.3em] uppercase mt-2 pl-9"
            style={{ color: "rgba(255,255,255,0.55)", fontFamily: "var(--font-condensed)" }}
          >
            Bayern Ratings
          </span>
        </Link>

        <div className="mx-5 mb-4" style={{ height: "1px", background: "rgba(255,255,255,0.2)" }} />

        {/* Nav links */}
        <nav className="flex-1 px-3 space-y-1">
          {user ? (
            navLinks.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-150"
                  style={{
                    background: active ? "rgba(0,0,0,0.18)" : "transparent",
                    color: active ? "#ffffff" : "rgba(255,255,255,0.65)",
                    border: active ? "1px solid rgba(0,0,0,0.15)" : "1px solid transparent",
                  }}
                >
                  {link.icon}
                  <span
                    className="text-[12px] font-bold tracking-[0.18em] uppercase"
                    style={{ fontFamily: "var(--font-condensed)" }}
                  >
                    {link.label}
                  </span>
                  {active && (
                    <div className="ml-auto w-1 h-4 rounded-full" style={{ background: "rgba(255,255,255,0.7)" }} />
                  )}
                </Link>
              );
            })
          ) : (
            <div className="space-y-2 pt-2">
              <Link
                href="/auth/login"
                className="flex items-center px-4 py-3 rounded-xl text-[12px] font-bold tracking-[0.18em] uppercase transition-all"
                style={{ color: "rgba(255,255,255,0.65)", fontFamily: "var(--font-condensed)" }}
              >
                Login
              </Link>
              <Link
                href="/auth/register"
                className="flex items-center justify-center px-4 py-3 rounded-xl text-[12px] font-bold tracking-[0.18em] uppercase"
                style={{ background: "rgba(0,0,0,0.2)", color: "#fff", fontFamily: "var(--font-condensed)" }}
              >
                Join
              </Link>
            </div>
          )}
        </nav>

        {/* User section */}
        {user && (
          <div className="p-4" style={{ borderTop: "1px solid rgba(255,255,255,0.2)" }}>
            <div className="flex items-center gap-3 px-2 mb-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                style={{ background: "rgba(0,0,0,0.25)", color: "#fff", fontFamily: "var(--font-condensed)" }}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <p
                  className="text-white text-[13px] font-bold truncate"
                  style={{ fontFamily: "var(--font-condensed)" }}
                >
                  {name}
                </p>
                <p
                  className="text-[10px] truncate"
                  style={{ color: "rgba(255,255,255,0.6)", fontFamily: "var(--font-condensed)" }}
                >
                  {user.email}
                </p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl w-full transition-all duration-150 hover:bg-black/10"
              style={{ color: "rgba(255,255,255,0.65)", fontFamily: "var(--font-condensed)" }}
            >
              <SignOutIcon />
              <span className="text-[11px] font-bold tracking-[0.18em] uppercase">Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* ── Mobile top bar ───────────────────────────────── */}
      <header
        className="lg:hidden sticky top-0 z-50 h-14 flex items-center justify-between px-4"
        style={{
          background: "rgba(8,8,8,0.97)",
          backdropFilter: "blur(16px)",
          borderBottom: "1px solid rgba(220,5,45,0.18)",
        }}
      >
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img src="/EyeTest.png" alt="EyeTest" className="h-7 w-auto object-contain" />
          <span className="text-[20px] text-white tracking-[0.18em] leading-none" style={{ fontFamily: "var(--font-display)" }}>
            EYE<span style={{ color: "#DC052D", margin: "0 2px" }}>·</span>TEST
          </span>
        </Link>

        <nav className="flex items-center gap-1">
          {user ? (
            <>
              {navLinks.map((link) => {
                const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`relative px-3 h-14 flex items-center text-[11px] font-bold tracking-[0.2em] uppercase transition-colors ${
                      active ? "text-white" : "text-white/35"
                    }`}
                    style={{ fontFamily: "var(--font-condensed)" }}
                  >
                    {link.label}
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-[2px]" style={{ background: "#DC052D" }} />
                    )}
                  </Link>
                );
              })}
              <button
                onClick={handleSignOut}
                className="ml-2 px-3 py-1.5 text-[11px] font-bold tracking-[0.15em] uppercase text-white/35 border border-white/10 rounded hover:border-white/30 hover:text-white/60 transition-all"
                style={{ fontFamily: "var(--font-condensed)" }}
              >
                Out
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="px-3 py-1.5 text-[11px] font-bold tracking-[0.15em] uppercase text-white/40" style={{ fontFamily: "var(--font-condensed)" }}>Login</Link>
              <Link href="/auth/register" className="px-3 py-1.5 text-[11px] font-bold tracking-[0.15em] uppercase text-white rounded" style={{ background: "#DC052D", fontFamily: "var(--font-condensed)" }}>Join</Link>
            </>
          )}
        </nav>
      </header>
    </>
  );
}
