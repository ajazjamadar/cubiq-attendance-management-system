'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { SiteLocation, User } from '@/types';
import { createLocationAction, assignSupervisorAction } from '@/app/actions/locations';
import {
  MapPin,
  Plus,
  Compass,
  Check,
  AlertCircle,
  X,
  Crosshair,
  UserCheck,
  Eye,
  Loader2,
  Search,
  Download,
} from 'lucide-react';

// Dynamic import to avoid SSR issues with Leaflet
const MapPicker = dynamic(() => import('@/components/MapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full bg-slate-100 animate-pulse rounded-xl flex items-center justify-center text-xs text-slate-400">
      Loading interactive map...
    </div>
  ),
});

interface Props {
  initialLocations: SiteLocation[];
  supervisors: User[];
}

export default function LocationsManagerClient({ initialLocations, supervisors }: Props) {
  const [locations, setLocations] = useState<SiteLocation[]>(initialLocations);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLocationForMap, setSelectedLocationForMap] = useState<SiteLocation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Form State
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [radius, setRadius] = useState(100);
  const [supervisorId, setSupervisorId] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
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
        alert(`Failed to get location: ${err.message}`);
        setDetectingGps(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('location_name', locationName);
    formData.append('address', address);
    formData.append('latitude', latitude.toString());
    formData.append('longitude', longitude.toString());
    formData.append('radius', radius.toString());
    formData.append('supervisor_id', supervisorId);

    const res = await createLocationAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to create location');
      setLoading(false);
    } else {
      setLocations([res.location!, ...locations]);
      setSuccessMsg(`Site location "${locationName}" created successfully!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      setIsModalOpen(false);
      // Reset form
      setLocationName('');
      setAddress('');
      setRadius(100);
      setSupervisorId('');
      setLoading(false);
    }
  };

  const handleSupervisorReassign = async (locId: string, newSupId: string) => {
    const res = await assignSupervisorAction(locId, newSupId);
    if (res.success) {
      setLocations(
        locations.map((loc) => {
          if (loc.location_id === locId) {
            const sup = supervisors.find((s) => s.user_id === newSupId);
            return {
              ...loc,
              supervisor_id: newSupId,
              supervisor_name: sup ? sup.name : 'Unassigned',
            };
          }
          return loc;
        })
      );
    }
  };

  const filteredLocations = locations.filter((loc) => {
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
    const headers = ['Location ID', 'Location Name', 'Address', 'Latitude', 'Longitude', 'Geofence Radius (m)', 'Assigned Supervisor'];
    const rows = filteredLocations.map((loc) => {
      const sup = supervisors.find((s) => s.user_id === loc.supervisor_id);
      return [
        `"${loc.location_id}"`,
        `"${loc.location_name.replace(/"/g, '""')}"`,
        `"${loc.address.replace(/"/g, '""')}"`,
        loc.latitude,
        loc.longitude,
        loc.radius,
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

  return (
    <div className="space-y-6">
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm font-medium text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)}>
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-300 dark:border-slate-800 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search site name, address, supervisor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Showing <span className="font-bold text-slate-900 dark:text-white">{filteredLocations.length}</span> of {locations.length} sites
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filteredLocations.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold shadow-xs transition border border-slate-300 dark:border-slate-700 disabled:opacity-50"
            title="Download CSV report of sites"
          >
            <Download className="w-3.5 h-3.5" />
            Export Sites CSV
          </button>
          <button
            onClick={() => {
              setError(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Add Site Location
          </button>
        </div>
      </div>

      {/* Locations Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/75 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Site Name & Address</th>
                <th className="px-6 py-3.5">GPS Coordinates</th>
                <th className="px-6 py-3.5">Geofence Radius</th>
                <th className="px-6 py-3.5">Assigned Supervisor</th>
                <th className="px-6 py-3.5 text-right">Map View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filteredLocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-slate-400 dark:text-slate-500 text-sm">
                    {searchTerm ? 'No site locations match your search query.' : 'No site locations found. Click "Add Site Location" to create one.'}
                  </td>
                </tr>
              ) : (
                filteredLocations.map((loc) => (
                  <tr key={loc.location_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 dark:text-white">{loc.location_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{loc.address}</div>
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-1 inline-block">
                        ID: {loc.location_id}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                        {loc.radius} meters
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={loc.supervisor_id || ''}
                        onChange={(e) => handleSupervisorReassign(loc.location_id, e.target.value)}
                        className="text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="">-- Unassigned --</option>
                        {supervisors.map((s) => (
                          <option key={s.user_id} value={s.user_id}>
                            {s.name} ({s.username})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedLocationForMap(loc)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200 bg-teal-50 dark:bg-teal-950/70 hover:bg-teal-100 dark:hover:bg-teal-900 rounded-lg transition border border-teal-200/60 dark:border-teal-800"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Geofence
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: View Geofence Map */}
      {selectedLocationForMap && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-300 dark:border-slate-800 space-y-4 transition-colors">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    {selectedLocationForMap.location_name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Geofence Radius: {selectedLocationForMap.radius}m • Coordinates:{' '}
                    {selectedLocationForMap.latitude}, {selectedLocationForMap.longitude}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLocationForMap(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <MapPicker
              initialLat={selectedLocationForMap.latitude}
              initialLng={selectedLocationForMap.longitude}
              radiusMeters={selectedLocationForMap.radius}
              locationName={selectedLocationForMap.location_name}
              className="h-80 w-full rounded-xl border border-slate-300 dark:border-slate-700"
            />

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>Shaded teal circle represents the permitted check-in radius.</span>
              <button
                onClick={() => setSelectedLocationForMap(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-semibold text-xs transition border border-slate-300 dark:border-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Site Location */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-300 dark:border-slate-800 my-8 transition-colors">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Add New Site Location</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 mt-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Location Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CUBIQ Site A (Headquarters)"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. MG Road, Bangalore, Karnataka"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Coordinates & GPS auto-detect */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    GPS Coordinates & Geofence
                  </label>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={detectingGps}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 hover:underline"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {detectingGps ? 'Detecting GPS...' : 'Use My Current GPS'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Latitude</span>
                    <input
                      type="number"
                      step="any"
                      required
                      value={latitude}
                      onChange={(e) => setLatitude(parseFloat(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Longitude</span>
                    <input
                      type="number"
                      step="any"
                      required
                      value={longitude}
                      onChange={(e) => setLongitude(parseFloat(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {/* Leaflet interactive picker */}
                <div className="mt-2">
                  <MapPicker
                    initialLat={latitude}
                    initialLng={longitude}
                    radiusMeters={radius}
                    isInteractive={true}
                    onLocationSelect={(lat, lng) => {
                      setLatitude(parseFloat(lat.toFixed(6)));
                      setLongitude(parseFloat(lng.toFixed(6)));
                    }}
                    className="h-56 w-full rounded-xl border border-slate-300 dark:border-slate-700"
                  />
                </div>
              </div>

              {/* Radius and Supervisor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Allowed Radius (meters) *
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="10000"
                    required
                    value={radius}
                    onChange={(e) => setRadius(parseFloat(e.target.value) || 100)}
                    className="mt-1 w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Assign Supervisor
                  </label>
                  <select
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">-- Assign Later --</option>
                    {supervisors.map((s) => (
                      <option key={s.user_id} value={s.user_id}>
                        {s.name} ({s.username})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold shadow-xs transition disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Site Location
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
