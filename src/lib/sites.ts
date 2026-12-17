import type { SiteLocation } from '@/types';

export type SiteState = 'ACTIVE' | 'COMPLETED';

// Older file and sheet records may predate the status column.
export function isActiveSite(site: Pick<SiteLocation, 'status'>): boolean {
  return (site.status ?? 'ACTIVE') === 'ACTIVE';
}

export const openShiftMessage = 'Check out all employees and supervisors at this site in Attendance before marking it completed.';
export const closedSiteMessage = 'This site is closed. Choose an active site or reopen it in Work sites.';
