const assert = require('node:assert/strict');

const homes = {
  EMPLOYEE: '/employee',
  SUPERVISOR: '/supervisor',
  ADMIN: '/admin',
  ADMINISTRATOR: '/administrator',
};

async function check(base) {
  const workspace = await fetch(new URL('/workspace', base));
  assert.equal(workspace.status, 200);
  const html = await workspace.text();
  assert.equal(html.match(/<form\b/g)?.length, 1);
  assert.match(html, /name="username"/);
  assert.match(html, /name="password"/);
  assert.doesNotMatch(html, /name="(portal|role)"|Choose your workspace/);

  for (const route of ['/login', '/admin-login', '/administrator-login', '/register']) {
    const response = await fetch(new URL(route + '?redirect=/account', base), { redirect: 'manual' });
    assert.equal(response.status, 308, route);
    const destination = new URL(response.headers.get('location'), base);
    assert.equal(destination.pathname, '/workspace', route);
    assert.equal(destination.searchParams.get('redirect'), '/account', route);
  }

  for (const route of ['/forgot-password', '/reset-password', '/auth/magic', '/auth/verify-signup']) {
    assert.equal((await fetch(new URL(route, base))).status, 404, route);
  }

  for (const route of [...Object.values(homes), '/account', '/admin/reports?month=5']) {
    const response = await fetch(new URL(route, base), { redirect: 'manual' });
    assert.equal(response.status, 307, route);
    const destination = new URL(response.headers.get('location'), base);
    assert.equal(destination.pathname, '/workspace', route);
    assert.equal(destination.searchParams.get('redirect'), route, route);
  }

  console.log('Account pages and protected-route redirects passed.');
  return html;
}

