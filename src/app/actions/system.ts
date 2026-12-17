'use server';

import { requireAdministratorSession } from '@/lib/rls';
import { generateBackendApiKey, revokeBackendApiKey } from '@/lib/api-keys';
import { clearErrorLogs, restoreDatabaseBackup } from '@/lib/db';
import { DatabaseBackup } from '@/types';
import { revalidatePath } from 'next/cache';

export async function createApiKeyAction(label: string) {
  try {
    const session = await requireAdministratorSession();
    if (!label || label.trim().length < 2) {
      return { success: false, error: 'API key label must be at least 2 characters.' };
    }
    const { rawKey, record } = await generateBackendApiKey(label.trim(), session.user_id);
    revalidatePath('/admin/system');
    const { key_hash: _omit, ...safeRecord } = record;
    return { success: true, rawKey, record: safeRecord };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create backend API key.',
    };
  }
}

export async function revokeApiKeyAction(keyId: string) {
  try {
    await requireAdministratorSession();
    await revokeBackendApiKey(keyId);
    revalidatePath('/admin/system');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to revoke API key.',
    };
  }
}

export async function clearErrorLogsAction() {
  try {
    await requireAdministratorSession();
    await clearErrorLogs();
    revalidatePath('/admin/system');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to clear error logs.',
    };
  }
}

export async function restoreBackupAction(rawJson: string) {
  try {
    await requireAdministratorSession();
    const parsed = JSON.parse(rawJson) as DatabaseBackup;
    if (!parsed || !parsed.data || !Array.isArray(parsed.data.users)) {
      return { success: false, error: 'Invalid backup format: missing users data.' };
    }
    await restoreDatabaseBackup(parsed);
    revalidatePath('/admin');
    revalidatePath('/admin/system');
    revalidatePath('/admin/locations');
    revalidatePath('/admin/employees');
    revalidatePath('/admin/supervisors');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore database backup.',
    };
  }
}
