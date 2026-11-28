export type VehicleId = 'car' | 'truck' | 'van' | 'motorcycle';

export type SpeedUnit = 'kmh' | 'mph';

export type AlarmToneStyle = 'siren' | 'pulse' | 'chime' | 'voice-only';

export type ViolationCategory =
  | 'speed_breach'
  | 'lane_departure'
  | 'harsh_braking'
  | 'mechanical_fault'
  | 'geozone_violation'
  | 'no_helmet'
  | 'wrong_side'
  | 'no_seatbelt';

export type SeverityLevel = 'warning' | 'critical';

export type VoiceDeliveryStatus = 'spoken' | 'queued' | 'muted' | 'unsupported';

export interface VehicleState {
  id: VehicleId;
  name: string;
  shortLabel: string;
  speedKmh: number;
  maxThresholdKmh: number;
  maxCapabilityKmh: number;
  lane: number; // 0 = lane 1, 1 = lane 2, 2 = lane 3, 3 = lane 4
  positionX: number;
  laneOffset: number;
  activeFaults: ViolationCategory[];
  colorHex: string;
}

export interface ActiveAlarm {
  id: string;
  vehicleId: VehicleId;
  vehicleName: string;
  category: ViolationCategory;
  severity: SeverityLevel;
  title: string;
  problemDescription: string;
  voiceScript: string;
  measuredSpeedKmh: number;
  thresholdKmh: number;
  triggeredAt: number;
  acknowledged: boolean;
}

export interface ViolationLogEntry {
  id: string;
  timestamp: number;
  vehicleId: VehicleId;
  vehicleName: string;
  category: ViolationCategory | 'resolved';
  severity: SeverityLevel | 'nominal';
  problemSummary: string;
  voiceScript: string;
  measuredSpeedKmh: number;
  thresholdKmh: number;
  voiceStatus: VoiceDeliveryStatus;
  alarmTonePlayed: AlarmToneStyle | 'none';
}

export interface TelemetrySample {
  timestamp: number;
  carSpeedKmh: number;
  truckSpeedKmh: number;
  vanSpeedKmh: number;
  motoSpeedKmh: number;
  carThresholdKmh: number;
  truckThresholdKmh: number;
}

export interface AudioSettings {
  speakerEnabled: boolean;
  toneStyle: AlarmToneStyle;
  voiceEnabled: boolean;
  voiceURI: string;
  speechRate: number;
  volume: number;
  repeatIntervalSec: number; // 0 = announce once per event, 8 or 15 = repeat while unresolved
}

export type RoadZonePreset = 'highway' | 'urban' | 'school' | 'custom';

export const KMH_TO_MPH = 0.621371;

export function formatSpeedValue(kmh: number, unit: SpeedUnit): number {
  if (unit === 'mph') {
    return Math.round(kmh * KMH_TO_MPH);
  }
  return Math.round(kmh);
}

export function unitLabel(unit: SpeedUnit): string {
  return unit === 'mph' ? 'mph' : 'km/h';
}

export function spokenUnitLabel(unit: SpeedUnit): string {
  return unit === 'mph' ? 'miles per hour' : 'kilometers per hour';
}
