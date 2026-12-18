import * as THREE from 'three';
import { PrimaryWeaponId, SecondaryWeaponId } from './weaponCatalog';

export interface ExtraWeaponModelPack {
  primaryModels: Record<Exclude<PrimaryWeaponId, 'aw9'>, THREE.Group>;
  secondaryModels: Record<Exclude<SecondaryWeaponId, 'p226'>, THREE.Group>;
  primaryFlashes: Record<Exclude<PrimaryWeaponId, 'aw9'>, THREE.Mesh>;
  secondaryFlashes: Record<Exclude<SecondaryWeaponId, 'p226'>, THREE.Mesh>;
}

export function createExtraWeaponModels(
  primaryMat: THREE.MeshStandardMaterial,
  secondaryMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  pistolPrimary: THREE.MeshStandardMaterial,
  pistolSecondary: THREE.MeshStandardMaterial,
  pistolAccent: THREE.MeshStandardMaterial,
  flashMat: THREE.MeshBasicMaterial,
): ExtraWeaponModelPack {
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.35, metalness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.72, metalness: 0.08 });
  const silencerMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.48, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.18, metalness: 0.92 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3b4d34, roughness: 0.65, metalness: 0.25 });

  // =========================================================
  // AK-47 (iconic wood stock + curved magazine)
  // =========================================================
  const ak47 = new THREE.Group();
  ak47.visible = false;

  const akReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.36), primaryMat);
  akReceiver.position.set(0, 0.015, 0.0);
  ak47.add(akReceiver);

  const akDustCover = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.032, 0.28), secondaryMat);
  akDustCover.position.set(0, 0.072, 0.02);
  ak47.add(akDustCover);

  const akStock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.092, 0.28), woodMat);
  akStock.position.set(0, -0.018, 0.3);
  akStock.rotation.x = 0.08;
  ak47.add(akStock);

  const akHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.072, 0.24), woodMat);
  akHandguard.position.set(0, 0.018, -0.28);
  ak47.add(akHandguard);

  const akBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.42, 10), darkMetal);
  akBarrel.rotation.x = Math.PI / 2;
  akBarrel.position.set(0, 0.042, -0.46);
  ak47.add(akBarrel);

  const akGasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8), secondaryMat);
  akGasTube.rotation.x = Math.PI / 2;
  akGasTube.position.set(0, 0.072, -0.32);
  ak47.add(akGasTube);

  const akFrontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.018), accentMat);
  akFrontSight.position.set(0, 0.068, -0.62);
  ak47.add(akFrontSight);

  const akGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.055), woodMat);
  akGrip.position.set(0, -0.07, 0.11);
  akGrip.rotation.x = -0.26;
  ak47.add(akGrip);

  const akMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.19, 0.075), darkMetal);
  akMag.position.set(0, -0.105, -0.1);
  akMag.rotation.x = 0.28;
  ak47.add(akMag);

  const akFlash = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.16, 8), flashMat);
  akFlash.rotation.x = -Math.PI / 2;
  akFlash.position.set(0, 0.042, -0.74);
  akFlash.visible = false;
  ak47.add(akFlash);

  // =========================================================
  // M4A1-S (tactical carbine with long suppressor)
  // =========================================================
  const m4a1s = new THREE.Group();
  m4a1s.visible = false;

  const m4Upper = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.088, 0.34), primaryMat);
  m4Upper.position.set(0, 0.02, 0.0);
  m4a1s.add(m4Upper);

  const m4Rail = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.062, 0.3), secondaryMat);
  m4Rail.position.set(0, 0.025, -0.3);
  m4a1s.add(m4Rail);

  const m4Stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.25), darkMetal);
  m4Stock.position.set(0, 0.01, 0.28);
  m4a1s.add(m4Stock);

  const m4CarryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.16), accentMat);
  m4CarryHandle.position.set(0, 0.084, 0.02);
  m4a1s.add(m4CarryHandle);

  const m4Barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.24, 10), darkMetal);
  m4Barrel.rotation.x = Math.PI / 2;
  m4Barrel.position.set(0, 0.032, -0.45);
  m4a1s.add(m4Barrel);

  const m4Silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.26, 12), silencerMat);
  m4Silencer.rotation.x = Math.PI / 2;
  m4Silencer.position.set(0, 0.032, -0.66);
  m4a1s.add(m4Silencer);

  const m4Grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.105, 0.052), darkMetal);
  m4Grip.position.set(0, -0.065, 0.1);
  m4Grip.rotation.x = -0.25;
  m4a1s.add(m4Grip);

  const m4Mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.06), secondaryMat);
  m4Mag.position.set(0, -0.09, -0.08);
  m4Mag.rotation.x = 0.08;
  m4a1s.add(m4Mag);

  const m4Flash = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 6), flashMat);
  m4Flash.rotation.x = -Math.PI / 2;
  m4Flash.position.set(0, 0.032, -0.82);
  m4Flash.visible = false;
  m4a1s.add(m4Flash);

  // =========================================================
  // MP9 (compact high-ROF SMG)
  // =========================================================
  const mp9 = new THREE.Group();
  mp9.visible = false;

  const mpBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.092, 0.28), primaryMat);
  mpBody.position.set(0, 0.02, -0.04);
  mp9.add(mpBody);

  const mpTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.24), accentMat);
  mpTopRail.position.set(0, 0.074, -0.04);
  mp9.add(mpTopRail);

  const mpBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10), darkMetal);
  mpBarrel.rotation.x = Math.PI / 2;
  mpBarrel.position.set(0, 0.025, -0.23);
  mp9.add(mpBarrel);

  const mpMag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.044), secondaryMat);
  mpMag.position.set(0, -0.1, 0.05);
  mp9.add(mpMag);

  const mpForegrip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.085, 0.04), darkMetal);
  mpForegrip.position.set(0, -0.05, -0.13);
  mp9.add(mpForegrip);

  const mpStock = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.028, 0.2), secondaryMat);
  mpStock.position.set(0, 0.025, 0.18);
  mp9.add(mpStock);

  const mpFlash = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 7), flashMat);
  mpFlash.rotation.x = -Math.PI / 2;
  mpFlash.position.set(0, 0.025, -0.34);
  mpFlash.visible = false;
  mp9.add(mpFlash);

  // =========================================================
  // XM1014 (heavy semi-auto tactical shotgun)
  // =========================================================
  const xm1014 = new THREE.Group();
  xm1014.visible = false;

  const xmReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.095, 0.34), primaryMat);
  xmReceiver.position.set(0, 0.02, 0.0);
  xm1014.add(xmReceiver);

  const xmStock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.1, 0.28), darkMetal);
  xmStock.position.set(0, -0.022, 0.29);
  xmStock.rotation.x = 0.09;
  xm1014.add(xmStock);

  const xmBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.56, 12), darkMetal);
  xmBarrel.rotation.x = Math.PI / 2;
  xmBarrel.position.set(0, 0.045, -0.44);
  xm1014.add(xmBarrel);

  const xmTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 12), secondaryMat);
  xmTube.rotation.x = Math.PI / 2;
  xmTube.position.set(0, 0.002, -0.39);
  xm1014.add(xmTube);

  const xmPump = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.068, 0.22), accentMat);
  xmPump.position.set(0, -0.004, -0.3);
  xm1014.add(xmPump);

  const xmGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.058), darkMetal);
  xmGrip.position.set(0, -0.068, 0.11);
  xmGrip.rotation.x = -0.28;
  xm1014.add(xmGrip);

  const xmFlash = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.2, 9), flashMat);
  xmFlash.rotation.x = -Math.PI / 2;
  xmFlash.position.set(0, 0.045, -0.78);
  xmFlash.visible = false;
  xm1014.add(xmFlash);

  // =========================================================
  // M249 (bulky belt-fed LMG with box magazine)
  // =========================================================
  const m249 = new THREE.Group();
  m249.visible = false;

  const lmgBody = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.118, 0.44), primaryMat);
  lmgBody.position.set(0, 0.018, -0.02);
  m249.add(lmgBody);

  const lmgTop = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.036, 0.26), secondaryMat);
  lmgTop.position.set(0, 0.092, 0.02);
  m249.add(lmgTop);

  const lmgStock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.105, 0.27), darkMetal);
  lmgStock.position.set(0, 0.002, 0.31);
  m249.add(lmgStock);

  const lmgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.48, 12), darkMetal);
  lmgBarrel.rotation.x = Math.PI / 2;
  lmgBarrel.position.set(0, 0.048, -0.46);
  m249.add(lmgBarrel);

  const lmgBoxMag = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.15, 0.14), oliveMat);
  lmgBoxMag.position.set(-0.018, -0.105, -0.09);
  m249.add(lmgBoxMag);

  const lmgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.075, 0.24), accentMat);
  lmgShroud.position.set(0, 0.024, -0.34);
  m249.add(lmgShroud);

  const lmgFlash = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 8), flashMat);
  lmgFlash.rotation.x = -Math.PI / 2;
  lmgFlash.position.set(0, 0.048, -0.76);
  lmgFlash.visible = false;
  m249.add(lmgFlash);

  // =========================================================
  // Desert Eagle (chunky chrome heavy pistol)
  // =========================================================
  const deagle = new THREE.Group();
  deagle.visible = false;

  const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.27), pistolSecondary);
  dFrame.position.set(0, 0.006, -0.03);
  deagle.add(dFrame);

  const dSlide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.056, 0.3), chromeMat);
  dSlide.position.set(0, 0.048, -0.035);
  deagle.add(dSlide);

  const dRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.22), pistolPrimary);
  dRail.position.set(0, 0.08, -0.045);
  deagle.add(dRail);

  const dBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.18, 10), pistolAccent);
  dBarrel.rotation.x = Math.PI / 2;
  dBarrel.position.set(0, 0.048, -0.14);
  deagle.add(dBarrel);

  const dGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.125, 0.07), darkMetal);
  dGrip.position.set(0, -0.064, 0.072);
  dGrip.rotation.x = -0.22;
  deagle.add(dGrip);

  const dFlash = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.16, 8), flashMat);
  dFlash.rotation.x = -Math.PI / 2;
  dFlash.position.set(0, 0.048, -0.29);
  dFlash.visible = false;
  deagle.add(dFlash);

  return {
    primaryModels: { ak47, m4a1s, mp9, xm1014, m249 },
    secondaryModels: { deagle },
    primaryFlashes: { ak47: akFlash, m4a1s: m4Flash, mp9: mpFlash, xm1014: xmFlash, m249: lmgFlash },
    secondaryFlashes: { deagle: dFlash },
  };
}
