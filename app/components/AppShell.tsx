"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ApiError, api, clearToken, type Profile } from "@/lib/api";

const BASE_LINKS = [
  { href: "/dashboard", label: "Bosh sahifa" },
  { href: "/practice", label: "Mashq" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .me()
      .then((res) => {
        if (!cancelled) setProfile(res.user);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 0)) {
          clearToken();
          router.replace("/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* sessiya baribir tozalanadi */
    }
    clearToken();
    router.replace("/login");
  }, [router]);

  const links = profile?.role === "admin" ? [...BASE_LINKS, { href: "/admin", label: "Admin panel" }] : BASE_LINKS;

  return (
    <div className="lr-app">
      <header className="lr-nav">
        <Link href="/" className="lr-brand">
          <span className="lr-brand-mark">L</span>
          <span>
            Lions <small>Study Room</small>
          </span>
        </Link>

        <nav className="lr-nav-links" aria-label="Asosiy navigatsiya">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`lr-nav-link${pathname === link.href ? " is-active" : ""}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="lr-nav-user">
          {profile ? (
            <>
              <span className="lr-chip">{profile.name}</span>
              <span className="lr-chip lr-chip-gold">{profile.xp} XP</span>
              <button type="button" className="lr-btn lr-btn-ghost lr-btn-sm" onClick={logout}>
                Chiqish
              </button>
            </>
          ) : (
            <Link href="/login" className="lr-btn lr-btn-ghost lr-btn-sm">
              Kirish
            </Link>
          )}
        </div>
      </header>

      <main className="lr-container">{children}</main>
    </div>
  );
}
