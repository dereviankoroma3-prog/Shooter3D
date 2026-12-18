import * as THREE from 'three';
import { MapTexturePack } from './textures';

export type MapId = 'sandstone' | 'reactor' | 'bazaar';

export interface MapMeta {
  id: MapId;
  name: string;
  subtitle: string;
  accentHex: string;
  themeBg: string;
}

export const MAPS_META: MapMeta[] = [
  {
    id: 'sandstone',
    name: 'Sandstone Yard',
    subtitle: 'Сонячна фортеця · Мід з воротами, рампа A та колонада B',
    accentHex: '#f59e0b',
    themeBg: 'linear-gradient(135deg, #b88b52 0%, #6d5234 100%)',
  },
  {
    id: 'reactor',
    name: 'Nordic Reactor',
    subtitle: 'Арктичний комплекс · Турбінний цех A, місток Мід та контейнери B',
    accentHex: '#38bdf8',
    themeBg: 'linear-gradient(135deg, #4b6175 0%, #1e293b 100%)',
  },
  {
    id: 'bazaar',
    name: 'Crimson Bazaar',
    subtitle: 'Вечірній квартал · Площа з кіоском, тераса A та арки B',
    accentHex: '#fb7185',
    themeBg: 'linear-gradient(135deg, #a85544 0%, #4b2422 100%)',
  },
];

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkable?: boolean;
}

export interface RampCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  startX: number;
  endX: number;
  startY: number;
  endY: number;
}

export interface BotSpawnConfig {
  x: number;
  y: number;
  z: number;
  patrolRange: number;
  axis: 'x' | 'z';
  zoneName: string;
}

