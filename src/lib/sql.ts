import { closedSiteMessage, openShiftMessage, type SiteState } from './sites';
import type { PageViewCount } from './page-views';
import { Shift, validateCheckout, validateShift } from './shifts';
import { Pool, PoolClient } from 'pg';
import { parseIntoClientConfig } from 'pg-connection-string';
import { attachDatabasePool } from '@vercel/functions';
import { getIntegrationToken } from '@vercel/integrations';
import {
  User,
  SiteLocation,
  Employee,
  AttendanceRecord,
  SupervisorAttendanceRecord,
  UserStatus,
  ApiKeyRecord,
  AnalyticsEvent,
  ErrorLogRecord,
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
  FinalizedPayrollRun,
  FieldReport,
  EmailLogRecord,
} from '@/types';
import { getSeedData } from './seed';
import { DEFAULT_BASELINE_POLICY } from './overtime-engine';
import { planCredentialBootstrap } from './credential-bootstrap';
import { canManageCredentials } from './roles';

let pool: Pool | null = null;
let initialization: Promise<void> | undefined;

export function getDatabaseUrl(): string | null {
  return (
    process.env.CUBIQ_DATABASE_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    null
  );
}

export function isSqlConfigured(): boolean {
  return getDatabaseUrl() !== null;
}

function getPool(): Pool {
  if (!pool) {
    const connectionString = getDatabaseUrl();
    if (!connectionString) {
      throw new Error('PostgreSQL connection is missing. Connect Neon to the Vercel project or set DATABASE_URL locally.');
    }
    const url = new URL(connectionString);
    const channelBinding = url.searchParams.get('channel_binding');
    if (url.searchParams.get('sslmode') === 'require') {
      // Preserve certificate and hostname validation across pg driver versions.
      url.searchParams.set('sslmode', 'verify-full');
    }
    const config = parseIntoClientConfig(url.toString());
    const onVercel = process.env.VERCEL === '1';
    const localhost = ['localhost', '127.0.0.1', '::1'].includes(config.host || '');
    pool = new Pool({
      ...config,
      enableChannelBinding: channelBinding === 'require' || channelBinding === 'prefer',
      ssl: config.ssl ?? (localhost ? false : { rejectUnauthorized: true }),
      password: onVercel && !config.password ? () => getIntegrationToken('neon') : config.password,
      max: 10,
      idleTimeoutMillis: 5_000,
    });
    if (onVercel) attachDatabasePool(pool);
  }
  return pool;
}

/**
 * Executes a callback inside a transaction with PostgreSQL Row-Level Security (RLS) session variables.
 */
