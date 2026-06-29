import * as THREE from 'three';

/**
 * Creates a high-fidelity procedural solar panel group.
 * This is used for standard rendering and as a template for instanced rendering.
 */
export function createProceduralSolarPanel(): THREE.Group {
  const group = new THREE.Group();

  // Materials
  const supportMaterial = new THREE.MeshStandardMaterial({
    color: 0x4b5563, // Cool gray metal
    roughness: 0.3,
    metalness: 0.8,
  });

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x1f2937, // Charcoal frame
    roughness: 0.5,
    metalness: 0.9,
  });

  const siliconMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a, // Deep blue-black silicon
    roughness: 0.1,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  const gridLineMaterial = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0, // Silver grid lines
    roughness: 0.2,
    metalness: 0.9,
  });

  // 1. Support Post (Static base)
  // Height: 1.2m, Radius: 0.06m
  const postGeom = new THREE.CylinderGeometry(0.06, 0.08, 1.2, 8);
  postGeom.translate(0, 0.6, 0); // Origin at bottom of post
  const postMesh = new THREE.Mesh(postGeom, supportMaterial);
  postMesh.castShadow = true;
  postMesh.receiveShadow = true;
  group.add(postMesh);

  // 2. Dual-Axis Tracker Gear / Joint Box
  // Positioned at top of post
  const jointGeom = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const jointMesh = new THREE.Mesh(jointGeom, supportMaterial);
  jointMesh.position.set(0, 1.2, 0);
  jointMesh.castShadow = true;
  jointMesh.receiveShadow = true;
  group.add(jointMesh);

  // Create a rotatable assembly (tilting section)
  const tiltingAssembly = new THREE.Group();
  tiltingAssembly.name = "tilting_assembly";
  tiltingAssembly.position.set(0, 1.2, 0); // Center rotation around the joint box

  // 3. Torque Tube (Horizontal Axel)
  // Length: 2.2m, Radius: 0.04m
  const axleGeom = new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8);
  axleGeom.rotateZ(Math.PI / 2); // Lay horizontal
  const axleMesh = new THREE.Mesh(axleGeom, supportMaterial);
  axleMesh.castShadow = true;
  axleMesh.receiveShadow = true;
  tiltingAssembly.add(axleMesh);

  // 4. Panel Frame (Backing Plate structure)
  // Width: 2.0m, Height: 0.05m, Length: 1.2m (Z-axis is lengthwise tilt)
  const frameGeom = new THREE.BoxGeometry(2.0, 0.05, 1.2);
  frameGeom.translate(0, 0.05, 0); // Raise slightly above axle
  const frameMesh = new THREE.Mesh(frameGeom, frameMaterial);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  tiltingAssembly.add(frameMesh);

  // 5. Silicon Photovoltaic Surface (Deep blue slab)
  const siliconGeom = new THREE.BoxGeometry(1.94, 0.02, 1.14);
  siliconGeom.translate(0, 0.08, 0); // Sit inside the frame
  const siliconMesh = new THREE.Mesh(siliconGeom, siliconMaterial);
  siliconMesh.castShadow = true;
  siliconMesh.receiveShadow = true;
  tiltingAssembly.add(siliconMesh);

  // 6. Detailed Solar Cell Grid (Adds geometric complexity for robust instancing demo)
  // We add thin grid lines to make the panel look highly realistic and increase vertex count.
  const gridRows = 6;
  const gridCols = 10;
  const panelW = 1.94;
  const panelL = 1.14;

  // Horizontal Grid Lines
  for (let i = 1; i < gridRows; i++) {
    const zPos = -panelL / 2 + (panelL / gridRows) * i;
    const lineGeom = new THREE.BoxGeometry(1.93, 0.005, 0.008);
    lineGeom.translate(0, 0.09, zPos);
    const lineMesh = new THREE.Mesh(lineGeom, gridLineMaterial);
    tiltingAssembly.add(lineMesh);
  }

  // Vertical Grid Lines
  for (let j = 1; j < gridCols; j++) {
    const xPos = -panelW / 2 + (panelW / gridCols) * j;
    const lineGeom = new THREE.BoxGeometry(0.008, 0.005, 1.13);
    lineGeom.translate(xPos, 0.09, 0);
    const lineMesh = new THREE.Mesh(lineGeom, gridLineMaterial);
    tiltingAssembly.add(lineMesh);
  }

  group.add(tiltingAssembly);

  // Scale down slightly to make it neat
  group.scale.set(1.2, 1.2, 1.2);

  return group;
}

export interface ExtractedSubMesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
  isTilting: boolean; // True if part of the tilting assembly
}

/**
 * Traverses a Group or Scene and extracts all Mesh components, recording
 * their geometry, material, and local transformation matrix relative to the root.
 * Separates static base elements from rotating/tilting assemblies.
 */
export function extractSubMeshes(root: THREE.Object3D): ExtractedSubMesh[] {
  const list: ExtractedSubMesh[] = [];

  // Helper to traverse and record transforms
  const traverse = (obj: THREE.Object3D, currentMatrix: THREE.Matrix4, insideTilting: boolean) => {
    const localMat = currentMatrix.clone();
    
    // Multiply by this object's local transform matrix (excluding root's external scale/pos)
    if (obj !== root) {
      localMat.multiply(obj.matrix);
    }

    const isTiltingNow = insideTilting || obj.name === 'tilting_assembly' || obj.name.includes('tilt');

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      list.push({
        geometry: mesh.geometry,
        material: mesh.material as THREE.Material,
        localMatrix: localMat,
        isTilting: isTiltingNow,
      });
    }

    for (const child of obj.children) {
      // Ensure child matrix is up to date
      child.updateMatrix();
      traverse(child, localMat, isTiltingNow);
    }
  };

  root.updateMatrix();
  traverse(root, new THREE.Matrix4(), false);
  return list;
}
