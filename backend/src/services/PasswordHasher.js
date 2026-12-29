import bcrypt from 'bcryptjs';

/** Thin wrapper so services depend on an interface, not on bcrypt (easy to fake in tests). */
export class PasswordHasher {
  #rounds;
  constructor({ rounds = 10 } = {}) { this.#rounds = rounds; }
  hash(plain) { return bcrypt.hash(plain, this.#rounds); }
  compare(plain, hash) { return bcrypt.compare(plain, hash); }
}
