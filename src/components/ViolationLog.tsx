import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2, Volume2 } from 'lucide-react';
import {
  SpeedUnit,
  VehicleId,
  ViolationLogEntry,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface ViolationLogProps {
  logs: ViolationLogEntry[];
  unit: SpeedUnit;
  onReplayEntryVoice: (entry: ViolationLogEntry) => void;
  onClearLogs: () => void;
  onExportCsv: () => void;
}

type CategoryFilter = 'all' | 'speed_breach' | 'manual_fault' | 'resolved';
type VehicleFilter = 'all' | VehicleId;

export const ViolationLog: React.FC<ViolationLogProps> = ({
  logs,
  unit,
  onReplayEntryVoice,
  onClearLogs,
  onExportCsv,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilter>('all');

  const stats = useMemo(() => {
    const speedBreaches = logs.filter(
      (l) => l.category === 'speed_breach' || l.category === 'geozone_violation'
    ).length;
    const manualFaults = logs.filter(
      (l) =>
        l.category === 'lane_departure' ||
        l.category === 'harsh_braking' ||
        l.category === 'mechanical_fault' ||
        l.category === 'no_helmet' ||
        l.category === 'wrong_side' ||
        l.category === 'no_seatbelt'
    ).length;
    const voiceSpoken = logs.filter((l) => l.voiceStatus === 'spoken').length;
    return {
      total: logs.length,
      speedBreaches,
      manualFaults,
      voiceSpoken,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (vehicleFilter !== 'all' && entry.vehicleId !== vehicleFilter) {
        return false;
      }
      if (categoryFilter === 'speed_breach') {
        if (
          entry.category !== 'speed_breach' &&
          entry.category !== 'geozone_violation'
        ) {
          return false;
        }
      } else if (categoryFilter === 'manual_fault') {
        if (
          entry.category !== 'lane_departure' &&
          entry.category !== 'harsh_braking' &&
          entry.category !== 'mechanical_fault' &&
          entry.category !== 'no_helmet' &&
          entry.category !== 'wrong_side' &&
          entry.category !== 'no_seatbelt'
        ) {
          return false;
        }
      } else if (categoryFilter === 'resolved') {
        if (entry.category !== 'resolved') return false;
      }

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesText =
          entry.vehicleName.toLowerCase().includes(q) ||
          entry.problemSummary.toLowerCase().includes(q) ||
          entry.voiceScript.toLowerCase().includes(q);
        if (!matchesText) return false;
      }

      return true;
    });
  }, [logs, vehicleFilter, categoryFilter, searchQuery]);

  const uText = unitLabel(unit);

  return (
    <section
      id="violation-log"
      aria-label="Violation and Voice-Over Log Tracking"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs"
    >
      {/* Header & Metrics Strip */}
      <div className="p-4 border-b border-slate-200 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Violation Log
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-slate-800 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 hover:text-rose-800 disabled:opacity-40 disabled:pointer-events-none text-slate-700 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* 4-column Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-xl font-mono font-bold text-slate-900 tabular-nums">
              {stats.total}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div className="text-xs text-slate-500">Speed</div>
            <div className="text-xl font-mono font-bold text-rose-600 tabular-nums">
              {stats.speedBreaches}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div className="text-xs text-slate-500">Faults</div>
            <div className="text-xl font-mono font-bold text-amber-600 tabular-nums">
              {stats.manualFaults}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div className="text-xs text-slate-500">Spoken</div>
            <div className="text-xl font-mono font-bold text-cyan-700 tabular-nums">
              {stats.voiceSpoken}
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200">
              {(
                [
                  { id: 'all', label: 'All Events' },
                  { id: 'speed_breach', label: 'Speed Breaches' },
                  { id: 'manual_fault', label: 'Faults' },
                  { id: 'resolved', label: 'Resolved' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200">
              {(
                [
                  { id: 'all', label: 'All Vehicles' },
                  { id: 'car', label: 'Car' },
                  { id: 'truck', label: 'Truck' },
                  { id: 'van', label: 'Van' },
                  { id: 'motorcycle', label: 'Moto' },
                ] as const
              ).map((vf) => (
                <button
                  key={vf.id}
                  type="button"
                  onClick={() => setVehicleFilter(vf.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    vehicleFilter === vf.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {vf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search problem or vehicle..."
              aria-label="Search violation logs"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-600"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
        {filteredLogs.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            {logs.length === 0
              ? 'No violations logged yet. Increase a vehicle speed above its threshold or trigger a violation event to begin tracking.'
              : 'No log entries match your current filter.'}
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  Time
                </th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  Vehicle
                </th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  Severity
                </th>
                <th className="py-2.5 px-4 font-semibold">
                  Problem &amp; Spoken Transcript
                </th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  Speed / Limit
                </th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  Voice Status
                </th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap text-right">
                  Speaker
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredLogs.map((entry) => {
                const speedDisp = formatSpeedValue(entry.measuredSpeedKmh, unit);
                const limitDisp = formatSpeedValue(entry.thresholdKmh, unit);
                const severityClass =
                  entry.severity === 'critical'
                    ? 'text-rose-700 font-semibold'
                    : entry.severity === 'warning'
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-semibold';
                const severityGlyph =
                  entry.severity === 'critical'
                    ? '✖ Critical'
                    : entry.severity === 'warning'
                      ? '▲ Warning'
                      : '● Resolved';

                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour12: false,
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {entry.vehicleName}
                    </td>
                    <td
                      className={`py-2.5 px-4 font-mono whitespace-nowrap ${severityClass}`}
                    >
                      {severityGlyph}
                    </td>
                    <td className="py-2.5 px-4 max-w-md">
                      <div className="text-slate-900 font-medium">
                        {entry.problemSummary}
                      </div>
                      <div className="text-slate-600 font-mono truncate mt-0.5">
                        &ldquo;{entry.voiceScript}&rdquo;
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {speedDisp} / {limitDisp} {uText}
                    </td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          entry.voiceStatus === 'spoken'
                            ? 'text-cyan-700 font-medium'
                            : entry.voiceStatus === 'muted'
                              ? 'text-slate-500'
                              : 'text-amber-700 font-medium'
                        }
                      >
                        {entry.voiceStatus === 'spoken'
                          ? `Spoken (${entry.alarmTonePlayed})`
                          : entry.voiceStatus === 'muted'
                            ? 'Muted'
                            : entry.voiceStatus === 'queued'
                              ? 'Cooldown'
                              : 'Text Only'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onReplayEntryVoice(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-medium whitespace-nowrap transition-colors"
                      >
                        <Volume2 className="w-3 h-3" />
                        Replay
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
