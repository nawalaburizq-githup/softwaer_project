/** Creates the first ADMIN from ADMIN_EMAIL / ADMIN_PASSWORD when it does not exist. */
export async function seedAdmin(container) {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = container.resolve('env');
  if (!email || !password) return;
  const users = container.resolve('userRepository');
  if (await users.existsByEmail(email)) return;
  const hasher = container.resolve('passwordHasher');
  await users.createStaff({ fullName: 'System Admin', email: email.toLowerCase(), passwordHash: await hasher.hash(password), role: 'ADMIN' });
  console.log('Seeded admin account', email);
}
