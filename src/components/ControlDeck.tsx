import React, { useState } from 'react';
import {
  AlertOctagon,
  ArrowLeftRight,
  Flame,
  Gauge,
  HardHat,
  Pause,
  Play,
  Radar,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  AlarmToneStyle,
  AudioSettings,
  RoadZonePreset,
  SpeedUnit,
  VehicleId,
  VehicleState,
  ViolationCategory,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface ControlDeckProps {
  vehicles: VehicleState[];
  selectedVehicleId: VehicleId;
  onSelectVehicle: (id: VehicleId) => void;
  onChangeSpeed: (id: VehicleId, newSpeedKmh: number) => void;
  onChangeThreshold: (id: VehicleId, newThresholdKmh: number) => void;
  unit: SpeedUnit;
  onToggleUnit: (unit: SpeedUnit) => void;
  isPaused: boolean;
  onTogglePause: () => void;
  onResetSimulation: () => void;
  zonePreset: RoadZonePreset;
  onApplyZonePreset: (preset: RoadZonePreset) => void;
  geozoneActive: boolean;
  geozoneLimitKmh: number;
  onToggleGeozone: () => void;
  onTriggerViolation: (
    target: VehicleId | 'all',
    category: ViolationCategory
  ) => void;
  onClearAllViolations: () => void;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  availableVoices: SpeechSynthesisVoice[];
  isSpeaking: boolean;
  isAudioUnlocked: boolean;
  onTestSpeakerAndVoice: () => void;
  onStopSpeaking: () => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  onChangeSpeed,
  onChangeThreshold,
  unit,
  onToggleUnit,
  isPaused,
  onTogglePause,
  onResetSimulation,
  zonePreset,
  onApplyZonePreset,
  geozoneActive,
  geozoneLimitKmh,
  onToggleGeozone,
  onTriggerViolation,
  onClearAllViolations,
  audioSettings,
  onUpdateAudioSettings,
  availableVoices,
  isSpeaking,
  isAudioUnlocked,
  onTestSpeakerAndVoice,
  onStopSpeaking,
}) => {
  const [targetAll, setTargetAll] = useState(false);

  const selectedVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const uText = unitLabel(unit);

  const resolvedTarget: VehicleId | 'all' = targetAll
    ? 'all'
    : selectedVehicleId;

  return (
    <aside
      aria-label="Simulation Controls"
      className="w-full lg:w-[360px] shrink-0 space-y-4"
    >
      {/* 1. Playback & Unit */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium whitespace-nowrap transition-colors"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-600" />
                  Play
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-600" />
                  Pause
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onResetSimulation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => onToggleUnit('kmh')}
              className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                unit === 'kmh'
                  ? 'bg-white text-cyan-700 font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              km/h
            </button>
            <button
              type="button"
              onClick={() => onToggleUnit('mph')}
              className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                unit === 'mph'
                  ? 'bg-white text-cyan-700 font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              mph
            </button>
          </div>
        </div>
      </div>

      {/* 2. Speed & Thresholds */}
      <div
        id="threshold-rules"
        className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-cyan-600" />
            Speed &amp; Limits
          </h2>
          <div className="flex items-center gap-1 p-0.5 rounded bg-slate-100 border border-slate-200">
            {(
              [
                { id: 'highway', label: 'Hwy' },
                { id: 'urban', label: 'City' },
                { id: 'school', label: 'Zone' },
                { id: 'custom', label: 'Edit' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyZonePreset(preset.id)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                  zonePreset === preset.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Speed Sliders */}
        <div className="space-y-2.5">
          {vehicles.map((v) => {
            const effectiveLimit = geozoneActive
              ? Math.min(v.maxThresholdKmh, geozoneLimitKmh)
              : v.maxThresholdKmh;
            const isOver = v.speedKmh > effectiveLimit;
            const isSelected = v.id === selectedVehicleId;
            const speedDisp = formatSpeedValue(v.speedKmh, unit);
            const limitDisp = formatSpeedValue(effectiveLimit, unit);
            const pct = Math.min(
              100,
              Math.round((v.speedKmh / v.maxCapabilityKmh) * 100)
            );

            return (
              <div
                key={v.id}
                className={`rounded-lg border p-2.5 space-y-1.5 transition-colors ${
                  isOver
                    ? 'border-rose-300 bg-rose-50/70'
                    : isSelected
                      ? 'border-cyan-500 bg-cyan-50/40'
                      : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(v.id)}
                    className="text-xs font-semibold text-slate-900 hover:text-cyan-700 transition-colors text-left truncate"
                  >
                    {v.shortLabel}
                  </button>
                  <span
                    className={`text-xs font-mono font-semibold tabular-nums whitespace-nowrap ${
                      isOver ? 'text-rose-700' : 'text-slate-800'
                    }`}
                  >
                    {speedDisp}/{limitDisp} {uText}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={v.maxCapabilityKmh}
                  step={1}
                  value={v.speedKmh}
                  aria-label={`${v.name} speed slider`}
                  onChange={(e) =>
                    onChangeSpeed(v.id, Number(e.target.value))
                  }
                  className="w-full telemetry-slider"
                  style={{
                    background: `linear-gradient(to right, ${
                      isOver ? '#DC2626' : v.colorHex
                    } 0%, ${
                      isOver ? '#DC2626' : v.colorHex
                    } ${pct}%, #E2E8F0 ${pct}%, #E2E8F0 100%)`,
                    borderRadius: '4px',
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Selected Vehicle Threshold */}
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="threshold-slider"
              className="text-xs font-medium text-slate-700"
            >
              {selectedVehicle.shortLabel} Limit
            </label>
            <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
              {formatSpeedValue(selectedVehicle.maxThresholdKmh, unit)} {uText}
            </span>
          </div>
          <input
            id="threshold-slider"
            type="range"
            min={30}
            max={selectedVehicle.maxCapabilityKmh - 10}
            step={5}
            value={selectedVehicle.maxThresholdKmh}
            onChange={(e) =>
              onChangeThreshold(selectedVehicle.id, Number(e.target.value))
            }
            className="w-full telemetry-slider"
            style={{
              background: `linear-gradient(to right, #D97706 0%, #D97706 ${Math.round(
                ((selectedVehicle.maxThresholdKmh - 30) /
                  (selectedVehicle.maxCapabilityKmh - 40)) *
                  100
              )}%, #E2E8F0 ${Math.round(
                ((selectedVehicle.maxThresholdKmh - 30) /
                  (selectedVehicle.maxCapabilityKmh - 40)) *
                  100
              )}%, #E2E8F0 100%)`,
              borderRadius: '4px',
            }}
          />
        </div>
      </div>

      {/* 3. Visual Violation Icon Grid */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Violations
          </h2>
          <div className="flex items-center gap-1 p-0.5 rounded bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setTargetAll(false)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                !targetAll
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {selectedVehicle.shortLabel}
            </button>
            <button
              type="button"
              onClick={() => setTargetAll(true)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                targetAll
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onTriggerViolation(resolvedTarget, 'speed_breach')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-950 text-xs font-medium transition-colors"
          >
            <Zap className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">Overspeed</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerViolation(resolvedTarget, 'wrong_side')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-950 text-xs font-medium transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">Wrong Side</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerViolation(resolvedTarget, 'no_helmet')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-950 text-xs font-medium transition-colors"
          >
            <HardHat className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">No Helmet</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerViolation(resolvedTarget, 'no_seatbelt')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-medium transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">No Seatbelt</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onTriggerViolation(resolvedTarget, 'lane_departure')
            }
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-medium transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">Lane Drift</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerViolation(resolvedTarget, 'harsh_braking')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-medium transition-colors"
          >
            <AlertOctagon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">Hard Brake</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onTriggerViolation(resolvedTarget, 'mechanical_fault')
            }
            className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-950 text-xs font-medium transition-colors"
          >
            <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">Engine Fault</span>
          </button>

          <button
            type="button"
            onClick={onToggleGeozone}
            className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs font-medium transition-colors ${
              geozoneActive
                ? 'border-amber-400 bg-amber-100 text-amber-950'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Radar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">
              Trap {formatSpeedValue(geozoneLimitKmh, unit)}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClearAllViolations}
          className="w-full py-1.5 px-3 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-colors"
        >
          Clear All
        </button>
      </div>

      {/* 4. Speaker & Voice-Over */}
      <div
        id="audio-test"
        className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Speaker &amp; Voice
          </h2>
          <span
            className={`text-xs font-mono font-medium ${
              audioSettings.speakerEnabled
                ? isSpeaking
                  ? 'text-cyan-700'
                  : 'text-emerald-700'
                : 'text-slate-500'
            }`}
          >
            {!audioSettings.speakerEnabled
              ? 'Muted'
              : isSpeaking
                ? 'Speaking'
                : isAudioUnlocked
                  ? '● Armed'
                  : 'Ready'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateAudioSettings({
                speakerEnabled: !audioSettings.speakerEnabled,
              })
            }
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap transition-colors ${
              audioSettings.speakerEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {audioSettings.speakerEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
                Armed
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                Muted
              </>
            )}
          </button>

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onTestSpeakerAndVoice}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-cyan-900 text-xs font-medium whitespace-nowrap transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-cyan-700" />
            {isSpeaking ? 'Stop' : 'Test Audio'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'siren', label: 'Siren' },
              { id: 'pulse', label: 'Pulse' },
              { id: 'chime', label: 'Chime' },
              { id: 'voice-only', label: 'Voice' },
            ] as { id: AlarmToneStyle; label: string }[]
          ).map((tone) => (
            <button
              key={tone.id}
              type="button"
              onClick={() => onUpdateAudioSettings({ toneStyle: tone.id })}
              className={`px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                audioSettings.toneStyle === tone.id
                  ? 'border-cyan-500 bg-cyan-50 text-cyan-900'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900'
              }`}
            >
              {tone.label}
            </button>
          ))}
        </div>

        {availableVoices.length > 0 && (
          <select
            id="voice-select"
            aria-label="Speaker Voice"
            value={audioSettings.voiceURI}
            onChange={(e) =>
              onUpdateAudioSettings({ voiceURI: e.target.value })
            }
            className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-600"
          >
            <option value="">Default Voice</option>
            {availableVoices.map((voice, idx) => {
              const compositeId = `${voice.voiceURI}:::${voice.name}:::${voice.lang}`;
              return (
                <option key={`${compositeId}:::${idx}`} value={compositeId}>
                  {voice.name} ({voice.lang})
                </option>
              );
            })}
          </select>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>Vol</span>
              <span className="font-mono tabular-nums">
                {Math.round(audioSettings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={audioSettings.volume}
              aria-label="Speaker volume"
              onChange={(e) =>
                onUpdateAudioSettings({ volume: Number(e.target.value) })
              }
              className="w-full telemetry-slider"
              style={{
                background: `linear-gradient(to right, #0284C7 0%, #0284C7 ${Math.round(
                  audioSettings.volume * 100
                )}%, #E2E8F0 ${Math.round(
                  audioSettings.volume * 100
                )}%, #E2E8F0 100%)`,
                borderRadius: '4px',
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>Rate</span>
              <span className="font-mono tabular-nums">
                {audioSettings.speechRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.45}
              step={0.05}
              value={audioSettings.speechRate}
              aria-label="Speech rate"
              onChange={(e) =>
                onUpdateAudioSettings({ speechRate: Number(e.target.value) })
              }
              className="w-full telemetry-slider"
              style={{
                background: `linear-gradient(to right, #0284C7 0%, #0284C7 ${Math.round(
                  ((audioSettings.speechRate - 0.75) / 0.7) * 100
                )}%, #E2E8F0 ${Math.round(
                  ((audioSettings.speechRate - 0.75) / 0.7) * 100
                )}%, #E2E8F0 100%)`,
                borderRadius: '4px',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded bg-slate-100 border border-slate-200">
          {[
            { val: 0, label: 'Once' },
            { val: 8, label: '8s Repeat' },
            { val: 15, label: '15s Repeat' },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() =>
                onUpdateAudioSettings({ repeatIntervalSec: opt.val })
              }
              className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                audioSettings.repeatIntervalSec === opt.val
                  ? 'bg-white text-cyan-700 font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
};