// Replay the server action's hidden inputs from the rendered form.
function formData(html) {
  const body = new FormData();
  for (const [, name, value = ''] of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) {
    body.append(name, value.replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
  }
  return body;
}

async function checkSignIn(base, password, readDb) {
  const html = await check(base);
  function submit(username, redirect, secret = password) {
    const body = formData(html);
    body.set('username', username);
    body.set('password', secret);
    if (redirect) {
      body.set('redirect', redirect);
      body.set('portal', 'administrator');
      body.set('role', 'ADMINISTRATOR');
    }
    return fetch(new URL('/workspace', base), {
      method: 'POST', body, redirect: 'manual', headers: { Origin: base.origin },
    });
  }

  for (const [role, home] of Object.entries(homes)) {
    const result = await submit(role);
    assert.equal(result.status, 303, role);
    assert.equal(result.headers.get('location'), home, role);
    const cookie = result.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie?.startsWith('cubic_auth_token='), role);
    const options = { headers: { cookie }, redirect: 'manual' };
    const page = await fetch(new URL(home, base), options);
    assert.equal(page.status, 200, role);
    const dashboard = await page.text();
    assert.doesNotMatch(dashboard, /NEXT_REDIRECT|NEXT_NOT_FOUND/);
    assert.doesNotMatch(dashboard, /href="\/(about|admin\/accounts|admin\/reports)"|Install CUBIQ OPS|Download app/);
    assert.match(dashboard, /href="\/account"/);
    const load = async path => {
      const res = await fetch(new URL(path, base), options);
      assert.equal(res.status, 200, path);
      const content = await res.text();
      assert.ok(!/NEXT_REDIRECT|NEXT_NOT_FOUND|Something Went Wrong|password_hash/.test(content), path);
      return content;
    };
    const settings = await load('/account?tab=credentials');
    for (const path of ['/api/errors', '/api/analytics']) {
      const response = await fetch(new URL(path, base), options);
      assert.equal(response.status, role === 'ADMINISTRATOR' ? 200 : 403, role + ' ' + path);
    }
    if (role === 'ADMIN') {
      assert.ok(dashboard.includes('href="/admin/analytics"'));
      assert.ok(!dashboard.includes('href="/admin/system"'));
      const system = await fetch(new URL('/admin/system', base), options);
      assert.ok(system.headers.get('location') === '/admin/analytics' ||
        (await system.text()).includes('NEXT_REDIRECT;replace;/admin/analytics;'));
      assert.equal((await fetch(new URL('/api/admin/backup', base), options)).status, 403);
    }
    if (role === 'ADMINISTRATOR') {
      assert.ok(dashboard.includes('href="/admin/system"'));
      const system = await load('/admin/system');
      for (const item of ['Backend API Keys', 'Database Backups', 'Sample error log', 'href="/admin/analytics"']) {
        assert.ok(system.includes(item), item);
      }
    }
    if (role === 'ADMIN' || role === 'ADMINISTRATOR') {
      const week = await load('/admin/analytics');
      const month = await load('/admin/analytics?days=30');
      for (const period of [week, month]) {
        assert.ok(period.includes('Daily page views') && period.includes('Most viewed pages'));
        assert.ok(period.includes('Mobile browser') && period.includes('Other pages'));
        assert.ok(!/Sample error log|Backend API Keys|PRIVATE_METADATA|private-route|Database Backups/.test(period));
      }
      assert.equal(week.match(/aria-label="[^"]* · \d+ views?"/g)?.length, 7);
      assert.equal(month.match(/aria-label="[^"]* · \d+ views?"/g)?.length, 30);
      assert.ok(!week.includes('Installed app') && month.includes('Installed app'));
      assert.ok(!month.includes('Computer'));
      assert.ok(settings.includes('Search accounts'));
      const attendance = await load('/admin/attendance');
      assert.ok(attendance.includes('href="/admin/reports"'));
      for (const route of ['/admin/reports', '/admin/employees', '/admin/supervisors', '/admin/payroll', '/supervisor']) {
        await load(route);
      }
      const change = async (id, target) => {
        const sites = await load('/admin/locations');
        const form = sites.match(/<form\b.*?<\/form>/gs).find(item => item.includes('name="location_id" value="' + id + '"'));
        assert.ok(form, id);
        const body = formData(form);
        assert.equal(body.get('status'), target);
        const response = await fetch(new URL('/admin/locations', base), {
          method: 'POST', body, headers: { cookie, Origin: base.origin },
        });
        assert.equal(response.status, 200);
        return response.text();
      };
      for (const id of ['S2', 'S3']) {
        assert.ok((await change(id, 'COMPLETED')).includes('Check out all employees'));
        assert.equal(readDb().locations.find(site => site.location_id === id).status, 'ACTIVE');
      }
      const before = readDb();
      await change('S1', 'COMPLETED');
      const after = readDb();
      assert.equal(after.locations[0].status, 'COMPLETED');
      assert.deepEqual(after.attendance, before.attendance);
      assert.deepEqual(after.employees, before.employees);
      const blocked = await fetch(new URL('/api/v1/attendance', base), {
        method: 'POST', headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: 'E1', location_id: 'S1', date: '2026-10-03', check_in: '08:00' }),
      });
      assert.equal(blocked.status, 409);
      assert.deepEqual(readDb().attendance, before.attendance);
      assert.ok(!(await load('/supervisor')).includes('Sample site 1'));
      assert.ok((await load('/admin/reports')).includes('Sample site 1'));
      await change('S1', 'ACTIVE');
      assert.equal(readDb().locations[0].status, 'ACTIVE');
      const field = await load('/supervisor');
      assert.ok(field.includes('Sample site 1'));
      assert.doesNotMatch(field, /Admin GPS override|Simulate at site/);
      const position = metres => ({
        latitude: 12 + metres / 6371000 * 180 / Math.PI, longitude: 77, accuracy: 5, timestamp: Date.now(),
      });
      const postAttendance = input => fetch(new URL('/api/v1/attendance', base), {
        method: 'POST', headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: 'E1', location_id: 'S1', date: role === 'ADMIN' ? '2026-10-04' : '2026-10-05',
          check_in: '08:00', ...input,
        }),
      });
      for (const input of [
        {}, { ...position(0), latitude: null }, { ...position(0), timestamp: 1 },
        { ...position(0), accuracy: 101 }, { ...position(100.01), bypassGeofence: true },
        { ...position(0), check_out: '17:00' },
        { ...position(0), check_out: '17:00', checkout_position: position(100.1) },
      ]) assert.equal((await postAttendance(input)).status, 400);
      assert.equal((await postAttendance({ ...position(0), location_id: 'S2' })).status, 403);
      assert.deepEqual(readDb().attendance, before.attendance);
      const input = { ...position(100), check_out: '17:00', checkout_position: position(99.99) };
      const accepted = await postAttendance(input);
      assert.equal(accepted.status, 201);
      const saved = (await accepted.json()).record;
      assert.equal(readDb().attendance.find(row => row.attendance_id === saved.attendance_id).latitude, input.latitude);
      console.log(role, 'attendance API location checks passed.');
    } else {
      assert.ok(!settings.includes('Search accounts'));
      for (const route of ['/admin/reports', '/admin/locations', '/admin/accounts', '/admin/system', '/admin/analytics']) {
        const denied = await fetch(new URL(route, base), options);
        assert.equal(new URL(denied.headers.get('location'), base).pathname, home);
      }
    }
    const signedIn = await fetch(new URL('/workspace', base), options);
    assert.ok(signedIn.headers.get('location') === home ||
      (await signedIn.text()).includes('NEXT_REDIRECT;replace;' + home + ';'), role);
    if (role === 'EMPLOYEE') {
      const forbidden = await fetch(new URL('/administrator', base), options);
      assert.equal(new URL(forbidden.headers.get('location'), base).pathname, home);
    }
    const logoutForm = dashboard.match(/<form\b.*?<\/form>/gs)?.find(form => form.includes('aria-label="Sign out"'));
    assert.ok(logoutForm, role);
    const logout = await fetch(new URL(home, base), {
      method: 'POST', body: formData(logoutForm), redirect: 'manual', headers: { cookie, Origin: base.origin },
    });
    assert.equal(logout.headers.get('location'), '/workspace?loggedOut=1', role);
    assert.match(logout.headers.get('set-cookie'), /cubic_auth_token=;/);
  }
  for (const [role, target, expected] of [
    ['ADMIN', '/admin/reports?month=5', '/admin/reports?month=5'],
    ['ADMIN', '/administrator', '/admin'],
    ['EMPLOYEE', '/admin', '/employee'],
    ['SUPERVISOR', '//example.org', '/supervisor'],
  ]) {
    const result = await submit(role, target);
    assert.equal(result.headers.get('location'), expected, target);
  }
  for (const name of ['unknown', 'disabled', 'unlinked', 'ADMIN']) {
    const result = await submit(name, null, name === 'ADMIN' ? 'wrong' : password);
    assert.equal(result.headers.get('set-cookie'), null);
    assert.match(await result.text(), /Invalid login ID or password/);
  }
  console.log('Four roles, analytics, system access, settings, exports, site completion, open shifts, reopening and sign-out passed.');
}

