import test from 'node:test';
import assert from 'node:assert/strict';
import { Container } from '../src/container/Container.js';
import { buildContainer } from '../src/container/buildContainer.js';

test('container caches services and rejects circular dependencies', () => {
  const c = new Container();
  c.register('a', k => k.resolve('b')).register('b', k => k.resolve('a'));
  assert.throws(() => c.resolve('a'), /circular dependency/);
  c.register('b', () => ({}));
  assert.equal(c.resolve('a'), c.resolve('b'));
});

test('auth service uses injected dependencies and rejects disabled accounts', async () => {
  const container = buildContainer({ env: {}, overrides: {
    userRepository: () => ({ findByStudentNumber: async () => ({ role: 'STUDENT', isActive: false }) }),
    passwordHasher: () => ({ compare: async () => true }),
    tokenService: () => ({ sign: () => assert.fail('disabled account') }),
  } });
  await assert.rejects(container.resolve('authService').loginStudent({ studentNumber: '000001' }), { status: 403 });
});
