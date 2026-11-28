import React, { useState } from 'react';
import {
  SpeedUnit,
  TelemetrySample,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface TelemetryChartProps {
  samples: TelemetrySample[];
  carThresholdKmh: number;
  truckThresholdKmh: number;
  unit: SpeedUnit;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  samples,
  carThresholdKmh,
  truckThresholdKmh,
  unit,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 210;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 22;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxY = 220;

  const getX = (idx: number, total: number) => {
    if (total <= 1) return padLeft;
    return padLeft + (idx / (total - 1)) * plotW;
  };

  const getY = (kmh: number) => {
    const clamped = Math.max(0, Math.min(maxY, kmh));
    return padTop + plotH - (clamped / maxY) * plotH;
  };

  const buildPath = (extractor: (s: TelemetrySample) => number) => {
    if (samples.length === 0) return '';
    return samples
      .map((s, idx) => {
        const x = getX(idx, samples.length).toFixed(1);
        const y = getY(extractor(s)).toFixed(1);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ');
  };

  const buildAreaPath = (extractor: (s: TelemetrySample) => number) => {
    if (samples.length < 2) return '';
    const line = buildPath(extractor);
    const lastX = getX(samples.length - 1, samples.length).toFixed(1);
    const firstX = getX(0, samples.length).toFixed(1);
    const baseY = (padTop + plotH).toFixed(1);
    return `${line} L${lastX},${baseY} L${firstX},${baseY} Z`;
  };

  const carPath = buildPath((s) => s.carSpeedKmh);
  const truckPath = buildPath((s) => s.truckSpeedKmh);
  const vanPath = buildPath((s) => s.vanSpeedKmh);
  const motoPath = buildPath((s) => s.motoSpeedKmh);

  const carArea = buildAreaPath((s) => s.carSpeedKmh);
  const motoArea = buildAreaPath((s) => s.motoSpeedKmh);

  const yTicks = [0, 55, 110, 165, 220];
  const carThreshY = getY(carThresholdKmh);
  const truckThreshY = getY(truckThresholdKmh);

  const activeSample =
    hoverIdx !== null && samples[hoverIdx]
      ? samples[hoverIdx]
      : samples[samples.length - 1];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Speed Waveform
        </h3>

        {activeSample && (
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono font-semibold tabular-nums">
            <span className="text-cyan-700">
              Car {formatSpeedValue(activeSample.carSpeedKmh, unit)}{' '}
              {unitLabel(unit)}
            </span>
            <span className="text-amber-700">
              Truck {formatSpeedValue(activeSample.truckSpeedKmh, unit)}{' '}
              {unitLabel(unit)}
            </span>
            <span className="text-indigo-700">
              Van {formatSpeedValue(activeSample.vanSpeedKmh, unit)}{' '}
              {unitLabel(unit)}
            </span>
            <span className="text-emerald-700">
              Moto {formatSpeedValue(activeSample.motoSpeedKmh, unit)}{' '}
              {unitLabel(unit)}
            </span>
          </div>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-52 overflow-visible cursor-crosshair"
          onMouseMove={(e) => {
            if (samples.length < 2) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const norm = (relX - padLeft) / plotW;
            const idx = Math.round(
              Math.max(0, Math.min(1, norm)) * (samples.length - 1)
            );
            setHoverIdx(idx);
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="carAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="motoAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatSpeedValue(tick, unit)}
                </text>
              </g>
            );
          })}

          {carArea && <path d={carArea} fill="url(#carAreaGrad)" />}
          {motoArea && <path d={motoArea} fill="url(#motoAreaGrad)" />}

          {/* Threshold lines */}
          <line
            x1={padLeft}
            y1={carThreshY}
            x2={width - padRight}
            y2={carThreshY}
            stroke="#0284C7"
            strokeOpacity="0.55"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={width - padRight - 4}
            y={carThreshY - 4}
            textAnchor="end"
            fill="#0369A1"
            fontSize="9"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            CAR {formatSpeedValue(carThresholdKmh, unit)}
          </text>

          <line
            x1={padLeft}
            y1={truckThreshY}
            x2={width - padRight}
            y2={truckThreshY}
            stroke="#D97706"
            strokeOpacity="0.6"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={width - padRight - 4}
            y={truckThreshY + 10}
            textAnchor="end"
            fill="#B45309"
            fontSize="9"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            TRUCK {formatSpeedValue(truckThresholdKmh, unit)}
          </text>

          {vanPath && (
            <path d={vanPath} fill="none" stroke="#4F46E5" strokeWidth="2" />
          )}
          {motoPath && (
            <path d={motoPath} fill="none" stroke="#059669" strokeWidth="2.2" />
          )}
          {truckPath && (
            <path d={truckPath} fill="none" stroke="#D97706" strokeWidth="2.2" />
          )}
          {carPath && (
            <path d={carPath} fill="none" stroke="#0284C7" strokeWidth="2.6" />
          )}

          {hoverIdx !== null && samples[hoverIdx] && (
            <g>
              <line
                x1={getX(hoverIdx, samples.length)}
                y1={padTop}
                x2={getX(hoverIdx, samples.length)}
                y2={padTop + plotH}
                stroke="#64748B"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={getX(hoverIdx, samples.length)} cy={getY(samples[hoverIdx].carSpeedKmh)} r="4" fill="#0284C7" />
              <circle cx={getX(hoverIdx, samples.length)} cy={getY(samples[hoverIdx].truckSpeedKmh)} r="4" fill="#D97706" />
              <circle cx={getX(hoverIdx, samples.length)} cy={getY(samples[hoverIdx].vanSpeedKmh)} r="4" fill="#4F46E5" />
              <circle cx={getX(hoverIdx, samples.length)} cy={getY(samples[hoverIdx].motoSpeedKmh)} r="4" fill="#059669" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
