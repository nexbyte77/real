"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import AppShell from "@/app/components/AppShell";
import {
  ApiError,
  DIFFICULTY_LABELS,
  EXAM_LABELS,
  SAT_DOMAINS,
  api,
  fileUrl,
  type AnswerResult,
  type FinishResult,
  type PracticeSession,
  type Question,
  type WritingResult,
} from "@/lib/api";

type Phase = "setup" | "running" | "result" | "writing" | "writingDone";
type Answered = AnswerResult & { selected: number };

const EXAMS = [
  { value: "sat", label: "SAT" },
  { value: "national", label: "National Certificate (History)" },
  { value: "ielts-writing", label: "IELTS Writing Task 1" },
  { value: "mixed", label: "Aralash — barcha savollar" },
];

const CHOICE_KEYS = ["A", "B", "C", "D", "E", "F"];

function clock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function PracticePage() {
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("setup");
  const [exam, setExam] = useState("sat");
  const [domain, setDomain] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [count, setCount] = useState(10);

  const [session, setSession] = useState<PracticeSession | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answered>>({});
  const [finish, setFinish] = useState<FinishResult | null>(null);
  const [seconds, setSeconds] = useState(0);

  const [writingList, setWritingList] = useState<Question[]>([]);
  const [writingQuestion, setWritingQuestion] = useState<Question | null>(null);
  const [essay, setEssay] = useState("");
  const [writingResult, setWritingResult] = useState<WritingResult | null>(null);

  const [domains, setDomains] = useState<{ exam: string; domain: string; total: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // `?exam=ielts-writing` havolasi uchun (dashboard'dagi tezkor tugma).
    const requested = new URLSearchParams(window.location.search).get("exam");
    if (requested && EXAMS.some((item) => item.value === requested)) setExam(requested);

    api
      .domains()
      .then((res) => setDomains(res.domains))
      .catch((caught: unknown) => {
        if (caught instanceof ApiError && caught.status === 401) router.replace("/login");
      });
  }, [router]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const domainOptions = useMemo(() => {
    const available = domains
      .filter((item) => exam === "mixed" || item.exam === exam)
      .map((item) => item.domain);
    const list = available.length ? [...new Set(available)] : exam === "sat" ? SAT_DOMAINS : [];
    return list.sort((a, b) => a.localeCompare(b));
  }, [domains, exam]);

  const question = session?.questions[index] ?? null;
  const total = session?.questions.length ?? 0;

  function handleError(caught: unknown) {
    if (caught instanceof ApiError && caught.status === 401) {
      router.replace("/login");
      return;
    }
    setError(caught instanceof ApiError ? caught.message : "Xatolik yuz berdi. Qayta urinib ko'ring.");
  }

  async function start() {
    setBusy(true);
    setError("");
    setFinish(null);
    setAnswers({});
    setResult(null);
    setSelected(null);
    setSeconds(0);

    try {
      if (exam === "ielts-writing") {
        const res = await api.questions({ exam: "ielts-writing", limit: 20 });
        setWritingList(res.questions);
        setWritingQuestion(res.questions[0] ?? null);
        setWritingResult(null);
        setEssay("");
        if (!res.questions.length) {
          setError("IELTS Writing topshirig'i topilmadi. Admin paneldan qo'shishingiz mumkin.");
          return;
        }
        setPhase("writing");
        return;
      }

      const res = await api.startPractice({
        exam: exam === "mixed" ? undefined : exam,
        domain: domain || undefined,
        difficulty: difficulty || undefined,
        count,
      });
      setSession(res);
      setIndex(0);
      setPhase("running");
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function checkAnswer() {
    if (!session || !question || selected === null) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.answer(session.sessionId, {
        questionId: question.id,
        selectedIndex: selected,
      });
      setResult(res);
      setAnswers((current) => ({ ...current, [question.id]: { ...res, selected } }));
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function nextQuestion() {
    if (!session) return;
    if (index + 1 < total) {
      setIndex(index + 1);
      setSelected(null);
      setResult(null);
      return;
    }
    await finishSession();
  }

  async function finishSession() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.finishPractice(session.sessionId);
      setFinish(res);
      setPhase("result");
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function submitEssay() {
    if (!writingQuestion) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.submitWriting({ questionId: writingQuestion.id, essay });
      setWritingResult(res);
      setPhase("writingDone");
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    setSession(null);
    setFinish(null);
    setAnswers({});
    setResult(null);
    setSelected(null);
    setIndex(0);
    setWritingResult(null);
    setEssay("");
    setPhase("setup");
  }

  const wordCount = essay.trim() ? essay.trim().split(/\s+/).length : 0;

  return (
    <AppShell>
      <div className="lr-page-head">
        <div>
          <span className="lr-eyebrow">Mashq</span>
          <h1 className="lr-title">Test rejimi</h1>
          <p className="lr-sub">
            Bluebook uslubidagi interfeys: savol → javob → izoh. Har bir to&apos;g&apos;ri javob XP beradi.
          </p>
        </div>
        {phase !== "setup" ? (
          <div className="lr-actions">
            <button type="button" className="lr-btn lr-btn-ghost" onClick={restart} disabled={busy}>
              Yangi mashq
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="lr-alert lr-alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {phase === "setup" ? (
        <section className="lr-card" style={{ maxWidth: 640 }}>
          <div className="lr-card-head">
            <h2 className="lr-card-title">Mashqni sozlash</h2>
          </div>
          <div className="lr-form">
            <div className="lr-field">
              <label className="lr-label" htmlFor="exam">
                Imtihon
              </label>
              <select
                id="exam"
                className="lr-select"
                value={exam}
                onChange={(event) => {
                  setExam(event.target.value);
                  setDomain("");
                }}
              >
                {EXAMS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {exam !== "ielts-writing" ? (
              <div className="lr-form-row">
                <div className="lr-field">
                  <label className="lr-label" htmlFor="domain">
                    Domen
                  </label>
                  <select
                    id="domain"
                    className="lr-select"
                    value={domain}
                    onChange={(event) => setDomain(event.target.value)}
                  >
                    <option value="">Barchasi</option>
                    {domainOptions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lr-field">
                  <label className="lr-label" htmlFor="difficulty">
                    Qiyinlik
                  </label>
                  <select
                    id="difficulty"
                    className="lr-select"
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value)}
                  >
                    <option value="">Barchasi</option>
                    {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lr-field">
                  <label className="lr-label" htmlFor="count">
                    Savollar soni
                  </label>
                  <select
                    id="count"
                    className="lr-select"
                    value={count}
                    onChange={(event) => setCount(Number(event.target.value))}
                  >
                    {[5, 10, 15, 20, 30].map((value) => (
                      <option key={value} value={value}>
                        {value} ta
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="lr-hint">
                Writing Task 1 rejimida rasm va topshiriq matni ko&apos;rsatiladi, siz insho yozasiz (kamida 50
                belgi).
              </p>
            )}

            <button type="button" className="lr-btn lr-btn-primary" onClick={start} disabled={busy}>
              {busy ? "Tayyorlanmoqda..." : "Boshlash"}
            </button>
          </div>
        </section>
      ) : null}

      {phase === "running" && session && question ? (
        <>
          <div className="lr-exam-bar">
            <div className="lr-exam-bar-left">
              <span className="lr-exam-name">{EXAM_LABELS[exam] ?? exam}</span>
              <span className="lr-chip">{question.domain}</span>
              <span className="lr-chip">{DIFFICULTY_LABELS[question.difficulty] ?? question.difficulty}</span>
            </div>
            <div className="lr-exam-bar-right">
              <div className="lr-dots">
                {session.questions.map((item, position) => {
                  const answered = Boolean(answers[item.id]);
                  return (
                    <span
                      key={item.id}
                      className={`lr-dot${position === index ? " is-current" : ""}${answered ? " is-done" : ""}`}
                    >
                      {position + 1}
                    </span>
                  );
                })}
              </div>
              <span className="lr-timer">{clock(seconds)}</span>
            </div>
          </div>

          <section className="lr-q-card">
            <div className="lr-q-meta">
              <span className="lr-pill">
                Savol {index + 1} / {total}
              </span>
              <span className="lr-pill">{question.topic}</span>
            </div>

            {question.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="lr-q-image"
                src={fileUrl(question.imageUrl) ?? ""}
                alt="IELTS Writing Task 1 diagrammasi"
              />
            ) : null}

            <p className="lr-q-prompt">{question.prompt}</p>

            <div className="lr-choices">
              {question.choices.map((choice, choiceIndex) => {
                let className = "lr-choice";
                if (result) {
                  if (choiceIndex === result.answerIndex) className += " is-correct";
                  else if (choiceIndex === selected) className += " is-wrong";
                } else if (choiceIndex === selected) {
                  className += " is-selected";
                }

                return (
                  <button
                    key={`${question.id}-${choiceIndex}`}
                    type="button"
                    className={className}
                    onClick={() => setSelected(choiceIndex)}
                    disabled={Boolean(result)}
                  >
                    <span className="lr-choice-key">{CHOICE_KEYS[choiceIndex] ?? choiceIndex + 1}</span>
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>

            {result ? (
              <div className={`lr-feedback ${result.correct ? "lr-feedback-ok" : "lr-feedback-bad"}`}>
                <div className="lr-feedback-title">
                  {result.correct ? "To'g'ri javob! +" + result.xpEarned + " XP" : "Noto'g'ri javob"}
                </div>
                <p>{result.explanation ?? "Izoh qo'shilmagan."}</p>
              </div>
            ) : null}

            <div className="lr-nav-actions">
              <button type="button" className="lr-btn lr-btn-ghost" onClick={finishSession} disabled={busy}>
                Mashqni yakunlash
              </button>

              {result ? (
                <button type="button" className="lr-btn lr-btn-primary" onClick={nextQuestion} disabled={busy}>
                  {index + 1 < total ? "Keyingi savol" : "Natijani ko'rish"}
                </button>
              ) : (
                <button
                  type="button"
                  className="lr-btn lr-btn-primary"
                  onClick={checkAnswer}
                  disabled={busy || selected === null}
                >
                  Javobni tekshirish
                </button>
              )}
            </div>
          </section>
        </>
      ) : null}

      {phase === "result" && finish ? (
        <div className="lr-grid lr-grid-2">
          <section className="lr-card">
            <div className="lr-result">
              <span className="lr-eyebrow">Natija</span>
              <div className="lr-result-score">
                {finish.correct}/{finish.answered || finish.total}
              </div>
              <p className="lr-sub" style={{ margin: "12px auto 0" }}>
                Aniqlik {finish.accuracy}% · +{finish.xpEarned} XP · streak {finish.streakDays} kun
              </p>
            </div>
            <div className="lr-actions" style={{ justifyContent: "center", marginTop: 22 }}>
              <button type="button" className="lr-btn lr-btn-primary" onClick={restart}>
                Yana mashq
              </button>
              <Link href="/dashboard" className="lr-btn lr-btn-ghost">
                Dashboard
              </Link>
            </div>
          </section>

          <section className="lr-card">
            <div className="lr-card-head">
              <h2 className="lr-card-title">Javoblar tahlili</h2>
              <span className="lr-pill">{finish.total} savol</span>
            </div>
            <div className="lr-review">
              {session?.questions.map((item, position) => {
                const answered = answers[item.id];
                return (
                  <div key={item.id} className="lr-review-item">
                    <span className="lr-rank-no">{position + 1}</span>
                    <span style={{ flex: 1 }}>
                      <strong>{item.domain}</strong> · {item.topic}
                      <br />
                      <span style={{ color: answered?.correct ? "#9fe3c2" : "#ffb4b4" }}>
                        {answered ? (answered.correct ? "To'g'ri" : "Noto'g'ri") : "Javobsiz"}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}

      {phase === "writing" && writingQuestion ? (
        <section className="lr-card">
          <div className="lr-card-head">
            <h2 className="lr-card-title">IELTS Writing Task 1</h2>
            <span className="lr-pill">{writingQuestion.topic}</span>
          </div>

          {writingList.length > 1 ? (
            <div className="lr-field" style={{ marginBottom: 16 }}>
              <label className="lr-label" htmlFor="task">
                Topshiriq
              </label>
              <select
                id="task"
                className="lr-select"
                value={writingQuestion.id}
                onChange={(event) => {
                  const next = writingList.find((item) => item.id === event.target.value);
                  if (next) setWritingQuestion(next);
                }}
              >
                {writingList.map((item, position) => (
                  <option key={item.id} value={item.id}>
                    {position + 1}. {item.topic}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {writingQuestion.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="lr-q-image"
              src={fileUrl(writingQuestion.imageUrl) ?? ""}
              alt="IELTS Writing Task 1 diagrammasi"
            />
          ) : (
            <p className="lr-hint">Bu topshiriq uchun rasm yuklanmagan.</p>
          )}

          <p className="lr-q-prompt" style={{ marginTop: 16 }}>
            {writingQuestion.prompt}
          </p>

          <div className="lr-field">
            <label className="lr-label" htmlFor="essay">
              Insho
            </label>
            <textarea
              id="essay"
              className="lr-textarea"
              style={{ minHeight: 240 }}
              value={essay}
              onChange={(event) => setEssay(event.target.value)}
              placeholder="Kirish, umumiy trend, asosiy raqamlar va taqqoslash..."
            />
            <div className={`lr-wordcount${wordCount >= 50 ? " is-ok" : ""}`}>{wordCount} so'z</div>
          </div>

          <div className="lr-actions" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="lr-btn lr-btn-primary"
              onClick={submitEssay}
              disabled={busy || wordCount < 50}
            >
              {busy ? "Yuborilmoqda..." : "Inshoni topshirish"}
            </button>
            <button type="button" className="lr-btn lr-btn-ghost" onClick={restart} disabled={busy}>
              Bekor qilish
            </button>
          </div>
        </section>
      ) : null}

      {phase === "writingDone" && writingResult ? (
        <section className="lr-card" style={{ maxWidth: 560 }}>
          <div className="lr-result">
            <span className="lr-eyebrow">Topshirildi</span>
            <div className="lr-result-score" style={{ fontSize: 54 }}>
              +{writingResult.xpEarned} XP
            </div>
            <p className="lr-sub" style={{ margin: "12px auto 0" }}>
              {writingResult.wordCount} so&apos;z qabul qilindi. Insho admin panelda ko&apos;rinadi.
            </p>
          </div>
          <div className="lr-actions" style={{ justifyContent: "center", marginTop: 22 }}>
            <Link href="/dashboard" className="lr-btn lr-btn-primary">
              Dashboard
            </Link>
            <button type="button" className="lr-btn lr-btn-ghost" onClick={restart}>
              Yana topshiriq
            </button>
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
