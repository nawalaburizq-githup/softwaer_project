# What this drop adds (merge into backend/)

New/changed files only. Your existing `db.js`, `.env.example`, README and email (Gmail SMTP) code are NOT touched.

* `src/index.js` replaces the old bootstrap: validates env with Zod, builds the IoC container, seeds the admin. Re-add your health/email wiring through the container (`buildContainer.js`).
* `src/app.js`, `src/routes/*`, `src/middleware/*`, `src/validators/*`, `src/errors/*`, `src/services/*`, `src/repositories/*`, `src/container/*`, `src/config/env.js`.
* Old routes (orders, favorites, notifications, preferences, reports, admin) are not migrated yet: they move to the same layers module by module.

package.json additions: `"test": "node --test test/unit/*.test.js test/integration/*.test.js"` and `npm i -D supertest`. Needs `"type": "module"`, `zod`, `bcryptjs`, `jsonwebtoken`, `express`, `cors`, `pg`, `mongodb`, `dotenv`.
New env (optional): `JWT_EXPIRES_IN`.

DB: apply the agreed parts of `docs/database/proposed_changes.sql` first.