export async function withSqlRlsContext<T>(
  context: { role?: string; userId?: string; locationId?: string },
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  await initializeSqlTables();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_role', $1, true)`, [context.role || 'SYSTEM']);
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [context.userId || '']);
    await client.query(`SELECT set_config('app.current_location_id', $1, true)`, [
      context.locationId || '',
    ]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function initializeSqlTables(): Promise<void> {
  if (!isSqlConfigured()) return;
  initialization ??= runSqlInitialization().catch((error) => {
    initialization = undefined;
    throw error;
  });
  await initialization;
}

async function runSqlInitialization(): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(813220410)');
    await migrateSqlTables(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function migrateSqlTables(client: PoolClient) {

  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      user_id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL,
      username VARCHAR(128) UNIQUE NOT NULL,
      email VARCHAR(160),
      email_alerts BOOLEAN NOT NULL DEFAULT TRUE,
      password_hash TEXT NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      employee_id VARCHAR(64),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS employee_id VARCHAR(64);`);
  await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(160);`);
  await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_alerts BOOLEAN NOT NULL DEFAULT TRUE;`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS email_logs (
      email_id VARCHAR(64) PRIMARY KEY,
      to_email VARCHAR(160) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      event_type VARCHAR(32) NOT NULL,
      status VARCHAR(32) NOT NULL,
      provider_id VARCHAR(128),
      error TEXT,
      created_at VARCHAR(64) NOT NULL
    );
  `);
  await client.query(`
    CREATE TABLE IF NOT EXISTS app_migrations (
      migration_key VARCHAR(128) PRIMARY KEY,
      applied_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS locations (
      location_id VARCHAR(64) PRIMARY KEY,
      location_name VARCHAR(255) NOT NULL,
      address TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      radius DOUBLE PRECISION NOT NULL DEFAULT 100,
      supervisor_id VARCHAR(64),
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      shift_start VARCHAR(16) DEFAULT '09:00',
      shift_end VARCHAR(16) DEFAULT '18:00',
      grace_minutes INTEGER DEFAULT 15,
      full_day_hours DOUBLE PRECISION DEFAULT 7,
      half_day_hours DOUBLE PRECISION DEFAULT 4
    );
  `);

  // Safe migrations for existing deployments
  await client.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS shift_start VARCHAR(16) DEFAULT '09:00';`);
  await client.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS shift_end VARCHAR(16) DEFAULT '18:00';`);
  await client.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS grace_minutes INTEGER DEFAULT 15;`);
  await client.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS full_day_hours DOUBLE PRECISION DEFAULT 7;`);
  await client.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS half_day_hours DOUBLE PRECISION DEFAULT 4;`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS employees (
      employee_id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(64) NOT NULL,
      designation VARCHAR(128) NOT NULL,
      location_id VARCHAR(64) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS attendance (
      attendance_id VARCHAR(64) PRIMARY KEY,
      employee_id VARCHAR(64) NOT NULL,
      name VARCHAR(255) NOT NULL,
      date VARCHAR(32) NOT NULL,
      check_in VARCHAR(32) NOT NULL,
      check_out VARCHAR(32) DEFAULT '-',
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'PRESENT',
      location_name VARCHAR(255),
      notes TEXT
    );
  `);
  await client.query(`ALTER TABLE attendance ADD COLUMN IF NOT EXISTS notes TEXT;`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS supervisor_attendance (
      attendance_id VARCHAR(64) PRIMARY KEY,
      supervisor_id VARCHAR(64) NOT NULL,
      name VARCHAR(255) NOT NULL,
      date VARCHAR(32) NOT NULL,
      check_in VARCHAR(32) NOT NULL,
      check_out VARCHAR(32) DEFAULT '-',
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      location_name VARCHAR(255),
      notes TEXT
    );
  `);
  await client.query(`ALTER TABLE supervisor_attendance ADD COLUMN IF NOT EXISTS notes TEXT;`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS api_keys (
      key_id VARCHAR(64) PRIMARY KEY,
      label VARCHAR(255) NOT NULL,
      prefix VARCHAR(32) NOT NULL,
      key_hash TEXT NOT NULL,
      created_by VARCHAR(64) NOT NULL,
      created_at VARCHAR(64) NOT NULL,
      last_used_at VARCHAR(64),
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      event_id VARCHAR(64) PRIMARY KEY,
      event_type VARCHAR(64) NOT NULL,
      path VARCHAR(255) NOT NULL,
      role VARCHAR(32),
      device_type VARCHAR(32),
      metadata TEXT,
      created_at VARCHAR(64) NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS error_logs (
      error_id VARCHAR(64) PRIMARY KEY,
      source VARCHAR(32) NOT NULL,
      message TEXT NOT NULL,
      stack TEXT,
      path VARCHAR(255),
      user_id VARCHAR(64),
      created_at VARCHAR(64) NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS overtime_policies (
      policy_id VARCHAR(64) PRIMARY KEY,
      payload JSONB NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS holidays (
      holiday_id VARCHAR(64) PRIMARY KEY,
      date VARCHAR(32) NOT NULL,
      name VARCHAR(255) NOT NULL,
      location_id VARCHAR(64) NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS overtime_requests (
      request_id VARCHAR(64) PRIMARY KEY,
      employee_id VARCHAR(64) NOT NULL,
      location_id VARCHAR(64) NOT NULL,
      work_date VARCHAR(32) NOT NULL,
      status VARCHAR(32) NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      payload JSONB NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS payroll_runs (
      run_id VARCHAR(64) PRIMARY KEY,
      month VARCHAR(16) NOT NULL,
      location_scope VARCHAR(64) NOT NULL,
      status VARCHAR(32) NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      payload JSONB NOT NULL
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS field_reports (
      report_id VARCHAR(128) PRIMARY KEY,
      location_id VARCHAR(64) NOT NULL,
      report_date VARCHAR(32) NOT NULL,
      updated_at VARCHAR(64) NOT NULL,
      payload JSONB NOT NULL,
      UNIQUE (location_id, report_date)
    );
  `);

  // Enable PostgreSQL Row-Level Security (idempotent policies)
  await client.query(`
    ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
    ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
    ALTER TABLE supervisor_attendance ENABLE ROW LEVEL SECURITY;
  `);

  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'rls_locations_access' AND tablename = 'locations') THEN
        CREATE POLICY rls_locations_access ON locations
          USING (
            COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
            OR location_id = current_setting('app.current_location_id', true)
            OR supervisor_id = current_setting('app.current_user_id', true)
          );
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'rls_employees_access' AND tablename = 'employees') THEN
        CREATE POLICY rls_employees_access ON employees
          USING (
            COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
            OR location_id = current_setting('app.current_location_id', true)
          );
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'rls_attendance_access' AND tablename = 'attendance') THEN
        CREATE POLICY rls_attendance_access ON attendance
          USING (true);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'rls_sup_attendance_access' AND tablename = 'supervisor_attendance') THEN
        CREATE POLICY rls_sup_attendance_access ON supervisor_attendance
          USING (
            COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
            OR supervisor_id = current_setting('app.current_user_id', true)
          );
      END IF;
    END
    $$;
  `);

  const rlsMig = await client.query(
    `INSERT INTO app_migrations (migration_key)
     VALUES ($1)
     ON CONFLICT (migration_key) DO NOTHING
     RETURNING migration_key`,
    ['rls-administrator-role-v1']
  );
  if (rlsMig.rows.length > 0) {
    await client.query(`
      DROP POLICY IF EXISTS rls_locations_access ON locations;
      CREATE POLICY rls_locations_access ON locations
        USING (
          COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
          OR location_id = current_setting('app.current_location_id', true)
          OR supervisor_id = current_setting('app.current_user_id', true)
        );
      DROP POLICY IF EXISTS rls_employees_access ON employees;
      CREATE POLICY rls_employees_access ON employees
        USING (
          COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
          OR location_id = current_setting('app.current_location_id', true)
        );
      DROP POLICY IF EXISTS rls_sup_attendance_access ON supervisor_attendance;
      CREATE POLICY rls_sup_attendance_access ON supervisor_attendance
        USING (
          COALESCE(current_setting('app.current_role', true), '') IN ('', 'SYSTEM', 'ADMIN', 'ADMINISTRATOR')
          OR supervisor_id = current_setting('app.current_user_id', true)
        );
    `);
  }

  // Seed initial data if empty
  const userCheck = await client.query('SELECT COUNT(*) as count FROM users');
  if (parseInt(userCheck.rows[0].count) === 0) {
    const seed = await getSeedData();

    for (const u of seed.users) {
      await client.query(
        `INSERT INTO users (user_id, name, role, username, password_hash, status)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
        [u.user_id, u.name, u.role, u.username, u.password_hash, u.status]
      );
    }

    for (const loc of seed.locations) {
      await client.query(
        `INSERT INTO locations (location_id, location_name, address, latitude, longitude, radius, supervisor_id, shift_start, shift_end, grace_minutes, full_day_hours, half_day_hours)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT DO NOTHING`,
        [
          loc.location_id,
          loc.location_name,
          loc.address,
          loc.latitude,
          loc.longitude,
          loc.radius,
          loc.supervisor_id,
          loc.shift_start || '09:00',
          loc.shift_end || '18:00',
          loc.grace_minutes ?? 15,
          loc.full_day_hours ?? 7,
          loc.half_day_hours ?? 4,
        ]
      );
    }

    for (const emp of seed.employees) {
      await client.query(
        `INSERT INTO employees (employee_id, name, phone, designation, location_id, status)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
        [emp.employee_id, emp.name, emp.phone, emp.designation, emp.location_id, emp.status]
      );
    }

    for (const att of seed.attendance) {
      await client.query(
        `INSERT INTO attendance (attendance_id, employee_id, name, date, check_in, check_out, latitude, longitude, status, location_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT DO NOTHING`,
        [
          att.attendance_id,
          att.employee_id,
          att.name,
          att.date,
          att.check_in,
          att.check_out,
          att.latitude,
          att.longitude,
          att.status,
          att.location_name,
        ]
      );
    }

    for (const supAtt of seed.supervisorAttendance) {
      await client.query(
        `INSERT INTO supervisor_attendance (attendance_id, supervisor_id, name, date, check_in, check_out, latitude, longitude, location_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING`,
        [
          supAtt.attendance_id,
          supAtt.supervisor_id,
          supAtt.name,
          supAtt.date,
          supAtt.check_in,
          supAtt.check_out,
          supAtt.latitude,
          supAtt.longitude,
          supAtt.location_name,
        ]
      );
    }
  }

  const applied = await client.query<{ migration_key: string }>('SELECT migration_key FROM app_migrations');
  const currentUsers = await client.query<User>('SELECT * FROM users');
  const changes = await planCredentialBootstrap(currentUsers.rows, applied.rows.map((row) => row.migration_key));
  for (const { user, migration } of changes) {
    await client.query(
      `INSERT INTO users (user_id, name, role, username, email, password_hash, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username, email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash, status = EXCLUDED.status`,
      [user.user_id, user.name, user.role, user.username, user.email || null, user.password_hash, user.status]
    );
    await client.query('INSERT INTO app_migrations (migration_key) VALUES ($1)', [migration]);
  }

  await client.query(`
    CREATE INDEX IF NOT EXISTS users_username_lookup_idx ON users (lower(username));
    CREATE INDEX IF NOT EXISTS users_email_lookup_idx ON users (lower(coalesce(email, '')));
  `);

}

// ==========================================
// SQL CRUD METHODS
// ==========================================

export async function sqlFindUserByUsername(username: string): Promise<User | null> {
  await initializeSqlTables();
  const pool = getPool();
  const normalized = username.trim().toLowerCase();
  const res = await pool.query<User>(
    `SELECT * FROM users
     WHERE LOWER(username) = $1
     ORDER BY created_at ASC, user_id ASC
     LIMIT 1`,
    [normalized]
  );
  return res.rows[0] ? normalizeSqlUser(res.rows[0]) : null;
}

export async function sqlRotateUserCredentials(actorId: string, target: User, username: string, passwordHash: string): Promise<boolean> {
  return withSqlRlsContext({}, async (client) => {
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const actor = (await client.query<User>("SELECT role FROM users WHERE user_id = $1 AND status = 'ACTIVE'", [actorId])).rows[0];
    if (!actor || !canManageCredentials(actor.role, target.role)) return false;
    const result = await client.query(
      `UPDATE users
       SET username = $1, password_hash = $2
       WHERE user_id = $3 AND role = $4 AND username = $5 AND password_hash = $6
         AND NOT EXISTS (SELECT 1 FROM users other WHERE other.user_id <> $3
           AND (lower(other.username) = $1 OR lower(coalesce(other.email, '')) = $1))`,
      [username, passwordHash, target.user_id, target.role, target.username, target.password_hash]
    );
    return result.rowCount === 1;
  });
}

function normalizeSqlUser(user: User): User {
  return {
    ...user,
    email: user.email || undefined,
    email_alerts: user.email_alerts ?? true,
    employee_id: user.employee_id || undefined,
  };
}

export async function sqlGetUserById(userId: string): Promise<User | null> {
  await initializeSqlTables();
  const result = await getPool().query<User>('SELECT * FROM users WHERE user_id = $1', [userId]);
  return result.rows[0] ? normalizeSqlUser(result.rows[0]) : null;
}

export async function sqlGetAllUsers(): Promise<User[]> {
  await initializeSqlTables();
  const res = await getPool().query<User>('SELECT * FROM users ORDER BY created_at ASC');
  return res.rows.map(normalizeSqlUser);
}

export async function sqlCreateUser(user: User): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO users (user_id, name, role, username, email, email_alerts, password_hash, status, employee_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      user.user_id,
      user.name,
      user.role,
      user.username,
      user.email || null,
      user.email_alerts ?? true,
      user.password_hash,
      user.status,
      user.employee_id || null,
    ]
  );
}

export async function sqlUpdateUserStatus(userId: string, status: UserStatus): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('UPDATE users SET status = $1 WHERE user_id = $2', [status, userId]);
}

export async function sqlUpdateUser(
  updates: Partial<User> & { user_id: string }
): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `UPDATE users
     SET name = COALESCE($1, name), role = COALESCE($2, role), username = COALESCE($3, username),
       email = CASE WHEN $4::text IS NULL THEN email ELSE NULLIF($4, '') END,
       email_alerts = COALESCE($5, email_alerts), password_hash = COALESCE($6, password_hash),
       status = COALESCE($7, status),
       employee_id = CASE WHEN $8::text IS NULL THEN employee_id ELSE NULLIF($8, '') END
     WHERE user_id = $9`,
    [
      updates.name,
      updates.role,
      updates.username,
      updates.email,
      updates.email_alerts,
      updates.password_hash,
      updates.status,
      updates.employee_id,
      updates.user_id,
    ]
  );
}

export async function sqlDeleteUser(userId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(`UPDATE locations SET supervisor_id = '' WHERE supervisor_id = $1`, [userId]);
  await pool.query('DELETE FROM users WHERE user_id = $1', [userId]);
}

export async function sqlGetAllLocations(): Promise<SiteLocation[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(`
    SELECT l.*, u.name as supervisor_name
    FROM locations l
    LEFT JOIN users u ON l.supervisor_id = u.user_id
    ORDER BY l.location_name ASC
  `);
  return res.rows.map((r) => ({
    location_id: r.location_id,
    location_name: r.location_name,
    address: r.address,
    latitude: parseFloat(r.latitude),
    longitude: parseFloat(r.longitude),
    radius: parseFloat(r.radius),
    supervisor_id: r.supervisor_id || '',
    supervisor_name: r.supervisor_name || 'Unassigned',
    status: r.status || 'ACTIVE',
    shift_start: r.shift_start || '09:00',
    shift_end: r.shift_end || '18:00',
    grace_minutes: r.grace_minutes ?? 15,
    full_day_hours: r.full_day_hours !== null && r.full_day_hours !== undefined ? parseFloat(r.full_day_hours) : 7,
    half_day_hours: r.half_day_hours !== null && r.half_day_hours !== undefined ? parseFloat(r.half_day_hours) : 4,
  }));
}

export async function sqlGetLocationById(id: string): Promise<SiteLocation | null> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(
    `SELECT l.*, u.name as supervisor_name
     FROM locations l
     LEFT JOIN users u ON l.supervisor_id = u.user_id
     WHERE l.location_id = $1`,
    [id]
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0];
  return {
    location_id: r.location_id,
    location_name: r.location_name,
    address: r.address,
    latitude: parseFloat(r.latitude),
    longitude: parseFloat(r.longitude),
    radius: parseFloat(r.radius),
    supervisor_id: r.supervisor_id || '',
    supervisor_name: r.supervisor_name || 'Unassigned',
    status: r.status || 'ACTIVE',
    shift_start: r.shift_start || '09:00',
    shift_end: r.shift_end || '18:00',
    grace_minutes: r.grace_minutes ?? 15,
    full_day_hours: r.full_day_hours !== null && r.full_day_hours !== undefined ? parseFloat(r.full_day_hours) : 7,
    half_day_hours: r.half_day_hours !== null && r.half_day_hours !== undefined ? parseFloat(r.half_day_hours) : 4,
  };
}

export async function sqlCreateLocation(location: SiteLocation): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO locations (location_id, location_name, address, latitude, longitude, radius, supervisor_id, status, shift_start, shift_end, grace_minutes, full_day_hours, half_day_hours)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      location.location_id,
      location.location_name,
      location.address,
      location.latitude,
      location.longitude,
      location.radius,
      location.supervisor_id || null,
      location.status || 'ACTIVE',
      location.shift_start || '09:00',
      location.shift_end || '18:00',
      location.grace_minutes ?? 15,
      location.full_day_hours ?? 7,
      location.half_day_hours ?? 4,
    ]
  );
}

export async function sqlUpdateLocation(location: SiteLocation): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `UPDATE locations
     SET location_name = $1, address = $2, latitude = $3, longitude = $4, radius = $5,
         supervisor_id = $6, shift_start = $7, shift_end = $8, grace_minutes = $9,
         full_day_hours = $10, half_day_hours = $11
     WHERE location_id = $12`,
    [
      location.location_name,
      location.address,
      location.latitude,
      location.longitude,
      location.radius,
      location.supervisor_id || null,
      location.shift_start || '09:00',
      location.shift_end || '18:00',
      location.grace_minutes ?? 15,
      location.full_day_hours ?? 7,
      location.half_day_hours ?? 4,
      location.location_id,
    ]
  );
}

export async function sqlSetSiteState(id: string, status: SiteState): Promise<void> {
  await withSqlRlsContext({}, async client => {
    const { rows } = await client.query('SELECT location_name FROM locations WHERE location_id = $1 FOR UPDATE', [id]);
    if (!rows.length) throw new Error('Site not found.');
    if (status === 'COMPLETED') {
      const open = await client.query(
        `SELECT 1 FROM attendance WHERE location_name = $1 AND status <> 'ABSENT' AND COALESCE(check_out, '') IN ('', '-')
         UNION ALL
         SELECT 1 FROM supervisor_attendance WHERE location_name = $1 AND COALESCE(check_out, '') IN ('', '-')
         LIMIT 1`, [rows[0].location_name]);
      if (open.rowCount) throw new Error(openShiftMessage);
    }
    await client.query('UPDATE locations SET status = $1 WHERE location_id = $2', [status, id]);
  });
}

export async function sqlDeleteLocation(locationId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM locations WHERE location_id = $1', [locationId]);
}

export async function sqlAssignSupervisorToLocation(
  locationId: string,
  supervisorId: string
): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('UPDATE locations SET supervisor_id = $1 WHERE location_id = $2', [
    supervisorId,
    locationId,
  ]);
}

export async function sqlGetAllEmployees(): Promise<Employee[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(`
    SELECT e.*, l.location_name
    FROM employees e
    LEFT JOIN locations l ON e.location_id = l.location_id
    ORDER BY e.name ASC
  `);
  return res.rows.map((r) => ({
    employee_id: r.employee_id,
    name: r.name,
    phone: r.phone,
    designation: r.designation,
    location_id: r.location_id,
    location_name: r.location_name || 'Unknown Site',
    status: r.status,
    created_at: r.created_at,
  }));
}

export async function sqlGetEmployeesByLocation(locationId: string): Promise<Employee[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(
    `SELECT e.*, l.location_name
     FROM employees e
     LEFT JOIN locations l ON e.location_id = l.location_id
     WHERE e.location_id = $1
     ORDER BY e.name ASC`,
    [locationId]
  );
  return res.rows.map((r) => ({
    employee_id: r.employee_id,
    name: r.name,
    phone: r.phone,
    designation: r.designation,
    location_id: r.location_id,
    location_name: r.location_name || 'Unknown Site',
    status: r.status,
  }));
}

export async function sqlCreateEmployee(emp: Employee): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO employees (employee_id, name, phone, designation, location_id, status)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [emp.employee_id, emp.name, emp.phone, emp.designation, emp.location_id, emp.status]
  );
}

export async function sqlUpdateEmployee(emp: Employee): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `UPDATE employees
     SET name = $1, phone = $2, designation = $3, location_id = $4, status = $5
     WHERE employee_id = $6`,
    [emp.name, emp.phone, emp.designation, emp.location_id, emp.status, emp.employee_id]
  );
}

export async function sqlDeleteEmployee(employeeId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM employees WHERE employee_id = $1', [employeeId]);
}

export async function sqlGetAttendanceRecords(date?: string): Promise<AttendanceRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  let query = 'SELECT * FROM attendance';
  const params: string[] = [];
  if (date) {
    query += ' WHERE date = $1';
    params.push(date);
  }
  query += ' ORDER BY date DESC, check_in DESC';
  const res = await pool.query(query, params);
  return res.rows.map((r) => ({
    attendance_id: r.attendance_id,
    employee_id: r.employee_id,
    name: r.name,
    date: r.date,
    check_in: r.check_in,
    check_out: r.check_out || '-',
    latitude: parseFloat(r.latitude),
    longitude: parseFloat(r.longitude),
    status: r.status,
    location_name: r.location_name,
    notes: r.notes || undefined,
  }));
}

// Serialize writes for one person so simultaneous portal requests cannot open overlapping shifts.
async function writeShift(
  table: 'attendance' | 'supervisor_attendance',
  change: Partial<Shift> & { attendance_id: string },
  operation: 'insert' | 'update' | 'checkout',
  write: (client: PoolClient) => Promise<unknown>,
  siteId?: string
) {
  const key = table === 'attendance' ? 'employee_id' : 'supervisor_id';
  await withSqlRlsContext({}, async client => {
    // Hold the site open until the punch commits, even when an admin closes it concurrently.
    if (operation === 'insert') {
      const site = await client.query("SELECT 1 FROM locations WHERE location_id = $1 AND status = 'ACTIVE' FOR SHARE", [siteId]);
      if (!site.rowCount) throw new Error(closedSiteMessage);
    }
    const current: Shift | undefined = operation === 'insert' ? undefined :
      (await client.query(`SELECT * FROM ${table} WHERE attendance_id = $1 FOR UPDATE`, [change.attendance_id])).rows[0];
    if (!current && operation !== 'insert') throw new Error('Attendance record was not found.');
    const next = { ...current, ...change } as Shift;
    const person = 'employee_id' in next ? next.employee_id : next.supervisor_id;
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [table + ':' + person]);
    const { rows } = await client.query(`SELECT * FROM ${table} WHERE ${key} = $1 AND date = $2`, [person, next.date]);
    if (operation === 'checkout') validateCheckout(current, next.check_out, rows);
    else validateShift(next, rows);
    await write(client);
  });
}

export async function sqlRecordEmployeeCheckIn(record: AttendanceRecord, siteId: string): Promise<void> {
  await writeShift('attendance', record, 'insert', client => client.query(
    `INSERT INTO attendance (attendance_id, employee_id, name, date, check_in, check_out, latitude, longitude, status, location_name, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      record.attendance_id,
      record.employee_id,
      record.name,
      record.date,
      record.check_in,
      record.check_out || '-',
      record.latitude,
      record.longitude,
      record.status,
      record.location_name || '',
      record.notes || null,
    ]
  ), siteId);
}

export async function sqlRecordEmployeeCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  await writeShift('attendance', { attendance_id: attendanceId, check_out: checkOutTime }, 'checkout', client => client.query(`UPDATE attendance SET check_out = $1, status = CASE WHEN status = 'CHECKED_IN' THEN 'PRESENT' ELSE status END WHERE attendance_id = $2`, [
    checkOutTime,
    attendanceId,
  ]));
}

export async function sqlUpdateAttendanceRecord(
  record: Partial<AttendanceRecord> & { attendance_id: string }
): Promise<void> {
  await writeShift('attendance', record, 'update', client => client.query(
    `UPDATE attendance
     SET date = COALESCE($1, date),
         check_in = COALESCE($2, check_in),
         check_out = COALESCE($3, check_out),
         status = COALESCE($4, status),
         location_name = COALESCE($5, location_name),
         notes = COALESCE($6, notes)
     WHERE attendance_id = $7`,
    [
      record.date || null,
      record.check_in || null,
      record.check_out || null,
      record.status || null,
      record.location_name || null,
      record.notes ?? null,
      record.attendance_id,
    ]
  ));
}

export async function sqlDeleteAttendanceRecord(attendanceId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM attendance WHERE attendance_id = $1', [attendanceId]);
}

export async function sqlGetSupervisorAttendanceRecords(
  date?: string
): Promise<SupervisorAttendanceRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  let query = 'SELECT * FROM supervisor_attendance';
  const params: string[] = [];
  if (date) {
    query += ' WHERE date = $1';
    params.push(date);
  }
  query += ' ORDER BY date DESC, check_in DESC';
  const res = await pool.query(query, params);
  return res.rows.map((r) => ({
    attendance_id: r.attendance_id,
    supervisor_id: r.supervisor_id,
    name: r.name,
    date: r.date,
    check_in: r.check_in,
    check_out: r.check_out || '-',
    latitude: parseFloat(r.latitude),
    longitude: parseFloat(r.longitude),
    location_name: r.location_name,
    notes: r.notes || undefined,
  }));
}

