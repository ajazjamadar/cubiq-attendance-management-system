import { recordAnalyticsEvent, recordErrorLog } from './db';

export async function trackEvent(params: {
  eventType: string;
  path: string;
  role?: string;
  deviceType?: string;
  metadata?: string;
}) {
  try {
    await recordAnalyticsEvent({
      event_id: `EVT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      event_type: params.eventType,
      path: params.path.slice(0, 200),
      role: params.role,
      device_type: params.deviceType,
      metadata: params.metadata?.slice(0, 300),
      created_at: new Date().toISOString(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function captureError(params: {
  source: 'CLIENT' | 'SERVER' | 'API';
  message: string;
  stack?: string;
  path?: string;
  userId?: string;
}) {
  try {
    await recordErrorLog({
      error_id: `ERR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      source: params.source,
      message: (params.message || 'Unknown error').slice(0, 1000),
      stack: params.stack?.slice(0, 2500),
      path: params.path?.slice(0, 200),
      user_id: params.userId,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Never throw inside error logger
  }
}
