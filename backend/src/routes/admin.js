import { Router } from 'express';
import multer from 'multer';
import { required, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { userSchema, reportSchema, reviewSchema, reportQuery } from '../validators/admin.schemas.js';
import { wrap, camel } from '../utils.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

export function createAdminRoutes(service, reportService) {
  const admin = Router();
  admin.use(requireRole('ADMIN'));
  admin.get('/dashboard', wrap(async (_req, res) => res.json(await service.dashboard())));
  admin.get('/users', wrap(async (_req, res) => res.json(camel(await service.users()))));
  admin.patch('/users/:id(\\d+)', validate(userSchema), wrap(async (req, res) => {
    res.json(camel(await service.updateUser(req.user.id, Number(req.params.id), req.body)));
  }));
  for (const action of ['preview', 'confirm']) {
    admin.post('/import/books/' + action, upload.single('file'), wrap(async (req, res) => {
      res.json(await service[action](req.file, req.user.id));
    }));
  }

  const reports = Router();
  reports.post('/', required, validate(reportSchema), wrap(async (req, res) => {
    res.status(201).json(camel(await reportService.submit(req.user.id, req.body)));
  }));

  const moderation = Router();
  moderation.use(requireRole('MODERATOR', 'ADMIN'));
  moderation.get('/reports', validate(reportQuery, 'query'), wrap(async (req, res) => {
    res.json(camel(await reportService.list(req.query.status)));
  }));
  moderation.patch('/reports/:id(\\d+)', validate(reviewSchema), wrap(async (req, res) => {
    res.json(camel(await reportService.review(req.user.id, req.params.id, req.body)));
  }));
  return { admin, reports, moderation };
}