export async function sqlRecordSupervisorCheckIn(
  record: SupervisorAttendanceRecord, siteId: string
): Promise<void> {
  await writeShift('supervisor_attendance', record, 'insert', client => client.query(
    `INSERT INTO supervisor_attendance (attendance_id, supervisor_id, name, date, check_in, check_out, latitude, longitude, location_name, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      record.attendance_id,
      record.supervisor_id,
      record.name,
      record.date,
      record.check_in,
      record.check_out || '-',
      record.latitude,
      record.longitude,
      record.location_name || '',
      record.notes || null,
    ]
  ), siteId);
}

export async function sqlRecordSupervisorCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  await writeShift('supervisor_attendance', { attendance_id: attendanceId, check_out: checkOutTime }, 'checkout', client => client.query('UPDATE supervisor_attendance SET check_out = $1 WHERE attendance_id = $2', [
    checkOutTime,
    attendanceId,
  ]));
}

export async function sqlUpdateSupervisorAttendanceRecord(
  record: Partial<SupervisorAttendanceRecord> & { attendance_id: string }
): Promise<void> {
  await writeShift('supervisor_attendance', record, 'update', client => client.query(
    `UPDATE supervisor_attendance
     SET date = COALESCE($1, date),
         check_in = COALESCE($2, check_in),
         check_out = COALESCE($3, check_out),
         location_name = COALESCE($4, location_name),
         notes = COALESCE($5, notes)
     WHERE attendance_id = $6`,
    [
      record.date || null,
      record.check_in || null,
      record.check_out || null,
      record.location_name || null,
      record.notes ?? null,
      record.attendance_id,
    ]
  ));
}

export async function sqlDeleteSupervisorAttendanceRecord(attendanceId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM supervisor_attendance WHERE attendance_id = $1', [attendanceId]);
}

// ==========================================
// API KEYS, ANALYTICS & ERROR LOGS
// ==========================================

export async function sqlGetApiKeys(): Promise<ApiKeyRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT * FROM api_keys ORDER BY created_at DESC');
  return res.rows.map((r) => ({
    key_id: r.key_id,
    label: r.label,
    prefix: r.prefix,
    key_hash: r.key_hash,
    created_by: r.created_by,
    created_at: r.created_at,
    last_used_at: r.last_used_at || undefined,
    status: r.status,
  }));
}

export async function sqlCreateApiKey(record: ApiKeyRecord): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO api_keys (key_id, label, prefix, key_hash, created_by, created_at, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      record.key_id,
      record.label,
      record.prefix,
      record.key_hash,
      record.created_by,
      record.created_at,
      record.status,
    ]
  );
}

export async function sqlRevokeApiKey(keyId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(`UPDATE api_keys SET status = 'REVOKED' WHERE key_id = $1`, [keyId]);
}

export async function sqlTouchApiKeyUsage(keyId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(`UPDATE api_keys SET last_used_at = $1 WHERE key_id = $2`, [
    new Date().toISOString(),
    keyId,
  ]);
}

export async function sqlPageViewCounts(since: string, until: string): Promise<PageViewCount[]> {
  await initializeSqlTables();
  // Event timestamps are stored as UTC ISO strings. Group the entire period, independent
  // of the recent-event limit in the master console.
  const result = await getPool().query<PageViewCount>(
    `SELECT to_char(created_at::timestamptz AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
            path, device_type AS device, count(*)::int AS views
     FROM analytics_events
     WHERE event_type = 'page_view' AND created_at >= $1 AND created_at <= $2
     GROUP BY 1, 2, 3`,
    [since, until]
  );
  return result.rows;
}

export async function sqlGetAnalyticsEvents(): Promise<AnalyticsEvent[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT * FROM analytics_events ORDER BY created_at DESC LIMIT 1000');
  return res.rows.map((r) => ({
    event_id: r.event_id,
    event_type: r.event_type,
    path: r.path,
    role: r.role || undefined,
    device_type: r.device_type || undefined,
    metadata: r.metadata || undefined,
    created_at: r.created_at,
  }));
}

export async function sqlRecordAnalyticsEvent(ev: AnalyticsEvent): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO analytics_events (event_id, event_type, path, role, device_type, metadata, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [ev.event_id, ev.event_type, ev.path, ev.role || null, ev.device_type || null, ev.metadata || null, ev.created_at]
  );
}

export async function sqlGetErrorLogs(): Promise<ErrorLogRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 500');
  return res.rows.map((r) => ({
    error_id: r.error_id,
    source: r.source,
    message: r.message,
    stack: r.stack || undefined,
    path: r.path || undefined,
    user_id: r.user_id || undefined,
    created_at: r.created_at,
  }));
}

export async function sqlRecordErrorLog(log: ErrorLogRecord): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO error_logs (error_id, source, message, stack, path, user_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [log.error_id, log.source, log.message, log.stack || null, log.path || null, log.user_id || null, log.created_at]
  );
}

export async function sqlClearErrorLogs(): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM error_logs');
}

export async function sqlRestoreBackup(data: {
  users?: User[];
  locations?: SiteLocation[];
  employees?: Employee[];
  attendance?: AttendanceRecord[];
  supervisorAttendance?: SupervisorAttendanceRecord[];
  fieldReports?: FieldReport[];
}): Promise<void> {
  await initializeSqlTables();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');

    if (data.users && data.users.length > 0) {
      await client.query('DELETE FROM users');
      for (const u of data.users) {
        await client.query(
          `INSERT INTO users (user_id, name, role, username, password_hash, status, employee_id, email, email_alerts, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, CURRENT_TIMESTAMP))`,
          [
            u.user_id,
            u.name,
            u.role,
            u.username,
            u.password_hash,
            u.status,
            u.employee_id || null,
            u.email || null,
            u.email_alerts ?? true,
            u.created_at || null,
          ]
        );
      }
    }

    if (data.locations) {
      await client.query('DELETE FROM locations');
      for (const loc of data.locations) {
        await client.query(
          `INSERT INTO locations (location_id, location_name, address, latitude, longitude, radius, supervisor_id, status, shift_start, shift_end, grace_minutes, full_day_hours, half_day_hours)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            loc.location_id,
            loc.location_name,
            loc.address,
            loc.latitude,
            loc.longitude,
            loc.radius,
            loc.supervisor_id || null,
            loc.status || 'ACTIVE',
            loc.shift_start || '09:00',
            loc.shift_end || '18:00',
            loc.grace_minutes ?? 15,
            loc.full_day_hours ?? 7,
            loc.half_day_hours ?? 4,
          ]
        );
      }
    }

    if (data.employees) {
      await client.query('DELETE FROM employees');
      for (const emp of data.employees) {
        await client.query(
          `INSERT INTO employees (employee_id, name, phone, designation, location_id, status)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [emp.employee_id, emp.name, emp.phone, emp.designation, emp.location_id, emp.status]
        );
      }
    }

    if (data.attendance) {
      await client.query('DELETE FROM attendance');
      for (const att of data.attendance) {
        await client.query(
          `INSERT INTO attendance (attendance_id, employee_id, name, date, check_in, check_out, latitude, longitude, status, location_name, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            att.attendance_id,
            att.employee_id,
            att.name,
            att.date,
            att.check_in,
            att.check_out || '-',
            att.latitude,
            att.longitude,
            att.status,
            att.location_name || '',
            att.notes || null,
          ]
        );
      }
    }

    if (data.supervisorAttendance) {
      await client.query('DELETE FROM supervisor_attendance');
      for (const sup of data.supervisorAttendance) {
        await client.query(
          `INSERT INTO supervisor_attendance (attendance_id, supervisor_id, name, date, check_in, check_out, latitude, longitude, location_name, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            sup.attendance_id,
            sup.supervisor_id,
            sup.name,
            sup.date,
            sup.check_in,
            sup.check_out || '-',
            sup.latitude,
            sup.longitude,
            sup.location_name || '',
            sup.notes || null,
          ]
        );
      }

      if (data.fieldReports) {
        await client.query('DELETE FROM field_reports');
        for (const report of data.fieldReports) {
          await client.query(
            `INSERT INTO field_reports (report_id, location_id, report_date, updated_at, payload)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              report.report_id,
              report.location_id,
              report.report_date,
              report.updated_at,
              JSON.stringify(report),
            ]
          );
        }
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function sqlGetOvertimePolicies(): Promise<OvertimePolicy[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT payload FROM overtime_policies');
  if (res.rows.length === 0) return [DEFAULT_BASELINE_POLICY];
  return res.rows.map((r) => r.payload as OvertimePolicy);
}

