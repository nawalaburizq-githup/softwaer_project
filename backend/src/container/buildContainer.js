import { Container } from './Container.js';
import { PasswordHasher } from '../services/PasswordHasher.js';
import { TokenService } from '../services/TokenService.js';
import { AuthService } from '../services/AuthService.js';
import { ProductService } from '../services/products.js';
import { UserRepository } from '../repositories/UserRepository.js';
import { ProductRepository } from '../repositories/products.js';
import { OrderRepository } from '../repositories/OrderRepository.js';
import { PreferenceRepository } from '../repositories/PreferenceRepository.js';

/**
 * Composition root: the single place where concrete classes are chosen and wired.
 * `overrides` ({ name: factory }) lets tests swap any dependency (e.g. in-memory repositories).
 * New modules (orders, favorites, notifications...) just add more `register` lines here.
 */
export function buildContainer({ env, db, transaction, overrides = {} }) {
  const c = new Container();

  // infrastructure
  c.register('env', () => env);
  c.register('db', () => db);
  c.register('passwordHasher', () => new PasswordHasher({ rounds: 10 }));
  c.register('tokenService', () => new TokenService({ secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN ?? '24h' }));

  // repositories (SQL only)
  c.register('userRepository', (k) => new UserRepository({ db: k.resolve('db') }));
  c.register('productRepository', (k) => new ProductRepository(k.resolve('db')));
  c.register('orderRepository', (k) => new OrderRepository({ db: k.resolve('db') }));
  c.register('preferenceRepository', (k) => new PreferenceRepository({ db: k.resolve('db') }));

  // services (business rules) - dependencies injected through the constructor
  c.register('authService', (k) => new AuthService({
    userRepository: k.resolve('userRepository'),
    passwordHasher: k.resolve('passwordHasher'),
    tokenService: k.resolve('tokenService'),
  }));
  c.register('productService', k => new ProductService({
    products: k.resolve('productRepository'),
    preferences: k.resolve('preferenceRepository'),
    // Bind both repositories to one transaction so the row lock covers the write.
    transaction: fn => transaction(client => fn(new ProductRepository(client), new OrderRepository({ db: client }))),
  }));

  for (const [name, factory] of Object.entries(overrides)) c.register(name, factory);
  return c;
}
