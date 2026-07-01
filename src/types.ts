export type BenchmarkMode = 'instanced' | 'standard';

export interface PerformanceData {
  fps: number;
  frameTime: number; // ms
  drawCalls: number;
  triangles: number;
  geometries: number;
  points: number;
}

export interface SimulationConfig {
  mode: BenchmarkMode;
  panelCount: number;
  rows: number;
  cols: number;
  spacingX: number; // meters
  spacingZ: number; // meters
  tiltAngle: number; // degrees (-45 to 45)
  autoTrack: boolean;
  timeOfDay: number; // 0 to 24 hours
  panelColor: string; // hex
  anomalyRatio: number; // 0 to 0.1 (0% to 10% anomalies)
  selectedPreset: string;
  areaWidth: number; // meters
  areaLength: number; // meters
}

export interface BenchmarkResult {
  panelCount: number;
  instancedFps: number;
  instancedDrawCalls: number;
  standardFps: number;
  standardDrawCalls: number;
}
