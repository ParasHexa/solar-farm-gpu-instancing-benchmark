import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ExtractedSubMesh } from './SolarPanelGeometry';

interface InstancedSolarFarmProps {
  panelCount: number;
  cols: number;
  spacingX: number;
  spacingZ: number;
  tiltAngle: number;
  anomalyRatio: number;
  extractedMeshes: ExtractedSubMesh[];
  panelColor: string;
}

export function InstancedSolarFarm({
  panelCount,
  cols,
  spacingX,
  spacingZ,
  tiltAngle,
  anomalyRatio,
  extractedMeshes,
  panelColor,
}: InstancedSolarFarmProps) {
  // References to each instanced mesh
  const instancedMeshesRef = useRef<THREE.InstancedMesh[]>([]);

  // Keep track of parameters to avoid redundant matrix calculations
  const lastState = useRef({
    panelCount: 0,
    tiltAngle: -999,
    anomalyRatio: -1,
    cols: 0,
    panelColor: '',
  });

  // Create temporary variables for high-performance matrix manipulation
  const dummyMatrix = useRef(new THREE.Matrix4());
  const dummyPosition = useRef(new THREE.Vector3());
  const dummyRotation = useRef(new THREE.Euler());
  const dummyScale = useRef(new THREE.Vector3(1, 1, 1));
  const baseColor = useRef(new THREE.Color());
  const anomalyColor = useRef(new THREE.Color(0xfb7185)); // Coral-red for anomalies
  const dirtyColor = useRef(new THREE.Color(0xd97706)); // Amber for dirty panels

  // Update instance matrices and colors
  const updateInstances = () => {
    if (!extractedMeshes || extractedMeshes.length === 0) return;

    const rows = Math.ceil(panelCount / cols);
    const startX = -((cols - 1) * spacingX) / 2;
    const startZ = -((rows - 1) * spacingZ) / 2;

    const tiltRad = (tiltAngle * Math.PI) / 180;

    // Create a deterministic pseudo-random sequence for anomalies
    const isAnomaly = (idx: number) => {
      if (anomalyRatio <= 0) return false;
      const val = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
      return (val - Math.floor(val)) < anomalyRatio;
    };

    const isDirty = (idx: number) => {
      // Deterministic dirt distribution
      const val = Math.sin(idx * 45.321 + 12.89) * 43758.5453;
      return (val - Math.floor(val)) < 0.12; // 12% dirty panels
    };

    // Set panel colors
    baseColor.current.set(panelColor);

    // Update each InstancedMesh
    extractedMeshes.forEach((subMesh, meshIndex) => {
      const imesh = instancedMeshesRef.current[meshIndex];
      if (!imesh) return;

      // Ensure instance counts are matched
      imesh.count = panelCount;

      for (let i = 0; i < panelCount; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;

        // Base world position of this panel instance
        const px = startX + c * spacingX;
        const pz = startZ + r * spacingZ;
        const py = 0;

        // Apply tracker rotation or anomaly status
        const isPanelBroken = isAnomaly(i);
        const isPanelDirty = isDirty(i);
        
        // Broken panels don't track (tilt remains flat or at static offset)
        const activeTilt = isPanelBroken ? 0.08 : tiltRad;

        // Calculate combined transformation:
        // World transform of the panel * local transform of the sub-mesh
        
        // 1. Calculate the sub-mesh local transform
        const localPos = new THREE.Vector3();
        const localQuat = new THREE.Quaternion();
        const localScale = new THREE.Vector3();
        subMesh.localMatrix.decompose(localPos, localQuat, localScale);

        // Apply tracker rotation if the sub-mesh is part of the tilting assembly
        if (subMesh.isTilting) {
          // Rotate around local x-axis representing the torque tube rotation
          const rotAngle = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(1, 0, 0),
            activeTilt
          );
          localQuat.premultiply(rotAngle);
          
          // Rotate the local position around the axle (y = 1.2 in procedural joint)
          // The procedural joint center is at y = 1.2
          const jointY = 1.2;
          localPos.y -= jointY;
          localPos.applyQuaternion(rotAngle);
          localPos.y += jointY;
        }

        // 2. Compose the final world matrix for this instance
        dummyPosition.current.set(px + localPos.x, py + localPos.y, pz + localPos.z);
        dummyRotation.current.setFromQuaternion(localQuat);
        dummyScale.current.set(localScale.x, localScale.y, localScale.z);

        dummyMatrix.current.compose(
          dummyPosition.current,
          dummyQuatFromEuler(dummyRotation.current),
          dummyScale.current
        );

        imesh.setMatrixAt(i, dummyMatrix.current);

        // 3. Coloring: silicon/panel mesh can be colored dynamically
        // Usually, the 4th/5th submesh is the silicon material, or we can just apply colors
        const matName = subMesh.material.name || '';
        const isSilicon = (subMesh.material as any).color?.getHex() === 0x0f172a || matName.includes('silicon');
        
        if (isSilicon) {
          if (isPanelBroken) {
            imesh.setColorAt(i, anomalyColor.current);
          } else if (isPanelDirty) {
            imesh.setColorAt(i, dirtyColor.current);
          } else {
            imesh.setColorAt(i, baseColor.current);
          }
        } else {
          // Static base colors
          imesh.setColorAt(i, (subMesh.material as any).color || new THREE.Color(0x888888));
        }
      }

      imesh.instanceMatrix.needsUpdate = true;
      if (imesh.instanceColor) {
        imesh.instanceColor.needsUpdate = true;
      }
    });

    // Cache parameters
    lastState.current = {
      panelCount,
      tiltAngle,
      anomalyRatio,
      cols,
      panelColor,
    };
  };

  // Helper because Euler to Quaternion is faster
  const dummyQuatFromEuler = (euler: THREE.Euler) => {
    return new THREE.Quaternion().setFromEuler(euler);
  };

  // Re-run matrix generation whenever inputs change
  useEffect(() => {
    updateInstances();
  }, [panelCount, cols, spacingX, spacingZ, tiltAngle, anomalyRatio, extractedMeshes, panelColor]);

  // Clean and set up shadows on mount
  useEffect(() => {
    instancedMeshesRef.current.forEach((imesh) => {
      if (imesh) {
        imesh.castShadow = true;
        imesh.receiveShadow = true;
      }
    });
  }, [extractedMeshes]);

  return (
    <group>
      {extractedMeshes.map((subMesh, index) => {
        return (
          <instancedMesh
            key={index}
            ref={(el) => {
              if (el) instancedMeshesRef.current[index] = el;
            }}
            args={[subMesh.geometry, subMesh.material, panelCount]}
            castShadow
            receiveShadow
          />
        );
      })}
    </group>
  );
}
