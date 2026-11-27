# Lions Study Room

SAT, IELTS va National Certificate imtihonlariga tayyorlanish platformasi.
Repo ikkala qismni ham saqlaydi:

| Papka | Nima |
| --- | --- |
| `/` (ildiz) | **Frontend** — Next.js 16 (App Router, React 19): landing, login, dashboard, practice, admin |
| `backend/` | **Backend** — Cloudflare Workers + Hono, D1 (SQLite) va R2 (rasmlar) |

## Sahifalar

| Yo'l | Tavsif |
| --- | --- |
| `/` | Landing (mavjud dizayn saqlangan) |
| `/login` | Kirish va ro'yxatdan o'tish |
| `/dashboard` | XP, streak, aniqlik, mavzular progressi, leaderboard, oxirgi mashqlar |
| `/practice` | Bluebook uslubidagi test: sozlash → savol → tekshirish → izoh → natija. IELTS Writing Task 1 rejimi ham shu yerda |
| `/admin` | Faqat admin: statistika, savol qo'shish/tahrirlash/o'chirish, IELTS rasm yuklash, insholar |

## Frontendni ishga tushirish

```bash
cp .env.example .env.local     # NEXT_PUBLIC_API_BASE ni backend manziliga yozing
npm install
npm run dev                    # http://localhost:3000
```

Backend lokal ishlamasa, sahifalar "Serverga ulanib bo'lmadi" xabarini beradi — avval
`backend/` ni ishga tushiring (`backend/README.md`).

## Backendni ishga tushirish

```bash
cd backend
npm install
npm run db:init      # lokal D1 sxemasi
npm run db:seed      # 10 ta namuna savol
npm run dev          # http://127.0.0.1:8787
```

Admin huquqi: `backend/wrangler.jsonc` ichidagi `vars.ADMIN_EMAILS` ga o'z emailingizni yozing —
shu email bilan ro'yxatdan o'tgan foydalanuvchi avtomatik admin bo'ladi.

Deploy:

```bash
cd backend
npx wrangler d1 create lions-db     # database_id ni wrangler.jsonc ga yozing
npx wrangler r2 bucket create lions-files
npm run db:init:remote && npm run db:seed:remote
npm run deploy                      # Worker manzilini oladi
```

So'ng frontend hostingida (masalan Vercel) `NEXT_PUBLIC_API_BASE` = Worker manzili qilib qo'ying.

## Autentifikatsiya

Backend `lions_session` HttpOnly cookie **va** `Authorization: Bearer <token>` ni qabul qiladi.
`/api/auth/login` va `/api/auth/register` javobida `token` ham qaytadi; frontend uni saqlab,
har bir so'rovda yuboradi. Shu sababli frontend va backend turli domenlarda bo'lsa ham ishlaydi.

## API

To'liq jadval: [`backend/README.md`](backend/README.md).

Qisqacha: `POST /api/auth/*`, `GET /api/questions`, `POST /api/practice/start|:id/answer|:id/finish`,
`GET /api/progress`, `GET /api/leaderboard`, `POST /api/writing/submit`, `GET/POST/PATCH/DELETE /api/admin/*`.

## Texnik eslatmalar

- Frontend hech qanday maxfiy kalitni bilmaydi — faqat `NEXT_PUBLIC_API_BASE`.
- Rasmlar R2'dan `/api/files/:key` orqali beriladi (8 MB gacha).
- Savol matni javobsiz qaytadi; `answerIndex` va `explanation` faqat javob tekshirilganda ochiladi.
