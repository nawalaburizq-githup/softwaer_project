# UniMarket — React + Node.js/Express

```
unimarket-react/
├── server/   Express API  (PostgreSQL on Neon + MongoDB Atlas)
└── client/   React (Vite) interface
```

## 1. Databases
1. **Neon:** run your `docs/database/schema.sql` in the Neon SQL editor, then insert a few rows into `universities` and `majors`.
2. **Atlas:** collections `notifications` and `activity_logs` are created automatically.

## 2. Server
```
cd server
cp .env.example .env      # fill in YOUR connection strings (never commit .env)
npm install
npm test
npm run dev               # http://localhost:4000
```
Neon note: use `?sslmode=require` only — remove `&channel_binding=require` (the `pg` driver does not support it).
`ADMIN_EMAIL` / `ADMIN_PASSWORD` create the first ADMIN when the server starts.

## 3. Client
```
cd client
npm install
npm run dev               # http://localhost:5173  (calls to /api are proxied to :4000)
```

## 4. Deploy (one service)
```
cd client && npm run build
cp -r dist ../server/public
cd ../server && npm start
```
On Render: root directory `server`, build `npm install`, start `npm start`, and add the same variables as in `.env`.

## 5. API summary
| Path | Who |
|---|---|
| POST /api/auth/register, /login · GET /api/me | public / logged in |
| GET /api/products?q=&categoryId=&offerType=&majorId=&maxPrice=&page=&size= | public (ranked, paged) |
| GET /api/products/mine, /:id · POST · PUT /:id · DELETE /:id | owner / staff |
| POST /api/orders · GET /mine, /incoming · PATCH /:id/status | student |
| GET/PUT/DELETE /api/favorites | student |
| POST /api/reports | student |
| GET/PATCH /api/moderation/reports | MODERATOR, ADMIN |
| GET /api/notifications, /unread-count · POST /:id/read, /read-all | student |
| GET/PUT /api/preferences | student |
| GET /api/external/books/:isbn (Open Library) | logged in |
| GET /api/admin/dashboard, /users · PATCH /users/:id · POST /import/books/preview, /confirm | ADMIN |

Order flow: `PENDING → ACCEPTED | REJECTED | CANCELLED`, `ACCEPTED → COMPLETED | CANCELLED`, `COMPLETED → RETURNED` (borrow only).
