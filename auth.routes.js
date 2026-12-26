import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { registerStudentSchema, loginStudentSchema, loginStaffSchema } from '../validators/auth.schemas.js';

/** Routes only: parse -> validate -> call the service -> send. No business rules, no SQL. */
export function createAuthRoutes({ authService, authenticate }) {
  const r = Router();

  r.post('/student/register', validate(registerStudentSchema),
    asyncHandler(async (req, res) => res.status(201).json(await authService.registerStudent(req.body))));

  r.post('/student/login', validate(loginStudentSchema),
    asyncHandler(async (req, res) => res.json(await authService.loginStudent(req.body))));

  r.post('/staff/login', validate(loginStaffSchema),
    asyncHandler(async (req, res) => res.json(await authService.loginStaff(req.body))));

  r.get('/me', authenticate.required,
    asyncHandler(async (req, res) => res.json(await authService.getProfile(req.user.id))));

  return r;
}