export interface BombsiteZone {
  label: 'A' | 'B';
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface MapAtmosphere {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
}

export interface MapBarrel {
  id: string;
  group: THREE.Group;
  collider: BoxCollider;
  origMinY: number;
  origMaxY: number;
  position: THREE.Vector3;
  exploded: boolean;
}

export interface TacticalMapResult {
  id: MapId;
  group: THREE.Group;
  colliders: BoxCollider[];
  ramps: RampCollider[];
  shootableWorldMeshes: THREE.Object3D[];
  barrels: MapBarrel[];
  playerSpawn: THREE.Vector3;
  botSpawns: BotSpawnConfig[];
  siteZones: { A: BombsiteZone; B: BombsiteZone };
  atmosphere: MapAtmosphere;
  zoneResolver: (x: number, z: number) => string;
}

export function resetMapBarrels(barrels: MapBarrel[]) {
  for (const b of barrels) {
    b.exploded = false;
    b.group.visible = true;
    b.group.traverse((c) => {
      c.visible = true;
    });
    b.collider.minY = b.origMinY;
    b.collider.maxY = b.origMaxY;
  }
}

export function buildTacticalMap(mapId: MapId, textures: MapTexturePack): TacticalMapResult {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const ramps: RampCollider[] = [];
  const shootableWorldMeshes: THREE.Object3D[] = [];
  const barrels: MapBarrel[] = [];

  const matWoodCrate = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.78, metalness: 0.05 });
  const matMetalCrate = new THREE.MeshStandardMaterial({ map: textures.metalCrate, roughness: 0.42, metalness: 0.65 });
  const matConcrete = new THREE.MeshStandardMaterial({ map: textures.concrete, roughness: 0.82, metalness: 0.06 });
  const matTrimDark = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.55, metalness: 0.45 });
  const matBarrel = new THREE.MeshStandardMaterial({ color: 0xc24127, roughness: 0.42, metalness: 0.52 });
  const matBarrelHazard = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.38,
    metalness: 0.35,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
  });

  const addBox = (
    x: number,
    yCenter: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    hasCollider = true,
    walkable = false,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, yCenter, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    shootableWorldMeshes.push(mesh);
    if (hasCollider) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: yCenter - h / 2,
        maxY: yCenter + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        walkable,
      });
    }
    return mesh;
  };

  const addBarrel = (x: number, baseY: number, z: number, barrelColor = 0xc24127) => {
    const barrelId = `${mapId}_barrel_${barrels.length}`;
    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(x, baseY, z);
    const bodyMat = barrelColor === 0xc24127
      ? matBarrel
      : new THREE.MeshStandardMaterial({ color: barrelColor, roughness: 0.42, metalness: 0.52 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.25, 16), bodyMat);
    body.position.y = 0.625;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.barrelId = barrelId;
    barrelGroup.add(body);

    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 18), matTrimDark);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 1.22;
    topRim.userData.barrelId = barrelId;
    barrelGroup.add(topRim);

    const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.14, 16), matBarrelHazard);
    midBand.position.y = 0.65;
    midBand.userData.barrelId = barrelId;
    barrelGroup.add(midBand);

    group.add(barrelGroup);
    shootableWorldMeshes.push(body, topRim, midBand);

    const origMinY = baseY;
    const origMaxY = baseY + 1.26;
    const collider: BoxCollider = {
      minX: x - 0.48,
      maxX: x + 0.48,
      minY: origMinY,
      maxY: origMaxY,
      minZ: z - 0.48,
      maxZ: z + 0.48,
    };
    colliders.push(collider);
    barrels.push({
      id: barrelId,
      group: barrelGroup,
      collider,
      origMinY,
      origMaxY,
      position: new THREE.Vector3(x, baseY + 0.625, z),
      exploded: false,
    });
  };

  const addSiteDecal = (x: number, y: number, z: number, tex: THREE.CanvasTexture) => {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, y, z);
    group.add(decal);
  };

  const addRamp = (
    minX: number,
    maxX: number,
    centerZ: number,
    widthZ: number,
    startX: number,
    endX: number,
    startY: number,
    endY: number,
    material: THREE.Material,
  ) => {
    const dx = Math.abs(endX - startX);
    const dy = endY - startY;
    const len = Math.hypot(dx, dy) + 0.2;
    const angle = Math.atan2(dy, endX - startX);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, widthZ), material);
    mesh.position.set((startX + endX) / 2, (startY + endY) / 2 - 0.08, centerZ);
    mesh.rotation.z = angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    shootableWorldMeshes.push(mesh);
    ramps.push({
      minX,
      maxX,
      minZ: centerZ - widthZ / 2,
      maxZ: centerZ + widthZ / 2,
      startX,
      endX,
      startY,
      endY,
    });
  };

  // =========================================================================
  // MAP 1: SANDSTONE YARD (Desert Fortress)
  // =========================================================================
  if (mapId === 'sandstone') {
    const matFloor = new THREE.MeshStandardMaterial({ map: textures.sandFloor, roughness: 0.92, metalness: 0.02 });
    const matWall = new THREE.MeshStandardMaterial({ map: textures.sandWall, roughness: 0.88, metalness: 0.03 });
    const matTerracotta = new THREE.MeshStandardMaterial({ map: textures.terracotta, roughness: 0.85, metalness: 0.04 });

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      new THREE.MeshStandardMaterial({ color: 0xc9ac7d, roughness: 0.98 }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    group.add(outerGround);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), matFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    shootableWorldMeshes.push(floor);

    addBox(0, 3.6, 37, 76, 7.2, 2, matWall);
    addBox(0, 3.6, -37, 76, 7.2, 2, matWall);
    addBox(37, 3.6, 0, 2, 7.2, 76, matWall);
    addBox(-37, 3.6, 0, 2, 7.2, 76, matWall);

    for (const [dx, dz, dw, dh, dd] of [[-68, -45, 36, 14, 24], [65, -55, 42, 18, 28], [-72, 48, 38, 16, 32], [70, 52, 44, 21, 30]]) {
      const mesa = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), new THREE.MeshStandardMaterial({ color: 0xc29e6d, roughness: 0.95 }));
      mesa.position.set(dx, dh / 2 - 0.2, dz);
      group.add(mesa);
    }

    // Mid arched gates + double steel doors
    addBox(-10.5, 3.2, 2, 9, 6.4, 2.2, matTerracotta);
    addBox(10.5, 3.2, 2, 9, 6.4, 2.2, matTerracotta);
    addBox(0, 5.4, 2, 12, 2.0, 2.2, matTerracotta);
    addBox(-2.8, 1.8, 2.2, 3.2, 3.6, 0.45, matMetalCrate);
    addBox(2.8, 1.8, 1.7, 3.2, 3.6, 0.45, matMetalCrate);

    addBox(-4.6, 0.85, -10.5, 2.2, 1.7, 2.2, matWoodCrate);
    addBox(5.5, 0.9, -9.0, 2.6, 1.8, 2.0, matMetalCrate);
    addBox(0, 0.7, 13.5, 2.8, 1.4, 2.0, matWoodCrate);
    addBox(-14, 1.9, -18.5, 9, 3.8, 2.0, matWall);
    addBox(14, 1.9, -18.5, 9, 3.8, 2.0, matWall);
    addBarrel(-9.2, 0, -18.5);
    addBarrel(9.2, 0, -18.5);

    // Site A
    addBox(24, 0.7, 16, 20, 1.4, 20, matConcrete, true, true);
    addRamp(9.5, 14.0, 16, 5.5, 9.5, 14.0, 0, 1.4, matConcrete);
    addBox(24.5, 2.2, 18.5, 2.4, 1.6, 2.4, matWoodCrate);
    addBox(24.5, 3.7, 18.5, 1.8, 1.4, 1.8, matWoodCrate);
    addBox(27.2, 2.2, 15.5, 2.2, 1.6, 2.2, matMetalCrate);
    addBox(18.5, 2.1, 11.5, 2.2, 1.4, 2.2, matWoodCrate);
    addBarrel(28.5, 1.4, 21.5);
    addBox(21, 3.2, 26.5, 14, 6.4, 2.0, matWall);
    addBox(15, 2.6, 8, 2.2, 5.2, 8.0, matTerracotta);
    addSiteDecal(22, 1.42, 16, textures.siteADecal);

    // Site B
    addBox(-24, 0.55, 16, 20, 1.1, 22, matConcrete, true, true);
    addRamp(-14.0, -9.5, 16, 5.5, -9.5, -14.0, 0, 1.1, matConcrete);
    addBox(-23, 1.9, 15, 2.4, 1.6, 2.4, matWoodCrate);
    addBox(-26.5, 2.0, 19.5, 2.6, 1.8, 2.2, matMetalCrate);
    addBox(-19.5, 1.8, 22.5, 2.0, 1.4, 2.0, matWoodCrate);
    addBox(-15, 2.6, 7.5, 2.2, 5.2, 9.0, matTerracotta);
    addBox(-24, 3.2, 27.5, 16, 6.4, 2.0, matTerracotta);
    addBarrel(-29.5, 1.1, 13);
    addSiteDecal(-22, 1.12, 16, textures.siteBDecal);

    for (const [px, pz] of [[-18, 26], [-26, 26], [28, 6], [28, -6]]) {
      addBox(px, 2.8, pz, 1.2, 5.6, 1.2, matTerracotta);
    }
    addBox(24, 1.8, -8, 2.2, 3.6, 10, matWall);
    addBox(-24, 2.4, -7, 2.2, 4.8, 11, matWall);
    addBox(0, 0.5, 29, 16, 1.0, 8, matConcrete, true, true);
    addBox(-4.5, 1.8, 25.5, 2.0, 1.6, 1.8, matMetalCrate);
    addBox(4.5, 1.8, 25.5, 2.0, 1.6, 1.8, matWoodCrate);

    return {
      id: mapId,
      group,
      colliders,
      ramps,
      shootableWorldMeshes,
      barrels,
      playerSpawn: new THREE.Vector3(0, 0, -26),
      botSpawns: [
        { x: 0, y: 0, z: 16.5, patrolRange: 4.5, axis: 'x', zoneName: 'Мід' },
        { x: 21.5, y: 1.4, z: 14.2, patrolRange: 3.4, axis: 'x', zoneName: 'Плент A' },
        { x: -19.8, y: 1.1, z: 13.0, patrolRange: 3.2, axis: 'z', zoneName: 'Плент B' },
        { x: 0, y: 1.0, z: 28.5, patrolRange: 4.8, axis: 'x', zoneName: 'Балкон CT' },
        { x: 27.5, y: 0, z: -1.0, patrolRange: 3.5, axis: 'z', zoneName: 'Лонг A' },
      ],
      siteZones: {
        A: { label: 'A', x: 22, y: 1.4, z: 16, radius: 5.5 },
        B: { label: 'B', x: -22, y: 1.1, z: 16, radius: 5.5 },
      },
      atmosphere: {
        skyColor: 0xcde0ef,
        fogColor: 0xcde0ef,
        fogDensity: 0.008,
        sunColor: 0xfff1d4,
        sunIntensity: 2.15,
        hemiSky: 0xaad4f5,
        hemiGround: 0xa88659,
      },
      zoneResolver: (x, z) => {
        if (z < -17) return 'База T';
        if (z > 24 && Math.abs(x) < 10) return 'Балкон CT';
        if (x > 13 && z > 5) return 'Плент A';
        if (x < -13 && z > 5) return 'Плент B';
        if (Math.abs(x) <= 13 && z >= -6 && z <= 20) return 'Мід';
        if (x > 13) return 'Лонг A';
        return 'Тунель B';
      },
    };
  }

  // =========================================================================
  // MAP 2: NORDIC REACTOR (Arctic Industrial Complex)
  // =========================================================================
  if (mapId === 'reactor') {
    const matFloor = new THREE.MeshStandardMaterial({ map: textures.reactorFloor, roughness: 0.78, metalness: 0.14 });
    const matWall = new THREE.MeshStandardMaterial({ map: textures.reactorWall, roughness: 0.55, metalness: 0.48 });
    const matBlueContainer = new THREE.MeshStandardMaterial({ map: textures.shippingBlue, roughness: 0.45, metalness: 0.62 });
    const matSilo = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      new THREE.MeshStandardMaterial({ color: 0xdbe5ee, roughness: 0.95 }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    group.add(outerGround);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), matFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    shootableWorldMeshes.push(floor);

    // Perimeter industrial walls
    addBox(0, 4.0, 39, 80, 8.0, 2, matWall);
    addBox(0, 4.0, -39, 80, 8.0, 2, matWall);
    addBox(39, 4.0, 0, 2, 8.0, 80, matWall);
    addBox(-39, 4.0, 0, 2, 8.0, 80, matWall);

    // Distant snowy mountains / industrial towers
    for (const [dx, dz, dw, dh, dd] of [[-70, 50, 40, 26, 30], [72, 48, 45, 30, 32], [-65, -60, 38, 22, 26], [68, -58, 42, 24, 28]]) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), new THREE.MeshStandardMaterial({ color: 0xbac8d6, roughness: 0.9 }));
      ridge.position.set(dx, dh / 2 - 0.2, dz);
      group.add(ridge);
    }

    // Central Mid Cooling Bridge + Twin Silos
    addBox(0, 1.0, 0, 12, 2.0, 12, matConcrete, true, true);
    addRamp(-10.5, -6.0, 0, 5.0, -10.5, -6.0, 0, 2.0, matConcrete);
    addRamp(6.0, 10.5, 0, 5.0, 10.5, 6.0, 0, 2.0, matConcrete);
    // Overhead steel gantry beam
    addBox(0, 6.2, 0, 28, 1.0, 3.0, matTrimDark, false);

    // Twin cylindrical reactor cooling silos on Mid flanks
    for (const [sx, sz] of [[-12, -12], [12, 12]]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 7.5, 20), matSilo);
      silo.position.set(sx, 3.75, sz);
      silo.castShadow = true;
      silo.receiveShadow = true;
      group.add(silo);
      shootableWorldMeshes.push(silo);
      colliders.push({ minX: sx - 2.6, maxX: sx + 2.6, minY: 0, maxY: 7.5, minZ: sz - 2.6, maxZ: sz + 2.6 });
    }

    // Site A (East Turbine Hall): raised steel deck y = 1.6 + twin shipping containers
    addBox(25, 0.8, 18, 22, 1.6, 22, matConcrete, true, true);
    addRamp(9.5, 14.0, 18, 5.6, 9.5, 14.0, 0, 1.6, matConcrete);
    addBox(24, 2.9, 14, 6.2, 2.6, 2.8, matBlueContainer);
    addBox(28, 2.9, 22, 2.8, 2.6, 6.0, matMetalCrate);
    addBox(19, 2.4, 22, 2.2, 1.6, 2.2, matWoodCrate);
    addBarrel(21.5, 1.6, 15.5, 0xd97706);
    addSiteDecal(23, 1.62, 18.5, textures.siteADecal);

    // Site B (West Cargo Dock): elevated y = 1.0 + staggered containers
    addBox(-25, 0.5, 16, 22, 1.0, 24, matConcrete, true, true);
    addRamp(-14.0, -10.0, 16, 5.5, -10.0, -14.0, 0, 1.0, matConcrete);
    addBox(-23, 2.3, 12, 2.8, 2.6, 6.4, matBlueContainer);
    addBox(-29, 2.3, 20, 6.0, 2.6, 2.8, matMetalCrate);
    addBox(-20, 1.8, 21, 2.2, 1.6, 2.2, matWoodCrate);
    addBarrel(-25.5, 1.0, 17, 0x0284c7);
    addSiteDecal(-24, 1.02, 17, textures.siteBDecal);

    // Lane dividers & T-spawn cover
    addBox(0, 1.3, -18, 10, 2.6, 2.2, matWall);
    addBox(-14, 2.2, -2, 2.2, 4.4, 12, matWall);
    addBox(14, 2.2, -2, 2.2, 4.4, 12, matWall);
    addBox(-4.5, 2.8, 1.5, 2.0, 1.6, 2.0, matMetalCrate);
    addBox(4.5, 2.8, -1.5, 2.0, 1.6, 2.0, matWoodCrate);

    // CT Overlook
    addBox(0, 0.6, 30, 18, 1.2, 8, matConcrete, true, true);
    addBox(-3, 2.0, 27, 2.4, 1.6, 2.0, matBlueContainer);
    addBox(4, 2.0, 27, 2.2, 1.6, 2.0, matMetalCrate);

    return {
      id: mapId,
      group,
      colliders,
      ramps,
      shootableWorldMeshes,
      barrels,
      playerSpawn: new THREE.Vector3(0, 0, -28),
      botSpawns: [
        { x: 0, y: 2.0, z: 0, patrolRange: 3.5, axis: 'x', zoneName: 'Місток Мід' },
        { x: 22.5, y: 1.6, z: 19.2, patrolRange: 2.8, axis: 'x', zoneName: 'Турбінний A' },
        { x: -19.5, y: 1.0, z: 17.5, patrolRange: 2.6, axis: 'x', zoneName: 'Док B' },
        { x: 0, y: 1.2, z: 30.5, patrolRange: 5.0, axis: 'x', zoneName: 'База CT' },
        { x: 26, y: 0, z: -12, patrolRange: 4.5, axis: 'z', zoneName: 'Східний цех' },
      ],
      siteZones: {
        A: { label: 'A', x: 23, y: 1.6, z: 18.5, radius: 5.8 },
        B: { label: 'B', x: -24, y: 1.0, z: 17, radius: 5.8 },
      },
      atmosphere: {
        skyColor: 0xb7cad9,
        fogColor: 0xb7cad9,
        fogDensity: 0.0095,
        sunColor: 0xeaf4ff,
        sunIntensity: 1.85,
        hemiSky: 0xc2d8eb,
        hemiGround: 0x5c6773,
      },
      zoneResolver: (x, z) => {
        if (z < -19) return 'База T';
        if (z > 25 && Math.abs(x) < 12) return 'База CT';
        if (x > 13 && z > 6) return 'Турбінний A';
        if (x < -13 && z > 5) return 'Док B';
        if (Math.abs(x) <= 10 && Math.abs(z) <= 8) return 'Місток Мід';
        return x > 0 ? 'Східний цех' : 'Західний коридор';
      },
    };
  }

  // =========================================================================
  // MAP 3: CRIMSON BAZAAR (Golden Dusk Old Town)
  // =========================================================================
  const matFloor = new THREE.MeshStandardMaterial({ map: textures.bazaarFloor, roughness: 0.88, metalness: 0.04 });
  const matWall = new THREE.MeshStandardMaterial({ map: textures.bazaarWall, roughness: 0.86, metalness: 0.04 });
  const matTerracotta = new THREE.MeshStandardMaterial({ map: textures.terracotta, roughness: 0.85, metalness: 0.04 });

  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    new THREE.MeshStandardMaterial({ color: 0x9b6b53, roughness: 0.96 }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  group.add(outerGround);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  shootableWorldMeshes.push(floor);

  addBox(0, 3.8, 37, 76, 7.6, 2, matWall);
  addBox(0, 3.8, -37, 76, 7.6, 2, matWall);
  addBox(37, 3.8, 0, 2, 7.6, 76, matWall);
  addBox(-37, 3.8, 0, 2, 7.6, 76, matWall);

  // Market Square Mid Kiosk / Fountain Cover
  addBox(0, 0.9, 2, 5.2, 1.8, 5.2, matTerracotta);
  addBox(0, 3.2, 2, 5.8, 0.4, 5.8, matWoodCrate, false);
  for (const [px, pz] of [[-2.2, -0.2], [2.2, -0.2], [-2.2, 4.2], [2.2, 4.2]]) {
    addBox(px, 2.3, pz, 0.45, 2.0, 0.45, matTrimDark, false);
  }

  // Narrow Bazaar Alley Walls
  addBox(-11, 2.8, -8, 2.4, 5.6, 14, matWall);
  addBox(11, 2.8, -8, 2.4, 5.6, 14, matWall);
  addBox(-11, 2.8, 12, 2.4, 5.6, 12, matTerracotta);
  addBox(11, 2.8, 12, 2.4, 5.6, 12, matTerracotta);
  addBox(-5, 1.0, -16, 2.2, 2.0, 2.2, matWoodCrate);
  addBox(5, 1.0, -16, 2.2, 2.0, 2.2, matMetalCrate);

  // Site A: Elevated Rooftop Terrace (y = 1.5)
  addBox(24, 0.75, 17, 20, 1.5, 20, matConcrete, true, true);
  addRamp(11.5, 14.5, 17, 5.2, 11.5, 14.5, 0, 1.5, matTerracotta);
  addBox(22, 2.3, 14, 2.4, 1.6, 2.4, matWoodCrate);
  addBox(27, 2.3, 19, 2.6, 1.6, 2.2, matTerracotta);
  addBox(27, 3.8, 19, 1.8, 1.4, 1.8, matWoodCrate);
  addBarrel(19.5, 1.5, 22, 0x991b1b);
  addSiteDecal(23, 1.52, 17, textures.siteADecal);

  // Site B: Vault Courtyard (y = 0.8)
  addBox(-24, 0.4, 17, 20, 0.8, 20, matConcrete, true, true);
  addRamp(-14.5, -11.5, 17, 5.2, -11.5, -14.5, 0, 0.8, matTerracotta);
  addBox(-22, 1.6, 15, 2.4, 1.6, 2.4, matMetalCrate);
  addBox(-26, 1.7, 20, 2.6, 1.8, 2.2, matWoodCrate);
  addBox(-19, 1.5, 23, 2.0, 1.4, 2.0, matTerracotta);
  addBarrel(-28, 0.8, 13, 0xb45309);
  addSiteDecal(-23, 0.82, 17, textures.siteBDecal);

  // North CT Courtyard & Archway
  addBox(0, 3.4, 28, 16, 6.8, 2.2, matWall);
  addBox(0, 0.9, 22, 3.2, 1.8, 2.0, matWoodCrate);
  addBarrel(-6.5, 0, 18, 0x991b1b);
  addBarrel(6.5, 0, 18, 0x991b1b);

  return {
    id: mapId,
    group,
    colliders,
    ramps,
    shootableWorldMeshes,
    barrels,
    playerSpawn: new THREE.Vector3(0, 0, -26),
    botSpawns: [
      { x: 0, y: 0, z: 12.5, patrolRange: 4.5, axis: 'x', zoneName: 'Площа Мід' },
      { x: 24.4, y: 1.5, z: 17.5, patrolRange: 2.8, axis: 'z', zoneName: 'Тераса A' },
      { x: -23, y: 0.8, z: 17.6, patrolRange: 3.4, axis: 'x', zoneName: 'Дворик B' },
      { x: 0, y: 0, z: 18.5, patrolRange: 4.5, axis: 'x', zoneName: 'Ворота CT' },
      { x: 24, y: 0, z: -8, patrolRange: 4.0, axis: 'z', zoneName: 'Східний провулок' },
    ],
    siteZones: {
      A: { label: 'A', x: 23, y: 1.5, z: 17, radius: 5.6 },
      B: { label: 'B', x: -23, y: 0.8, z: 17, radius: 5.6 },
    },
    atmosphere: {
      skyColor: 0xe6b595,
      fogColor: 0xe0aa87,
      fogDensity: 0.0085,
      sunColor: 0xffcf99,
      sunIntensity: 2.05,
      hemiSky: 0xf3b48c,
      hemiGround: 0x6b3e30,
    },
    zoneResolver: (x, z) => {
      if (z < -18) return 'Старт T';
      if (z > 21 && Math.abs(x) < 11) return 'Ворота CT';
      if (x > 12 && z > 6) return 'Тераса A';
      if (x < -12 && z > 6) return 'Дворик B';
      if (Math.abs(x) <= 10 && z >= -2 && z <= 15) return 'Площа Мід';
      return x > 0 ? 'Східний провулок' : 'Західний провулок';
    },
  };
}
