import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { AlarmPanel } from './components/AlarmPanel';
import { ControlDeck } from './components/ControlDeck';
import { HighwayStage } from './components/HighwayStage';
import { TelemetryChart } from './components/TelemetryChart';
import { VehicleHighlights } from './components/VehicleHighlights';
import { ViolationLog } from './components/ViolationLog';
import {
  ActiveAlarm,
  AudioSettings,
  RoadZonePreset,
  SpeedUnit,
  TelemetrySample,
  VehicleId,
  VehicleState,
  ViolationCategory,
  ViolationLogEntry,
  VoiceDeliveryStatus,
  formatSpeedValue,
  spokenUnitLabel,
  unitLabel,
} from './types/simulator';
import { speakerEngine, VoiceDispatcherState } from './utils/audioEngine';

const LOG_STORAGE_KEY = 'fleetguard_violation_logs_v1';

const INITIAL_VEHICLES: VehicleState[] = [
  {
    id: 'car',
    name: 'Passenger Car',
    shortLabel: 'CAR',
    speedKmh: 76,
    maxThresholdKmh: 100,
    maxCapabilityKmh: 180,
    lane: 0,
    positionX: 160,
    laneOffset: 0,
    activeFaults: [],
    colorHex: '#06B6D4',
  },
  {
    id: 'truck',
    name: 'Heavy Truck',
    shortLabel: 'TRUCK',
    speedKmh: 64,
    maxThresholdKmh: 80,
    maxCapabilityKmh: 140,
    lane: 1,
    positionX: 420,
    laneOffset: 0,
    activeFaults: [],
    colorHex: '#D97706',
  },
  {
    id: 'van',
    name: 'Delivery Van',
    shortLabel: 'VAN',
    speedKmh: 70,
    maxThresholdKmh: 90,
    maxCapabilityKmh: 160,
    lane: 2,
    positionX: 660,
    laneOffset: 0,
    activeFaults: [],
    colorHex: '#6366F1',
  },
  {
    id: 'motorcycle',
    name: 'Sport Motorcycle',
    shortLabel: 'MOTO',
    speedKmh: 82,
    maxThresholdKmh: 110,
    maxCapabilityKmh: 220,
    lane: 3,
    positionX: 290,
    laneOffset: 0,
    activeFaults: [],
    colorHex: '#10B981',
  },
];

const ZONE_LIMITS: Record<
  Exclude<RoadZonePreset, 'custom'>,
  Record<VehicleId, number>
