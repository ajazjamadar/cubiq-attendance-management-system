import { getDateInTimeZone } from '@/lib/date-utils';
import React from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import {
  getAllUsers,
  getAllEmployees,
  getAllLocations,
  getAttendanceRecords,
  getOvertimeRequests,
  getErrorLogs,
  getEmailLogs,
  getStorageMode,
} from '@/lib/db';
import { listSafeApiKeys } from '@/lib/api-keys';
import { getEmailFromAddress, isEmailConfigured } from '@/lib/email';
import { SafeAccountUser } from '@/app/actions/administrator';
import AdministratorClient from './AdministratorClient';

export const revalidate = 0;

export default async function AdministratorPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMINISTRATOR') {
    redirect('/administrator-login');
  }

  const today = getDateInTimeZone();

  const [
    users,
    employees,
    locations,
    todayAttendance,
    overtimeRequests,
    errorLogs,
    emailLogs,
    apiKeys,
    storageMode,
  ] = await Promise.all([
    getAllUsers(),
    getAllEmployees(),
    getAllLocations(),
    getAttendanceRecords(today),
    getOvertimeRequests(),
    getErrorLogs(),
    getEmailLogs(),
    listSafeApiKeys(),
    Promise.resolve(getStorageMode()),
  ]);

  const safeUsers: SafeAccountUser[] = users.map((u) => ({
    user_id: u.user_id,
    name: u.name,
    role: u.role,
    username: u.username,
    email: u.email,
    email_alerts: u.email_alerts ?? true,
    status: u.status,
    employee_id: u.employee_id,
    created_at: u.created_at,
  }));

  const pendingOtCount = overtimeRequests.filter(
    (r) => r.status === 'PENDING' || r.status === 'NEEDS_CORRECTION'
  ).length;

  return (
    <AdministratorClient
      currentUserId={session.user_id}
      currentUsername={session.username}
      initialUsers={safeUsers}
      employees={employees}
      locations={locations}
      todayAttendanceCount={todayAttendance.filter((a) => a.status !== 'ABSENT').length}
      pendingOtCount={pendingOtCount}
      errorLogCount={errorLogs.length}
      activeApiKeyCount={apiKeys.filter((k) => k.status === 'ACTIVE').length}
      storageMode={storageMode}
      emailConfigured={isEmailConfigured()}
      emailFrom={getEmailFromAddress()}
      initialEmailLogs={emailLogs}
    />
  );
}
