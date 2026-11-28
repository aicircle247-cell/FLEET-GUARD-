import React from 'react';
import { Zap } from 'lucide-react';
import {
  SpeedUnit,
  VehicleId,
  VehicleState,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface VehicleHighlightsProps {
  vehicles: VehicleState[];
  selectedVehicleId: VehicleId;
  onSelectVehicle: (id: VehicleId) => void;
  onQuickAdjustSpeed: (id: VehicleId, deltaKmh: number) => void;
  onTriggerOverspeed: (id: VehicleId) => void;
  unit: SpeedUnit;
  geozoneActive: boolean;
  geozoneLimitKmh: number;
}

const RadialSpeedArc: React.FC<{
  speedKmh: number;
  limitKmh: number;
  maxKmh: number;
  accentColor: string;
  isCritical: boolean;
  speedDisp: number;
  uText: string;
}> = ({ speedKmh, limitKmh, maxKmh, accentColor, isCritical, speedDisp, uText }) => {
  const size = 92;
  const cx = 46;
  const cy = 48;
  const r = 34;
  const startAngle = -210;
  const sweepTotal = 240;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcPoint = (deg: number) => ({
    x: cx + r * Math.cos(toRad(deg)),
    y: cy + r * Math.sin(toRad(deg)),
  });

  const describeArc = (fromDeg: number, toDeg: number) => {
    const start = arcPoint(fromDeg);
    const end = arcPoint(toDeg);
    const large = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  };

  const pct = Math.max(0, Math.min(1, speedKmh / maxKmh));
  const limitPct = Math.max(0, Math.min(1, limitKmh / maxKmh));
  const valDeg = startAngle + pct * sweepTotal;
  const limitDeg = startAngle + limitPct * sweepTotal;

  const limitInner = {
    x: cx + (r - 6) * Math.cos(toRad(limitDeg)),
    y: cy + (r - 6) * Math.sin(toRad(limitDeg)),
  };
  const limitOuter = {
    x: cx + (r + 6) * Math.cos(toRad(limitDeg)),
    y: cy + (r + 6) * Math.sin(toRad(limitDeg)),
  };

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-[92px] h-[92px] shrink-0">
      <path
        d={describeArc(startAngle, startAngle + sweepTotal)}
        fill="none"
        stroke="#E2E8F0"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {pct > 0.01 && (
        <path
          d={describeArc(startAngle, valDeg)}
          fill="none"
          stroke={isCritical ? '#DC2626' : accentColor}
          strokeWidth="7"
          strokeLinecap="round"
        />
      )}
      <line
        x1={limitInner.x}
        y1={limitInner.y}
        x2={limitOuter.x}
        y2={limitOuter.y}
        stroke="#0F172A"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <text
        x={cx}
        y={cy + 3}
        textAnchor="middle"
        fill={isCritical ? '#B91C1C' : '#0F172A'}
        fontSize="21"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {speedDisp}
      </text>
      <text
        x={cx}
        y={cy + 18}
        textAnchor="middle"
        fill="#64748B"
        fontSize="9"
        fontWeight="600"
        fontFamily="JetBrains Mono, monospace"
      >
        {uText.toUpperCase()}
      </text>
    </svg>
  );
};

