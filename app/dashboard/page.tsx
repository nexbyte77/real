"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import AppShell from "@/app/components/AppShell";
import {
  ApiError,
  EXAM_LABELS,
  api,
  formatDate,
  type HistoryItem,
  type Leaderboard,
  type Progress,
  type TopicProgress,
} from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [progressRes, historyRes, boardRes] = await Promise.all([
          api.progress(),
          api.history(8),
          api.leaderboard(8),
        ]);
        if (cancelled) return;
        setProgress(progressRes);
        setHistory(historyRes.history);
        setBoard(boardRes);
      } catch (caught) {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError(caught instanceof ApiError ? caught.message : "Ma'lumotlarni yuklab bo'lmadi.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const domains = useMemo(() => {
    const groups = new Map<string, TopicProgress[]>();
    progress?.topics.forEach((topic) => {
      const list = groups.get(topic.domain) ?? [];
      list.push(topic);
      groups.set(topic.domain, list);
    });
    return [...groups.entries()];
  }, [progress]);

  return (
    <AppShell>
      <div className="lr-page-head">
        <div>
          <span className="lr-eyebrow">Dashboard</span>
          <h1 className="lr-title">O&apos;z natijalaringiz</h1>
          <p className="lr-sub">XP, streak va mavzular bo&apos;yicha o&apos;zlashtirish shu yerda jamlanadi.</p>
        </div>
        <div className="lr-actions">
          <Link href="/practice" className="lr-btn lr-btn-primary">
            Mashqni boshlash
          </Link>
          <Link href="/practice?exam=ielts-writing" className="lr-btn lr-btn-ghost">
            IELTS Writing
          </Link>
        </div>
      </div>

      {error ? (
        <div className="lr-alert lr-alert-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="lr-grid lr-grid-4" style={{ marginBottom: 16 }}>
        <div className="lr-stat">
          <div className="lr-stat-value">{progress?.xp ?? 0}</div>
          <div className="lr-stat-label">XP</div>
          <div className="lr-stat-note">{board ? `Reytingda #${board.me.rank}` : "\u00a0"}</div>
        </div>
        <div className="lr-stat">
          <div className="lr-stat-value">{progress?.streakDays ?? 0}</div>
          <div className="lr-stat-label">Kunlik streak</div>
        </div>
        <div className="lr-stat">
          <div className="lr-stat-value">{progress?.totals.accuracy ?? 0}%</div>
          <div className="lr-stat-label">Aniqlik</div>
        </div>
        <div className="lr-stat">
          <div className="lr-stat-value">{progress?.totals.sessions ?? 0}</div>
          <div className="lr-stat-label">Yakunlangan mashq</div>
        </div>
      </div>

      <div className="lr-grid lr-grid-2">
        <section className="lr-card">
          <div className="lr-card-head">
            <h2 className="lr-card-title">Mavzular bo&apos;yicha progress</h2>
            <span className="lr-pill">{progress?.totals.correct ?? 0} to&apos;g&apos;ri</span>
          </div>

          {loading ? (
            <p className="lr-empty">Yuklanmoqda...</p>
          ) : domains.length ? (
            domains.map(([domain, topics]) => (
              <div key={domain} style={{ marginBottom: 18 }}>
                <div className="lr-pill" style={{ marginBottom: 4 }}>
                  {domain}
                </div>
                {topics.map((topic) => (
                  <div key={`${topic.domain}-${topic.topic}`} className="lr-topic">
                    <div className="lr-topic-head">
                      <span>{topic.topic}</span>
                      <span>
                        {topic.correct}/{topic.attempted} · {topic.accuracy}%
                      </span>
                    </div>
                    <div className="lr-bar">
                      <div className="lr-bar-fill" style={{ width: `${topic.accuracy}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ))
          ) : (
            <p className="lr-empty">Hali mashq qilinmagan. Birinchi testni boshlang.</p>
          )}
        </section>

        <section className="lr-card">
          <div className="lr-card-head">
            <h2 className="lr-card-title">Leaderboard</h2>
            <span className="lr-pill">Top 8</span>
          </div>
          {board?.leaders.length ? (
            <div className="lr-rank-list">
              {board.leaders.map((entry) => (
                <div key={entry.id} className={`lr-rank-item${entry.isMe ? " is-me" : ""}`}>
                  <span className="lr-rank-no">{entry.rank}</span>
                  <span className="lr-rank-name">
                    {entry.name}
                    {entry.isMe ? " (siz)" : ""}
                  </span>
                  <span className="lr-rank-xp">{entry.xp} XP</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="lr-empty">Reyting hali bo&apos;sh.</p>
          )}
        </section>
      </div>

      <section className="lr-card" style={{ marginTop: 16 }}>
        <div className="lr-card-head">
          <h2 className="lr-card-title">Oxirgi mashqlar</h2>
          <Link href="/practice" className="lr-btn lr-btn-ghost lr-btn-sm">
            Yangi mashq
          </Link>
        </div>

        {history.length ? (
          <div className="lr-table-wrap">
            <table className="lr-table">
              <thead>
                <tr>
                  <th>Sana</th>
                  <th>Imtihon</th>
                  <th>Domen</th>
                  <th>Natija</th>
                  <th>Aniqlik</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => {
                  const accuracy = item.total ? Math.round((item.correct / item.total) * 100) : 0;
                  return (
                    <tr key={item.id}>
                      <td>{formatDate(item.finished_at)}</td>
                      <td>{EXAM_LABELS[item.exam] ?? item.exam}</td>
                      <td>{item.domain ?? "Aralash"}</td>
                      <td>
                        {item.correct}/{item.total}
                      </td>
                      <td>{accuracy}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="lr-empty">Hali yakunlangan mashq yo&apos;q.</p>
        )}
      </section>
    </AppShell>
  );
}
