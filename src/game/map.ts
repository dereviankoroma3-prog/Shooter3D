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
      new THREE.PlaneGeometry(5.6, 5.6),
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
  // MAP 1: SANDSTONE YARD (5x Desert Fortress · 172 x 172)
  // =========================================================================
  if (mapId === 'sandstone') {
    const matFloor = new THREE.MeshStandardMaterial({ map: textures.sandFloor, roughness: 0.92, metalness: 0.02 });
    const matWall = new THREE.MeshStandardMaterial({ map: textures.sandWall, roughness: 0.88, metalness: 0.03 });
    const matTerracotta = new THREE.MeshStandardMaterial({ map: textures.terracotta, roughness: 0.85, metalness: 0.04 });

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.MeshStandardMaterial({ color: 0xc9ac7d, roughness: 0.98 }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    group.add(outerGround);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(172, 172), matFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    shootableWorldMeshes.push(floor);

    // Outer perimeter fortress walls
    addBox(0, 4.0, 85, 172, 8.0, 2.4, matWall);
    addBox(0, 4.0, -85, 172, 8.0, 2.4, matWall);
    addBox(85, 4.0, 0, 2.4, 8.0, 172, matWall);
    addBox(-85, 4.0, 0, 2.4, 8.0, 172, matWall);

    for (const [dx, dz, dw, dh, dd] of [
      [-155, -105, 72, 24, 52],
      [150, -120, 82, 30, 58],
      [-160, 110, 76, 26, 62],
      [155, 115, 84, 34, 60],
    ]) {
      const mesa = new THREE.Mesh(
        new THREE.BoxGeometry(dw, dh, dd),
        new THREE.MeshStandardMaterial({ color: 0xc29e6d, roughness: 0.95 }),
      );
      mesa.position.set(dx, dh / 2 - 0.2, dz);
      group.add(mesa);
    }

    // Mid arched gates + double steel doors
    addBox(-24, 3.4, 4, 24, 6.8, 2.6, matTerracotta);
    addBox(24, 3.4, 4, 24, 6.8, 2.6, matTerracotta);
    addBox(0, 5.8, 4, 24, 2.0, 2.6, matTerracotta);
    addBox(-5.2, 1.9, 4.6, 4.8, 3.8, 0.55, matMetalCrate);
    addBox(5.2, 1.9, 3.4, 4.8, 3.8, 0.55, matMetalCrate);

    // Mid & T-spawn cover crates and barricades
    addBox(-11, 0.9, -22, 2.6, 1.8, 2.6, matWoodCrate);
    addBox(12, 0.95, -20, 2.8, 1.9, 2.4, matMetalCrate);
    addBox(0, 0.75, -10, 2.8, 1.5, 2.2, matWoodCrate);
    addBox(0, 0.75, 28, 3.2, 1.5, 2.4, matWoodCrate);
    addBox(-11, 0.9, 20, 2.4, 1.8, 2.2, matMetalCrate);
    addBox(11, 0.9, 22, 2.4, 1.8, 2.2, matWoodCrate);
    addBox(0, 0.85, -38, 2.8, 1.7, 2.4, matWoodCrate);
    addBox(-30, 2.0, -44, 18, 4.0, 2.4, matWall);
    addBox(30, 2.0, -44, 18, 4.0, 2.4, matWall);
    addBarrel(-19, 0, -44);
    addBarrel(19, 0, -44);
    addBarrel(5, 0, 16);

    // Site A (44 x 42 elevated fortress deck, y = 1.4)
    addBox(56, 0.7, 37, 44, 1.4, 42, matConcrete, true, true);
    addRamp(26, 34, 37, 8.5, 26, 34, 0, 1.4, matConcrete);
    addBox(54, 2.2, 41, 2.6, 1.6, 2.6, matWoodCrate);
    addBox(54, 3.7, 41, 1.9, 1.4, 1.9, matWoodCrate);
    addBox(62, 2.2, 34, 2.4, 1.6, 2.4, matMetalCrate);
    addBox(44, 2.1, 28, 2.4, 1.4, 2.4, matWoodCrate);
    addBox(65, 2.25, 47, 2.6, 1.7, 2.4, matMetalCrate);
    addBox(46, 2.1, 48, 2.4, 1.4, 2.2, matWoodCrate);
    addBarrel(66, 1.4, 42);
    addBarrel(43, 1.4, 33);
    addBox(52, 3.2, 59, 32, 6.4, 2.4, matWall);
    addBox(35.5, 2.7, 21, 2.6, 5.4, 14, matTerracotta);
    addSiteDecal(52, 1.42, 37, textures.siteADecal);

    // Site B (44 x 46 elevated courtyard deck, y = 1.1)
    addBox(-56, 0.55, 37, 44, 1.1, 46, matConcrete, true, true);
    addRamp(-34, -26, 37, 8.5, -26, -34, 0, 1.1, matConcrete);
    addBox(-53, 1.9, 34, 2.6, 1.6, 2.6, matWoodCrate);
    addBox(-62, 2.0, 44, 2.8, 1.8, 2.4, matMetalCrate);
    addBox(-45, 1.85, 50, 2.4, 1.5, 2.4, matWoodCrate);
    addBox(-64, 1.95, 26, 2.4, 1.7, 2.2, matMetalCrate);
    addBox(-46, 1.8, 26, 2.2, 1.4, 2.2, matWoodCrate);
    addBox(-35.5, 2.7, 20, 2.6, 5.4, 16, matTerracotta);
    addBox(-56, 3.2, 61, 34, 6.4, 2.4, matTerracotta);
    addBarrel(-67, 1.1, 32);
    addBarrel(-49, 1.1, 43);
    addSiteDecal(-52, 1.12, 37, textures.siteBDecal);

    // Colonade pillars & Long A / Tunnel B lane dividers
    for (const [px, pz] of [
      [-44, 58],
      [-64, 58],
      [64, 12],
      [64, -12],
      [64, -36],
      [-64, -12],
      [-64, -36],
    ]) {
      addBox(px, 2.8, pz, 1.8, 5.6, 1.8, matTerracotta);
    }
    addBox(56, 2.0, -18, 2.6, 4.0, 24, matWall);
    addBox(-56, 2.4, -16, 2.6, 4.8, 26, matWall);
    addBox(44, 0.9, -6, 2.6, 1.8, 2.4, matWoodCrate);
    addBox(66, 0.9, -24, 2.6, 1.8, 2.4, matMetalCrate);
    addBox(-44, 0.9, -8, 2.6, 1.8, 2.4, matWoodCrate);
    addBox(-66, 0.9, -26, 2.6, 1.8, 2.4, matMetalCrate);
    addBarrel(52, 0, -4);
    addBarrel(-50, 0, -4);

    // CT Balcony with flanking ramps
    addBox(0, 0.5, 66, 38, 1.0, 16, matConcrete, true, true);
    addRamp(-26, -19, 66, 7.0, -26, -19, 0, 1.0, matConcrete);
    addRamp(19, 26, 66, 7.0, 26, 19, 0, 1.0, matConcrete);
    addBox(-10, 1.8, 59, 2.4, 1.6, 2.0, matMetalCrate);
    addBox(10, 1.8, 59, 2.4, 1.6, 2.0, matWoodCrate);
    addBox(0, 1.75, 61, 2.6, 1.5, 2.0, matWoodCrate);

    return {
      id: mapId,
      group,
      colliders,
      ramps,
      shootableWorldMeshes,
      barrels,
      playerSpawn: new THREE.Vector3(0, 0, -64),
      botSpawns: [
        { x: 0, y: 0, z: 36, patrolRange: 9.0, axis: 'x', zoneName: 'Мід' },
        { x: 52, y: 1.4, z: 31, patrolRange: 6.5, axis: 'x', zoneName: 'Плент A' },
        { x: -49, y: 1.1, z: 35, patrolRange: 6.0, axis: 'z', zoneName: 'Плент B' },
        { x: 0, y: 1.0, z: 66, patrolRange: 11.0, axis: 'x', zoneName: 'Балкон CT' },
        { x: 64, y: 0, z: -4, patrolRange: 6.0, axis: 'z', zoneName: 'Лонг A' },
      ],
      siteZones: {
        A: { label: 'A', x: 52, y: 1.4, z: 37, radius: 9.5 },
        B: { label: 'B', x: -52, y: 1.1, z: 37, radius: 9.5 },
      },
      atmosphere: {
        skyColor: 0xcde0ef,
        fogColor: 0xcde0ef,
        fogDensity: 0.0038,
        sunColor: 0xfff1d4,
        sunIntensity: 2.15,
        hemiSky: 0xaad4f5,
        hemiGround: 0xa88659,
      },
      zoneResolver: (x, z) => {
        if (z < -40) return 'База T';
        if (z > 54 && Math.abs(x) < 24) return 'Балкон CT';
        if (x > 30 && z > 12) return 'Плент A';
        if (x < -30 && z > 12) return 'Плент B';
        if (Math.abs(x) <= 30 && z >= -14 && z <= 48) return 'Мід';
        if (x > 30) return 'Лонг A';
        return 'Тунель B';
      },
    };
  }

  // =========================================================================
  // MAP 2: NORDIC REACTOR (5x Arctic Complex · 180 x 180)
  // =========================================================================
  if (mapId === 'reactor') {
    const matFloor = new THREE.MeshStandardMaterial({ map: textures.reactorFloor, roughness: 0.78, metalness: 0.14 });
    const matWall = new THREE.MeshStandardMaterial({ map: textures.reactorWall, roughness: 0.55, metalness: 0.48 });
    const matBlueContainer = new THREE.MeshStandardMaterial({ map: textures.shippingBlue, roughness: 0.45, metalness: 0.62 });
    const matSilo = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.MeshStandardMaterial({ color: 0xdbe5ee, roughness: 0.95 }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    group.add(outerGround);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), matFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    shootableWorldMeshes.push(floor);

    // Perimeter industrial walls
    addBox(0, 4.5, 89, 180, 9.0, 2.4, matWall);
    addBox(0, 4.5, -89, 180, 9.0, 2.4, matWall);
    addBox(89, 4.5, 0, 2.4, 9.0, 180, matWall);
    addBox(-89, 4.5, 0, 2.4, 9.0, 180, matWall);

    // Distant snowy mountains / industrial towers
    for (const [dx, dz, dw, dh, dd] of [
      [-155, 110, 82, 46, 62],
      [160, 108, 92, 52, 66],
      [-145, -130, 78, 40, 56],
      [152, -126, 86, 44, 60],
    ]) {
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(dw, dh, dd),
        new THREE.MeshStandardMaterial({ color: 0xbac8d6, roughness: 0.9 }),
      );
      ridge.position.set(dx, dh / 2 - 0.2, dz);
      group.add(ridge);
    }

    // Central Mid Cooling Bridge (26 x 26 at y = 2.0) + Twin Ramps
    addBox(0, 1.0, 0, 26, 2.0, 26, matConcrete, true, true);
    addRamp(-21, -13, 0, 8.5, -21, -13, 0, 2.0, matConcrete);
    addRamp(13, 21, 0, 8.5, 21, 13, 0, 2.0, matConcrete);
    addBox(0, 7.2, 0, 64, 1.2, 4.5, matTrimDark, false);

    // Bridge tactical cover crates
    addBox(-9, 2.8, 4, 2.4, 1.6, 2.4, matMetalCrate);
    addBox(9, 2.8, -4, 2.4, 1.6, 2.4, matWoodCrate);
    addBox(-5, 2.75, -8, 2.2, 1.5, 2.2, matWoodCrate);
    addBox(5, 2.75, 8, 2.2, 1.5, 2.2, matMetalCrate);

    // 4 Cylindrical Reactor Cooling Silos on Mid flanks
    for (const [sx, sz] of [
      [-28, -28],
      [28, 28],
      [-28, 28],
      [28, -28],
    ]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.2, 9.5, 22), matSilo);
      silo.position.set(sx, 4.75, sz);
      silo.castShadow = true;
      silo.receiveShadow = true;
      group.add(silo);
      shootableWorldMeshes.push(silo);
      colliders.push({ minX: sx - 4.0, maxX: sx + 4.0, minY: 0, maxY: 9.5, minZ: sz - 4.0, maxZ: sz + 4.0 });
    }

    // Site A (East Turbine Hall): raised steel deck 46 x 48 at y = 1.6
    addBox(57, 0.8, 40, 46, 1.6, 48, matConcrete, true, true);
    addRamp(24, 34, 40, 8.5, 24, 34, 0, 1.6, matConcrete);
    addBox(54, 2.9, 32, 8.2, 2.6, 3.2, matBlueContainer);
    addBox(64, 2.9, 48, 3.2, 2.6, 7.6, matMetalCrate);
    addBox(42, 2.4, 50, 2.6, 1.6, 2.6, matWoodCrate);
    addBox(44, 2.4, 28, 2.6, 1.6, 2.6, matMetalCrate);
    addBox(68, 2.4, 26, 2.8, 1.6, 2.4, matWoodCrate);
    addBarrel(48, 1.6, 36, 0xd97706);
    addBarrel(60, 1.6, 54, 0xd97706);
    addSiteDecal(52, 1.62, 42, textures.siteADecal);

    // Site B (West Cargo Dock): elevated 46 x 50 at y = 1.0
    addBox(-57, 0.5, 39, 46, 1.0, 50, matConcrete, true, true);
    addRamp(-34, -24, 38, 8.5, -24, -34, 0, 1.0, matConcrete);
    addBox(-53, 2.3, 28, 3.2, 2.6, 8.2, matBlueContainer);
    addBox(-66, 2.3, 46, 7.8, 2.6, 3.2, matMetalCrate);
    addBox(-44, 1.8, 48, 2.6, 1.6, 2.6, matWoodCrate);
    addBox(-64, 1.8, 26, 2.6, 1.6, 2.4, matWoodCrate);
    addBarrel(-58, 1.0, 39, 0x0284c7);
    addBarrel(-45, 1.0, 22, 0x0284c7);
    addSiteDecal(-54, 1.02, 39, textures.siteBDecal);

    // Lane dividers & T-spawn cover
    addBox(0, 1.4, -44, 22, 2.8, 2.6, matWall);
    addBox(-34, 2.4, -4, 2.6, 4.8, 26, matWall);
    addBox(34, 2.4, -4, 2.6, 4.8, 26, matWall);
    addBox(-16, 0.9, -28, 2.6, 1.8, 2.4, matBlueContainer);
    addBox(16, 0.9, -28, 2.6, 1.8, 2.4, matMetalCrate);
    addBox(58, 1.2, -46, 8.0, 2.4, 3.0, matBlueContainer);
    addBox(-58, 1.2, -46, 8.0, 2.4, 3.0, matMetalCrate);
    addBarrel(48, 0, -24, 0xd97706);
    addBarrel(-48, 0, -24, 0x0284c7);

    // CT Overlook with side ramps
    addBox(0, 0.6, 68, 40, 1.2, 16, matConcrete, true, true);
    addRamp(-27, -20, 68, 7.0, -27, -20, 0, 1.2, matConcrete);
    addRamp(20, 27, 68, 7.0, 27, 20, 0, 1.2, matConcrete);
    addBox(-9, 2.0, 62, 2.8, 1.6, 2.2, matBlueContainer);
    addBox(9, 2.0, 62, 2.6, 1.6, 2.2, matMetalCrate);

    return {
      id: mapId,
      group,
      colliders,
      ramps,
      shootableWorldMeshes,
      barrels,
      playerSpawn: new THREE.Vector3(0, 0, -68),
      botSpawns: [
        { x: 0, y: 2.0, z: 0, patrolRange: 6.5, axis: 'x', zoneName: 'Місток Мід' },
        { x: 52, y: 1.6, z: 42, patrolRange: 6.5, axis: 'x', zoneName: 'Турбінний A' },
        { x: -45, y: 1.0, z: 39, patrolRange: 5.5, axis: 'x', zoneName: 'Док B' },
        { x: 0, y: 1.2, z: 68, patrolRange: 12.0, axis: 'x', zoneName: 'База CT' },
        { x: 58, y: 0, z: -26, patrolRange: 10.0, axis: 'z', zoneName: 'Східний цех' },
      ],
      siteZones: {
        A: { label: 'A', x: 52, y: 1.6, z: 42, radius: 10.0 },
        B: { label: 'B', x: -54, y: 1.0, z: 39, radius: 10.0 },
      },
      atmosphere: {
        skyColor: 0xb7cad9,
        fogColor: 0xb7cad9,
        fogDensity: 0.0044,
        sunColor: 0xeaf4ff,
        sunIntensity: 1.85,
        hemiSky: 0xc2d8eb,
        hemiGround: 0x5c6773,
      },
      zoneResolver: (x, z) => {
        if (z < -44) return 'База T';
        if (z > 56 && Math.abs(x) < 26) return 'База CT';
        if (x > 30 && z > 12) return 'Турбінний A';
        if (x < -30 && z > 12) return 'Док B';
        if (Math.abs(x) <= 18 && Math.abs(z) <= 18) return 'Місток Мід';
        return x > 0 ? 'Східний цех' : 'Західний коридор';
      },
    };
  }

  // =========================================================================
  // MAP 3: CRIMSON BAZAAR (5x Dusk Old Town · 172 x 172)
  // =========================================================================
  const matFloor = new THREE.MeshStandardMaterial({ map: textures.bazaarFloor, roughness: 0.88, metalness: 0.04 });
  const matWall = new THREE.MeshStandardMaterial({ map: textures.bazaarWall, roughness: 0.86, metalness: 0.04 });
  const matTerracotta = new THREE.MeshStandardMaterial({ map: textures.terracotta, roughness: 0.85, metalness: 0.04 });

  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 760),
    new THREE.MeshStandardMaterial({ color: 0x9b6b53, roughness: 0.96 }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  group.add(outerGround);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(172, 172), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  shootableWorldMeshes.push(floor);

  addBox(0, 4.0, 85, 172, 8.0, 2.4, matWall);
  addBox(0, 4.0, -85, 172, 8.0, 2.4, matWall);
  addBox(85, 4.0, 0, 2.4, 8.0, 172, matWall);
  addBox(-85, 4.0, 0, 2.4, 8.0, 172, matWall);

  // Market Square Mid Kiosk / Fountain Cover
  addBox(0, 0.95, 4, 10, 1.9, 10, matTerracotta);
  addBox(0, 3.6, 4, 11.4, 0.45, 11.4, matWoodCrate, false);
  for (const [px, pz] of [
    [-4.4, -0.4],
    [4.4, -0.4],
    [-4.4, 8.4],
    [4.4, 8.4],
  ]) {
    addBox(px, 2.6, pz, 0.65, 2.4, 0.65, matTrimDark, false);
  }

  // Bazaar Alley Walls & Market Stalls
  addBox(-25, 2.8, -18, 2.8, 5.6, 30, matWall);
  addBox(25, 2.8, -18, 2.8, 5.6, 30, matWall);
  addBox(-25, 2.8, 28, 2.8, 5.6, 26, matTerracotta);
  addBox(25, 2.8, 28, 2.8, 5.6, 26, matTerracotta);
  addBox(-11, 1.0, -36, 2.6, 2.0, 2.6, matWoodCrate);
  addBox(11, 1.0, -36, 2.6, 2.0, 2.6, matMetalCrate);
  addBox(0, 0.9, -20, 2.8, 1.8, 2.4, matWoodCrate);
  addBox(-12, 0.9, 18, 2.4, 1.8, 2.4, matTerracotta);
  addBox(12, 0.9, 18, 2.4, 1.8, 2.4, matWoodCrate);
  addBox(52, 1.0, -24, 3.2, 2.0, 6.0, matTerracotta);
  addBox(-52, 1.0, -24, 3.2, 2.0, 6.0, matTerracotta);
  addBarrel(42, 0, -18, 0x991b1b);
  addBarrel(-42, 0, -18, 0xb45309);

  // Site A: Elevated Rooftop Terrace (44 x 44 at y = 1.5)
  addBox(56, 0.75, 40, 44, 1.5, 44, matConcrete, true, true);
  addRamp(26, 34, 40, 8.0, 26, 34, 0, 1.5, matTerracotta);
  addBox(50, 2.3, 32, 2.6, 1.6, 2.6, matWoodCrate);
  addBox(62, 2.3, 44, 2.8, 1.6, 2.4, matTerracotta);
  addBox(62, 3.8, 44, 1.9, 1.4, 1.9, matWoodCrate);
  addBox(44, 2.2, 48, 2.4, 1.4, 2.4, matMetalCrate);
  addBox(66, 2.25, 28, 2.6, 1.5, 2.4, matWoodCrate);
  addBarrel(44, 1.5, 54, 0x991b1b);
  addBarrel(58, 1.5, 26, 0x991b1b);
  addSiteDecal(52, 1.52, 40, textures.siteADecal);

  // Site B: Vault Courtyard (44 x 44 at y = 0.8)
  addBox(-56, 0.4, 40, 44, 0.8, 44, matConcrete, true, true);
  addRamp(-34, -26, 40, 8.0, -26, -34, 0, 0.8, matTerracotta);
  addBox(-50, 1.6, 34, 2.6, 1.6, 2.6, matMetalCrate);
  addBox(-62, 1.7, 46, 2.8, 1.8, 2.4, matWoodCrate);
  addBox(-44, 1.5, 52, 2.4, 1.4, 2.4, matTerracotta);
  addBox(-66, 1.6, 28, 2.6, 1.6, 2.2, matWoodCrate);
  addBarrel(-64, 0.8, 32, 0xb45309);
  addBarrel(-46, 0.8, 24, 0xb45309);
  addSiteDecal(-52, 0.82, 40, textures.siteBDecal);

  // North CT Courtyard & Archway
  addBox(0, 3.4, 66, 36, 6.8, 2.6, matWall);
  addBox(0, 0.9, 50, 4.0, 1.8, 2.4, matWoodCrate);
  addBox(-12, 0.9, 44, 2.6, 1.8, 2.2, matTerracotta);
  addBox(12, 0.9, 44, 2.6, 1.8, 2.2, matWoodCrate);
  addBarrel(-16, 0, 42, 0x991b1b);
  addBarrel(16, 0, 42, 0x991b1b);

  return {
    id: mapId,
    group,
    colliders,
    ramps,
    shootableWorldMeshes,
    barrels,
    playerSpawn: new THREE.Vector3(0, 0, -64),
    botSpawns: [
      { x: 0, y: 0, z: 28, patrolRange: 9.5, axis: 'x', zoneName: 'Площа Мід' },
      { x: 56, y: 1.5, z: 40, patrolRange: 6.5, axis: 'z', zoneName: 'Тераса A' },
      { x: -52, y: 0.8, z: 40, patrolRange: 7.0, axis: 'x', zoneName: 'Дворик B' },
      { x: 0, y: 0, z: 42, patrolRange: 9.5, axis: 'x', zoneName: 'Ворота CT' },
      { x: 56, y: 0, z: -18, patrolRange: 9.0, axis: 'z', zoneName: 'Східний провулок' },
    ],
    siteZones: {
      A: { label: 'A', x: 52, y: 1.5, z: 40, radius: 9.5 },
      B: { label: 'B', x: -52, y: 0.8, z: 40, radius: 9.5 },
    },
    atmosphere: {
      skyColor: 0xe6b595,
      fogColor: 0xe0aa87,
      fogDensity: 0.0040,
      sunColor: 0xffcf99,
      sunIntensity: 2.05,
      hemiSky: 0xf3b48c,
      hemiGround: 0x6b3e30,
    },
    zoneResolver: (x, z) => {
      if (z < -42) return 'Старт T';
      if (z > 48 && Math.abs(x) < 24) return 'Ворота CT';
      if (x > 28 && z > 14) return 'Тераса A';
      if (x < -28 && z > 14) return 'Дворик B';
      if (Math.abs(x) <= 24 && z >= -6 && z <= 34) return 'Площа Мід';
      return x > 0 ? 'Східний провулок' : 'Західний провулок';
    },
  };
}
