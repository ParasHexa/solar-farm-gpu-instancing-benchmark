import { useMemo } from 'react';
import * as THREE from 'three';
import { ExtractedSubMesh } from './SolarPanelGeometry';

interface StandardSolarFarmProps {
  panelCount: number;
  cols: number;
  spacingX: number;
  spacingZ: number;
  tiltAngle: number;
  anomalyRatio: number;
  extractedMeshes: ExtractedSubMesh[];
  panelColor: string;
}

export function StandardSolarFarm({
  panelCount,
  cols,
  spacingX,
  spacingZ,
  tiltAngle,
  anomalyRatio,
  extractedMeshes,
  panelColor,
}: StandardSolarFarmProps) {
  const rows = Math.ceil(panelCount / cols);
  const startX = -((cols - 1) * spacingX) / 2;
  const startZ = -((rows - 1) * spacingZ) / 2;

  const tiltRad = (tiltAngle * Math.PI) / 180;

  // Pre-calculate positions and anomaly status to optimize React rendering slightly
  const panelsData = useMemo(() => {
    return Array.from({ length: panelCount }).map((_, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;

      const px = startX + c * spacingX;
      const pz = startZ + r * spacingZ;

      // Deterministic anomaly check
      let isBroken = false;
      if (anomalyRatio > 0) {
        const val = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
        isBroken = (val - Math.floor(val)) < anomalyRatio;
      }

      // Deterministic dirt check
      const valDirt = Math.sin(idx * 45.321 + 12.89) * 43758.5453;
      const isDirty = (valDirt - Math.floor(valDirt)) < 0.12;

      const activeTilt = isBroken ? 0.08 : tiltRad;

      return {
        id: idx,
        position: [px, 0, pz] as [number, number, number],
        tilt: activeTilt,
        isBroken,
        isDirty,
      };
    });
  }, [panelCount, cols, spacingX, spacingZ, tiltAngle, anomalyRatio]);

  // Color materials
  const customPanelColor = useMemo(() => new THREE.Color(panelColor), [panelColor]);
  const anomalyColor = useMemo(() => new THREE.Color(0xfb7185), []);
  const dirtyColor = useMemo(() => new THREE.Color(0xd97706), []);

  return (
    <group>
      {panelsData.map((panel) => (
        <group key={panel.id} position={panel.position}>
          {extractedMeshes.map((subMesh, meshIdx) => {
            // Apply tracker rotation if the sub-mesh tilts
            let subPos = new THREE.Vector3();
            let subRot = new THREE.Euler();
            let subScale = new THREE.Vector3();
            subMesh.localMatrix.decompose(subPos, new THREE.Quaternion().setFromEuler(subRot), subScale);

            if (subMesh.isTilting) {
              const rotAngle = new THREE.Quaternion().setFromAxisAngle(
                new THREE.Vector3(1, 0, 0),
                panel.tilt
              );
              
              // Rotate position around the joint center (y = 1.2)
              const jointY = 1.2;
              subPos.y -= jointY;
              subPos.applyQuaternion(rotAngle);
              subPos.y += jointY;

              const finalQuat = new THREE.Quaternion().setFromEuler(subRot).premultiply(rotAngle);
              subRot.setFromQuaternion(finalQuat);
            }

            // Determine custom coloring for silicon
            let activeMaterial = subMesh.material;
            const matName = subMesh.material.name || '';
            const isSilicon = (subMesh.material as any).color?.getHex() === 0x0f172a || matName.includes('silicon');

            if (isSilicon) {
              // Clone materials in standard mode so we can color them separately
              // This mimics standard rendering where instances can hold separate states.
              activeMaterial = subMesh.material.clone();
              if (panel.isBroken) {
                (activeMaterial as THREE.MeshStandardMaterial).color = anomalyColor;
              } else if (panel.isDirty) {
                (activeMaterial as THREE.MeshStandardMaterial).color = dirtyColor;
              } else {
                (activeMaterial as THREE.MeshStandardMaterial).color = customPanelColor;
              }
            }

            return (
              <mesh
                key={meshIdx}
                geometry={subMesh.geometry}
                material={activeMaterial}
                position={subPos}
                rotation={subRot}
                scale={subScale}
                castShadow
                receiveShadow
              />
            );
          })}
        </group>
      ))}
    </group>
  );
}
