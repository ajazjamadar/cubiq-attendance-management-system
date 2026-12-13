import { NextResponse } from 'next/server';
import { getStorageMode, getAllLocations, getAllEmployees } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startTime = Date.now();
  const storageDriver = getStorageMode();

  try {
    const [locations, employees] = await Promise.all([
      getAllLocations(),
      getAllEmployees(),
    ]);

    const latencyMs = Date.now() - startTime;

    return NextResponse.json(
      {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        platform: 'CUBIQ Enterprise Engine',
        environment: process.env.NODE_ENV || 'production',
        metrics: {
          latencyMs,
          totalSites: locations.length,
          totalEmployees: employees.length,
        },
        services: {
          database: {
            status: 'operational',
            driver: storageDriver,
          },
          geofencing: {
            status: 'operational',
            algorithm: 'Haversine Great-Circle',
          },
          payrollEngine: {
            status: 'operational',
            standardBase: '26-day monthly cycle',
          },
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        status: 'degraded',
        timestamp: new Date().toISOString(),
        error: error.message || 'Service degradation detected',
        storageDriver,
      },
      { status: 500 }
    );
  }
}
