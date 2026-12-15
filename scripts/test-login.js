const assert = require('node:assert/strict');

const base = new URL(process.env.TEST_APP_URL || 'http://localhost:3000');

async function check() {
  const publicRoutes = new Map([
    ['/login', 'Welcome back.'],
    ['/admin-login', 'Admin sign in'],
    ['/administrator-login', 'Master Administrator sign in'],
  ]);

  for (const [route, heading] of publicRoutes) {
    const response = await fetch(new URL(route, base));
    assert.equal(response.status, 200, route);
    assert.ok((await response.text()).includes(heading), route);
  }

  const registration = await fetch(new URL('/register', base), { redirect: 'manual' });
  const redirectBody = await registration.text();
  assert.ok(registration.headers.get('location')?.endsWith('/login') || redirectBody.includes('NEXT_REDIRECT'));
  for (const route of ['/forgot-password', '/reset-password', '/auth/magic', '/auth/verify-signup']) {
    assert.equal((await fetch(new URL(route, base))).status, 404, route);
  }

  for (const [route, login] of [['/admin', '/admin-login'], ['/administrator', '/administrator-login'], ['/employee', '/login']]) {
    const response = await fetch(new URL(route, base), { redirect: 'manual' });
    assert.equal(response.status, 307, route);
    const destination = new URL(response.headers.get('location'), base);
    assert.equal(destination.pathname, login, route);
    assert.equal(destination.searchParams.get('redirect'), route, route);
  }

  console.log('Account pages and protected-route redirects passed.');
}

check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
