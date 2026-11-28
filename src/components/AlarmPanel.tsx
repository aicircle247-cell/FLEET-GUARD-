import React from 'react';
import { Volume2, CheckCircle2, RotateCcw, AlertTriangle, OctagonAlert } from 'lucide-react';
import {
  ActiveAlarm,
  SpeedUnit,
  VehicleId,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface AlarmPanelProps {
  alarms: ActiveAlarm[];
  unit: SpeedUnit;
  isSpeaking: boolean;
  currentUtteranceText: string | null;
  onReplayVoice: (alarm: ActiveAlarm) => void;
  onAcknowledge: (alarmId: string) => void;
  onResolveVehicle: (vehicleId: VehicleId, category: ActiveAlarm['category']) => void;
}

const SpeakerWaveformIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <svg viewBox="0 0 36 18" className="w-9 h-4 shrink-0" aria-hidden="true">
    {[4, 10, 16, 22, 28].map((x, idx) => {
      const h = active ? [8, 16, 12, 16, 8][idx] : [4, 6, 4, 6, 4][idx];
      const y = (18 - h) / 2;
      return (
        <rect
          key={x}
          x={x}
          y={y}
          width="3"
          height={h}
          rx="1.5"
          fill={active ? '#0284C7' : '#94A3B8'}
        />
      );
    })}
  </svg>
);

export const AlarmPanel: React.FC<AlarmPanelProps> = ({
  alarms,
  unit,
  isSpeaking,
  currentUtteranceText,
  onReplayVoice,
  onAcknowledge,
  onResolveVehicle,
}) => {
  const uText = unitLabel(unit);

  if (alarms.length === 0) {
    return (
      <section
        aria-label="Alarm Monitor Status"
        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 flex items-center justify-between gap-4 shadow-xs"
      >
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-sm font-medium text-slate-800">
            ● Fleet Nominal
          </span>
        </div>
        <div className="flex items-center gap-2">
          <SpeakerWaveformIcon active={isSpeaking} />
          <span className="text-xs font-mono text-slate-500">
            {isSpeaking ? 'Speaking' : 'Speaker Ready'}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Populated Active Alarms"
      className="rounded-xl border border-rose-300 bg-rose-50/70 overflow-hidden shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2 border-b border-rose-200 bg-rose-100/80">
        <div className="flex items-center gap-2">
          <OctagonAlert className="w-4 h-4 text-rose-600 shrink-0" />
          <h2 className="text-sm font-semibold text-rose-950">
            Alarms ({alarms.length})
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <SpeakerWaveformIcon active={isSpeaking} />
          {isSpeaking && currentUtteranceText ? (
            <span className="text-cyan-800 truncate max-w-md font-medium">
              &ldquo;{currentUtteranceText}&rdquo;
            </span>
          ) : (
            <span className="text-rose-700 font-semibold">✖ Alert Active</span>
          )}
        </div>
      </div>

      <div className="divide-y divide-rose-200">
        {alarms.map((alarm) => {
          const speedDisp = formatSpeedValue(alarm.measuredSpeedKmh, unit);
          const limitDisp = formatSpeedValue(alarm.thresholdKmh, unit);
          const isCritical = alarm.severity === 'critical';

          return (
            <div
              key={alarm.id}
              className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white/80"
            >
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono font-bold whitespace-nowrap ${
                    isCritical ? 'text-rose-700' : 'text-amber-700'
                  }`}
                >
                  {isCritical ? (
                    <OctagonAlert className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  {alarm.vehicleName}
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {alarm.title}
                </span>
                <span className="text-xs font-mono font-semibold text-rose-700 tabular-nums">
                  {speedDisp} / {limitDisp} {uText}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onReplayVoice(alarm)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-cyan-900 text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5 text-cyan-700" />
                  Speak
                </button>

                {!alarm.acknowledged && (
                  <button
                    type="button"
                    onClick={() => onAcknowledge(alarm.id)}
                    className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    Mute Ack
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onResolveVehicle(alarm.vehicleId, alarm.category)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                  Fix
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
