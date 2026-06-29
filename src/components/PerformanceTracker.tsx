import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { PerformanceData } from '../types';

interface PerformanceTrackerProps {
  onStatsUpdate: (stats: PerformanceData) => void;
  mode: 'instanced' | 'standard';
}

export function PerformanceTracker({ onStatsUpdate, mode }: PerformanceTrackerProps) {
  const lastTime = useRef<number>(performance.now());
  const frameCount = useRef<number>(0);
  const accumFrameTime = useRef<number>(0);
  const throttleTimer = useRef<number>(performance.now());

  useFrame((state) => {
    const now = performance.now();
    const delta = now - lastTime.current;
    lastTime.current = now;

    frameCount.current += 1;
    accumFrameTime.current += delta;

    // Throttle React state updates to 2Hz (every 500ms) for zero layout overhead
    if (now - throttleTimer.current >= 500) {
      const avgFps = Math.round((frameCount.current * 1000) / (now - throttleTimer.current));
      const avgFrameTime = accumFrameTime.current / frameCount.current;

      // Extract raw metrics from the WebGL context
      const drawCalls = state.gl.info.render.calls;
      const triangles = state.gl.info.render.triangles;
      const geometries = state.gl.info.memory.geometries;
      const points = state.gl.info.render.points || 0;

      onStatsUpdate({
        fps: Math.min(avgFps, 60), // Cap at 60 for clean display, or let it show raw if needed
        frameTime: parseFloat(avgFrameTime.toFixed(1)),
        drawCalls,
        triangles,
        geometries,
        points,
      });

      // Reset
      frameCount.current = 0;
      accumFrameTime.current = 0;
      throttleTimer.current = now;
    }
  });

  return null;
}