async function isolated() {
  const fs = require('node:fs');
  const path = require('node:path');
  const { randomUUID } = require('node:crypto');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cubiq-login-'));
  const password = randomUUID();
  Object.assign(process.env, {
    NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', JWT_SECRET: randomUUID(),
    VERCEL: '0', STORAGE_DRIVER: 'local', CUBIQ_DATA_DIR: dir,
    MASTER_ADMIN_PASSWORD: '', INITIAL_ADMIN_PASSWORD: '', RESEND_API_KEY: '',
  });
  const password_hash = require('bcryptjs').hashSync(password, 4);
  const users = Object.keys(homes).map(role => ({
    user_id: role, username: role.toLowerCase(), name: role, role, password_hash,
    status: 'ACTIVE', employee_id: role === 'EMPLOYEE' ? 'E1' : undefined,
  }));
  users.push({ ...users[0], user_id: 'disabled', username: 'disabled', status: 'INACTIVE' },
    { ...users[0], user_id: 'unlinked', username: 'unlinked', employee_id: 'missing' });
  const db = path.join(dir, 'cubic_database.json');
  const pageView = (daysAgo, device_type, path) => ({
    event_id: randomUUID(), event_type: 'page_view', path, device_type, metadata: 'PRIVATE_METADATA',
    created_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
  });
  const shift = { date: '2026-10-02', check_in: '09:00:00', check_out: '-', latitude: 12, longitude: 77 };
  fs.writeFileSync(db, JSON.stringify({
    analyticsEvents: [
      pageView(0, 'mobile', '/admin/attendance'),
      pageView(0, 'mobile', '/private-route'),
      pageView(10, 'pwa', '/workspace'),
      pageView(31, 'desktop', '/'),
      { ...pageView(0, 'desktop', '/'), event_type: 'login' },
    ],
    errorLogs: [{ error_id: 'ERR1', source: 'SERVER', message: 'Sample error log', created_at: new Date().toISOString() }],
    users, employees: [{ employee_id: 'E1', name: 'Employee', designation: 'Worker', phone: '0000000000', location_id: 'S1', status: 'ACTIVE' }],
    locations: [1, 2, 3].map(n => ({
      location_id: 'S' + n, location_name: 'Sample site ' + n, address: 'Office', status: 'ACTIVE',
      latitude: 12, longitude: 77, radius: 100, supervisor_id: 'SUPERVISOR',
    })),
    attendance: [
      { ...shift, attendance_id: 'A1', name: 'Employee', employee_id: 'E1', location_name: 'Sample site 1', check_out: '17:00:00', status: 'PRESENT' },
      { ...shift, attendance_id: 'A2', name: 'Worker', employee_id: 'E2', location_name: 'Sample site 2', status: 'PRESENT' },
    ],
    supervisorAttendance: [{ ...shift, attendance_id: 'A3', name: 'Supervisor', supervisor_id: 'SUPERVISOR', location_name: 'Sample site 3' }],
  }));
  const hostname = '127.0.0.1';
  const app = require('next')({ dev: false, hostname });
  const server = require('node:http').createServer(app.getRequestHandler());
  try {
    await app.prepare();
    await new Promise(resolve => server.listen(0, hostname, resolve));
    await checkSignIn(new URL(`http://${hostname}:${server.address().port}`), password, () => JSON.parse(fs.readFileSync(db)));
  } finally {
    server.close();
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const run = process.argv.includes('--isolated')
  ? isolated()
  : check(new URL(process.env.TEST_APP_URL || 'http://localhost:3000'));
run.catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