export async function sqlUpsertOvertimePolicy(policy: OvertimePolicy): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO overtime_policies (policy_id, payload) VALUES ($1, $2)
     ON CONFLICT (policy_id) DO UPDATE SET payload = EXCLUDED.payload`,
    [policy.policy_id, JSON.stringify(policy)]
  );
}

export async function sqlGetHolidays(): Promise<HolidayRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT holiday_id, date, name, location_id FROM holidays ORDER BY date ASC');
  return res.rows as HolidayRecord[];
}

export async function sqlCreateHoliday(holiday: HolidayRecord): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO holidays (holiday_id, date, name, location_id) VALUES ($1, $2, $3, $4)`,
    [holiday.holiday_id, holiday.date, holiday.name, holiday.location_id]
  );
}

export async function sqlDeleteHoliday(holidayId: string): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query('DELETE FROM holidays WHERE holiday_id = $1', [holidayId]);
}

export async function sqlGetOvertimeRequests(): Promise<OvertimeRequest[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT payload FROM overtime_requests ORDER BY work_date DESC');
  return res.rows.map((r) => r.payload as OvertimeRequest);
}

export async function sqlCreateOvertimeRequest(req: OvertimeRequest): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO overtime_requests (request_id, employee_id, location_id, work_date, status, version, payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [req.request_id, req.employee_id, req.location_id, req.work_date, req.status, req.version, JSON.stringify(req)]
  );
}

