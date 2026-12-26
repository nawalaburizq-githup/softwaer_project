import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { productSchema, productSearchQuery, hiddenSchema } from '../validators/product.schemas.js';

export function createProductRoutes({ productService, authenticate, authorize }) {
  const r = Router();

  // GET /api/products?q=&doctor=&categoryId=&offerType=&materialType=&majorId=&universityId=&page=&size=
  r.get('/', authenticate.optional, validate(productSearchQuery, 'query'),
    asyncHandler(async (req, res) => res.json(await productService.search(req.query, req.user))));

  r.get('/mine', authenticate.required,
    asyncHandler(async (req, res) => res.json(await productService.listMine(req.user))));

  // Dynamic route: /api/products/42
  r.get('/:id', authenticate.optional, validate(idParams, 'params'),
    asyncHandler(async (req, res) => res.json(await productService.getById(req.params.id, req.user))));

  r.post('/', authenticate.required, validate(productSchema),
    asyncHandler(async (req, res) => res.status(201).json(await productService.create(req.user, req.body))));

  r.put('/:id', authenticate.required, validate(idParams, 'params'), validate(productSchema),
    asyncHandler(async (req, res) => res.json(await productService.update(req.user, req.params.id, req.body))));

  r.delete('/:id', authenticate.required, validate(idParams, 'params'),
    asyncHandler(async (req, res) => { await productService.remove(req.user, req.params.id); res.status(204).end(); }));

  // Staff only: hide / restore a listing (e.g. after a report)
  r.patch('/:id/visibility', authenticate.required, authorize('MODERATOR', 'ADMIN'),
    validate(idParams, 'params'), validate(hiddenSchema),
    asyncHandler(async (req, res) => res.json(await productService.setHidden(req.params.id, req.body.hidden))));

  return r;
}
