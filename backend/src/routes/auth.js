import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { required } from '../middleware/auth.js';
import { wrap } from '../utils.js';
import { registerSchema, loginSchema, phoneSchema } from '../validators/auth.schemas.js';

export function createAuthRoutes(authService) {
  const auth = Router();
  auth.post('/register', validate(registerSchema), wrap(async (req, res) => {
    res.status(201).json(await authService.registerStudent(req.body));
  }));
  auth.post('/login', validate(loginSchema), wrap(async (req, res) => {
    const session = req.body.studentNumber
      ? await authService.loginStudent(req.body)
      : await authService.loginByEmail(req.body);
    res.json(session);
  }));
  const me = Router();
  me.get('/', required, wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await authService.getProfile(req.user.id));
  }));
  me.patch('/phone', required, validate(phoneSchema), wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await authService.updatePhone(req.user.id, req.body.phone));
  }));
  return { auth, me };
}
