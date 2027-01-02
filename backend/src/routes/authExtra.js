import { Router } from 'express';
import { createPublicKey, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { wrap, HttpError } from '../utils.js';
import { AuthService } from '../services/AuthService.js';
import { mailReady } from '../../config/email.js';

const forgotSchema = z.object({ email: z.string().trim().email().max(150).toLowerCase() });
const resetSchema = z.object({
  token: z.string().min(20).max(1000),
  password: z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').refine(v => Buffer.byteLength(v) <= 72, 'كلمة المرور طويلة جداً'),
});
const googleSchema = z.object({
  credential: z.string().min(20).max(5000),
  studentNumber: z.string().trim().regex(/^\d{6,10}$/, 'الرقم الجامعي من 6 إلى 10 أرقام').optional(),
});

let googleKeys = [];
async function verifyGoogle(credential, clientId) {
  const kid = jwt.decode(credential, { complete: true })?.header?.kid;
  if (!googleKeys.some(k => k.kid === kid)) {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(10000) });
    googleKeys = (await res.json()).keys;
  }
  const jwk = googleKeys.find(k => k.kid === kid);
  if (!jwk) throw new Error('Unknown key');
  return jwt.verify(credential, createPublicKey({ key: jwk, format: 'jwk' }), {
    algorithms: ['RS256'], audience: clientId, issuer: ['accounts.google.com', 'https://accounts.google.com'],
  });
}

export function createAuthExtraRoutes(container, { send, google = verifyGoogle } = {}) {
  const env = container.resolve('env');
  const appUrl = env.APP_URL?.trim() || (env.RAILWAY_PUBLIC_DOMAIN && 'https://' + env.RAILWAY_PUBLIC_DOMAIN);
  const deliver = send || ((_, user, subject, text) => container.resolve('sendEmail')(user.email, user.fullName, subject, text));
  const db = container.resolve('db');
  const users = container.resolve('userRepository');
  const hasher = container.resolve('passwordHasher');
  const tokens = container.resolve('tokenService');
  const router = Router();
  const lastSent = new Map();
  // Signing with the current password hash makes each link work only once, with no new table.
  const resetKey = user => env.JWT_SECRET + user.passwordHash;
  const badLink = () => new HttpError(400, 'الرابط غير صالح أو منتهي. اطلب رابطاً جديداً.');

  router.get('/config', (_q, res) => res.json({ googleClientId: env.GOOGLE_CLIENT_ID || null }));

  router.post('/forgot-password', validate(forgotSchema), wrap(async (req, res) => {
    const { email } = req.body;
    if (!appUrl || (!send && !mailReady(env))) throw new HttpError(503, 'استعادة كلمة المرور غير مفعلة');
    const now = Date.now();
    if (now - (lastSent.get(email) || 0) >= 60000) {
      if (lastSent.size > 5000) lastSent.clear();
      lastSent.set(email, now);
      const user = await users.findByEmail(email);
      if (user?.isActive) {
        const token = jwt.sign({}, resetKey(user), { subject: String(user.id), expiresIn: '15m' });
        const link = `${appUrl.replace(/\/$/, '')}/#reset/${token}`;
        // Not awaited: the response time must not reveal whether the account exists.
        deliver(env, user, 'إعادة تعيين كلمة المرور', `لتعيين كلمة مرور جديدة افتح الرابط (صالح 15 دقيقة):\n${link}`)
          .catch(() => console.warn('Reset email failed'));
      }
    }
    res.json({ message: 'إذا كان البريد مسجلاً فستصلك رسالة خلال دقائق.' });
  }));

  router.post('/reset-password', validate(resetSchema), wrap(async (req, res) => {
    const { token, password } = req.body;
    const id = Number(jwt.decode(token)?.sub);
    const user = Number.isSafeInteger(id) && id > 0 ? await users.findById(id) : null;
    if (!user?.isActive) throw badLink();
    try { jwt.verify(token, resetKey(user), { algorithms: ['HS256'] }); } catch { throw badLink(); }
    const { rowCount, affectedRows } = await db.query(
      'UPDATE users SET password_hash=$1, updated_at=now() WHERE id=$2 AND password_hash=$3',
      [await hasher.hash(password), user.id, user.passwordHash]);
    if (!(rowCount ?? affectedRows)) throw badLink();
    res.json({ message: 'تم تغيير كلمة المرور' });
  }));

  router.post('/google', validate(googleSchema), wrap(async (req, res) => {
    if (!env.GOOGLE_CLIENT_ID) throw new HttpError(503, 'الدخول بجوجل غير مفعل');
    let profile;
    try { profile = await google(req.body.credential, env.GOOGLE_CLIENT_ID); }
    catch { throw new HttpError(401, 'تعذر التحقق من حساب جوجل'); }
    if (profile.email_verified !== true || !profile.email || !profile.sub)
      throw new HttpError(401, 'بريد جوجل غير موثق');
    const email = profile.email.toLowerCase();
    if (!email.endsWith('@gmail.com') && !profile.hd)
      throw new HttpError(403, 'استخدم حساب Gmail أو حساب Google Workspace الجامعي');
    let user = await users.findByEmail(email);
    if (!user) {
      const { studentNumber } = req.body;
      if (!studentNumber) return res.json({ needsStudentNumber: true });
      if (await users.findByStudentNumber(studentNumber))
        throw new HttpError(409, 'الرقم الجامعي مسجل. ادخل بالرقم الجامعي أو اختر حساب Google المرتبط به.');
      user = await users.createStudent({
        studentNumber, email, fullName: String(profile.name || email).slice(0, 120),
        passwordHash: await hasher.hash(randomBytes(32).toString('hex')),
        phone: null, universityId: null, majorId: null,
      });
    }
    if (user.role !== 'STUDENT') throw new HttpError(403, 'الدخول بجوجل للطلاب فقط');
    if (!user.isActive) throw new HttpError(403, 'الحساب معطّل');
    res.json({ token: tokens.sign(user), user: AuthService.toPublic(user) });
  }));
  return router;
}