> = {
  highway: { car: 100, truck: 80, van: 90, motorcycle: 110 },
  urban: { car: 60, truck: 50, van: 55, motorcycle: 60 },
  school: { car: 40, truck: 35, van: 40, motorcycle: 40 },
};

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadSavedLogs(): ViolationLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [vehicles, setVehicles] = useState<VehicleState[]>(INITIAL_VEHICLES);
  const [selectedVehicleId, setSelectedVehicleId] = useState<VehicleId>('car');
  const [unit, setUnit] = useState<SpeedUnit>('kmh');
  const [isPaused, setIsPaused] = useState(false);
  const [zonePreset, setZonePreset] = useState<RoadZonePreset>('highway');
  const [geozoneActive, setGeozoneActive] = useState(false);
  const geozoneLimitKmh = 50;

  const [activeAlarms, setActiveAlarms] = useState<ActiveAlarm[]>([]);
  const [logs, setLogs] = useState<ViolationLogEntry[]>(loadSavedLogs);
  const [telemetry, setTelemetry] = useState<TelemetrySample[]>(() => {
    const now = Date.now();
    return Array.from({ length: 24 }, (_, idx) => ({
      timestamp: now - (24 - idx) * 1000,
      carSpeedKmh: 76,
      truckSpeedKmh: 64,
      vanSpeedKmh: 70,
      motoSpeedKmh: 82,
      carThresholdKmh: 100,
      truckThresholdKmh: 80,
    }));
  });

  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    speakerEnabled: true,
    toneStyle: 'siren',
    voiceEnabled: true,
    voiceURI: '',
    speechRate: 1.05,
    volume: 0.9,
    repeatIntervalSec: 0,
  });

  const [dispatcherState, setDispatcherState] = useState<VoiceDispatcherState>(
    speakerEngine.getState()
  );
  const [availableVoices, setAvailableVoices] = useState<
    SpeechSynthesisVoice[]
  >([]);

  // Refs for latest state inside timers/callbacks
  const audioRef = useRef(audioSettings);
  audioRef.current = audioSettings;

  const unitRef = useRef(unit);
  unitRef.current = unit;

  const vehiclesRef = useRef(vehicles);
  vehiclesRef.current = vehicles;

  const alarmsRef = useRef(activeAlarms);
  alarmsRef.current = activeAlarms;

  const geozoneRef = useRef(geozoneActive);
  geozoneRef.current = geozoneActive;

  // Track last voice dispatch per vehicle+category to avoid slider spam
  const lastSpokenMapRef = useRef<Record<string, number>>({});
  const speedDebounceRef = useRef<Record<string, number>>({});

  // Subscribe to speaker engine
  useEffect(() => {
    const unsub = speakerEngine.subscribe((state) => {
      setDispatcherState(state);
      setAvailableVoices(speakerEngine.getVoices());
    });

    const unlockOnGesture = () => {
      void speakerEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      unsub();
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  // Persist logs
  useEffect(() => {
    try {
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, 250)));
    } catch {
      // Ignore storage quota issues
    }
  }, [logs]);

  // Rolling 1-second telemetry history sampler
  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      const curr = vehiclesRef.current;
      const car = curr.find((v) => v.id === 'car')!;
      const truck = curr.find((v) => v.id === 'truck')!;
      const van = curr.find((v) => v.id === 'van')!;
      const moto = curr.find((v) => v.id === 'motorcycle')!;

      setTelemetry((prev) => [
        ...prev.slice(-59),
        {
          timestamp: Date.now(),
          carSpeedKmh: car.speedKmh,
          truckSpeedKmh: truck.speedKmh,
          vanSpeedKmh: van.speedKmh,
          motoSpeedKmh: moto.speedKmh,
          carThresholdKmh: geozoneRef.current
            ? Math.min(car.maxThresholdKmh, geozoneLimitKmh)
            : car.maxThresholdKmh,
          truckThresholdKmh: geozoneRef.current
            ? Math.min(truck.maxThresholdKmh, geozoneLimitKmh)
            : truck.maxThresholdKmh,
        },
      ]);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  const buildProblemAndVoice = useCallback(
    (
      vehicle: VehicleState,
      category: ViolationCategory,
      effectiveLimitKmh: number,
      currentUnit: SpeedUnit
    ) => {
      const speedDisp = formatSpeedValue(vehicle.speedKmh, currentUnit);
      const limitDisp = formatSpeedValue(effectiveLimitKmh, currentUnit);
      const uShort = unitLabel(currentUnit);
      const uSpoken = spokenUnitLabel(currentUnit);

      switch (category) {
        case 'geozone_violation': {
          const problem = `${vehicle.name} exceeded speed trap zone threshold`;
          const voiceScript = `Zone violation! ${vehicle.name} speed is ${speedDisp} ${uSpoken}, exceeding the ${limitDisp} speed trap limit. Slow down immediately.`;
          return {
            title: 'Geozone Speed Trap Violation',
            problem,
            voiceScript,
            severity: 'critical' as const,
          };
        }
        case 'speed_breach': {
          const excess = speedDisp - limitDisp;
          const severity =
            excess >= 20 || vehicle.id === 'truck'
              ? ('critical' as const)
              : ('warning' as const);
          const problem = `${vehicle.name} exceeded maximum speed threshold (+${excess} ${uShort} over limit)`;
          const voiceScript =
            severity === 'critical'
              ? `Critical alert! ${vehicle.name} speed is ${speedDisp} ${uSpoken}, exceeding the ${limitDisp} maximum threshold. Reduce speed immediately.`
              : `Warning! ${vehicle.name} speed reached ${speedDisp} ${uSpoken}, above the ${limitDisp} limit.`;
          return {
            title: 'Maximum Speed Threshold Exceeded',
            problem,
            voiceScript,
            severity,
          };
        }
        case 'lane_departure': {
          const problem = `${vehicle.name} lane departure drift detected outside lane markers`;
          const voiceScript = `Violation alert! ${vehicle.name} drifted outside lane boundaries at ${speedDisp} ${uSpoken}. Steer back to lane center.`;
          return {
            title: 'Lane Departure Violation',
            problem,
            voiceScript,
            severity: 'warning' as const,
          };
        }
        case 'harsh_braking': {
          const problem = `${vehicle.name} harsh braking and tailgating proximity hazard`;
          const voiceScript = `Hazard warning! ${vehicle.name} sudden braking and tailgating proximity detected at ${speedDisp} ${uSpoken}. Maintain safe distance.`;
          return {
            title: 'Harsh Braking & Proximity Violation',
            problem,
            voiceScript,
            severity: 'warning' as const,
          };
        }
        case 'mechanical_fault': {
          const problem = `${vehicle.name} brake thermal overload and engine warning fault`;
          const voiceScript = `Critical fault! ${vehicle.name} brake thermal overload and engine fault detected. Pull over safely immediately.`;
          return {
            title: 'Critical Brake / Engine Fault',
            problem,
            voiceScript,
            severity: 'critical' as const,
          };
        }
        case 'no_helmet': {
          const problem = `${vehicle.name} rider detected without safety helmet`;
          const voiceScript = `Safety violation! ${vehicle.name} rider detected without helmet at ${speedDisp} ${uSpoken}. Wear a certified helmet immediately.`;
          return {
            title: 'Riding Without Helmet Violation',
            problem,
            voiceScript,
            severity: 'critical' as const,
          };
        }
        case 'wrong_side': {
          const problem = `${vehicle.name} driving on wrong side against oncoming traffic`;
          const voiceScript = `Critical alert! ${vehicle.name} is driving on the wrong side against oncoming traffic at ${speedDisp} ${uSpoken}. Stop immediately.`;
          return {
            title: 'Wrong Side Driving Violation',
            problem,
            voiceScript,
            severity: 'critical' as const,
          };
        }
        case 'no_seatbelt': {
          const problem = `${vehicle.name} driver operating vehicle without seatbelt fastened`;
          const voiceScript = `Safety warning! ${vehicle.name} driver detected without seatbelt at ${speedDisp} ${uSpoken}. Fasten seatbelt immediately.`;
          return {
            title: 'Driving Without Seatbelt Violation',
            problem,
            voiceScript,
            severity: 'warning' as const,
          };
        }
      }
    },
    []
  );

  const appendLog = useCallback((entry: ViolationLogEntry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 250));
  }, []);

  const dispatchSpeakerAlert = useCallback(
    (
      voiceScript: string,
      options: { forceSpeak?: boolean; cooldownKey?: string; cooldownMs?: number } = {}
    ): { voiceStatus: VoiceDeliveryStatus; alarmTonePlayed: AudioSettings['toneStyle'] | 'none' } => {
      const settings = audioRef.current;
      if (!settings.speakerEnabled) {
        return { voiceStatus: 'muted', alarmTonePlayed: 'none' };
      }

      void speakerEngine.unlock();
      speakerEngine.playAlarmTone(settings.toneStyle, settings.volume);

      if (!settings.voiceEnabled) {
        return { voiceStatus: 'muted', alarmTonePlayed: settings.toneStyle };
      }

      const now = Date.now();
      if (options.cooldownKey && !options.forceSpeak) {
        const lastAt = lastSpokenMapRef.current[options.cooldownKey] || 0;
        if (now - lastAt < (options.cooldownMs ?? 2500)) {
          return { voiceStatus: 'queued', alarmTonePlayed: settings.toneStyle };
        }
      }

      if (options.cooldownKey) {
        lastSpokenMapRef.current[options.cooldownKey] = now;
      }

      const result = speakerEngine.speak(voiceScript, {
        voiceURI: settings.voiceURI || undefined,
        rate: settings.speechRate,
        volume: settings.volume,
        interrupt: true,
      });

      return {
        voiceStatus: result,
        alarmTonePlayed: settings.toneStyle,
      };
    },
    []
  );

  // Ongoing repeat alarm reminder interval
  useEffect(() => {
    if (audioSettings.repeatIntervalSec <= 0 || !audioSettings.speakerEnabled) {
      return;
    }

    const interval = window.setInterval(() => {
      const unresolved = alarmsRef.current.filter((a) => !a.acknowledged);
      if (unresolved.length === 0) return;

      const top =
        unresolved.find((a) => a.severity === 'critical') || unresolved[0];
      dispatchSpeakerAlert(top.voiceScript, { forceSpeak: true });
    }, audioSettings.repeatIntervalSec * 1000);

    return () => window.clearInterval(interval);
  }, [
    audioSettings.repeatIntervalSec,
    audioSettings.speakerEnabled,
    dispatchSpeakerAlert,
  ]);

  // Evaluate speed breaches whenever speed, threshold, or geozone changes
  const evaluateVehicleSpeedAlarm = useCallback(
    (
      vehicle: VehicleState,
      isGeozoneOn: boolean,
      options: { immediateAudio?: boolean } = {}
    ) => {
      const effectiveLimit = isGeozoneOn
        ? Math.min(vehicle.maxThresholdKmh, geozoneLimitKmh)
        : vehicle.maxThresholdKmh;
      const category: ViolationCategory =
        isGeozoneOn && geozoneLimitKmh < vehicle.maxThresholdKmh
          ? 'geozone_violation'
          : 'speed_breach';
      const isOverspeed = vehicle.speedKmh > effectiveLimit;

      const existingSpeedAlarm = alarmsRef.current.find(
        (a) =>
          a.vehicleId === vehicle.id &&
          (a.category === 'speed_breach' || a.category === 'geozone_violation')
      );

      if (isOverspeed) {
        const info = buildProblemAndVoice(
          vehicle,
          category,
          effectiveLimit,
          unitRef.current
        );

        const wasAlreadyActive = Boolean(existingSpeedAlarm);

        setActiveAlarms((prev) => {
          const filtered = prev.filter(
            (a) =>
              !(
                a.vehicleId === vehicle.id &&
                (a.category === 'speed_breach' ||
                  a.category === 'geozone_violation')
              )
          );
          const nextAlarm: ActiveAlarm = {
            id: existingSpeedAlarm?.id || makeId(),
            vehicleId: vehicle.id,
            vehicleName: vehicle.name,
            category,
            severity: info.severity,
            title: info.title,
            problemDescription: info.problem,
            voiceScript: info.voiceScript,
            measuredSpeedKmh: vehicle.speedKmh,
            thresholdKmh: effectiveLimit,
            triggeredAt: existingSpeedAlarm?.triggeredAt || Date.now(),
            acknowledged: false,
          };
          return [nextAlarm, ...filtered];
        });

        // Clear any pending debounce timer for this vehicle
        if (speedDebounceRef.current[vehicle.id]) {
          window.clearTimeout(speedDebounceRef.current[vehicle.id]);
        }

        const triggerAudioAndLog = () => {
          const dispatch = dispatchSpeakerAlert(info.voiceScript, {
            forceSpeak: !wasAlreadyActive || options.immediateAudio,
            cooldownKey: `${vehicle.id}:speed`,
            cooldownMs: 3000,
          });

          // Log when crossing threshold OR on immediate burst OR significant new spike
          appendLog({
            id: makeId(),
            timestamp: Date.now(),
            vehicleId: vehicle.id,
            vehicleName: vehicle.name,
            category,
            severity: info.severity,
            problemSummary: info.problem,
            voiceScript: info.voiceScript,
            measuredSpeedKmh: vehicle.speedKmh,
            thresholdKmh: effectiveLimit,
            voiceStatus: dispatch.voiceStatus,
            alarmTonePlayed: dispatch.alarmTonePlayed,
          });
        };

        if (options.immediateAudio) {
          triggerAudioAndLog();
        } else {
          // On threshold crossing, play tone right away and speak once slider settles briefly (240ms)
          if (!wasAlreadyActive && audioRef.current.speakerEnabled) {
            void speakerEngine.unlock();
            speakerEngine.playAlarmTone(
              audioRef.current.toneStyle,
              audioRef.current.volume
            );
          }
          speedDebounceRef.current[vehicle.id] = window.setTimeout(() => {
            triggerAudioAndLog();
          }, 240);
        }
      } else if (existingSpeedAlarm) {
        // Speed dropped back below threshold -> resolve speed alarm
        if (speedDebounceRef.current[vehicle.id]) {
          window.clearTimeout(speedDebounceRef.current[vehicle.id]);
        }

        setActiveAlarms((prev) =>
          prev.filter(
            (a) =>
              !(
                a.vehicleId === vehicle.id &&
                (a.category === 'speed_breach' ||
                  a.category === 'geozone_violation')
              )
          )
        );

        appendLog({
          id: makeId(),
          timestamp: Date.now(),
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          category: 'resolved',
          severity: 'nominal',
          problemSummary: `${vehicle.name} speed normalized within threshold`,
          voiceScript: `${vehicle.name} speed is back within safe threshold.`,
          measuredSpeedKmh: vehicle.speedKmh,
          thresholdKmh: effectiveLimit,
          voiceStatus: 'spoken',
          alarmTonePlayed: 'none',
        });
      }
    },
    [appendLog, buildProblemAndVoice, dispatchSpeakerAlert]
  );

  const handleChangeSpeed = useCallback(
    (id: VehicleId, newSpeedKmh: number) => {
      const target = vehiclesRef.current.find((v) => v.id === id);
      if (!target) return;

      const bounded = Math.max(
        0,
        Math.min(target.maxCapabilityKmh, newSpeedKmh)
      );
      const updatedVehicle: VehicleState = { ...target, speedKmh: bounded };
      const nextList = vehiclesRef.current.map((v) =>
        v.id === id ? updatedVehicle : v
      );
      vehiclesRef.current = nextList;
      setVehicles(nextList);

      evaluateVehicleSpeedAlarm(updatedVehicle, geozoneRef.current, {
        immediateAudio: false,
      });
    },
    [evaluateVehicleSpeedAlarm]
  );

  const handleQuickAdjustSpeed = useCallback(
    (id: VehicleId, deltaKmh: number) => {
      const target = vehiclesRef.current.find((v) => v.id === id);
      if (!target) return;
      const nextSpeed = Math.max(
        0,
        Math.min(target.maxCapabilityKmh, target.speedKmh + deltaKmh)
      );
      const updated: VehicleState = { ...target, speedKmh: nextSpeed };
      const nextList = vehiclesRef.current.map((v) =>
        v.id === id ? updated : v
      );
      vehiclesRef.current = nextList;
      setVehicles(nextList);
      evaluateVehicleSpeedAlarm(updated, geozoneRef.current, {
        immediateAudio: true,
      });
    },
    [evaluateVehicleSpeedAlarm]
  );

  const handleChangeThreshold = useCallback(
    (id: VehicleId, newThresholdKmh: number) => {
      const target = vehiclesRef.current.find((v) => v.id === id);
      if (!target) return;

      setZonePreset('custom');
      const updatedVehicle: VehicleState = {
        ...target,
        maxThresholdKmh: newThresholdKmh,
      };
      const nextList = vehiclesRef.current.map((v) =>
        v.id === id ? updatedVehicle : v
      );
      vehiclesRef.current = nextList;
      setVehicles(nextList);

      evaluateVehicleSpeedAlarm(updatedVehicle, geozoneRef.current, {
        immediateAudio: true,
      });
    },
    [evaluateVehicleSpeedAlarm]
  );

  const handleApplyZonePreset = useCallback(
    (preset: RoadZonePreset) => {
      setZonePreset(preset);
      if (preset === 'custom') return;
      const limits = ZONE_LIMITS[preset];

      const nextList = vehiclesRef.current.map((v) => ({
        ...v,
        maxThresholdKmh: limits[v.id],
      }));
      vehiclesRef.current = nextList;
      setVehicles(nextList);

      nextList.forEach((v) => {
        evaluateVehicleSpeedAlarm(v, geozoneRef.current, {
          immediateAudio: true,
        });
      });
    },
    [evaluateVehicleSpeedAlarm]
  );

  const handleToggleGeozone = useCallback(() => {
    const nextGeo = !geozoneRef.current;
    setGeozoneActive(nextGeo);
    vehiclesRef.current.forEach((v) => {
      evaluateVehicleSpeedAlarm(v, nextGeo, { immediateAudio: true });
    });
  }, [evaluateVehicleSpeedAlarm]);

  const handleTriggerViolation = useCallback(
    (target: VehicleId | 'all', category: ViolationCategory) => {
      // Smart targeting for vehicle-specific safety rules:
      // - no_helmet applies to Sport Motorcycle
      // - no_seatbelt applies to enclosed 4-wheelers (Car, Truck, Van)
      let effectiveTarget: VehicleId | 'all' = target;
      if (category === 'no_helmet') {
        effectiveTarget = 'motorcycle';
        setSelectedVehicleId('motorcycle');
      } else if (category === 'no_seatbelt' && target === 'motorcycle') {
        effectiveTarget = 'car';
        setSelectedVehicleId('car');
      }

      const targets =
        effectiveTarget === 'all'
          ? vehiclesRef.current.filter((v) =>
              category === 'no_seatbelt' ? v.id !== 'motorcycle' : true
            )
          : vehiclesRef.current.filter((v) => v.id === effectiveTarget);

      if (targets.length === 0) return;

      if (category === 'speed_breach') {
        const nextVehicles = vehiclesRef.current.map((v) => {
          if (effectiveTarget !== 'all' && v.id !== effectiveTarget) return v;
          const effectiveLimit = geozoneRef.current
            ? Math.min(v.maxThresholdKmh, geozoneLimitKmh)
            : v.maxThresholdKmh;
          const burstSpeed = Math.min(
            v.maxCapabilityKmh,
            Math.max(v.speedKmh + 35, effectiveLimit + 28)
          );
          return { ...v, speedKmh: burstSpeed };
        });
        vehiclesRef.current = nextVehicles;
        setVehicles(nextVehicles);
        nextVehicles
          .filter(
            (v) => effectiveTarget === 'all' || v.id === effectiveTarget
          )
          .forEach((v) =>
            evaluateVehicleSpeedAlarm(v, geozoneRef.current, {
              immediateAudio: true,
            })
          );
        return;
      }

      const targetIds = new Set(targets.map((t) => t.id));

      // Manual fault violations
      const updatedVehicles = vehiclesRef.current.map((v) => {
        if (!targetIds.has(v.id)) return v;
        const nextSpeed =
          category === 'harsh_braking'
            ? Math.max(20, v.speedKmh - 14)
            : v.speedKmh;
        const faults = v.activeFaults.includes(category)
          ? v.activeFaults
          : [...v.activeFaults, category];
        return { ...v, speedKmh: nextSpeed, activeFaults: faults };
      });
      vehiclesRef.current = updatedVehicles;
      setVehicles(updatedVehicles);

      const affected = updatedVehicles.filter((v) => targetIds.has(v.id));

      // Build alarms and speak summary for primary affected vehicle
      affected.forEach((v, idx) => {
        const effectiveLimit = geozoneRef.current
          ? Math.min(v.maxThresholdKmh, geozoneLimitKmh)
          : v.maxThresholdKmh;
        const info = buildProblemAndVoice(
          v,
          category,
          effectiveLimit,
          unitRef.current
        );

        const alarmId = `${v.id}-${category}`;
        setActiveAlarms((prev) => {
          const filtered = prev.filter(
            (a) => !(a.vehicleId === v.id && a.category === category)
          );
          const nextAlarm: ActiveAlarm = {
            id: alarmId,
            vehicleId: v.id,
            vehicleName: v.name,
            category,
            severity: info.severity,
            title: info.title,
            problemDescription: info.problem,
            voiceScript: info.voiceScript,
            measuredSpeedKmh: v.speedKmh,
            thresholdKmh: effectiveLimit,
            triggeredAt: Date.now(),
            acknowledged: false,
          };
          return [nextAlarm, ...filtered];
        });

        // Speak first vehicle or combined if all
        let dispatch: {
          voiceStatus: VoiceDeliveryStatus;
          alarmTonePlayed: AudioSettings['toneStyle'] | 'none';
        } = {
          voiceStatus: audioRef.current.speakerEnabled ? 'queued' : 'muted',
          alarmTonePlayed: audioRef.current.speakerEnabled
            ? audioRef.current.toneStyle
            : 'none',
        };

        if (idx === 0) {
          const scriptToSpeak =
            affected.length > 1
              ? `Fleet violation alert! Multiple vehicles triggered ${info.title}. Check active alarms immediately.`
              : info.voiceScript;
          dispatch = dispatchSpeakerAlert(scriptToSpeak, { forceSpeak: true });
        }

        appendLog({
          id: makeId(),
          timestamp: Date.now(),
          vehicleId: v.id,
          vehicleName: v.name,
          category,
          severity: info.severity,
          problemSummary: info.problem,
          voiceScript: info.voiceScript,
          measuredSpeedKmh: v.speedKmh,
          thresholdKmh: effectiveLimit,
          voiceStatus: dispatch.voiceStatus,
          alarmTonePlayed: dispatch.alarmTonePlayed,
        });
      });
    },
    [
      appendLog,
      buildProblemAndVoice,
      dispatchSpeakerAlert,
      evaluateVehicleSpeedAlarm,
    ]
  );

  const handleResolveVehicle = useCallback(
    (vehicleId: VehicleId, category: ViolationCategory) => {
      const target = vehiclesRef.current.find((v) => v.id === vehicleId);
      if (!target) return;

      if (category === 'speed_breach' || category === 'geozone_violation') {
        const effectiveLimit = geozoneRef.current
          ? Math.min(target.maxThresholdKmh, geozoneLimitKmh)
          : target.maxThresholdKmh;
        const safeSpeed = Math.max(20, effectiveLimit - 15);
        const updated = { ...target, speedKmh: safeSpeed };
        const nextList = vehiclesRef.current.map((v) =>
          v.id === vehicleId ? updated : v
        );
        vehiclesRef.current = nextList;
        setVehicles(nextList);
        evaluateVehicleSpeedAlarm(updated, geozoneRef.current, {
          immediateAudio: false,
        });
      } else {
        const nextList = vehiclesRef.current.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                activeFaults: v.activeFaults.filter((f) => f !== category),
              }
            : v
        );
        vehiclesRef.current = nextList;
        setVehicles(nextList);
        setActiveAlarms((prev) =>
          prev.filter(
            (a) => !(a.vehicleId === vehicleId && a.category === category)
          )
        );
        appendLog({
          id: makeId(),
          timestamp: Date.now(),
          vehicleId: target.id,
          vehicleName: target.name,
          category: 'resolved',
          severity: 'nominal',
          problemSummary: `${target.name} ${category.replace('_', ' ')} fault cleared`,
          voiceScript: `${target.name} fault has been cleared.`,
          measuredSpeedKmh: target.speedKmh,
          thresholdKmh: target.maxThresholdKmh,
          voiceStatus: 'spoken',
          alarmTonePlayed: 'none',
        });
      }
    },
    [appendLog, evaluateVehicleSpeedAlarm]
  );

  const handleClearAllViolations = useCallback(() => {
    speakerEngine.stopSpeaking();
    setGeozoneActive(false);
    const nextList = vehiclesRef.current.map((v) => ({
      ...v,
      speedKmh: Math.min(v.speedKmh, Math.max(30, v.maxThresholdKmh - 18)),
      activeFaults: [],
    }));
    vehiclesRef.current = nextList;
    setVehicles(nextList);
    if (alarmsRef.current.length > 0) {
      appendLog({
        id: makeId(),
        timestamp: Date.now(),
        vehicleId: 'car',
        vehicleName: 'All Vehicles',
        category: 'resolved',
        severity: 'nominal',
        problemSummary: 'All active violations cleared and speeds normalized',
        voiceScript: 'All active violations cleared. Fleet status is nominal.',
        measuredSpeedKmh: 0,
        thresholdKmh: 0,
        voiceStatus: audioRef.current.speakerEnabled ? 'spoken' : 'muted',
        alarmTonePlayed: 'none',
      });
    }
    setActiveAlarms([]);
  }, [appendLog]);

  const handleResetSimulation = useCallback(() => {
    speakerEngine.stopSpeaking();
    setIsPaused(false);
    setZonePreset('highway');
    setGeozoneActive(false);
    vehiclesRef.current = INITIAL_VEHICLES;
    setVehicles(INITIAL_VEHICLES);
    setActiveAlarms([]);
  }, []);

  const handleTestSpeakerAndVoice = useCallback(() => {
    const selected =
      vehiclesRef.current.find((v) => v.id === selectedVehicleId) ||
      vehiclesRef.current[0];
    const uSpoken = spokenUnitLabel(unitRef.current);
    const threshDisp = formatSpeedValue(
      selected.maxThresholdKmh,
      unitRef.current
    );

    if (!audioRef.current.speakerEnabled) {
      setAudioSettings((prev) => ({ ...prev, speakerEnabled: true }));
    }

    void speakerEngine.unlock();
    speakerEngine.playAlarmTone(
      audioRef.current.toneStyle,
      audioRef.current.volume
    );
    speakerEngine.speak(
      `Speaker check active. ${selected.name} threshold is set to ${threshDisp} ${uSpoken}. Voice-over alarm system ready.`,
      {
        voiceURI: audioRef.current.voiceURI || undefined,
        rate: audioRef.current.speechRate,
        volume: audioRef.current.volume,
        interrupt: true,
      }
    );
  }, [selectedVehicleId]);

  const handleExportCsv = useCallback(() => {
    if (logs.length === 0) return;
    const headers = [
      'Timestamp',
      'Vehicle',
      'Category',
      'Severity',
      'Problem Summary',
      'Measured Speed (km/h)',
      'Threshold (km/h)',
      'Voice Status',
      'Alarm Tone',
      'Voice Transcript',
    ];
    const escape = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = logs.map((l) => [
      new Date(l.timestamp).toISOString(),
      l.vehicleName,
      l.category,
      l.severity,
      l.problemSummary,
      l.measuredSpeedKmh,
      l.thresholdKmh,
      l.voiceStatus,
      l.alarmTonePlayed,
      l.voiceScript,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escape).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fleetguard-violation-log-${new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/:/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [logs]);

  const carVehicle = useMemo(
    () => vehicles.find((v) => v.id === 'car')!,
    [vehicles]
  );
  const truckVehicle = useMemo(
    () => vehicles.find((v) => v.id === 'truck')!,
    [vehicles]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#live-simulator"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 truncate max-w-[210px] sm:max-w-none"
          >
            FleetGuard by Engr. Bilal Mehmood
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#live-simulator"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Live Simulator
            </a>
            <a
              href="#threshold-rules"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Threshold Rules
            </a>
            <a
              href="#audio-test"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Audio Test
            </a>
            <a
              href="#violation-log"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Violation Log
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-200 disabled:text-slate-400 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Log CSV
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        id="live-simulator"
        className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 space-y-6"
      >
        {/* Top Populated Alarm Queue */}
        <AlarmPanel
          alarms={activeAlarms}
          unit={unit}
          isSpeaking={dispatcherState.isSpeaking}
          currentUtteranceText={dispatcherState.currentUtteranceText}
          onReplayVoice={(alarm) => {
            dispatchSpeakerAlert(alarm.voiceScript, { forceSpeak: true });
          }}
          onAcknowledge={(alarmId) => {
            setActiveAlarms((prev) =>
              prev.map((a) =>
                a.id === alarmId ? { ...a, acknowledged: true } : a
              )
            );
          }}
          onResolveVehicle={handleResolveVehicle}
        />

        {/* Big 4-Vehicle Highlight Showcase (Car, Truck, Van, Motorcycle) */}
        <VehicleHighlights
          vehicles={vehicles}
          selectedVehicleId={selectedVehicleId}
          onSelectVehicle={setSelectedVehicleId}
          onQuickAdjustSpeed={handleQuickAdjustSpeed}
          onTriggerOverspeed={(id) =>
            handleTriggerViolation(id, 'speed_breach')
          }
          unit={unit}
          geozoneActive={geozoneActive}
          geozoneLimitKmh={geozoneLimitKmh}
        />

        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Left Parameter & Testing Control Column */}
          <ControlDeck
            vehicles={vehicles}
            selectedVehicleId={selectedVehicleId}
            onSelectVehicle={setSelectedVehicleId}
            onChangeSpeed={handleChangeSpeed}
            onChangeThreshold={handleChangeThreshold}
            unit={unit}
            onToggleUnit={setUnit}
            isPaused={isPaused}
            onTogglePause={() => setIsPaused((p) => !p)}
            onResetSimulation={handleResetSimulation}
            zonePreset={zonePreset}
            onApplyZonePreset={handleApplyZonePreset}
            geozoneActive={geozoneActive}
            geozoneLimitKmh={geozoneLimitKmh}
            onToggleGeozone={handleToggleGeozone}
            onTriggerViolation={handleTriggerViolation}
            onClearAllViolations={handleClearAllViolations}
            audioSettings={audioSettings}
            onUpdateAudioSettings={(patch) =>
              setAudioSettings((prev) => ({ ...prev, ...patch }))
            }
            availableVoices={availableVoices}
            isSpeaking={dispatcherState.isSpeaking}
            isAudioUnlocked={dispatcherState.isAudioUnlocked}
            onTestSpeakerAndVoice={handleTestSpeakerAndVoice}
            onStopSpeaking={() => speakerEngine.stopSpeaking()}
          />

          {/* Right Highway Radar Stage & Telemetry Waveform */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            <HighwayStage
              vehicles={vehicles}
              selectedVehicleId={selectedVehicleId}
              onSelectVehicle={setSelectedVehicleId}
              unit={unit}
              isPaused={isPaused}
              geozoneActive={geozoneActive}
              geozoneLimitKmh={geozoneLimitKmh}
            />

            <TelemetryChart
              samples={telemetry}
              carThresholdKmh={
                geozoneActive
                  ? Math.min(carVehicle.maxThresholdKmh, geozoneLimitKmh)
                  : carVehicle.maxThresholdKmh
              }
              truckThresholdKmh={
                geozoneActive
                  ? Math.min(truckVehicle.maxThresholdKmh, geozoneLimitKmh)
                  : truckVehicle.maxThresholdKmh
              }
              unit={unit}
            />
          </div>
        </div>

        {/* Bottom Log Tracking Section */}
        <ViolationLog
          logs={logs}
          unit={unit}
          onReplayEntryVoice={(entry) => {
            dispatchSpeakerAlert(entry.voiceScript, { forceSpeak: true });
          }}
          onClearLogs={() => setLogs([])}
          onExportCsv={handleExportCsv}
        />
      </main>
    </div>
  );
}
