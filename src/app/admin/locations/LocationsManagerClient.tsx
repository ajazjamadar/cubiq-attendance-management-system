'use client';

import { MAX_GEOFENCE_METERS, effectiveRadius } from '@/lib/geo';

import { isActiveSite } from '@/lib/sites';
import React, { useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import dynamic from 'next/dynamic';
import { SiteLocation, User } from '@/types';
import {
  changeSiteStateAction,
  createLocationAction,
  updateLocationAction,
  deleteLocationAction,
  assignSupervisorAction,
} from '@/app/actions/locations';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import {
  MapPin,
  Plus,
  Compass,
  X,
  Crosshair,
  Eye,
  Loader2,
  Search,
  Download,
  CircleCheck,
  RotateCcw,
  Edit2,
  Trash2,
  Clock,
} from 'lucide-react';

const MapPicker = dynamic(() => import('@/components/MapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full bg-storm-100 dark:bg-[#1C1D20] animate-pulse rounded-xl flex items-center justify-center text-xs text-storm-500">
      Loading interactive map...
    </div>
  ),
});

interface Props {
  initialLocations: SiteLocation[];
  supervisors: Pick<User, 'user_id' | 'name' | 'username'>[];
}

function SiteStateButton({ site }: { site: SiteLocation }) {
  const { pending } = useFormStatus();
  const active = isActiveSite(site);
  const Icon = pending ? Loader2 : active ? CircleCheck : RotateCcw;
  const label = active ? 'Mark completed' : 'Reopen';
  return (
    <button type="submit" className="btn-secondary min-h-[36px] px-2.5 py-1 text-xs"
      aria-label={`${label} · ${site.location_name}`} disabled={pending}>
      <Icon size={15} className={pending ? 'animate-spin' : ''} aria-hidden />
      {pending ? 'Saving…' : label}
    </button>
  );
}

