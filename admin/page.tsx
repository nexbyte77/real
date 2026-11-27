"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AppShell from "@/app/components/AppShell";
import {
  ApiError,
  DIFFICULTY_LABELS,
  EXAM_LABELS,
  SAT_DOMAINS,
  api,
  fileUrl,
  formatDate,
  type AdminQuestion,
  type AdminStats,
  type WritingSubmission,
} from "@/lib/api";

type Tab = "questions" | "editor" | "writing";

type FormState = {
  exam: string;
  section: string;
  domain: string;
  topic: string;
  difficulty: string;
  prompt: string;
  choices: string;
  answerIndex: string;
  explanation: string;
};

const EMPTY_FORM: FormState = {
  exam: "sat",
  section: "reading-writing",
  domain: "Algebra",
  topic: "",
  difficulty: "medium",
  prompt: "",
  choices: "",
  answerIndex: "0",
  explanation: "",
};

const EXAM_OPTIONS = ["sat", "national", "ielts-writing"];

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("questions");

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [submissions, setSubmissions] = useState<WritingSubmission[]>([]);

  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("");

  const [editing, setEditing] = useState<AdminQuestion | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const handleError = useCallback((caught: unknown) => {
    if (caught instanceof ApiError && (caught.status === 401 || caught.status === 403)) {
      setDenied(true);
      setError(caught.status === 403 ? "Bu sahifa faqat admin uchun." : "Avval tizimga kiring.");
      return;
    }
    setError(caught instanceof ApiError ? caught.message : "Xatolik yuz berdi.");
  }, []);

  const loadQuestions = useCallback(async () => {
    try {
      const res = await api.admin.questions({ search: search || undefined, exam: examFilter || undefined, all: true });
      setQuestions(res.questions);
    } catch (caught) {
      handleError(caught);
    }
  }, [search, examFilter, handleError]);

  useEffect(() => {
    let cancelled = false;
    api.admin
      .stats()
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .catch((caught: unknown) => {
        if (!cancelled) handleError(caught);
      });
    return () => {
      cancelled = true;
    };
  }, [handleError]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  async function loadSubmissions() {
    try {
      const res = await api.admin.submissions(50);
      setSubmissions(res.submissions);
    } catch (caught) {
      handleError(caught);
    }
  }

  useEffect(() => {
    if (tab === "writing") void loadSubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError("");
    setNotice("");
    setTab("editor");
  }

  function startEdit(question: AdminQuestion) {
    setEditing(question);
    setForm({
      exam: question.exam,
      section: question.section,
      domain: question.domain,
      topic: question.topic,
      difficulty: question.difficulty,
      prompt: question.prompt,
      choices: question.choices.join("\n"),
      answerIndex: String(question.answer_index ?? 0),
      explanation: question.explanation ?? "",
    });
    setError("");
    setNotice("");
    setTab("editor");
  }

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");

    const choices = form.choices
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      exam: form.exam,
      section: form.section,
      domain: form.domain.trim(),
      topic: form.topic.trim(),
      difficulty: form.difficulty,
      prompt: form.prompt,
      choices,
      explanation: form.explanation.trim() || null,
      answerIndex: form.exam === "ielts-writing" ? null : Number(form.answerIndex),
    };

    try {
      if (editing) {
        await api.admin.updateQuestion(editing.id, payload);
        setNotice("Savol yangilandi.");
      } else {
        await api.admin.createQuestion(payload);
        setNotice("Yangi savol qo'shildi.");
      }
      setEditing(null);
      setForm(EMPTY_FORM);
      await loadQuestions();
      setTab("questions");
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function remove(question: AdminQuestion) {
    if (!window.confirm("Bu savol o'chirilsinmi? (soft delete — bazada qoladi)")) return;
    setBusy(true);
    setError("");
    try {
      await api.admin.deleteQuestion(question.id);
      setNotice("Savol o'chirildi.");
      await loadQuestions();
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(question: AdminQuestion, file: File) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api.admin.uploadImage(question.id, file);
      setNotice(`Rasm yuklandi: ${res.imageKey}`);
      await loadQuestions();
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="lr-page-head">
        <div>
          <span className="lr-eyebrow">Admin</span>
          <h1 className="lr-title">Boshqaruv paneli</h1>
          <p className="lr-sub">Savollar, IELTS Writing rasmlari va topshirilgan insholar.</p>
        </div>
        <div className="lr-actions">
          <button type="button" className="lr-btn lr-btn-primary" onClick={startCreate}>
            + Yangi savol
          </button>
        </div>
      </div>

      {error ? (
        <div className="lr-alert lr-alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="lr-alert lr-alert-ok" role="status">
          {notice}
        </div>
      ) : null}

      {denied ? (
        <div className="lr-card">
          <h2 className="lr-card-title">Ruxsat yo&apos;q</h2>
          <p className="lr-sub">
            Bu sahifa faqat admin foydalanuvchilar uchun. Admin huquqi backend&apos;dagi{" "}
            <code>ADMIN_EMAILS</code> ro&apos;yxati orqali beriladi.
          </p>
          <Link href="/dashboard" className="lr-btn lr-btn-ghost" style={{ marginTop: 16 }}>
            Dashboard
          </Link>
        </div>
      ) : (
        <>
          <div className="lr-grid lr-grid-4" style={{ marginBottom: 18 }}>
            <div className="lr-stat">
              <div className="lr-stat-value">{stats?.users ?? 0}</div>
              <div className="lr-stat-label">Foydalanuvchi</div>
            </div>
            <div className="lr-stat">
              <div className="lr-stat-value">{stats?.questions ?? 0}</div>
              <div className="lr-stat-label">Faol savol</div>
            </div>
            <div className="lr-stat">
              <div className="lr-stat-value">{stats?.finishedAttempts ?? 0}</div>
              <div className="lr-stat-label">Yakunlangan mashq</div>
            </div>
            <div className="lr-stat">
              <div className="lr-stat-value">{stats?.writingSubmissions ?? 0}</div>
              <div className="lr-stat-label">Insho</div>
            </div>
          </div>

          <div className="lr-tabs">
            <button
              type="button"
              className={`lr-tab${tab === "questions" ? " is-active" : ""}`}
              onClick={() => setTab("questions")}
            >
              Savollar
            </button>
            <button
              type="button"
              className={`lr-tab${tab === "editor" ? " is-active" : ""}`}
              onClick={() => setTab("editor")}
            >
              {editing ? "Tahrirlash" : "Yangi savol"}
            </button>
            <button
              type="button"
              className={`lr-tab${tab === "writing" ? " is-active" : ""}`}
              onClick={() => setTab("writing")}
            >
              Insholar
            </button>
          </div>

          {tab === "questions" ? (
            <section className="lr-card">
              <div className="lr-form-row" style={{ marginBottom: 16 }}>
                <div className="lr-field">
                  <label className="lr-label" htmlFor="search">
                    Qidirish
                  </label>
                  <input
                    id="search"
                    className="lr-input"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Savol matni, mavzu yoki domen"
                  />
                </div>
                <div className="lr-field">
                  <label className="lr-label" htmlFor="exam-filter">
                    Imtihon
                  </label>
                  <select
                    id="exam-filter"
                    className="lr-select"
                    value={examFilter}
                    onChange={(event) => setExamFilter(event.target.value)}
                  >
                    <option value="">Barchasi</option>
                    {EXAM_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {EXAM_LABELS[value] ?? value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {questions.length ? (
                <div className="lr-q-list">
                  {questions.map((question) => (
                    <div key={question.id} className="lr-q-item">
                      <div className="lr-q-item-main">
                        <div>
                          <span className="lr-badge">{EXAM_LABELS[question.exam] ?? question.exam}</span>
                          <span className="lr-badge">{question.domain}</span>
                          <span className={`lr-badge lr-badge-${question.difficulty}`}>
                            {DIFFICULTY_LABELS[question.difficulty] ?? question.difficulty}
                          </span>
                          {question.active ? null : <span className="lr-badge lr-badge-muted">o&apos;chirilgan</span>}
                        </div>
                        <p>{question.prompt}</p>
                        <p style={{ color: "#8a99ad", fontSize: 13 }}>
                          {question.topic} · {question.choices.length} variant ·{" "}
                          {question.answer_index === null ? "yozma topshiriq" : `javob: ${question.answer_index + 1}`}
                          {question.image_key ? " · rasm bor" : ""}
                        </p>
                      </div>

                      <div className="lr-q-item-actions">
                        <button
                          type="button"
                          className="lr-btn lr-btn-ghost lr-btn-sm"
                          onClick={() => startEdit(question)}
                        >
                          Tahrirlash
                        </button>
                        <label className="lr-btn lr-btn-ghost lr-btn-sm" style={{ cursor: "pointer" }}>
                          Rasm
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void uploadImage(question, file);
                              event.target.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="lr-btn lr-btn-danger lr-btn-sm"
                          onClick={() => void remove(question)}
                          disabled={busy}
                        >
                          O&apos;chirish
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lr-empty">Savol topilmadi.</p>
              )}
            </section>
          ) : null}

          {tab === "editor" ? (
            <section className="lr-card" style={{ maxWidth: 760 }}>
              <div className="lr-card-head">
                <h2 className="lr-card-title">{editing ? "Savolni tahrirlash" : "Yangi savol"}</h2>
                {editing ? (
                  <button type="button" className="lr-btn lr-btn-ghost lr-btn-sm" onClick={startCreate}>
                    Tozalash
                  </button>
                ) : null}
              </div>

              <div className="lr-form">
                <div className="lr-form-row">
                  <div className="lr-field">
                    <label className="lr-label" htmlFor="f-exam">
                      Imtihon
                    </label>
                    <select
                      id="f-exam"
                      className="lr-select"
                      value={form.exam}
                      onChange={(event) => update("exam", event.target.value)}
                    >
                      {EXAM_OPTIONS.map((value) => (
                        <option key={value} value={value}>
                          {EXAM_LABELS[value] ?? value}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lr-field">
                    <label className="lr-label" htmlFor="f-section">
                      Bo&apos;lim
                    </label>
                    <input
                      id="f-section"
                      className="lr-input"
                      value={form.section}
                      onChange={(event) => update("section", event.target.value)}
                      placeholder="math | reading-writing | history | writing-task1"
                    />
                  </div>

                  <div className="lr-field">
                    <label className="lr-label" htmlFor="f-difficulty">
                      Qiyinlik
                    </label>
                    <select
                      id="f-difficulty"
                      className="lr-select"
                      value={form.difficulty}
                      onChange={(event) => update("difficulty", event.target.value)}
                    >
                      {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="lr-form-row">
                  <div className="lr-field">
                    <label className="lr-label" htmlFor="f-domain">
                      Domen
                    </label>
                    <input
                      id="f-domain"
                      className="lr-input"
                      value={form.domain}
                      onChange={(event) => update("domain", event.target.value)}
                      list="lr-domains"
                    />
                    <datalist id="lr-domains">
                      {SAT_DOMAINS.map((value) => (
                        <option key={value} value={value} />
                      ))}
                      <option value="History" />
                      <option value="Writing Task 1" />
                    </datalist>
                  </div>

                  <div className="lr-field">
                    <label className="lr-label" htmlFor="f-topic">
                      Mavzu
                    </label>
                    <input
                      id="f-topic"
                      className="lr-input"
                      value={form.topic}
                      onChange={(event) => update("topic", event.target.value)}
                      placeholder="Linear equations"
                    />
                  </div>
                </div>

                <div className="lr-field">
                  <label className="lr-label" htmlFor="f-prompt">
                    Savol matni
                  </label>
                  <textarea
                    id="f-prompt"
                    className="lr-textarea"
                    value={form.prompt}
                    onChange={(event) => update("prompt", event.target.value)}
                  />
                </div>

                {form.exam !== "ielts-writing" ? (
                  <>
                    <div className="lr-field">
                      <label className="lr-label" htmlFor="f-choices">
                        Variantlar (har bir qatorda bittasi)
                      </label>
                      <textarea
                        id="f-choices"
                        className="lr-textarea"
                        value={form.choices}
                        onChange={(event) => update("choices", event.target.value)}
                        placeholder={"3\n5\n7\n15"}
                      />
                    </div>

                    <div className="lr-field">
                      <label className="lr-label" htmlFor="f-answer">
                        To&apos;g&apos;ri javob raqami (1 dan boshlab)
                      </label>
                      <input
                        id="f-answer"
                        className="lr-input"
                        type="number"
                        min={1}
                        value={Number(form.answerIndex) + 1}
                        onChange={(event) =>
                          update("answerIndex", String(Math.max(0, Number(event.target.value) - 1)))
                        }
                      />
                    </div>
                  </>
                ) : (
                  <p className="lr-hint">
                    IELTS Writing topshirig&apos;i uchun variant va javob kerak emas — rasmni savol
                    saqlangandan keyin &quot;Rasm&quot; tugmasi bilan yuklang.
                  </p>
                )}

                <div className="lr-field">
                  <label className="lr-label" htmlFor="f-explanation">
                    Izoh (explanation)
                  </label>
                  <textarea
                    id="f-explanation"
                    className="lr-textarea"
                    style={{ minHeight: 90 }}
                    value={form.explanation}
                    onChange={(event) => update("explanation", event.target.value)}
                  />
                </div>

                <div className="lr-actions">
                  <button type="button" className="lr-btn lr-btn-primary" onClick={save} disabled={busy}>
                    {busy ? "Saqlanmoqda..." : editing ? "Saqlash" : "Qo'shish"}
                  </button>
                  <button type="button" className="lr-btn lr-btn-ghost" onClick={() => setTab("questions")}>
                    Bekor qilish
                  </button>
                </div>
              </div>

              {editing && editing.image_key ? (
                <p className="lr-hint" style={{ marginTop: 16 }}>
                  Mavjud rasm:{" "}
                  <a href={fileUrl(`/api/files/${editing.image_key}`) ?? "#"} target="_blank" rel="noreferrer">
                    ko&apos;rish
                  </a>
                </p>
              ) : null}
            </section>
          ) : null}

          {tab === "writing" ? (
            <section className="lr-card">
              <div className="lr-card-head">
                <h2 className="lr-card-title">Topshirilgan insholar</h2>
                <button type="button" className="lr-btn lr-btn-ghost lr-btn-sm" onClick={() => void loadSubmissions()}>
                  Yangilash
                </button>
              </div>

              {submissions.length ? (
                <div className="lr-q-list">
                  {submissions.map((item) => (
                    <div key={item.id} className="lr-q-item">
                      <div className="lr-q-item-main">
                        <div>
                          <span className="lr-badge">{item.student}</span>
                          <span className="lr-badge lr-badge-muted">{item.word_count} so&apos;z</span>
                          <span className="lr-badge lr-badge-muted">{formatDate(item.created_at)}</span>
                        </div>
                        <details style={{ marginTop: 8 }}>
                          <summary style={{ cursor: "pointer", color: "#6fb0e8", fontSize: 14 }}>
                            Inshoni o&apos;qish
                          </summary>
                          <p style={{ whiteSpace: "pre-wrap" }}>{item.essay}</p>
                        </details>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lr-empty">Hali insho topshirilmagan.</p>
              )}
            </section>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