export async function sqlUpdateOvertimeRequestWithVersion(
  updated: OvertimeRequest,
  expectedVersion: number
): Promise<boolean> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(
    `UPDATE overtime_requests
     SET status = $1, version = $2, payload = $3
     WHERE request_id = $4 AND version = $5`,
    [updated.status, updated.version, JSON.stringify(updated), updated.request_id, expectedVersion]
  );
  return (res.rowCount || 0) > 0;
}

export async function sqlGetPayrollRuns(): Promise<FinalizedPayrollRun[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT payload FROM payroll_runs ORDER BY month DESC');
  return res.rows.map((r) => r.payload as FinalizedPayrollRun);
}

export async function sqlSavePayrollRun(run: FinalizedPayrollRun): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO payroll_runs (run_id, month, location_scope, status, version, payload)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (run_id) DO UPDATE SET status = EXCLUDED.status, version = EXCLUDED.version, payload = EXCLUDED.payload`,
    [run.run_id, run.month, run.location_scope, run.status, run.version, JSON.stringify(run)]
  );
}

export async function sqlGetFieldReports(): Promise<FieldReport[]> {
  await initializeSqlTables();
  const pool = getPool();
  const result = await pool.query(
    'SELECT payload FROM field_reports ORDER BY report_date DESC, updated_at DESC'
  );
  return result.rows.map((row) => row.payload as FieldReport);
}

export async function sqlUpsertFieldReport(report: FieldReport): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO field_reports (report_id, location_id, report_date, updated_at, payload)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (location_id, report_date)
     DO UPDATE SET report_id = EXCLUDED.report_id,
                   updated_at = EXCLUDED.updated_at,
                   payload = EXCLUDED.payload`,
    [
      report.report_id,
      report.location_id,
      report.report_date,
      report.updated_at,
      JSON.stringify(report),
    ]
  );
}

