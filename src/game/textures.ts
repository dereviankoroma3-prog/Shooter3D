import * as THREE from 'three';

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface MapTexturePack {
  sandFloor: THREE.CanvasTexture;
  sandWall: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  metalCrate: THREE.CanvasTexture;
  terracotta: THREE.CanvasTexture;
  reactorFloor: THREE.CanvasTexture;
  reactorWall: THREE.CanvasTexture;
  shippingBlue: THREE.CanvasTexture;
  bazaarFloor: THREE.CanvasTexture;
  bazaarWall: THREE.CanvasTexture;
  siteADecal: THREE.CanvasTexture;
  siteBDecal: THREE.CanvasTexture;
}

export function createMapTextures(maxAnisotropy: number): MapTexturePack {
  // 1. Sandstone courtyard floor
  const [fCanvas, fCtx] = createCanvas(512);
  fCtx.fillStyle = '#d5bc92';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    fCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,244,220,0.16)' : 'rgba(130,98,58,0.14)';
    fCtx.fillRect(Math.random() * 512, Math.random() * 512, 2.5, 2.5);
  }
  fCtx.strokeStyle = 'rgba(135, 102, 65, 0.28)';
  fCtx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    fCtx.beginPath();
    fCtx.moveTo(p, 0);
    fCtx.lineTo(p, 512);
    fCtx.moveTo(0, p);
    fCtx.lineTo(512, p);
    fCtx.stroke();
  }
  const sandFloor = finalizeTexture(fCanvas, maxAnisotropy, 40, 40);

  // 2. Sandstone wall
  const [wCanvas, wCtx] = createCanvas(512);
  wCtx.fillStyle = '#c9ad82';
  wCtx.fillRect(0, 0, 512, 512);
  const wGrad = wCtx.createLinearGradient(0, 0, 0, 512);
  wGrad.addColorStop(0, 'rgba(255,245,225,0.12)');
  wGrad.addColorStop(0.75, 'rgba(0,0,0,0)');
  wGrad.addColorStop(1, 'rgba(92,70,44,0.22)');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,235,0.12)' : 'rgba(110,82,50,0.12)';
    wCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  wCtx.fillStyle = 'rgba(148, 118, 82, 0.35)';
  wCtx.fillRect(0, 46, 512, 8);
  wCtx.fillRect(0, 448, 512, 14);
  const sandWall = finalizeTexture(wCanvas, maxAnisotropy, 4, 1);

  // 3. Industrial concrete
  const [cCanvas, cCtx] = createCanvas(512);
  cCtx.fillStyle = '#8b8e91';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    cCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,32,36,0.12)';
    cCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(48,50,54,0.35)';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(4, 4, 504, 504);
  const concrete = finalizeTexture(cCanvas, maxAnisotropy, 8, 8);

  // 4. Military wooden crate
  const [wcCanvas, wcCtx] = createCanvas(256);
  wcCtx.fillStyle = '#9c6e3f';
  wcCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wcCtx.fillStyle = y % 64 === 0 ? 'rgba(60,36,16,0.15)' : 'rgba(255,215,165,0.08)';
    wcCtx.fillRect(0, y, 256, 30);
    wcCtx.fillStyle = 'rgba(45,25,10,0.45)';
    wcCtx.fillRect(0, y + 30, 256, 2);
  }
  wcCtx.strokeStyle = '#6c4723';
  wcCtx.lineWidth = 22;
  wcCtx.strokeRect(11, 11, 234, 234);
  wcCtx.beginPath();
  wcCtx.moveTo(16, 16);
  wcCtx.lineTo(240, 240);
  wcCtx.stroke();
  const woodCrate = finalizeTexture(wcCanvas, maxAnisotropy, 1, 1);

  // 5. Olive metal container / door
  const [mcCanvas, mcCtx] = createCanvas(256);
  mcCtx.fillStyle = '#475548';
  mcCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    mcCtx.fillStyle = 'rgba(255,255,255,0.07)';
    mcCtx.fillRect(x, 0, 6, 256);
    mcCtx.fillStyle = 'rgba(0,0,0,0.22)';
    mcCtx.fillRect(x + 12, 0, 6, 256);
  }
  mcCtx.strokeStyle = '#2c352d';
  mcCtx.lineWidth = 14;
  mcCtx.strokeRect(7, 7, 242, 242);
  const metalCrate = finalizeTexture(mcCanvas, maxAnisotropy, 1, 1);

  // 6. Terracotta brick
  const [tCanvas, tCtx] = createCanvas(512);
  tCtx.fillStyle = '#b47452';
  tCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    const offset = (row % 2) * 64;
    tCtx.fillStyle = 'rgba(85,48,30,0.3)';
    tCtx.fillRect(0, y + 60, 512, 4);
    for (let col = -1; col < 5; col++) {
      const x = col * 128 + offset;
      tCtx.fillStyle = 'rgba(85,48,30,0.25)';
      tCtx.fillRect(x, y, 4, 64);
    }
  }
  const terracotta = finalizeTexture(tCanvas, maxAnisotropy, 4, 1);

  // 7. Nordic Reactor Floor (cold industrial asphalt/concrete grid with hazard stripe)
  const [rfCanvas, rfCtx] = createCanvas(512);
  rfCtx.fillStyle = '#626b75';
  rfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    rfCtx.fillStyle = Math.random() > 0.5 ? 'rgba(220,235,248,0.08)' : 'rgba(20,25,32,0.12)';
    rfCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  rfCtx.strokeStyle = 'rgba(30,36,44,0.45)';
  rfCtx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    rfCtx.beginPath();
    rfCtx.moveTo(p, 0);
    rfCtx.lineTo(p, 512);
    rfCtx.moveTo(0, p);
    rfCtx.lineTo(512, p);
    rfCtx.stroke();
  }
  const reactorFloor = finalizeTexture(rfCanvas, maxAnisotropy, 36, 36);

  // 8. Nordic Reactor Corrugated Wall
  const [rwCanvas, rwCtx] = createCanvas(512);
  rwCtx.fillStyle = '#8b97a3';
  rwCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    rwCtx.fillStyle = 'rgba(255,255,255,0.07)';
    rwCtx.fillRect(x, 0, 12, 512);
    rwCtx.fillStyle = 'rgba(15,23,42,0.12)';
    rwCtx.fillRect(x + 16, 0, 12, 512);
  }
  // Yellow-black hazard trim at base
  rwCtx.fillStyle = '#eab308';
  rwCtx.fillRect(0, 468, 512, 28);
  rwCtx.fillStyle = '#1e293b';
  for (let x = -32; x < 544; x += 48) {
    rwCtx.beginPath();
    rwCtx.moveTo(x, 468);
    rwCtx.lineTo(x + 24, 468);
    rwCtx.lineTo(x + 10, 496);
    rwCtx.lineTo(x - 14, 496);
    rwCtx.closePath();
    rwCtx.fill();
  }
  const reactorWall = finalizeTexture(rwCanvas, maxAnisotropy, 6, 1);

  // 9. Blue Industrial Shipping Container
  const [sbCanvas, sbCtx] = createCanvas(256);
  sbCtx.fillStyle = '#2e597a';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 20) {
    sbCtx.fillStyle = 'rgba(255,255,255,0.08)';
    sbCtx.fillRect(x, 0, 5, 256);
    sbCtx.fillStyle = 'rgba(0,0,0,0.22)';
    sbCtx.fillRect(x + 10, 0, 5, 256);
  }
  sbCtx.strokeStyle = '#1c3952';
  sbCtx.lineWidth = 14;
  sbCtx.strokeRect(7, 7, 242, 242);
  const shippingBlue = finalizeTexture(sbCanvas, maxAnisotropy, 1, 1);

  // 10. Crimson Bazaar Cobblestone Floor
  const [bfCanvas, bfCtx] = createCanvas(512);
  bfCtx.fillStyle = '#9e8470';
  bfCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const shade = ((row * 3 + col * 5) % 4) * 10 - 15;
      bfCtx.fillStyle = `rgb(${155 + shade}, ${126 + shade}, ${106 + shade})`;
      bfCtx.fillRect(col * 64 + 3, row * 64 + 3, 58, 58);
    }
  }
  const bazaarFloor = finalizeTexture(bfCanvas, maxAnisotropy, 32, 32);

  // 11. Crimson Bazaar Plaster Wall
  const [bwCanvas, bwCtx] = createCanvas(512);
  bwCtx.fillStyle = '#c4725a';
  bwCtx.fillRect(0, 0, 512, 512);
  bwCtx.fillStyle = '#e2c5a8';
  bwCtx.fillRect(0, 0, 512, 64);
  bwCtx.fillStyle = 'rgba(72, 32, 24, 0.25)';
  bwCtx.fillRect(0, 440, 512, 72);
  for (let i = 0; i < 4000; i++) {
    bwCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,215,0.1)' : 'rgba(60,20,15,0.1)';
    bwCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const bazaarWall = finalizeTexture(bwCanvas, maxAnisotropy, 4, 1);

  // 12. Site A & B Decals
  const makeDecal = (letter: string, ringColor: string) => {
    const [dCanvas, dCtx] = createCanvas(256);
    dCtx.clearRect(0, 0, 256, 256);
    dCtx.strokeStyle = ringColor;
    dCtx.lineWidth = 14;
    dCtx.beginPath();
    dCtx.arc(128, 128, 102, 0, Math.PI * 2);
    dCtx.stroke();
    dCtx.fillStyle = ringColor;
    dCtx.font = 'bold 138px "Chakra Petch", sans-serif';
    dCtx.textAlign = 'center';
    dCtx.textBaseline = 'middle';
    dCtx.fillText(letter, 128, 136);
    const tex = new THREE.CanvasTexture(dCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  return {
    sandFloor,
    sandWall,
    concrete,
    woodCrate,
    metalCrate,
    terracotta,
    reactorFloor,
    reactorWall,
    shippingBlue,
    bazaarFloor,
    bazaarWall,
    siteADecal: makeDecal('A', 'rgba(220, 62, 42, 0.88)'),
    siteBDecal: makeDecal('B', 'rgba(235, 152, 36, 0.88)'),
  };
}
