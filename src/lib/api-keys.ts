import crypto from 'crypto';
import { ApiKeyRecord } from '@/types';
import { getApiKeys, createApiKeyRecord, getUserById, revokeApiKeyRecord, touchApiKeyUsage } from './db';

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

export async function generateBackendApiKey(
  label: string,
  createdBy: string
): Promise<{ rawKey: string; record: ApiKeyRecord }> {
  const randomPart = crypto.randomBytes(24).toString('hex');
  const rawKey = `cbq_live_${randomPart}`;
  const prefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);

  const record: ApiKeyRecord = {
    key_id: `KEY-${Date.now().toString().slice(-6)}`,
    label: label.trim() || 'Backend Integration Key',
    prefix,
    key_hash: keyHash,
    created_by: createdBy,
    created_at: new Date().toISOString(),
    status: 'ACTIVE',
  };

  await createApiKeyRecord(record);
  return { rawKey, record };
}

export async function listSafeApiKeys(): Promise<Omit<ApiKeyRecord, 'key_hash'>[]> {
  const keys = await getApiKeys();
  return keys.map(({ key_hash: _omit, ...rest }) => rest);
}

export async function revokeBackendApiKey(keyId: string): Promise<void> {
  await revokeApiKeyRecord(keyId);
}

/**
 * Verifies an incoming `x-api-key` or `Authorization: Bearer <key>` against
 * stored SHA-256 hashed backend keys or `BACKEND_API_KEY` env var.
 */
export async function verifyIncomingApiKey(request: Request, masterOnly = false): Promise<boolean> {
  const headerKey = request.headers.get('x-api-key');
  const authHeader = request.headers.get('authorization');
  const bearerKey =
    authHeader && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : null;

  const candidate = (headerKey || bearerKey || '').trim();
  if (!candidate) return false;

  // Optional env-configured master backend API key
  const envKey = process.env.BACKEND_API_KEY;
  if (envKey && candidate === envKey) {
    return true;
  }

  const candidateHash = hashApiKey(candidate);
  const stored = await getApiKeys();
  const matched = stored.find((k) => k.status === 'ACTIVE' && k.key_hash === candidateHash);

  if (matched) {
    if (masterOnly) {
      const creator = await getUserById(matched.created_by);
      if (creator?.role !== 'ADMINISTRATOR' || creator.status !== 'ACTIVE') return false;
    }
    touchApiKeyUsage(matched.key_id).catch(() => {});
    return true;
  }

  return false;
}
