/**
 * Lions Study Room — backend API klienti.
 *
 * Backend: Cloudflare Workers + Hono (backend/).
 * Manzil `NEXT_PUBLIC_API_BASE` orqali beriladi, masalan:
 *   NEXT_PUBLIC_API_BASE=https://lions-study-room-api.<account>.workers.dev
 * Bo'sh bo'lsa — so'rovlar shu domenning o'ziga (relative) ketadi.
 *
 * Sessiya ikki yo'l bilan ishlaydi: HttpOnly cookie va `Authorization: Bearer`.
 * Brauzer token'ni saqlaydi, shuning uchun frontend va API turli domenlarda
 * bo'lsa ham (Vercel + Workers) autentifikatsiya buzilmaydi.
 */

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/+$/, "");

const TOKEN_KEY = "lions_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* localStorage o'chirilgan — cookie bilan davom etamiz */
  }
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function fileUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
}

export type Role = "student" | "admin";
export type Exam = "sat" | "national" | "ielts-writing";
export type Difficulty = "easy" | "medium" | "hard";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  xp: number;
};

export type Profile = SessionUser & {
  streakDays: number;
  lastPracticeDate: string | null;
  createdAt: string | null;
};

export type Question = {
  id: string;
  exam: Exam;
  section: string;
  domain: string;
  topic: string;
  difficulty: Difficulty;
  prompt: string;
  choices: string[];
  imageKey: string | null;
  imageUrl: string | null;
};

export type AnswerResult = {
  correct: boolean;
  answerIndex: number | null;
  explanation: string | null;
  xpEarned: number;
};

export type PracticeSession = {
  sessionId: string;
  startedAt: string;
  total: number;
  questions: Question[];
};

export type FinishResult = {
  sessionId: string;
  finishedAt: string;
  total: number;
  answered: number;
  correct: number;
  accuracy: number;
  xpEarned: number;
  streakDays: number;
};

export type TopicProgress = {
  domain: string;
  topic: string;
  attempted: number;
  correct: number;
  updated_at: string;
  accuracy: number;
};

export type Progress = {
  xp: number;
  streakDays: number;
  totals: { sessions: number; attempted: number; correct: number; accuracy: number };
  topics: TopicProgress[];
};

export type HistoryItem = {
  id: string;
  exam: string;
  domain: string | null;
  total: number;
  correct: number;
  started_at: string;
  finished_at: string;
};

export type LeaderboardEntry = {
  rank: number;
  id: string;
  name: string;
  xp: number;
  streakDays: number;
  isMe: boolean;
};

export type Leaderboard = {
  me: { rank: number; xp: number };
  leaders: LeaderboardEntry[];
};

export type AdminQuestion = Question & {
  answer_index: number | null;
  explanation: string | null;
  active: number;
  image_key: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminStats = {
  users: number;
  questions: number;
  finishedAttempts: number;
  writingSubmissions: number;
};

export type WritingSubmission = {
  id: string;
  question_id: string;
  essay: string;
  word_count: number;
  created_at: string;
  student: string;
};

export type WritingResult = { submissionId: string; wordCount: number; xpEarned: number };

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: "include" });
  } catch {
    throw new ApiError("Serverga ulanib bo'lmadi. API manzilini tekshiring.", 0);
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `So'rov xatosi (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export const api = {
  register: (body: { email: string; name: string; password: string }) =>
    request<{ user: SessionUser; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ user: SessionUser; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),

  me: () => request<{ user: Profile }>("/api/auth/me"),

  domains: () => request<{ domains: { exam: string; domain: string; total: number }[] }>("/api/questions/domains"),

  questions: (params: { exam?: string; domain?: string; difficulty?: string; limit?: number } = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== "") query.set(key, String(value));
    });
    const suffix = query.toString();
    return request<{ questions: Question[] }>(`/api/questions${suffix ? `?${suffix}` : ""}`);
  },

  startPractice: (body: { exam?: string; domain?: string; difficulty?: string; count?: number }) =>
    request<PracticeSession>("/api/practice/start", { method: "POST", body: JSON.stringify(body) }),

  answer: (sessionId: string, body: { questionId: string; selectedIndex: number }) =>
    request<AnswerResult>(`/api/practice/${sessionId}/answer`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  finishPractice: (sessionId: string) =>
    request<FinishResult>(`/api/practice/${sessionId}/finish`, { method: "POST" }),

  progress: () => request<Progress>("/api/progress"),

  history: (limit = 10) => request<{ history: HistoryItem[] }>(`/api/progress/history?limit=${limit}`),

  leaderboard: (limit = 20) => request<Leaderboard>(`/api/leaderboard?limit=${limit}`),

  submitWriting: (body: { questionId: string; essay: string }) =>
    request<WritingResult>("/api/writing/submit", { method: "POST", body: JSON.stringify(body) }),

  admin: {
    stats: () => request<AdminStats>("/api/admin/stats"),

    questions: (params: { search?: string; exam?: string; all?: boolean } = {}) => {
      const query = new URLSearchParams();
      if (params.search) query.set("search", params.search);
      if (params.exam) query.set("exam", params.exam);
      if (params.all) query.set("all", "1");
      const suffix = query.toString();
      return request<{ questions: AdminQuestion[] }>(`/api/admin/questions${suffix ? `?${suffix}` : ""}`);
    },

    createQuestion: (body: Record<string, unknown>) =>
      request<{ question: AdminQuestion }>("/api/admin/questions", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    updateQuestion: (id: string, body: Record<string, unknown>) =>
      request<{ question: AdminQuestion }>(`/api/admin/questions/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),

    deleteQuestion: (id: string, hard = false) =>
      request<{ ok: boolean; deleted: string }>(`/api/admin/questions/${id}${hard ? "?hard=1" : ""}`, {
        method: "DELETE",
      }),

    uploadImage: (id: string, file: File) => {
      const form = new FormData();
      form.append("image", file);
      return request<{ imageKey: string; imageUrl: string }>(`/api/admin/questions/${id}/image`, {
        method: "POST",
        body: form,
      });
    },

    submissions: (limit = 50) =>
      request<{ submissions: WritingSubmission[] }>(`/api/admin/writing-submissions?limit=${limit}`),

    setRole: (userId: string, role: Role) =>
      request<{ ok: boolean }>(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
  },
};

export const EXAM_LABELS: Record<string, string> = {
  sat: "SAT",
  national: "National Certificate",
  "ielts-writing": "IELTS Writing",
  mixed: "Aralash",
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "Oson",
  medium: "O'rta",
  hard: "Qiyin",
};

export const SAT_DOMAINS = [
  "Algebra",
  "Advanced Math",
  "Problem Solving & Data Analysis",
  "Geometry & Trigonometry",
  "Information & Ideas",
  "Craft & Structure",
  "Expression of Ideas",
  "Standard English Conventions",
];

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("uz-UZ", { day: "2-digit", month: "short", year: "numeric" });
}
