import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError.js';

export class TokenService {
  #secret;
  #expiresIn;
  constructor({ secret, expiresIn = '24h' }) {
    if (!secret || secret.length < 32) throw new Error('JWT secret must be at least 32 characters');
    this.#secret = secret;
    this.#expiresIn = expiresIn;
  }

  sign(user) {
    return jwt.sign({ role: user.role }, this.#secret, { subject: String(user.id), expiresIn: this.#expiresIn });
  }

  /** @returns {{id:number, role:string}} */
  verify(token) {
    try {
      const p = jwt.verify(token, this.#secret, { algorithms: ['HS256'] });
      if (!Number.isSafeInteger(Number(p.sub)) || Number(p.sub) < 1) throw new Error('Invalid subject');
      return { id: Number(p.sub), role: p.role };
    } catch {
      throw new UnauthorizedError('انتهت الجلسة، سجّل الدخول من جديد', 'INVALID_TOKEN');
    }
  }
}