export async function sqlUpdatePayrollRunWithVersion(
  updated: FinalizedPayrollRun,
  expectedVersion: number
): Promise<boolean> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query(
    `UPDATE payroll_runs
     SET status = $1, version = $2, payload = $3
     WHERE run_id = $4 AND version = $5`,
    [updated.status, updated.version, JSON.stringify(updated), updated.run_id, expectedVersion]
  );
  return (res.rowCount || 0) > 0;
}

export async function sqlRecordEmailLog(entry: EmailLogRecord): Promise<void> {
  await initializeSqlTables();
  const pool = getPool();
  await pool.query(
    `INSERT INTO email_logs (email_id, to_email, subject, event_type, status, provider_id, error, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      entry.email_id,
      entry.to_email,
      entry.subject,
      entry.event_type,
      entry.status,
      entry.provider_id || null,
      entry.error || null,
      entry.created_at,
    ]
  );
}

export async function sqlGetEmailLogs(): Promise<EmailLogRecord[]> {
  await initializeSqlTables();
  const pool = getPool();
  const res = await pool.query('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 200');
  return res.rows.map((r) => ({
    email_id: r.email_id,
    to_email: r.to_email,
    subject: r.subject,
    event_type: r.event_type,
    status: r.status,
    provider_id: r.provider_id || undefined,
    error: r.error || undefined,
    created_at: r.created_at,
  }));
}
