import { OrbitControls, Stats } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { PerformanceData, SimulationConfig } from '../types';
import { InstancedSolarFarm } from './InstancedSolarFarm';
import { PerformanceTracker } from './PerformanceTracker';
import { ExtractedSubMesh } from './SolarPanelGeometry';
import { StandardSolarFarm } from './StandardSolarFarm';

interface SolarSceneProps {
  config: SimulationConfig;
  extractedMeshes: ExtractedSubMesh[];
  onStatsUpdate: (stats: PerformanceData) => void;
}

export function SolarScene({ config, extractedMeshes, onStatsUpdate }: SolarSceneProps) {
  // Calculate sun lighting and position based on timeOfDay
  const environment = useMemo(() => {
    const time = config.timeOfDay;
    
    // Default angles: East is +X, West is -X
    // Sun rises at 6:00, overhead at 12:00, sets at 18:00
    const isDay = time >= 6 && time <= 18;
    
    let sunX = 0;
    let sunY = -10; // below horizon
    let sunZ = 5;
    let sunIntensity = 0;
    let sunColor = '#ffffff';
    let ambientIntensity = 0.1;
    let skyColor = '#050b14'; // night sky

    if (isDay) {
      // Angle: 6:00 is -PI/2, 12:00 is 0, 18:00 is PI/2
      const angle = ((time - 12) / 6) * (Math.PI / 2);
      sunX = Math.sin(angle) * 30;
      sunY = Math.cos(angle) * 20;
      sunZ = 5; // offset slightly for nice 3D lighting

      // Intensities & Colors
      if (time >= 6 && time < 8) {
        // Sunrise (warm gold/orange)
        const t = (time - 6) / 2;
        sunIntensity = THREE.MathUtils.lerp(0.2, 1.8, t);
        sunColor = '#f59e0b'; // Amber
        ambientIntensity = THREE.MathUtils.lerp(0.1, 0.4, t);
        skyColor = '#1e1b4b'; // Deep indigo/violet
      } else if (time >= 8 && time <= 16) {
        // Mid-day (bright white/blue)
        sunIntensity = 3.0;
        sunColor = '#fffbeb';
        ambientIntensity = 0.5;
        skyColor = '#bae6fd'; // Light blue sky
      } else {
        // Sunset (purple/red-orange)
        const t = (18 - time) / 2;
        sunIntensity = THREE.MathUtils.lerp(0.2, 2.0, t);
        sunColor = '#f43f5e'; // Rose/Red-orange
        ambientIntensity = THREE.MathUtils.lerp(0.1, 0.35, t);
        skyColor = '#2e1065'; // Deep violet/dark purple
      }
    } else {
      // Night (Moonlight)
      sunX = -10;
      sunY = 15;
      sunZ = -10;
      sunIntensity = 0.15;
      sunColor = '#93c5fd'; // Light blue moon glow
      ambientIntensity = 0.05;
      skyColor = '#030712'; // Black slate
    }

    // Auto tracking solar angle
    let computedTilt = config.tiltAngle;
    if (config.autoTrack) {
      if (time >= 6 && time <= 18) {
        // Tracker range limits: -45 to 45 deg
        // Sun angle: -90 (sunrise) to +90 (sunset)
        const sunAngleDeg = ((time - 12) / 6) * 90;
        computedTilt = Math.max(-45, Math.min(45, sunAngleDeg));
      } else {
        // Park panels flat at night (0 degrees)
        computedTilt = 0;
      }
    }

    return {
      sunPos: [sunX, sunY, sunZ] as [number, number, number],
      sunIntensity,
      sunColor,
      ambientIntensity,
      skyColor,
      computedTilt,
      isDay,
    };
  }, [config.timeOfDay, config.tiltAngle, config.autoTrack]);

  // Adjust columns based on row constraints
  const cols = config.cols;

  return (
    <div className="w-full h-full relative" style={{ background: environment.skyColor, transition: 'background 1s ease' }}>
      <Canvas
        shadows
        camera={{ position: [25, 15, 25], fov: 45 }}
        gl={{ powerPreference: 'high-performance', antialias: true, logarithmicDepthBuffer: true }}
      >
        {/* Environment Sky Background */}
        <color attach="background" args={[environment.skyColor]} />
        
        {/* Lights */}
        <ambientLight intensity={environment.ambientIntensity} />
        
        <hemisphereLight
          args={[environment.skyColor, '#27272a', 0.2]}
        />
        
        <directionalLight
          castShadow={environment.isDay}
          position={environment.sunPos}
          intensity={environment.sunIntensity}
          color={environment.sunColor}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0005}
        >
          <orthographicCamera attach="shadow-camera" args={[-30, 30, 30, -30, 0.1, 80]} />
        </directionalLight>

        {/* Dynamic Sun Visual Sphere */}
        {environment.isDay && (
          <mesh position={environment.sunPos}>
            <sphereGeometry args={[1.5, 16, 16]} />
            <meshBasicMaterial color={environment.sunColor} toneMapped={false} />
          </mesh>
        )}

        {/* Dusty Desert Terrain with faint structural gridlines */}
        <group>
          {/* Ground surface */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[200, 200]} />
            <meshStandardMaterial
              color="#d4b483" // Dusty beige desert sand
              roughness={0.9}
              metalness={0.05}
            />
          </mesh>

          {/* Grid helper showing visual alignment & modern high-tech layout */}
          <gridHelper args={[150, 50, '#92400e', '#78350f']} position={[0, 0.01, 0]} />
        </group>

        {/* Render Solar Farm based on Benchmark mode */}
        {extractedMeshes.length > 0 && (
          config.mode === 'instanced' ? (
            <InstancedSolarFarm
              panelCount={config.panelCount}
              cols={cols}
              spacingX={config.spacingX}
              spacingZ={config.spacingZ}
              tiltAngle={environment.computedTilt}
              anomalyRatio={config.anomalyRatio}
              extractedMeshes={extractedMeshes}
              panelColor={config.panelColor}
            />
          ) : (
            <StandardSolarFarm
              panelCount={config.panelCount}
              cols={cols}
              spacingX={config.spacingX}
              spacingZ={config.spacingZ}
              tiltAngle={environment.computedTilt}
              anomalyRatio={config.anomalyRatio}
              extractedMeshes={extractedMeshes}
              panelColor={config.panelColor}
            />
          )
        )}

        {/* Control elements */}
        <OrbitControls
          makeDefault
          maxPolarAngle={Math.PI / 2 - 0.02} // Stop camera from sinking below ground
          minDistance={3}
          maxDistance={80}
        />

        {/* Real-time stats extractor */}
        <PerformanceTracker onStatsUpdate={onStatsUpdate} mode={config.mode} />
      </Canvas>
      
      {/* Visual tracker for calculated tilt angle */}
      <div className="absolute top-4 left-4 bg-slate-900/85 backdrop-blur-md text-white text-xs px-3 py-2 rounded-lg border border-slate-700/50 shadow-xl pointer-events-none flex flex-col gap-1 select-none">
        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Tracker Telemetry</div>
        <div className="flex justify-between gap-6">
          <span>Mode:</span>
          <span className="font-mono text-emerald-400">{config.autoTrack ? 'Sun Tracking' : 'Manual'}</span>
        </div>
        <div className="flex justify-between gap-6">
          <span>Tracker Tilt:</span>
          <span className="font-mono font-bold">{environment.computedTilt.toFixed(1)}°</span>
        </div>
        <div className="flex justify-between gap-6">
          <span>Azimuth angle:</span>
          <span className="font-mono text-amber-400">{((config.timeOfDay - 12) * 15).toFixed(0)}° (East-West)</span>
        </div>
      </div>
    </div>
  );
}
