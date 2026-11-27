"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ApiError, api, setToken } from "@/lib/api";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result =
        mode === "login"
          ? await api.login({ email, password })
          : await api.register({ email, name, password });
      if (result.token) setToken(result.token);
      router.replace(result.user.role === "admin" ? "/admin" : "/dashboard");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Kutilmagan xato. Qayta urinib ko'ring.");
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
  }

  return (
    <div className="lr-app lr-auth-wrap">
      <div className="lr-auth-card">
        <Link href="/" className="lr-brand" style={{ marginBottom: 26 }}>
          <span className="lr-brand-mark">L</span>
          <span>
            Lions <small>Study Room</small>
          </span>
        </Link>

        <div className="lr-card" style={{ marginTop: 24 }}>
          <h1 className="lr-auth-title">{mode === "login" ? "Tizimga kirish" : "Ro'yxatdan o'tish"}</h1>
          <p className="lr-auth-sub">
            {mode === "login"
              ? "Mashqni davom ettirish uchun akkauntingizga kiring."
              : "Bepul akkaunt yarating — natijalar, XP va streak saqlanadi."}
          </p>

          {error ? (
            <div className="lr-alert lr-alert-error" role="alert">
              {error}
            </div>
          ) : null}

          <form className="lr-form" onSubmit={submit}>
            {mode === "register" ? (
              <div className="lr-field">
                <label className="lr-label" htmlFor="name">
                  Ism
                </label>
                <input
                  id="name"
                  className="lr-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ismingiz"
                  autoComplete="name"
                  required
                  minLength={2}
                />
              </div>
            ) : null}

            <div className="lr-field">
              <label className="lr-label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                className="lr-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="siz@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="lr-field">
              <label className="lr-label" htmlFor="password">
                Parol
              </label>
              <input
                id="password"
                className="lr-input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === "register" ? "Kamida 8 belgi" : "••••••••"}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                required
                minLength={mode === "register" ? 8 : 1}
              />
            </div>

            <button type="submit" className="lr-btn lr-btn-primary lr-btn-block" disabled={busy}>
              {busy ? "Kutilmoqda..." : mode === "login" ? "Kirish" : "Akkaunt yaratish"}
            </button>
          </form>

          <p className="lr-auth-switch">
            {mode === "login" ? (
              <>
                Akkauntingiz yo&apos;qmi?{" "}
                <button type="button" onClick={() => switchMode("register")}>
                  Ro&apos;yxatdan o&apos;tish
                </button>
              </>
            ) : (
              <>
                Allaqachon ro&apos;yxatdan o&apos;tganmisiz?{" "}
                <button type="button" onClick={() => switchMode("login")}>
                  Kirish
                </button>
              </>
            )}
          </p>
        </div>

        <Link href="/" className="lr-auth-back">
          ← Bosh sahifaga qaytish
        </Link>
      </div>
    </div>
  );
}
