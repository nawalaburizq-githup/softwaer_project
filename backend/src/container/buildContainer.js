import { ActivityRepository } from '../repositories/ActivityRepository.js';
import { mongoDb } from '../db.js';
import { sendEmail } from '../../config/email.js';
import { createActivityLogger } from '../services/activity.js';
import { createNotificationService } from '../services/notify.js';
import { lookupIsbn } from '../services/openlibrary.js';
import { ReferenceRepository } from '../repositories/reference.js';
import { createAdminService } from '../services/AdminService.js';
import { createReportService } from '../services/ReportService.js';
import { createOrderService } from '../services/OrderService.js';
import { createAccountService } from '../services/AccountService.js';
import { createReferenceService } from '../services/ReferenceService.js';
import { createSupportService } from '../services/SupportService.js';
import { AdminRepository } from '../repositories/AdminRepository.js';
import { ReportRepository } from '../repositories/ReportRepository.js';
import { FavoriteRepository } from '../repositories/FavoriteRepository.js';
import { NotificationRepository } from '../repositories/NotificationRepository.js';
import { SupportRepository } from '../repositories/SupportRepository.js';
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

  c.register('mongo', () => mongoDb);
  c.register('sendEmail', () => (to, name, subject, text) => sendEmail(to, name, subject, text, env));
  c.register('lookupIsbn', () => lookupIsbn);
  c.register('activityRepository', k => new ActivityRepository(k.resolve('mongo')));
  c.register('logActivity', k => createActivityLogger(k.resolve('activityRepository')));

  // Each transaction gets a fresh repository bound to its own PostgreSQL client.
  const within = Repository => fn => transaction(db => fn(new Repository({ db })));
  c.register('adminRepository', k => new AdminRepository({ db: k.resolve('db') }));
  c.register('reportRepository', k => new ReportRepository({ db: k.resolve('db') }));
  c.register('favoriteRepository', k => new FavoriteRepository({ db: k.resolve('db') }));
  c.register('referenceRepository', k => new ReferenceRepository(k.resolve('db')));
  c.register('supportRepository', k => new SupportRepository(k.resolve('mongo')));
  c.register('notificationRepository', k => new NotificationRepository({ db: k.resolve('db'), mongo: k.resolve('mongo') }));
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

  c.register('notificationService', k => createNotificationService(k.resolve('notificationRepository'), k.resolve('sendEmail')));
  c.register('supportService', k => createSupportService(k.resolve('supportRepository')));
  c.register('referenceService', k => createReferenceService(k.resolve('referenceRepository')));
  c.register('accountService', k => createAccountService(
    k.resolve('favoriteRepository'), k.resolve('preferenceRepository'),
    (id, data) => within(PreferenceRepository)(repo => repo.save(id, data))));
  c.register('orderService', k => createOrderService(
    k.resolve('orderRepository'), within(OrderRepository), k.resolve('notificationService'), k.resolve('logActivity')));
  c.register('adminService', k => createAdminService(
    k.resolve('adminRepository'), within(AdminRepository), k.resolve('logActivity')));
  c.register('reportService', k => createReportService(
    k.resolve('reportRepository'), within(ReportRepository), k.resolve('logActivity')));

  for (const [name, factory] of Object.entries(overrides)) c.register(name, factory);
  return c;
}
