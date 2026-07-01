import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createProceduralSolarPanel, extractSubMeshes, ExtractedSubMesh } from '../components/SolarPanelGeometry';

export interface LoadedModelInfo {
  name: string;
  isCustom: boolean;
  triangleCount: number;
  meshCount: number;
}

export function useSolarModel() {
  const [extractedMeshes, setExtractedMeshes] = useState<ExtractedSubMesh[]>([]);
  const [modelInfo, setModelInfo] = useState<LoadedModelInfo>({
    name: 'Procedural Solar Panel (High Fidelity)',
    isCustom: false,
    triangleCount: 0,
    meshCount: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Load the default procedural model
  const loadProceduralModel = () => {
    try {
      const proceduralGroup = createProceduralSolarPanel();
      const meshes = extractSubMeshes(proceduralGroup);
      
      // Calculate total triangles
      let triCount = 0;
      meshes.forEach(m => {
        const index = m.geometry.index;
        const position = m.geometry.attributes.position;
        if (index) {
          triCount += index.count / 3;
        } else if (position) {
          triCount += position.count / 3;
        }
      });

      setExtractedMeshes(meshes);
      setModelInfo({
        name: 'Procedural Solar Panel (High-Fidelity)',
        isCustom: false,
        triangleCount: Math.round(triCount),
        meshCount: meshes.length,
      });
      setError(null);
    } catch (err: any) {
      setError('Failed to generate procedural model: ' + err.message);
    }
  };

  // Load GLB/GLTF from a URL or ObjectURL
  const loadModelFromUrl = (url: string, name: string, isCustom = false) => {
    setIsLoading(true);
    setError(null);
    const loader = new GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        try {
          const scene = gltf.scene;

          // Scale and orient the scene to be standard (about 2m wide, standing up)
          // Compute bounding box
          const box = new THREE.Box3().setFromObject(scene);
          const size = new THREE.Vector3();
          box.getSize(size);
          const center = new THREE.Vector3();
          box.getCenter(center);

          // We want the base of the model to be at y=0, and scale it to be ~1.5m tall
          const maxDim = Math.max(size.x, size.y, size.z);
          const targetScale = 1.5 / (maxDim || 1);
          scene.scale.set(targetScale, targetScale, targetScale);

          // Reposition so bottom is at y=0 and centered in XZ
          scene.position.set(-center.x * targetScale, -box.min.y * targetScale, -center.z * targetScale);
          
          scene.updateMatrixWorld(true);

          // Extract meshes
          const meshes = extractSubMeshes(scene);
          
          if (meshes.length === 0) {
            throw new Error('No meshes found in GLB/GLTF file.');
          }

          // Calculate total triangles
          let triCount = 0;
          meshes.forEach(m => {
            const index = m.geometry.index;
            const position = m.geometry.attributes.position;
            if (index) {
              triCount += index.count / 3;
            } else if (position) {
              triCount += position.count / 3;
            }
          });

          // Tag sub-meshes as tilting if they are not the bottom base
          // If the GLTF doesn't have a designated 'tilting_assembly' name, we assume meshes whose centers are above y=0.3 can tilt!
          meshes.forEach(m => {
            // Find centroid of geometry
            m.geometry.computeBoundingBox();
            const bbox = m.geometry.boundingBox;
            if (bbox) {
              const geomCenterY = (bbox.max.y + bbox.min.y) / 2;
              // If it sits high up, it tilts
              if (geomCenterY > 0.3 && !m.isTilting) {
                m.isTilting = true;
              }
            }
          });

          setExtractedMeshes(meshes);
          setModelInfo({
            name,
            isCustom,
            triangleCount: Math.round(triCount),
            meshCount: meshes.length,
          });
          setIsLoading(false);
        } catch (err: any) {
          setError('Failed to parse GLB: ' + err.message);
          setIsLoading(false);
          // Fallback to procedural on parse failure
          loadProceduralModel();
        }
      },
      undefined,
      (err) => {
        // Only show error if the user explicitly uploaded,
        // otherwise default fetch failure is expected/silent.
        if (isCustom) {
          setError('Failed to load GLB file. Make sure it is a valid binary glTF (.glb) file.');
        } else {
          console.log('No default GLB found at /models/solar_panel.glb, using high-fidelity procedural template.');
        }
        setIsLoading(false);
        loadProceduralModel();
      }
    );
  };

  // On mount, load procedural first, then check if /models/solar_panel.glb exists
  useEffect(() => {
    loadProceduralModel();
    // Try to load default GLB if it exists in the public directory
    loadModelFromUrl('/models/Solar_Panel_V1.1.glb', 'Solar_Panel_V1.1.glb', false);
  }, []);

  return {
    extractedMeshes,
    modelInfo,
    error,
    isLoading,
    loadProceduralModel,
    loadModelFromUrl,
    setError,
  };
}