export default function LocationsManagerClient({ initialLocations: locations, supervisors }: Props) {
  const [stateError, changeState] = useFormState(changeSiteStateAction, '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const activeCount = locations.filter(isActiveSite).length;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [selectedLocationForMap, setSelectedLocationForMap] = useState<SiteLocation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');

  // Form State
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [radius, setRadius] = useState(MAX_GEOFENCE_METERS);
  const [supervisorId, setSupervisorId] = useState('');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('18:00');
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [fullDayHours, setFullDayHours] = useState(7);
  const [halfDayHours, setHalfDayHours] = useState(4);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const resetForm = () => {
    setEditingLocId(null);
    setLocationName('');
    setAddress('');
    setLatitude(12.9716);
    setLongitude(77.5946);
    setRadius(MAX_GEOFENCE_METERS);
    setSupervisorId('');
    setShiftStart('09:00');
    setShiftEnd('18:00');
    setGraceMinutes(15);
    setFullDayHours(7);
    setHalfDayHours(4);
    setError(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (loc: SiteLocation) => {
    setEditingLocId(loc.location_id);
    setLocationName(loc.location_name);
    setAddress(loc.address);
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    setRadius(loc.radius);
    setSupervisorId(loc.supervisor_id || '');
    setShiftStart(loc.shift_start || '09:00');
    setShiftEnd(loc.shift_end || '18:00');
    setGraceMinutes(loc.grace_minutes ?? 15);
    setFullDayHours(loc.full_day_hours ?? 7);
    setHalfDayHours(loc.half_day_hours ?? 4);
    setError(null);
    setIsModalOpen(true);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(parseFloat(pos.coords.latitude.toFixed(6)));
        setLongitude(parseFloat(pos.coords.longitude.toFixed(6)));
        setDetectingGps(false);
      },
      (err) => {
        setError(`Failed to acquire GPS: ${err.message}`);
        setDetectingGps(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData();
    if (editingLocId) formData.append('location_id', editingLocId);
    formData.append('location_name', locationName);
    formData.append('address', address);
    formData.append('latitude', latitude.toString());
    formData.append('longitude', longitude.toString());
    formData.append('radius', radius.toString());
    formData.append('supervisor_id', supervisorId);
    formData.append('shift_start', shiftStart);
    formData.append('shift_end', shiftEnd);
    formData.append('grace_minutes', graceMinutes.toString());
    formData.append('full_day_hours', fullDayHours.toString());
    formData.append('half_day_hours', halfDayHours.toString());

    const res = editingLocId
      ? await updateLocationAction(formData)
      : await createLocationAction(formData);

    if (!res.success) {
      setError(res.error || 'Failed to save site location.');
      setLoading(false);
      return;
    }

    setSuccessMsg(`Site "${locationName}" ${editingLocId ? 'updated' : 'created'}.`);
    setTimeout(() => setSuccessMsg(null), 4000);
    setIsModalOpen(false);
    resetForm();
    setLoading(false);
  };

  const handleDeleteLocation = async (loc: SiteLocation) => {
    if (!window.confirm(`Delete site location "${loc.location_name}"? This cannot be undone.`)) {
      return;
    }
    const res = await deleteLocationAction(loc.location_id);
    if (!res.success) {
      setError(res.error || 'Failed to delete site location.');
      return;
    }
    setSuccessMsg(`Site "${loc.location_name}" deleted.`);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleSupervisorReassign = async (locId: string, newSupId: string) => {
    const res = await assignSupervisorAction(locId, newSupId);
    setError(res.success ? null : res.error || 'Unable to update the supervisor.');
  };

  const filteredLocations = locations.filter((loc) => {
    if (statusFilter !== 'ALL' && (loc.status || 'ACTIVE') !== statusFilter) return false;
    if (assignmentFilter === 'ASSIGNED' && !loc.supervisor_id) return false;
    if (assignmentFilter === 'UNASSIGNED' && loc.supervisor_id) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const sup = supervisors.find((s) => s.user_id === loc.supervisor_id);
    return (
      loc.location_name.toLowerCase().includes(q) ||
      loc.address.toLowerCase().includes(q) ||
      (loc.location_id && loc.location_id.toLowerCase().includes(q)) ||
      (sup && sup.name.toLowerCase().includes(q))
    );
  });

  const handleExportCSV = () => {
    const headers = [
      'Location ID',
      'Location Name',
      'Status',
      'Address',
      'Latitude',
      'Longitude',
      'Geofence Radius (m)',
      'Shift Start',
      'Shift End',
      'Grace Minutes',
      'Assigned Supervisor',
    ];
    const rows = filteredLocations.map((loc) => {
      const sup = supervisors.find((s) => s.user_id === loc.supervisor_id);
      return [
        `"${loc.location_id}"`,
        `"${loc.location_name.replace(/"/g, '""')}"`,
        loc.status || 'ACTIVE',
        `"${loc.address.replace(/"/g, '""')}"`,
        loc.latitude,
        loc.longitude,
        loc.radius,
        loc.shift_start || '09:00',
        loc.shift_end || '18:00',
        loc.grace_minutes ?? 15,
        `"${(sup ? sup.name : 'Unassigned').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cubiq-site-locations-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasFilters = Boolean(searchTerm.trim()) || assignmentFilter !== 'ALL' || statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      {/* 1. Page Header with Primary Action ("Add site") */}
      <PageHeader
        title="Work sites"
        description="Completed sites keep their attendance and payroll history. Reopen a site to resume check-ins."
        actions={
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <Plus className="w-4 h-4" />
            <span>Add site</span>
          </button>
        }
      />

      {!isModalOpen && (error || stateError) && (
        <FeedbackBanner type="error" message={error || stateError} />
      )}
      {successMsg && (
        <FeedbackBanner
          type="success"
          message={successMsg}
          onDismiss={() => setSuccessMsg(null)}
        />
      )}

      {/* 2. Search, Filter & Export Bar */}
      <FilterBar
        actions={
          <>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setAssignmentFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="btn-ghost"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredLocations.length === 0}
              className="btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </>
        }
      >
        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
          <input
            type="text"
            aria-label="Search sites"
            placeholder="Search site name, address, supervisor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="control-input w-full pl-10 pr-8 text-xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-500 hover:text-storm-900 dark:hover:text-white p-1"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select aria-label="Filter by site status" value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)} className="control-input text-xs">
          <option value="ALL">All sites ({locations.length})</option>
          <option value="ACTIVE">Active ({activeCount})</option>
          <option value="COMPLETED">Completed ({locations.filter(loc => loc.status === 'COMPLETED').length})</option>
          {locations.some(loc => loc.status === 'INACTIVE') && <option value="INACTIVE">Inactive</option>}
        </select>
        <select
          aria-label="Filter by supervisor assignment"
          value={assignmentFilter}
          onChange={(e) => setAssignmentFilter(e.target.value as 'ALL' | 'ASSIGNED' | 'UNASSIGNED')}
          className="control-input text-xs min-w-[160px]"
        >
          <option value="ALL">All assignments</option>
          <option value="ASSIGNED">Supervisor assigned</option>
          <option value="UNASSIGNED">Unassigned</option>
        </select>
      </FilterBar>

      {/* 3. Sites List Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="site-list w-full text-left text-sm">
            <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">Site</th>
                <th className="px-4 py-3.5">Shift Timings</th>
                <th className="px-4 py-3.5">Boundary &amp; GPS</th>
                <th className="px-4 py-3.5">Assigned Supervisor</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {filteredLocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    {hasFilters
                      ? 'No sites match your search or filter.'
                      : 'No site locations created yet. Click "Add site" to create one.'}
                  </td>
                </tr>
              ) : (
                filteredLocations.map((loc) => (
                  <tr
                    key={loc.location_id}
                    className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                  >
                    <td className="px-5 py-4">
                      <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                        {loc.location_name}
                      </div>
                      <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${isActiveSite(loc)
                        ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'bg-storm-200 text-storm-700 dark:bg-white/10 dark:text-storm-200'}`}>
                        {isActiveSite(loc) ? 'Active' : loc.status === 'COMPLETED' ? 'Completed' : 'Inactive'}
                      </span>
                      <div className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                        {loc.address}
                      </div>
                      <span className="text-[11px] font-mono text-storm-500 dark:text-[#8E96A4] mt-0.5 inline-block">
                        {loc.location_id}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs">
                      <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-storm-900 dark:text-[#F4F5F7]">
                        <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                        {loc.shift_start || '09:00'} – {loc.shift_end || '18:00'}
                      </div>
                      <div className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                        Grace: {loc.grace_minutes ?? 15}m • Full ≥{loc.full_day_hours ?? 7}h
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-storm-700 dark:text-[#C5CBD6]">
                        <Compass className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                        {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                      </div>
                      <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-500/12 text-brand-800 dark:text-brand-300 border border-brand-500/30">
                        {loc.radius}m radius
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="mb-1 block text-xs font-semibold xl:hidden">Assigned supervisor</span>
                      <select
                        aria-label={`Supervisor for ${loc.location_name}`}
                        disabled={!isActiveSite(loc)}
                        value={loc.supervisor_id || ''}
                        onChange={(e) => handleSupervisorReassign(loc.location_id, e.target.value)}
                        className="control-input min-h-[38px] text-xs font-medium py-1.5"
                      >
                        <option value="">-- Unassigned --</option>
                        {supervisors.map((s) => (
                          <option key={s.user_id} value={s.user_id}>
                            {s.name} ({s.username})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap justify-end items-center gap-2">
                        <form action={changeState} onSubmit={event => {
                          setError(null);
                          const message = isActiveSite(loc)
                            ? `Mark "${loc.location_name}" completed? New check-ins will stop. Attendance and payroll history will stay available.`
                            : `Reopen "${loc.location_name}" and allow new check-ins?`;
                          if (!window.confirm(message)) event.preventDefault();
                        }}>
                          <input type="hidden" name="location_id" value={loc.location_id} />
                          <input type="hidden" name="status" value={isActiveSite(loc) ? 'COMPLETED' : 'ACTIVE'} />
                          <SiteStateButton site={loc} />
                        </form>
                        <button
                          type="button"
                          onClick={() => setSelectedLocationForMap(loc)}
                          className="btn-secondary min-h-[36px] px-2.5 py-1 text-xs"
                          title="Inspect site boundary on map"
                        >
                          <Eye className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                          <span>Map</span>
                        </button>
                        <button
                          type="button"
                          disabled={!isActiveSite(loc)}
                          onClick={() => openEditModal(loc)}
                          className="btn-secondary min-h-[36px] px-2.5 py-1 text-xs"
                          title="Edit site settings and geofence"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={!isActiveSite(loc)}
                          onClick={() => handleDeleteLocation(loc)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition border border-red-300 dark:border-red-500/35 cursor-pointer"
                          aria-label={`Delete ${loc.location_name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Site Detail & Map Boundary View Modal */}
      {selectedLocationForMap && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-5 h-5 text-brand-700 dark:text-brand-400" />
                <div>
                  <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                    {selectedLocationForMap.location_name}
                  </h2>
                  <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                    Boundary Radius: {selectedLocationForMap.radius}m • Shift:{' '}
                    {selectedLocationForMap.shift_start || '09:00'}–
                    {selectedLocationForMap.shift_end || '18:00'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLocationForMap(null)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close site map"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <MapPicker
              initialLat={selectedLocationForMap.latitude}
              initialLng={selectedLocationForMap.longitude}
              radiusMeters={selectedLocationForMap.radius}
              locationName={selectedLocationForMap.location_name}
              className="h-80 w-full rounded-xl border border-storm-200 dark:border-white/10"
            />

            <div className="flex items-center justify-between text-xs text-storm-600 dark:text-[#A3AAB7] pt-2 border-t border-storm-200 dark:border-white/[0.08]">
              <span>Circle marks the permitted site boundary for check-ins.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isActiveSite(selectedLocationForMap)}
                  onClick={() => {
                    const target = selectedLocationForMap;
                    setSelectedLocationForMap(null);
                    openEditModal(target);
                  }}
                  className="btn-secondary min-h-[38px] px-3 py-1.5 text-xs"
                >
                  Edit boundary
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLocationForMap(null)}
                  className="btn-primary min-h-[38px] px-4 py-1.5 text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Site Detail Modal (with interactive MapPicker & Shift Timings) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-2xl w-full p-6 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-brand-700 dark:text-brand-400" />
                <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                  {editingLocId ? 'Edit Site & Geofence Settings' : 'Add New Site'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              {error && <FeedbackBanner type="error" message={error} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Site Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CUBIQ Site A"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="control-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Address
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MG Road, Bangalore"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="control-input w-full"
                  />
                </div>
              </div>

              {/* Shift Timings Config */}
              <div className="p-4 rounded-xl bg-storm-50 dark:bg-[#1C1D20] border border-storm-200 dark:border-white/[0.08] space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-storm-900 dark:text-[#F4F5F7] uppercase tracking-wider">
                  <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                  <span>Shift &amp; Attendance Rules</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Shift Start
                    </span>
                    <input
                      type="time"
                      value={shiftStart}
                      onChange={(e) => setShiftStart(e.target.value)}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Shift End
                    </span>
                    <input
                      type="time"
                      value={shiftEnd}
                      onChange={(e) => setShiftEnd(e.target.value)}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Grace (min)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={graceMinutes}
                      onChange={(e) => setGraceMinutes(parseInt(e.target.value, 10) || 0)}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Full (hrs)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min={2}
                      max={24}
                      value={fullDayHours}
                      onChange={(e) => setFullDayHours(parseFloat(e.target.value) || 7)}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Half (hrs)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      max={16}
                      value={halfDayHours}
                      onChange={(e) => setHalfDayHours(parseFloat(e.target.value) || 4)}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono px-2.5 py-1.5"
                    />
                  </div>
                </div>
              </div>

              {/* Boundary & Interactive Map */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7]">
                    Site Boundary &amp; Coordinates
                  </label>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={detectingGps}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {detectingGps ? 'Detecting GPS...' : 'Use my current location'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Latitude
                    </span>
                    <input
                      type="number"
                      step="any"
                      required
                      value={latitude}
                      onChange={(e) => setLatitude(parseFloat(e.target.value))}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Longitude
                    </span>
                    <input
                      type="number"
                      step="any"
                      required
                      value={longitude}
                      onChange={(e) => setLongitude(parseFloat(e.target.value))}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-[11px] font-medium text-storm-600 dark:text-[#A3AAB7]">
                      Radius (10–{MAX_GEOFENCE_METERS} m)
                    </span>
                    <input
                      type="number"
                      min="10"
                      max={MAX_GEOFENCE_METERS}
                      required
                      value={radius || ''}
                      onChange={(e) => setRadius(Number(e.target.value))}
                      className="control-input min-h-[38px] mt-1 w-full text-xs font-mono"
                    />
                  </div>
                </div>

                <MapPicker
                  initialLat={latitude}
                  initialLng={longitude}
                  radiusMeters={effectiveRadius(radius)}
                  isInteractive={true}
                  onLocationSelect={(lat, lng) => {
                    setLatitude(parseFloat(lat.toFixed(6)));
                    setLongitude(parseFloat(lng.toFixed(6)));
                  }}
                  className="h-56 w-full rounded-xl border border-storm-200 dark:border-white/10"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Assign Supervisor
                </label>
                <select
                  value={supervisorId}
                  onChange={(e) => setSupervisorId(e.target.value)}
                  className="control-input w-full"
                >
                  <option value="">-- Assign Later --</option>
                  {supervisors.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.name} ({s.username})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingLocId ? 'Update Site' : 'Save Site'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
