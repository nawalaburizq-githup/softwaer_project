import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../errors/AppError.js';

const STAFF_ROLES = ['MODERATOR', 'ADMIN'];

/**
 * Authentication rules:
 *  - students register with university number + email + password and log in with university number + password
 *  - moderators/admins log in with email + password
 * Dependencies come through the constructor (DI) and are provided by the IoC container.
 */
export class AuthService {
  #users; #hasher; #tokens;

  constructor({ userRepository, passwordHasher, tokenService }) {
    this.#users = userRepository;
    this.#hasher = passwordHasher;
    this.#tokens = tokenService;
  }

  async registerStudent(dto) {
    if (await this.#users.existsByUniversityNumber(dto.universityNumber))
      throw new ConflictError('الرقم الجامعي مسجّل مسبقاً', 'UNIVERSITY_NUMBER_TAKEN');
    if (await this.#users.existsByEmail(dto.email))
      throw new ConflictError('البريد الإلكتروني مسجّل مسبقاً', 'EMAIL_TAKEN');

    const user = await this.#users.createStudent({
      universityNumber: dto.universityNumber,
      fullName: dto.fullName,
      email: dto.email,
      passwordHash: await this.#hasher.hash(dto.password),
      phone: dto.phone ?? null,
      universityId: dto.universityId ?? null,
      majorId: dto.majorId ?? null,
    });
    return this.#session(user);
  }

  async loginStudent({ universityNumber, password }) {
    const user = await this.#users.findByUniversityNumber(universityNumber);
    return this.#login(user, password, ['STUDENT']);
  }

  async loginStaff({ email, password }) {
    const user = await this.#users.findByEmail(email);
    return this.#login(user, password, STAFF_ROLES);
  }

  async getProfile(userId) {
    const user = await this.#users.findById(userId);
    if (!user) throw new NotFoundError('المستخدم غير موجود', 'USER_NOT_FOUND');
    return AuthService.toPublic(user);
  }

  async #login(user, password, allowedRoles) {
    // same message for "no such user", "wrong password" and "wrong login door" (no user enumeration)
    const invalid = () => new UnauthorizedError('بيانات الدخول غير صحيحة', 'INVALID_CREDENTIALS');
    if (!user || !allowedRoles.includes(user.role)) throw invalid();
    if (!(await this.#hasher.compare(password, user.passwordHash))) throw invalid();
    if (!user.isActive) throw new ForbiddenError('الحساب معطّل', 'ACCOUNT_DISABLED');
    return this.#session(user);
  }

  #session(user) {
    return { token: this.#tokens.sign(user), user: AuthService.toPublic(user) };
  }

  /** Never expose the password hash. */
  static toPublic(u) {
    return {
      id: u.id, universityNumber: u.universityNumber ?? null, fullName: u.fullName, email: u.email,
      role: u.role, universityId: u.universityId ?? null, majorId: u.majorId ?? null,
    };
  }
}
