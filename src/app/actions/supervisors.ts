'use server';

import { isActiveSite } from '@/lib/sites';

import { randomBytes, randomUUID } from 'crypto';
import { identityMatches, isValidNewPassword } from '@/lib/credential-bootstrap';

import {
  createUser,
  getAllUsers,
  updateUserStatus,
  deleteUser,
  getLocationById,
  getUserById,
  assignSupervisorToLocation,
} from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { requireAdminSession } from '@/lib/rls';
import { validateSupervisorInput } from '@/lib/validation';
import { User, UserStatus } from '@/types';
import { revalidatePath } from 'next/cache';

export async function createSupervisorAction(formData: FormData) {
  try {
    await requireAdminSession();

    const name = (formData.get('name') as string)?.trim() || '';
    let username = (formData.get('username') as string)?.trim().toLowerCase();
    let password = (formData.get('password') as string)?.trim();
    const locationId = (formData.get('location_id') as string)?.trim();

    const validation = validateSupervisorInput({
      name,
      username: username || undefined,
      password: password || undefined,
    });

    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    if (!username) {
      const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
      username = `${cleanName || 'sup'}${randomBytes(4).toString('hex')}`;
    }

    password ||= randomBytes(18).toString('base64url');
    if (!isValidNewPassword(password)) {
      return { success: false, error: 'Use at least 12 characters and no more than 72 UTF-8 bytes.' };
    }
    const site = locationId ? await getLocationById(locationId) : null;
    if (locationId && (!site || !isActiveSite(site))) {
      return { success: false, error: 'Choose an active work site.' };
    }

    const existingUsers = await getAllUsers();
    if (existingUsers.some((u) => identityMatches(u, username))) {
      return { success: false, error: `Username "${username}" already exists. Please pick another.` };
    }

    const userId = `USR-SUP-${randomUUID()}`;
    const passwordHash = await hashPassword(password);

    const newUser: User = {
      user_id: userId,
      name,
      role: 'SUPERVISOR',
      username,
      password_hash: passwordHash,
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    };

    await createUser(newUser);

    if (locationId) {
      await assignSupervisorToLocation(locationId, userId);
    }

    revalidatePath('/admin/supervisors');
    revalidatePath('/admin/accounts');
    revalidatePath('/admin/locations');
    revalidatePath('/admin/attendance');

    return {
      success: true,
      user: {
        user_id: newUser.user_id,
        name: newUser.name,
        username: newUser.username,
        plainPassword: password,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create supervisor.';
    return { success: false, error: msg };
  }
}

export async function toggleUserStatusAction(userId: string) {
  try {
    await requireAdminSession();
    const target = await getUserById(userId);
    if (target?.role !== 'SUPERVISOR') return { success: false, error: 'Supervisor record not found.' };
    const newStatus: UserStatus = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await updateUserStatus(userId, newStatus);
    revalidatePath('/admin/supervisors');
    revalidatePath('/admin/accounts');
    return { success: true, status: newStatus };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update user status.';
    return { success: false, error: msg };
  }
}

export async function deleteSupervisorAction(userId: string) {
  try {
    const session = await requireAdminSession();
    if (userId === session.user_id) {
      return { success: false, error: 'Use Account Settings to delete your own account.' };
    }

    const users = await getAllUsers();
    const target = users.find((u) => u.user_id === userId);
    if (!target) {
      return { success: false, error: 'Supervisor record not found.' };
    }
    if (target.role !== 'SUPERVISOR') return { success: false, error: 'Supervisor record not found.' };

    await deleteUser(userId);
    revalidatePath('/admin/supervisors');
    revalidatePath('/admin/accounts');
    revalidatePath('/admin/locations');
    revalidatePath('/admin');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete supervisor.';
    return { success: false, error: msg };
  }
}
