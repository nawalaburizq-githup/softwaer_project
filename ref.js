import { Router } from 'express';
import { pool } from '../db.js';
import { wrap, camel } from '../utils.js';

const r = Router();
r.get('/categories', wrap(async (_q, res) => res.json(camel((await pool.query('SELECT id,name,parent_id FROM categories ORDER BY name')).rows))));
r.get('/majors', wrap(async (_q, res) => res.json(camel((await pool.query('SELECT id,name,faculty FROM majors ORDER BY name')).rows))));
r.get('/universities', wrap(async (_q, res) => res.json(camel((await pool.query('SELECT id,name,city FROM universities ORDER BY name')).rows))));
export default r;
