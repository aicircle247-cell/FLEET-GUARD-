import React, { useEffect, useRef } from 'react';
import {
  SpeedUnit,
  VehicleId,
  VehicleState,
  formatSpeedValue,
  unitLabel,
} from '../types/simulator';

interface HighwayStageProps {
  vehicles: VehicleState[];
  selectedVehicleId: VehicleId;
  onSelectVehicle: (id: VehicleId) => void;
  unit: SpeedUnit;
  isPaused: boolean;
  geozoneActive: boolean;
  geozoneLimitKmh: number;
}

export const HighwayStage: React.FC<HighwayStageProps> = ({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  unit,
  isPaused,
  geozoneActive,
  geozoneLimitKmh,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vehiclesRef = useRef<VehicleState[]>(vehicles);
  const selectedRef = useRef<VehicleId>(selectedVehicleId);
  const pausedRef = useRef<boolean>(isPaused);
  const geozoneRef = useRef<{ active: boolean; limitKmh: number }>({
    active: geozoneActive,
    limitKmh: geozoneLimitKmh,
  });
  const unitRef = useRef<SpeedUnit>(unit);

  const animRef = useRef<{
    positions: Record<VehicleId, number>;
    drifts: Record<VehicleId, number>;
    phase: number;
  }>({
    positions: { car: 180, truck: 410, van: 630, motorcycle: 290 },
    drifts: { car: 0, truck: 0, van: 0, motorcycle: 0 },
    phase: 0,
  });

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    selectedRef.current = selectedVehicleId;
  }, [selectedVehicleId]);

  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    geozoneRef.current = { active: geozoneActive, limitKmh: geozoneLimitKmh };
  }, [geozoneActive, geozoneLimitKmh]);

  useEffect(() => {
    unitRef.current = unit;
  }, [unit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, rect.width);
      const height = Math.max(300, rect.height);

      if (
        canvas.width !== Math.round(width * dpr) ||
        canvas.height !== Math.round(height * dpr)
      ) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (!pausedRef.current) {
        animRef.current.phase += dt;
        vehiclesRef.current.forEach((v) => {
          const isWrongSide = v.activeFaults.includes('wrong_side');
          const pxPerSec = v.speedKmh * 1.95 * (isWrongSide ? -1 : 1);
          const span = width + 220;
          animRef.current.positions[v.id] =
            (((animRef.current.positions[v.id] + pxPerSec * dt) % span) +
              span) %
            span;

          const hasLaneFault = v.activeFaults.includes('lane_departure');
          const targetDrift = hasLaneFault
            ? Math.sin(animRef.current.phase * 5.2) * 16
            : 0;
          animRef.current.drifts[v.id] +=
            (targetDrift - animRef.current.drifts[v.id]) * 0.14;
        });
      }

      // Light clinical engineering highway surface
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, width, height);

      const topMargin = 38;
      const bottomMargin = 28;
      const roadHeight = height - topMargin - bottomMargin;
      const laneHeight = roadHeight / 4;

      // Subtle alternating lane surface contrast
      for (let lane = 0; lane < 4; lane++) {
        ctx.fillStyle = lane % 2 === 0 ? '#F1F5F9' : '#E2E8F0';
        ctx.fillRect(0, topMargin + lane * laneHeight, width, laneHeight);
      }

      // Geozone speed trap shaded zone
      if (geozoneRef.current.active) {
        const zoneX = width * 0.52;
        const zoneW = width * 0.32;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        ctx.fillRect(zoneX, topMargin, zoneW, roadHeight);

        ctx.strokeStyle = 'rgba(217, 119, 6, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(zoneX, topMargin, zoneW, roadHeight);
        ctx.setLineDash([]);

        ctx.fillStyle = '#B45309';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const limitDisp = formatSpeedValue(
          geozoneRef.current.limitKmh,
          unitRef.current
        );
        ctx.fillText(
          `SPEED ZONE TRAP · LIMIT ${limitDisp} ${unitLabel(unitRef.current).toUpperCase()}`,
          zoneX + 10,
          topMargin - 11
        );
      } else {
        const gateX = width * 0.72;
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(gateX, topMargin);
        ctx.lineTo(gateX, topMargin + roadHeight);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#475569';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('RADAR TELEMETRY GATE', gateX - 64, topMargin - 11);
      }

      // Road outer boundaries
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, topMargin);
      ctx.lineTo(width, topMargin);
      ctx.moveTo(0, topMargin + roadHeight);
      ctx.lineTo(width, topMargin + roadHeight);
      ctx.stroke();

      // Distance grid markers
      ctx.fillStyle = '#475569';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      for (let m = 0; m <= 5; m++) {
        const mx = (width / 5) * m;
        if (m > 0 && m < 5) {
          ctx.fillText(`${m * 200}m`, mx - 14, height - 9);
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx, topMargin);
        ctx.lineTo(mx, topMargin + roadHeight);
        ctx.stroke();
      }

      // Dashed lane dividers
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([18, 16]);
      for (let lane = 1; lane < 4; lane++) {
        const ly = topMargin + lane * laneHeight;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Lane labels
      const laneTitles = [
        'LANE 01 · CAR',
        'LANE 02 · TRUCK',
        'LANE 03 · VAN',
        'LANE 04 · MOTORCYCLE',
      ];
      ctx.fillStyle = '#475569';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      laneTitles.forEach((label, idx) => {
        ctx.fillText(label, 12, topMargin + idx * laneHeight + 15);
      });

      // Draw each vehicle
      vehiclesRef.current.forEach((v) => {
        const laneCenterY = topMargin + v.lane * laneHeight + laneHeight / 2 + 4;
        const driftY = animRef.current.drifts[v.id] || 0;
        const cy = laneCenterY + driftY;
        const rawX = animRef.current.positions[v.id];
        const cx = rawX - 110;

        const effectiveLimit = geozoneRef.current.active
          ? Math.min(v.maxThresholdKmh, geozoneRef.current.limitKmh)
          : v.maxThresholdKmh;
        const isOverspeed = v.speedKmh > effectiveLimit;
        const hasOtherFault = v.activeFaults.some((f) => f !== 'speed_breach');
        const isInViolation = isOverspeed || hasOtherFault;
        const isSelected = selectedRef.current === v.id;

        const vWidth =
          v.id === 'truck'
            ? 100
            : v.id === 'van'
              ? 72
              : v.id === 'motorcycle'
                ? 44
                : 64;
        const vHeight =
          v.id === 'truck'
            ? 28
            : v.id === 'van'
              ? 25
              : v.id === 'motorcycle'
                ? 14
                : 22;

        const isWrongSide = v.activeFaults.includes('wrong_side');
        const isNoHelmet = v.activeFaults.includes('no_helmet');
        const isNoSeatbelt = v.activeFaults.includes('no_seatbelt');

        // Motion wake lines
        const wakeCount = Math.min(5, Math.floor(v.speedKmh / 30));
        if (wakeCount > 0 && !pausedRef.current) {
          ctx.strokeStyle = isInViolation
            ? 'rgba(220, 38, 38, 0.55)'
            : 'rgba(2, 132, 199, 0.35)';
          ctx.lineWidth = 1.5;
          const dir = isWrongSide ? -1 : 1;
          for (let w = 0; w < wakeCount; w++) {
            const wy =
              cy - vHeight / 2 + 2 + (w * (vHeight - 4)) / Math.max(1, wakeCount - 1);
            const wLen = 16 + (v.speedKmh / 200) * 38 - w * 3;
            ctx.beginPath();
            ctx.moveTo(cx - dir * (vWidth / 2 + 6), wy);
            ctx.lineTo(cx - dir * (vWidth / 2 + 6 + Math.max(8, wLen)), wy);
            ctx.stroke();
          }
        }

        // Violation or focus bounding frame
        if (isInViolation) {
          const pulse = 0.65 + 0.35 * Math.sin(now / 140);
          ctx.strokeStyle = `rgba(220, 38, 38, ${pulse})`;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(
            cx - vWidth / 2 - 7,
            cy - vHeight / 2 - 7,
            vWidth + 14,
            vHeight + 14
          );
        } else if (isSelected) {
          ctx.strokeStyle = 'rgba(2, 132, 199, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(
            cx - vWidth / 2 - 7,
            cy - vHeight / 2 - 7,
            vWidth + 14,
            vHeight + 14
          );
          ctx.setLineDash([]);
        }

        ctx.save();
        if (isWrongSide) {
          ctx.translate(cx, cy);
          ctx.scale(-1, 1);
          ctx.translate(-cx, -cy);
        }

        // Subtle directional headlight cone for light background
        const coneGrad = ctx.createLinearGradient(
          cx + vWidth / 2,
          cy,
          cx + vWidth / 2 + 52,
          cy
        );
        coneGrad.addColorStop(0, 'rgba(245, 158, 11, 0.25)');
        coneGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(cx + vWidth / 2, cy - vHeight * 0.28);
        ctx.lineTo(cx + vWidth / 2 + 52, cy - vHeight * 0.85);
        ctx.lineTo(cx + vWidth / 2 + 52, cy + vHeight * 0.85);
        ctx.lineTo(cx + vWidth / 2, cy + vHeight * 0.28);
        ctx.closePath();
        ctx.fill();

        const bodyColor = isInViolation ? '#DC2626' : v.colorHex;
        ctx.fillStyle = bodyColor;

        if (v.id === 'truck') {
          ctx.beginPath();
          ctx.roundRect(cx - vWidth / 2, cy - vHeight / 2, vWidth - 26, vHeight, 3);
          ctx.fill();

          ctx.fillStyle = '#334155';
          ctx.fillRect(cx + vWidth / 2 - 26, cy - 5, 4, 10);

          ctx.fillStyle = isInViolation ? '#EF4444' : '#D97706';
          ctx.beginPath();
          ctx.roundRect(cx + vWidth / 2 - 22, cy - vHeight / 2 + 2, 22, vHeight - 4, 3);
          ctx.fill();

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(cx + vWidth / 2 - 9, cy - vHeight / 2 + 4, 5, vHeight - 8);
        } else if (v.id === 'van') {
          ctx.beginPath();
          ctx.roundRect(cx - vWidth / 2, cy - vHeight / 2, vWidth, vHeight, 4);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(cx + vWidth / 2 - 15, cy - vHeight / 2 + 3, 10, vHeight - 6);
        } else if (v.id === 'motorcycle') {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(cx - vWidth / 2, cy - 3, 10, 6);
          ctx.fillRect(cx + vWidth / 2 - 10, cy - 3, 10, 6);
          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.roundRect(cx - vWidth / 2 + 5, cy - 5, vWidth - 10, 10, 4);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + 8, cy - 9);
          ctx.lineTo(cx + 8, cy + 9);
          ctx.stroke();
          if (isNoHelmet) {
            ctx.fillStyle = '#FCA5A5';
            ctx.beginPath();
            ctx.arc(cx - 2, cy, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#DC2626';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(cx - 2, cy, 7, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(cx - 2, cy, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.roundRect(cx - vWidth / 2, cy - vHeight / 2, vWidth, vHeight, 6);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.roundRect(cx - 11, cy - vHeight / 2 + 3, 26, vHeight - 6, 3);
          ctx.fill();
        }

        if (v.activeFaults.includes('harsh_braking')) {
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(cx - vWidth / 2 - 2, cy - vHeight / 2 + 2, 3, 5);
          ctx.fillRect(cx - vWidth / 2 - 2, cy + vHeight / 2 - 7, 3, 5);
        }

        ctx.restore();

        if (v.activeFaults.includes('mechanical_fault')) {
          ctx.fillStyle = '#B45309';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText('FAULT', cx - 15, cy + 3);
        }

        // Inline telemetry label
        const dispSpeed = formatSpeedValue(v.speedKmh, unitRef.current);
        const dispLimit = formatSpeedValue(effectiveLimit, unitRef.current);
        const uStr = unitLabel(unitRef.current);
        let tagText = `${v.shortLabel} · ${dispSpeed} ${uStr}`;
        if (isOverspeed) {
          tagText = `${v.shortLabel} · ${dispSpeed} ${uStr} (+${dispSpeed - dispLimit} OVER)`;
        } else if (isWrongSide) {
          tagText = `${v.shortLabel} · WRONG SIDE`;
        } else if (isNoHelmet) {
          tagText = `${v.shortLabel} · NO HELMET`;
        } else if (isNoSeatbelt) {
          tagText = `${v.shortLabel} · NO SEATBELT`;
        } else if (v.activeFaults.includes('lane_departure')) {
          tagText = `${v.shortLabel} · LANE DRIFT`;
        } else if (v.activeFaults.includes('harsh_braking')) {
          tagText = `${v.shortLabel} · HARSH BRAKE`;
        } else if (v.activeFaults.includes('mechanical_fault')) {
          tagText = `${v.shortLabel} · SYSTEM FAULT`;
        }

        ctx.font = '600 10px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(tagText).width;
        const pillX = Math.max(
          8,
          Math.min(width - textWidth - 16, cx - textWidth / 2 - 4)
        );
        const pillY = cy - vHeight / 2 - 21;

        ctx.fillStyle = isInViolation
          ? 'rgba(254, 226, 226, 0.96)'
          : 'rgba(255, 255, 255, 0.95)';
        ctx.fillRect(pillX, pillY, textWidth + 10, 15);
        ctx.strokeStyle = isInViolation ? '#DC2626' : '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.strokeRect(pillX, pillY, textWidth + 10, 15);

        ctx.fillStyle = isInViolation ? '#991B1B' : '#0F172A';
        ctx.fillText(tagText, pillX + 5, pillY + 11);
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const topMargin = 38;
    const roadHeight = rect.height - topMargin - 28;
    const laneHeight = roadHeight / 4;
    const laneIdx = Math.floor((y - topMargin) / laneHeight);
    const clickedVehicle = vehicles.find((v) => v.lane === laneIdx);
    if (clickedVehicle) {
      onSelectVehicle(clickedVehicle.id);
    }
  };

  return (
    <section
      aria-label="Live 4-Lane Highway Telemetry Stage"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 border-b border-slate-200 bg-slate-50">
        <h2 className="text-sm font-semibold text-slate-900">
          Highway Radar
        </h2>
        <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
          <span>{isPaused ? 'Paused' : '60fps'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {geozoneActive
              ? `Trap ${formatSpeedValue(geozoneLimitKmh, unit)} ${unitLabel(unit)}`
              : 'Open Road'}
          </span>
        </div>
      </div>

      <div className="relative w-full h-[395px]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
        />
      </div>
    </section>
  );
};