const VehicleVectorArtwork: React.FC<{
  id: VehicleId;
  accentColor: string;
  isCritical: boolean;
  speedKmh: number;
  activeFaults: VehicleState['activeFaults'];
}> = ({ id, accentColor, isCritical, speedKmh, activeFaults }) => {
  const bodyFill = isCritical ? '#DC2626' : accentColor;
  const trimFill = isCritical ? '#991B1B' : '#334155';
  const isWrongSide = activeFaults.includes('wrong_side');
  const isNoHelmet = activeFaults.includes('no_helmet');
  const isNoSeatbelt = activeFaults.includes('no_seatbelt');
  const streakOpacity = Math.min(0.85, speedKmh / 140);

  return (
    <svg
      viewBox="0 0 220 96"
      className="w-full h-24"
      aria-hidden="true"
    >
      {/* Dynamic speed wind lines */}
      {speedKmh > 15 && (
        <g stroke={isCritical ? '#EF4444' : accentColor} strokeOpacity={streakOpacity} strokeLinecap="round">
          <line x1="8" y1="26" x2="32" y2="26" strokeWidth="2" />
          <line x1="4" y1="42" x2="24" y2="42" strokeWidth="1.5" />
          <line x1="12" y1="58" x2="30" y2="58" strokeWidth="1.5" />
        </g>
      )}

      {/* Ground shadow */}
      <ellipse cx="118" cy="81" rx="76" ry="5" fill="rgba(15,23,42,0.12)" />

      {/* Mirror vehicle horizontally if wrong-side violation */}
      <g transform={isWrongSide ? 'translate(220,0) scale(-1,1)' : undefined}>
        {id === 'car' && (
          <g>
            <path
              d="M36 66 L41 49 L66 44 L92 24 L152 24 L179 44 L203 49 L207 66 L199 71 L41 71 Z"
              fill={bodyFill}
              fillOpacity="0.2"
              stroke={bodyFill}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path
              d="M74 44 L95 28 L148 28 L170 44 Z"
              fill="#1E293B"
              stroke={trimFill}
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
            <line x1="121" y1="28" x2="121" y2="44" stroke="#94A3B8" strokeWidth="1.5" />
            <path d="M196 51 L206 53 L204 59 L195 57 Z" fill="#F59E0B" />
            <rect x="37" y="51" width="7" height="6" rx="1" fill="#EF4444" />
            <circle cx="74" cy="71" r="13" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="74" cy="71" r="5" fill={bodyFill} />
            <circle cx="171" cy="71" r="13" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="171" cy="71" r="5" fill={bodyFill} />
          </g>
        )}

        {id === 'truck' && (
          <g>
            <rect
              x="24"
              y="18"
              width="120"
              height="48"
              rx="4"
              fill={bodyFill}
              fillOpacity="0.18"
              stroke={bodyFill}
              strokeWidth="2.6"
            />
            <line x1="54" y1="19" x2="54" y2="65" stroke={bodyFill} strokeOpacity="0.35" strokeWidth="1.5" />
            <line x1="84" y1="19" x2="84" y2="65" stroke={bodyFill} strokeOpacity="0.35" strokeWidth="1.5" />
            <line x1="114" y1="19" x2="114" y2="65" stroke={bodyFill} strokeOpacity="0.35" strokeWidth="1.5" />
            <rect x="144" y="56" width="9" height="7" fill="#475569" />
            <path
              d="M151 66 L151 27 L182 27 L195 43 L206 49 L206 66 Z"
              fill={bodyFill}
              fillOpacity="0.3"
              stroke={bodyFill}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M170 31 L181 31 L191 44 L170 44 Z" fill="#1E293B" />
            <rect x="199" y="54" width="6" height="6" rx="1" fill="#F59E0B" />
            <circle cx="48" cy="70" r="12" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="48" cy="70" r="4.5" fill={bodyFill} />
            <circle cx="77" cy="70" r="12" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="77" cy="70" r="4.5" fill={bodyFill} />
            <circle cx="184" cy="70" r="12" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="184" cy="70" r="4.5" fill={bodyFill} />
          </g>
        )}

        {id === 'van' && (
          <g>
            <path
              d="M34 67 L34 25 C34 21 37 19 41 19 L148 19 L177 38 L199 45 L202 67 Z"
              fill={bodyFill}
              fillOpacity="0.2"
              stroke={bodyFill}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <rect
              x="46"
              y="28"
              width="88"
              height="22"
              rx="2.5"
              fill="none"
              stroke={bodyFill}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <path d="M142 24 L150 24 L172 39 L142 39 Z" fill="#1E293B" />
            <rect x="194" y="53" width="7" height="6" rx="1" fill="#F59E0B" />
            <rect x="34" y="50" width="5" height="9" rx="1" fill="#EF4444" />
            <circle cx="70" cy="70" r="12.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="70" cy="70" r="4.5" fill={bodyFill} />
            <circle cx="171" cy="70" r="12.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <circle cx="171" cy="70" r="4.5" fill={bodyFill} />
          </g>
        )}

        {id === 'motorcycle' && (
          <g>
            {/* Swingarm & Exhaust */}
            <path d="M64 68 L104 60 L122 65" stroke="#475569" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M52 59 L88 64" stroke="#64748B" strokeWidth="4.5" strokeLinecap="round" />
            {/* Sport Fairing & Tank */}
            <path
              d="M58 45 L88 45 L110 33 L148 33 L170 46 L154 60 L102 60 Z"
              fill={bodyFill}
              fillOpacity="0.25"
              stroke={bodyFill}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Rider Silhouette */}
            <path d="M98 44 L118 27 L138 30" fill="none" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
            {isNoHelmet ? (
              <g>
                <circle cx="122" cy="18" r="7" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.2" />
                <circle cx="122" cy="18" r="11.5" fill="none" stroke="#DC2626" strokeWidth="1.8" strokeDasharray="3 2" />
              </g>
            ) : (
              <circle cx="122" cy="18" r="7.5" fill="#0F172A" stroke="#F8FAFC" strokeWidth="1.5" />
            )}
            {/* Fork & Handlebars */}
            <path d="M142 33 L156 23 L165 33" fill="none" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="149" y1="36" x2="170" y2="69" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
            <circle cx="170" cy="43" r="4" fill="#F59E0B" />
            <circle cx="64" cy="69" r="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3.2" />
            <circle cx="64" cy="69" r="5.5" fill={bodyFill} />
            <circle cx="170" cy="69" r="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3.2" />
            <circle cx="170" cy="69" r="5.5" fill={bodyFill} />
          </g>
        )}
      </g>

      {/* Graphical Violation Overlays */}
      {isWrongSide && (
        <g>
          <path d="M40 16 L22 16 L28 10 M22 16 L28 22" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {isNoSeatbelt && (
        <g>
          <circle cx="196" cy="20" r="11" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.8" />
          <line x1="190" y1="14" x2="202" y2="26" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="202" y1="14" x2="190" y2="26" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};

export const VehicleHighlights: React.FC<VehicleHighlightsProps> = ({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  onQuickAdjustSpeed,
  onTriggerOverspeed,
  unit,
  geozoneActive,
  geozoneLimitKmh,
}) => {
  const uText = unitLabel(unit);

  return (
    <section aria-label="Fleet Vehicle Highlights">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {vehicles.map((v) => {
          const effectiveLimitKmh = geozoneActive
            ? Math.min(v.maxThresholdKmh, geozoneLimitKmh)
            : v.maxThresholdKmh;
          const speedDisp = formatSpeedValue(v.speedKmh, unit);
          const limitDisp = formatSpeedValue(effectiveLimitKmh, unit);
          const isOverspeed = v.speedKmh > effectiveLimitKmh;
          const isNearLimit =
            !isOverspeed && v.speedKmh >= effectiveLimitKmh * 0.9;
          const hasFault = v.activeFaults.some((f) => f !== 'speed_breach');
          const isCritical = isOverspeed || hasFault;
          const isSelected = selectedVehicleId === v.id;

          return (
            <div
              key={v.id}
              onClick={() => onSelectVehicle(v.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectVehicle(v.id);
                }
              }}
              className={`rounded-xl border p-4 transition-all duration-150 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 ${
                isCritical
                  ? 'border-rose-400 bg-rose-50/75'
                  : isSelected
                    ? 'border-cyan-600 bg-cyan-50/35'
                    : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              {/* Minimal Card Header */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {v.name}
                </span>
                <span
                  className={`text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                    isCritical
                      ? 'text-rose-700'
                      : isNearLimit
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {isOverspeed
                    ? '✖ OVER'
                    : v.activeFaults.includes('wrong_side')
                      ? '✖ WRONG SIDE'
                      : v.activeFaults.includes('no_helmet')
                        ? '✖ NO HELMET'
                        : v.activeFaults.includes('no_seatbelt')
                          ? '✖ NO BELT'
                          : hasFault
                            ? '✖ FAULT'
                            : isNearLimit
                              ? '▲ NEAR'
                              : '● OK'}
                </span>
              </div>

              {/* Large Vehicle Illustration + Radial Speedometer */}
              <div
                className={`rounded-lg border px-2 py-2 flex items-center gap-2 ${
                  isCritical
                    ? 'border-rose-200 bg-white'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <VehicleVectorArtwork
                    id={v.id}
                    accentColor={v.colorHex}
                    isCritical={isCritical}
                    speedKmh={v.speedKmh}
                    activeFaults={v.activeFaults}
                  />
                </div>
                <RadialSpeedArc
                  speedKmh={v.speedKmh}
                  limitKmh={effectiveLimitKmh}
                  maxKmh={v.maxCapabilityKmh}
                  accentColor={v.colorHex}
                  isCritical={isCritical}
                  speedDisp={speedDisp}
                  uText={uText}
                />
              </div>

              {/* Minimal Limit & Quick Action Row */}
              <div
                className="flex items-center justify-between gap-2 mt-3"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                  Max {limitDisp} {uText}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onQuickAdjustSpeed(v.id, -15)}
                    className="px-2 py-1 rounded border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    -15
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAdjustSpeed(v.id, 15)}
                    className="px-2 py-1 rounded border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    +15
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerOverspeed(v.id)}
                    title="Trigger overspeed alarm"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    <Zap className="w-3 h-3" />
                    Spike
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
