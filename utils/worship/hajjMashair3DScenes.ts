import * as THREE from 'three';
import { JamaratPillarId, MasharSiteId } from '../../data/worshipAndHistory/hajj3DTourData';
import {
  createAbayaClothTextures,
  createContactShadowTexture,
  createFacadeStoneTexture,
  createGraniteRockTexture,
  createHairStrandTexture,
  createIhramClothTextures,
  createMashrabiyaTexture,
  createPlazaMarbleTexture,
  createPrayerCarpetTexture,
  createSkinPbrTextures,
} from './masjidHaram3DTextures';
import {
  createMakkahMinaretBuilder,
  createSaudiRibbedDome,
  HaramArchContext,
} from './masjidHaramArchitecture';
import {
  CharacterTextureBundle,
  createCrowdCharacterGeometries,
  createHeroCharacterRig,
  evaluateSalahCycle,
  FemaleOutfitStyle,
  FootwearStyle,
  HeroCharacterRig,
  HeroCharacterType,
  MaleHeadgearStyle,
  MaleOutfitStyle,
} from './haramCharacters3D';
import { LightingPreset } from './masjidHaram3DScene';

export type MashairOutsideId = Exclude<MasharSiteId, 'haram'>;

export interface MashairHeroConfig {
  site: MashairOutsideId;
  characterType: HeroCharacterType;
  hairShort: boolean;
  wearingRegularClothes: boolean;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  femaleStyle?: FemaleOutfitStyle;
  praying?: boolean;
  prayPhase?: number;
  raisingHands?: boolean;
  crouching?: boolean;
  walking?: boolean;
  harwalah?: boolean;
  activePillar?: JamaratPillarId;
  /** Optional custom position override relative to site origin */
  pos?: [number, number, number];
  yaw?: number;
}

export interface MashairSceneHandles {
  root: THREE.Group;
  siteGroups: Record<MashairOutsideId, THREE.Group>;
  interactiveMeshes: THREE.Object3D[];
  applyLighting: (preset: LightingPreset, scene: THREE.Scene, activeSite: MashairOutsideId) => void;
  setActiveSite: (site: MashairOutsideId | null) => void;
  setHeroConfig: (cfg: MashairHeroConfig) => void;
  triggerPebbleThrow: (pillar: JamaratPillarId) => void;
  resetJamaratPebbles: () => void;
  triggerPickPebbles: () => void;
  getCameraPreset: (
    site: MashairOutsideId,
    activePillar?: JamaratPillarId,
    isPortrait?: boolean
  ) => { pos: [number, number, number]; target: [number, number, number] };
  getHeroWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  resolveTourCameraOcclusion: (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos?: THREE.Vector3,
    minDist?: number,
    preferredCamPos?: THREE.Vector3
  ) => THREE.Vector3;
  update: (delta: number, elapsed: number, playing: boolean, speed: number) => void;
  dispose: () => void;
}

function makeCanvasSignTexture(
  titleAr: string,
  subtitleEn: string,
  bgColor = '#065f46',
  borderColor = '#fbbf24',
  textColor = '#ffffff',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fontSize = 40;
  ctx.font = `bold ${fontSize}px "Amiri", "Cairo", sans-serif`;
  while (ctx.measureText(titleAr).width > 450 && fontSize > 18) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px "Amiri", "Cairo", sans-serif`;
  }
  ctx.fillText(titleAr, 256, 72);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(subtitleEn, 256, 134);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeGravelFloorTexture(
  baseHex: string,
  speckLight: string,
  speckDark: string,
  repeat = 26,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const r = 0.8 + (i % 4) * 0.7;
    ctx.fillStyle = i % 3 === 0 ? speckLight : speckDark;
    ctx.globalAlpha = 0.28 + (i % 5) * 0.08;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeTentFabricTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildHajjMashairScenes(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): MashairSceneHandles {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.visible = false;

  // =========================================================================
  // SHARED LIGHTS & SKY CELESTIAL ELEMENTS
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xcab598, 0.95);
  const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.05);
  sunLight.position.set(110, 145, 90);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 420;
    const d = 150;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
  }
  const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
  fillLight.position.set(-90, 75, -110);
  root.add(hemiLight, sunLight, fillLight);

  // Warm Sunset Sun Orb (visible during sunset preset)
  const sunOrbMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.92 })
  );
  const sunOrb = new THREE.Mesh(track(new THREE.SphereGeometry(12, 18, 14)), sunOrbMat);
  sunOrb.position.set(-220, 48, -140);
  sunOrb.visible = false;
  root.add(sunOrb);

  // Shared Textures & Materials
  const stoneTex = track(createFacadeStoneTexture(maxAniso));
  const marbleTex = track(createPlazaMarbleTexture(maxAniso));
  const rockTex = track(createGraniteRockTexture(maxAniso));
  const mashrabiyaTex = track(createMashrabiyaTexture(maxAniso));
  const carpetTex = track(createPrayerCarpetTexture(maxAniso));
  const tentTex = track(makeTentFabricTexture(maxAniso));
  const desertSandTex = track(makeGravelFloorTexture('#d9c29c', '#ead9ba', '#bfa57c', 36, maxAniso));
  const muzdalifahGravelTex = track(makeGravelFloorTexture('#6e6559', '#948b7e', '#4c453c', 38, maxAniso));

  const stoneMat = track(
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xf1e6d2, roughness: 0.72, metalness: 0.04 })
  );
  const whiteMarbleMat = track(
    new THREE.MeshStandardMaterial({ map: marbleTex, color: 0xfafaf9, roughness: 0.34, metalness: 0.05 })
  );
  const warmGraniteMat = track(
    new THREE.MeshStandardMaterial({ map: rockTex, color: 0xc2b098, roughness: 0.8, metalness: 0.04 })
  );
  const darkMarbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.14 })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.85 })
  );
  const emissiveGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.4,
    })
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x785630, roughness: 0.42, metalness: 0.65 })
  );
  const mashrabiyaMat = track(
    new THREE.MeshStandardMaterial({ map: mashrabiyaTex, color: 0x92400e, roughness: 0.55, metalness: 0.3 })
  );
  const domeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.35, metalness: 0.08 })
  );
  const greenDomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.36, metalness: 0.16 })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const mountainMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x7c6652,
      roughness: 0.92,
      metalness: 0.03,
      flatShading: true,
    })
  );
  const desertFloorMat = track(
    new THREE.MeshStandardMaterial({ map: desertSandTex, roughness: 0.9, metalness: 0.02 })
  );
  const asphaltRoadMat = track(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.04 })
  );
  const curbStoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.05 })
  );
  const tentMat = track(
    new THREE.MeshStandardMaterial({
      map: tentTex,
      color: 0xf8fafc,
      roughness: 0.72,
      metalness: 0.02,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.04,
    })
  );
  const tentTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.1 })
  );
  const tentDoorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8, metalness: 0.04 })
  );
  const foliageMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.84, metalness: 0.02 })
  );
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9, metalness: 0.02 })
  );
  const carpetMat = track(
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.88, metalness: 0.02 })
  );
  const woodFenceMat = track(
    new THREE.MeshStandardMaterial({ color: 0x855e3c, roughness: 0.85, metalness: 0.03 })
  );
  const woolWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.94, metalness: 0.01 })
  );
  const yellowPaintMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.05 })
  );

  const archCtx: HaramArchContext = {
    mats: {
      stoneMat,
      whiteMarbleMat,
      warmGraniteMat,
      darkMarbleMat,
      goldMat,
      emissiveGoldMat,
      bronzeMat,
      mashrabiyaMat,
      domeMat,
      lampGlowMat,
      roofMatStandard: stoneMat,
      roofMatAccent: whiteMarbleMat,
    },
    track,
    isSoftwareGl,
  };
  const buildMinaret = createMakkahMinaretBuilder(archCtx);

  // Helper: Islamic Pointed Arch Bay Builder (for Masjid Al-Khayf, Namirah, Al-Mash'ar Al-Haram)
  const buildArcadeColonnade = (
    parent: THREE.Group,
    bays: number,
    baySpan: number,
    height: number,
    zPos: number,
    depth = 1.6
  ) => {
    const totalW = bays * baySpan;
    const colGeo = track(new THREE.CylinderGeometry(0.38, 0.45, height * 0.72, 10));
    const capGeo = track(new THREE.BoxGeometry(1.15, 0.45, 1.15));
    const spandrelGeo = track(new THREE.BoxGeometry(baySpan, height * 0.28, depth));
    const archTrimGeo = track(
      new THREE.TorusGeometry(baySpan * 0.42, 0.16, 6, 14, Math.PI)
    );

    for (let i = 0; i <= bays; i++) {
      const x = -totalW / 2 + i * baySpan;
      const col = new THREE.Mesh(colGeo, whiteMarbleMat);
      col.position.set(x, height * 0.36, zPos);
      const cap = new THREE.Mesh(capGeo, goldMat);
      cap.position.set(x, height * 0.72, zPos);
      parent.add(col, cap);
    }

    for (let i = 0; i < bays; i++) {
      const cx = -totalW / 2 + (i + 0.5) * baySpan;
      const topBar = new THREE.Mesh(spandrelGeo, stoneMat);
      topBar.position.set(cx, height * 0.86, zPos);
      const arch = new THREE.Mesh(archTrimGeo, goldMat);
      arch.position.set(cx, height * 0.68, zPos + depth * 0.46);
      parent.add(topBar, arch);
    }
  };

  // Helper to build a natural jagged mountain ridge cluster (360° seamless perimeter)
  const buildMountainRange = (
    parent: THREE.Group,
    peaks: Array<{ x: number; z: number; rx: number; rz: number; h: number; rot?: number }>
  ) => {
    const baseCone = track(new THREE.ConeGeometry(1, 1, 7, 2));
    const pos = baseCone.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      if (vy < 0.45 && vy > -0.48) {
        const jitter = Math.sin(vx * 7.3 + vz * 11.1 + vy * 5.7) * 0.18;
        pos.setX(i, vx * (1 + jitter));
        pos.setZ(i, vz * (1 - jitter * 0.8));
      }
    }
    pos.needsUpdate = true;
    baseCone.computeVertexNormals();

    const inst = track(new THREE.InstancedMesh(baseCone, mountainMat, peaks.length));
    const dummy = new THREE.Object3D();
    peaks.forEach((p, idx) => {
      dummy.position.set(p.x, p.h * 0.46, p.z);
      dummy.rotation.set(0, p.rot ?? idx * 0.7, 0);
      dummy.scale.set(p.rx, p.h, p.rz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.userData.noCameraOcclusion = true;
    parent.add(inst);
  };

  // Helper to build a framed Arabic/English monument sign board
  const buildSignPost = (
    titleAr: string,
    subtitleEn: string,
    bgHex: string,
    w = 9,
    h = 3.4,
    postH = 4.2
  ): THREE.Group => {
    const g = new THREE.Group();
    const tex = track(makeCanvasSignTexture(titleAr, subtitleEn, bgHex, '#fbbf24', '#ffffff', maxAniso));
    const boardMat = track(
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.08 })
    );
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.3)), boardMat);
    board.position.y = postH + h * 0.5;
    const postGeo = track(new THREE.CylinderGeometry(0.18, 0.22, postH, 8));
    [-w * 0.36, w * 0.36].forEach((px) => {
      const p = new THREE.Mesh(postGeo, darkMarbleMat);
      p.position.set(px, postH * 0.5, 0);
      g.add(p);
    });
    g.add(board);
    return g;
  };

  // Helper to build a sculpted Date Palm tree
  const buildPalmCluster = (parent: THREE.Group, coords: Array<[number, number]>) => {
    if (coords.length === 0) return;
    const palmTrunkGeo = track(new THREE.CylinderGeometry(0.24, 0.38, 6.2, 7));
    const palmCrownGeo = track(new THREE.ConeGeometry(2.6, 1.8, 7));
    palmCrownGeo.rotateX(Math.PI);
    const tInst = track(new THREE.InstancedMesh(palmTrunkGeo, trunkMat, coords.length));
    const cInst = track(new THREE.InstancedMesh(palmCrownGeo, foliageMat, coords.length));
    const d = new THREE.Object3D();
    coords.forEach(([px, pz], idx) => {
      d.position.set(px, 3.1, pz);
      d.rotation.set(0, idx * 0.9, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      tInst.setMatrixAt(idx, d.matrix);
      d.position.set(px, 6.6, pz);
      d.updateMatrix();
      cInst.setMatrixAt(idx, d.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    parent.add(tInst, cInst);
  };

  // =========================================================================
  // HERO CHARACTER RIG (SHARED ACROSS MASHAIR OUTSIDE HARAM)
  // =========================================================================
  const ihramClothTex = createIhramClothTextures(maxAniso);
  const abayaClothTex = createAbayaClothTextures(maxAniso);
  const skinPbrTex = createSkinPbrTextures(maxAniso);
  const hairStrandBumpTex = track(createHairStrandTexture(maxAniso));
  const contactShadowTex = track(createContactShadowTexture(maxAniso));
  track(ihramClothTex.colorMap);
  track(ihramClothTex.bumpMap);
  track(ihramClothTex.roughnessMap);
  track(abayaClothTex.bumpMap);
  track(abayaClothTex.roughnessMap);
  track(skinPbrTex.colorMap);
  track(skinPbrTex.roughnessMap);

  const charTextures: CharacterTextureBundle = {
    ihramColorMap: ihramClothTex.colorMap,
    ihramBumpMap: ihramClothTex.bumpMap,
    ihramRoughnessMap: ihramClothTex.roughnessMap,
    abayaBumpMap: abayaClothTex.bumpMap,
    abayaRoughnessMap: abayaClothTex.roughnessMap,
    skinColorMap: skinPbrTex.colorMap,
    skinRoughnessMap: skinPbrTex.roughnessMap,
    hairBumpMap: hairStrandBumpTex,
    contactShadowMap: contactShadowTex,
  };

  const heroRig: HeroCharacterRig = createHeroCharacterRig(track, charTextures, emissiveGoldMat);
  heroRig.root.visible = true;
  heroRig.halo.visible = false;
  root.add(heroRig.root);

  // =========================================================================
  // FULL-FIDELITY CROWD INSTANCING (DIVERSE REALISTIC MESHES + OUTDOOR SHOES)
  // =========================================================================
  const crowdGeos = createCrowdCharacterGeometries(track);
  const crowdSkinBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: charTextures.skinColorMap,
      roughnessMap: charTextures.skinRoughnessMap,
      roughness: 0.65,
      metalness: 0.02,
    })
  );
  const crowdClothBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: charTextures.ihramBumpMap,
      bumpScale: 0.015,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const crowdIhramBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: charTextures.ihramColorMap,
      bumpMap: charTextures.ihramBumpMap,
      bumpScale: 0.016,
      roughnessMap: charTextures.ihramRoughnessMap,
      roughness: 0.84,
      metalness: 0.01,
    })
  );
  const crowdHairBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: charTextures.hairBumpMap,
      bumpScale: 0.01,
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const crowdSandalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78, metalness: 0.05 })
  );
  const crowdShoeBaseMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.08 })
  );
  const crowdAgalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.08 })
  );
  const crowdHairFeatureMat = track(
    new THREE.MeshStandardMaterial({ color: 0x15100e, roughness: 0.45, metalness: 0.04 })
  );
  const crowdEyeWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfafaf8, roughness: 0.35 })
  );
  const crowdLipMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb0685c, roughness: 0.56 })
  );
  const crowdShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );

  const M_SKIN_TONES = [0xf0c8a8, 0xe3b48c, 0xd49c70, 0xc6885b, 0xaa6f48, 0x865031, 0x623922];
  const M_ABAYA_TONES = [0x14151a, 0x17181f, 0x1a1b22, 0x1c1d24, 0x16171d, 0x1f2029];
  const M_SHAYLA_TONES = [0x181920, 0x1b1c24, 0x16171d, 0x1d1e27, 0x15161c, 0x191a22];
  const M_THOBE_TONES = [0xf8fafc, 0xf3efe6, 0xeae2d0, 0xdcd3c1, 0x94a3b8, 0x1e3a5f];
  const M_SHIRT_TONES = [0xf8fafc, 0xdbeafe, 0x64748b, 0x475569, 0x334155, 0x0f766e, 0x6b7280];
  const M_TSHIRT_TONES = [0x3b82f6, 0x475569, 0x059669, 0x64748b, 0xf1f5f9, 0x7c3aed, 0xb45309];
  const M_TROUSER_TONES = [0x1e293b, 0x334155, 0x3f3f46, 0x57534e, 0x27272a];
  const M_JEANS_TONES = [0x1e3a5f, 0x254975, 0x18181b];
  const M_SUIT_TONES = [0x1e293b, 0x172554, 0x27272a, 0x3f3f46];
  const M_TRACKSUIT_TONES = [0x334155, 0x1e3a5f, 0x18181b, 0x475569];
  const M_TAQIYAH_TONES = [0xf8fafc, 0xefe8d8, 0xdbe1e8, 0xe5dec9];
  const M_SHEMAGH_TONES = [0xf8fafc, 0xfaf8f5, 0xd68989, 0xc97373];
  const M_HAIR_TONES = [0x1b1512, 0x2b2019, 0x3a2b20, 0x241a14];
  const M_SNEAKER_TONES = [0xf1f5f9, 0x334155, 0x1e293b, 0x64748b];
  const M_DRESS_SHOE_TONES = [0x18181b, 0x3f2718, 0x1e293b];

  interface MashairCrowdSeed {
    x: number;
    y: number;
    z: number;
    yaw: number;
    isFemale: boolean;
    raisingHands?: boolean;
    praying?: boolean;
    phase: number;
    walkRadius?: number;
    speed?: number;
    allowCivilian?: boolean;
  }

  interface ResolvedCrowdTraits {
    isFemale: boolean;
    isIhram: boolean;
    maleOutfit: MaleOutfitStyle;
    maleHeadgear: MaleHeadgearStyle;
    femaleStyle: FemaleOutfitStyle;
    footwear: FootwearStyle;
    shortSleeves: boolean;
    skinHex: number;
    garmentHex: number;
    pantsHex: number;
    shirtOrJacketHex: number;
    hairHex: number;
    taqiyahHex: number;
    shemaghHex: number;
    shoeHex: number;
  }

  const M_FEMALE_STYLES: ReadonlyArray<FemaleOutfitStyle> = [
    'abaya_hijab',
    'abaya_niqab',
    'female_ihram',
    'female_ihram_niqab',
  ];

  const createStaticOrGentleCrowd = (
    parent: THREE.Group,
    seeds: MashairCrowdSeed[],
    allowCivilianDefault = false
  ): {
    updateCrowd: (t: number) => void;
  } => {
    const count = seeds.length;
    let femaleStyleCursor = 0;
    const traits: ResolvedCrowdTraits[] = seeds.map((s, idx) => {
      const salt = idx * 17 + 13;
      const allowCiv = s.allowCivilian ?? allowCivilianDefault;
      const isIhram = s.isFemale ? true : allowCiv ? salt % 10 < 4 : true;
      const skinHex = M_SKIN_TONES[salt % M_SKIN_TONES.length];
      let femaleStyle: FemaleOutfitStyle = 'abaya_hijab';
      if (s.isFemale) {
        femaleStyle = M_FEMALE_STYLES[femaleStyleCursor++ % M_FEMALE_STYLES.length];
      }
      const isWhiteFemale =
        femaleStyle === 'female_ihram' || femaleStyle === 'female_ihram_niqab';
      const isNiqabFemale =
        femaleStyle === 'abaya_niqab' || femaleStyle === 'female_ihram_niqab';

      let maleOutfit: MaleOutfitStyle = 'ihram';
      let maleHeadgear: MaleHeadgearStyle = 'none';
      let footwear: FootwearStyle = 'sandal';
      let shortSleeves = false;
      let garmentHex = 0xfdfcf9;
      let pantsHex = 0x1e293b;
      let shirtOrJacketHex = 0xf8fafc;
      let shoeHex = 0x5c3a21;

      if (s.isFemale) {
        garmentHex = isWhiteFemale
          ? 0xfbfbfa
          : isNiqabFemale
            ? (salt % 2 === 0 ? 0x15161c : 0x181920)
            : M_ABAYA_TONES[salt % M_ABAYA_TONES.length];
        pantsHex = garmentHex;
        footwear = 'female_flat';
        shoeHex = isWhiteFemale ? 0x2c2b29 : 0x18191e;
      } else if (isIhram) {
        maleOutfit = 'ihram';
        garmentHex = 0xfdfcf9;
        shirtOrJacketHex = 0xfdfcf9;
        footwear = 'sandal';
        shoeHex = 0x5c3a21;
      } else {
        const mRoll = (salt * 5) % 12;
        if (mRoll < 4) {
          maleOutfit = 'thobe';
          garmentHex = M_THOBE_TONES[salt % M_THOBE_TONES.length];
          shirtOrJacketHex = garmentHex;
          const hg = salt % 5;
          maleHeadgear = hg < 2 ? 'shemagh' : hg < 4 ? 'taqiyah' : 'none';
          footwear = 'sandal';
          shoeHex = 0x5c3a21;
        } else if (mRoll < 7) {
          maleOutfit = 'shirt_trousers';
          shortSleeves = salt % 3 === 0;
          shirtOrJacketHex = M_SHIRT_TONES[salt % M_SHIRT_TONES.length];
          pantsHex = M_TROUSER_TONES[salt % M_TROUSER_TONES.length];
          garmentHex = shirtOrJacketHex;
          maleHeadgear = salt % 5 === 0 ? 'taqiyah' : 'none';
          footwear = 'dress_shoe';
          shoeHex = M_DRESS_SHOE_TONES[salt % M_DRESS_SHOE_TONES.length];
        } else if (mRoll < 9) {
          maleOutfit = 'tshirt_jeans';
          shortSleeves = true;
          shirtOrJacketHex = M_TSHIRT_TONES[salt % M_TSHIRT_TONES.length];
          pantsHex = M_JEANS_TONES[salt % M_JEANS_TONES.length];
          garmentHex = shirtOrJacketHex;
          footwear = 'sneaker';
          shoeHex = M_SNEAKER_TONES[salt % M_SNEAKER_TONES.length];
        } else if (mRoll === 9) {
          maleOutfit = 'formal_suit';
          const suitHex = M_SUIT_TONES[salt % M_SUIT_TONES.length];
          shirtOrJacketHex = suitHex;
          pantsHex = suitHex;
          garmentHex = suitHex;
          footwear = 'dress_shoe';
          shoeHex = M_DRESS_SHOE_TONES[salt % M_DRESS_SHOE_TONES.length];
        } else {
          maleOutfit = 'tracksuit';
          const trackHex = M_TRACKSUIT_TONES[salt % M_TRACKSUIT_TONES.length];
          shirtOrJacketHex = trackHex;
          pantsHex = trackHex;
          garmentHex = trackHex;
          maleHeadgear = salt % 4 === 0 ? 'taqiyah' : 'none';
          footwear = 'sneaker';
          shoeHex = M_SNEAKER_TONES[salt % M_SNEAKER_TONES.length];
        }
      }

      return {
        isFemale: s.isFemale,
        isIhram,
        maleOutfit,
        maleHeadgear,
        femaleStyle,
        footwear,
        shortSleeves,
        skinHex,
        garmentHex,
        pantsHex,
        shirtOrJacketHex,
        hairHex: s.isFemale
          ? isWhiteFemale
            ? 0xf8fafc
            : isNiqabFemale
              ? garmentHex
              : M_SHAYLA_TONES[salt % M_SHAYLA_TONES.length]
          : M_HAIR_TONES[salt % M_HAIR_TONES.length],
        taqiyahHex: M_TAQIYAH_TONES[salt % M_TAQIYAH_TONES.length],
        shemaghHex: M_SHEMAGH_TONES[salt % M_SHEMAGH_TONES.length],
        shoeHex,
      };
    });

    const shadowInst = track(new THREE.InstancedMesh(crowdGeos.cContactShadowGeo, crowdShadowMat, count));
    const headInst = track(new THREE.InstancedMesh(crowdGeos.cHeadGeo, crowdSkinBaseMat, count));
    const scleraInst = track(new THREE.InstancedMesh(crowdGeos.cFaceScleraGeo, crowdEyeWhiteMat, count));
    const detailInst = track(new THREE.InstancedMesh(crowdGeos.cFaceDetailGeo, crowdHairFeatureMat, count));
    const lipsInst = track(new THREE.InstancedMesh(crowdGeos.cFaceLipsGeo, crowdLipMat, count));
    const beardInst = track(new THREE.InstancedMesh(crowdGeos.cMaleBeardGeo, crowdHairBaseMat, count));
    const torsoInst = track(new THREE.InstancedMesh(crowdGeos.cTorsoGeo, crowdClothBaseMat, count));
    const shirtTorsoInst = track(new THREE.InstancedMesh(crowdGeos.cShirtTorsoGeo, crowdClothBaseMat, count));
    const suitJacketInst = track(new THREE.InstancedMesh(crowdGeos.cSuitJacketGeo, crowdClothBaseMat, count));
    const izarInst = track(new THREE.InstancedMesh(crowdGeos.cIzarGeo, crowdIhramBaseMat, count));
    const thobeInst = track(new THREE.InstancedMesh(crowdGeos.cThobeGeo, crowdClothBaseMat, count));
    const trouserPelvisInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserPelvisGeo, crowdClothBaseMat, count));
    const trouserLegLInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserTubeGeo, crowdClothBaseMat, count));
    const trouserLegRInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserTubeGeo, crowdClothBaseMat, count));
    const seatedLowerInst = track(new THREE.InstancedMesh(crowdGeos.cSeatedLowerGeo, crowdClothBaseMat, count));
    const abayaInst = track(new THREE.InstancedMesh(crowdGeos.cAbayaGeo, crowdClothBaseMat, count));
    const hijabInst = track(new THREE.InstancedMesh(crowdGeos.cHijabGeo, crowdClothBaseMat, count));
    const khimarInst = track(new THREE.InstancedMesh(crowdGeos.cKhimarGeo, crowdClothBaseMat, count));
    const niqabInst = track(new THREE.InstancedMesh(crowdGeos.cNiqabGeo, crowdClothBaseMat, count));
    const hairInst = track(new THREE.InstancedMesh(crowdGeos.cHairCapGeo, crowdHairBaseMat, count));
    const taqiyahInst = track(new THREE.InstancedMesh(crowdGeos.cTaqiyahGeo, crowdClothBaseMat, count));
    const shemaghInst = track(new THREE.InstancedMesh(crowdGeos.cShemaghGeo, crowdClothBaseMat, count));
    const agalInst = track(new THREE.InstancedMesh(crowdGeos.cAgalGeo, crowdAgalMat, count));
    const armLInst = track(new THREE.InstancedMesh(crowdGeos.cArmGeo, crowdClothBaseMat, count));
    const armRInst = track(new THREE.InstancedMesh(crowdGeos.cArmGeo, crowdClothBaseMat, count));
    const shortSleeveLInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdClothBaseMat, count));
    const shortSleeveRInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdClothBaseMat, count));
    const handLInst = track(new THREE.InstancedMesh(crowdGeos.cHandGeo, crowdClothBaseMat, count));
    const handRInst = track(new THREE.InstancedMesh(crowdGeos.cHandGeo, crowdClothBaseMat, count));
    const legLInst = track(new THREE.InstancedMesh(crowdGeos.cLegBareGeo, crowdSkinBaseMat, count));
    const legRInst = track(new THREE.InstancedMesh(crowdGeos.cLegBareGeo, crowdSkinBaseMat, count));
    const sandalLInst = track(new THREE.InstancedMesh(crowdGeos.cSandalGeo, crowdSandalMat, count));
    const sandalRInst = track(new THREE.InstancedMesh(crowdGeos.cSandalGeo, crowdSandalMat, count));
    const sneakerLInst = track(new THREE.InstancedMesh(crowdGeos.cSneakerGeo, crowdShoeBaseMat, count));
    const sneakerRInst = track(new THREE.InstancedMesh(crowdGeos.cSneakerGeo, crowdShoeBaseMat, count));
    const dressShoeLInst = track(new THREE.InstancedMesh(crowdGeos.cDressShoeGeo, crowdShoeBaseMat, count));
    const dressShoeRInst = track(new THREE.InstancedMesh(crowdGeos.cDressShoeGeo, crowdShoeBaseMat, count));
    const femaleFlatLInst = track(new THREE.InstancedMesh(crowdGeos.cFemaleFlatGeo, crowdShoeBaseMat, count));
    const femaleFlatRInst = track(new THREE.InstancedMesh(crowdGeos.cFemaleFlatGeo, crowdShoeBaseMat, count));

    const allInst = [
      shadowInst,
      headInst,
      scleraInst,
      detailInst,
      lipsInst,
      beardInst,
      torsoInst,
      shirtTorsoInst,
      suitJacketInst,
      izarInst,
      thobeInst,
      trouserPelvisInst,
      trouserLegLInst,
      trouserLegRInst,
      seatedLowerInst,
      abayaInst,
      hijabInst,
      khimarInst,
      niqabInst,
      hairInst,
      taqiyahInst,
      shemaghInst,
      agalInst,
      armLInst,
      armRInst,
      shortSleeveLInst,
      shortSleeveRInst,
      handLInst,
      handRInst,
      legLInst,
      legRInst,
      sandalLInst,
      sandalRInst,
      sneakerLInst,
      sneakerRInst,
      dressShoeLInst,
      dressShoeRInst,
      femaleFlatLInst,
      femaleFlatRInst,
    ];
    allInst.forEach((im) => {
      im.userData.noCameraOcclusion = true;
      im.frustumCulled = false;
      parent.add(im);
    });

    const _c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const tr = traits[i];
      _c.setHex(tr.skinHex);
      headInst.setColorAt(i, _c);
      legLInst.setColorAt(i, _c);
      legRInst.setColorAt(i, _c);

      _c.setHex(tr.skinHex);
      handLInst.setColorAt(i, _c);
      handRInst.setColorAt(i, _c);

      const armHex = tr.isFemale
        ? tr.garmentHex
        : tr.isIhram
          ? tr.skinHex
          : tr.shortSleeves
            ? tr.skinHex
            : tr.shirtOrJacketHex;
      _c.setHex(armHex);
      armLInst.setColorAt(i, _c);
      armRInst.setColorAt(i, _c);

      const torsoHex = tr.isFemale
        ? tr.garmentHex
        : tr.isIhram
          ? 0xfdfcf9
          : tr.maleOutfit === 'formal_suit'
            ? 0xf8fafc
            : tr.shirtOrJacketHex;
      _c.setHex(torsoHex);
      torsoInst.setColorAt(i, _c);

      _c.setHex(tr.shirtOrJacketHex);
      shirtTorsoInst.setColorAt(i, _c);
      suitJacketInst.setColorAt(i, _c);
      shortSleeveLInst.setColorAt(i, _c);
      shortSleeveRInst.setColorAt(i, _c);

      _c.setHex(tr.pantsHex);
      trouserPelvisInst.setColorAt(i, _c);
      trouserLegLInst.setColorAt(i, _c);
      trouserLegRInst.setColorAt(i, _c);

      _c.setHex(tr.garmentHex);
      izarInst.setColorAt(i, _c);
      thobeInst.setColorAt(i, _c);
      abayaInst.setColorAt(i, _c);

      const usesPants = !tr.isFemale && !tr.isIhram && tr.maleOutfit !== 'thobe';
      _c.setHex(usesPants ? tr.pantsHex : tr.garmentHex);
      seatedLowerInst.setColorAt(i, _c);

      _c.setHex(tr.hairHex);
      hijabInst.setColorAt(i, _c);
      khimarInst.setColorAt(i, _c);
      _c.setHex(
        tr.femaleStyle === 'female_ihram' || tr.femaleStyle === 'female_ihram_niqab'
          ? 0xf8fafc
          : tr.femaleStyle === 'abaya_niqab'
            ? tr.garmentHex
            : tr.hairHex
      );
      niqabInst.setColorAt(i, _c);
      _c.setHex(tr.hairHex);
      hairInst.setColorAt(i, _c);
      beardInst.setColorAt(i, _c);

      _c.setHex(tr.taqiyahHex);
      taqiyahInst.setColorAt(i, _c);

      _c.setHex(tr.shemaghHex);
      shemaghInst.setColorAt(i, _c);

      _c.setHex(tr.shoeHex);
      sneakerLInst.setColorAt(i, _c);
      sneakerRInst.setColorAt(i, _c);
      dressShoeLInst.setColorAt(i, _c);
      dressShoeRInst.setColorAt(i, _c);
      femaleFlatLInst.setColorAt(i, _c);
      femaleFlatRInst.setColorAt(i, _c);
    }
    [
      headInst,
      beardInst,
      torsoInst,
      shirtTorsoInst,
      suitJacketInst,
      izarInst,
      thobeInst,
      trouserPelvisInst,
      trouserLegLInst,
      trouserLegRInst,
      seatedLowerInst,
      abayaInst,
      hijabInst,
      khimarInst,
      niqabInst,
      hairInst,
      taqiyahInst,
      shemaghInst,
      armLInst,
      armRInst,
      shortSleeveLInst,
      shortSleeveRInst,
      handLInst,
      handRInst,
      legLInst,
      legRInst,
      sneakerLInst,
      sneakerRInst,
      dressShoeLInst,
      dressShoeRInst,
      femaleFlatLInst,
      femaleFlatRInst,
    ].forEach((im) => {
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    });

    const dummy = new THREE.Object3D();
    const zeroScale = (im: THREE.InstancedMesh, i: number) => {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    };

    const writeAll = (t: number) => {
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        const tr = traits[i];
        const walkR = s.praying ? 0 : (s.walkRadius ?? 0);
        const ang = t * (s.speed ?? 0.3) + s.phase;
        const wx = walkR > 0 ? s.x + Math.cos(ang) * walkR : s.x;
        const wz = walkR > 0 ? s.z + Math.sin(ang) * walkR : s.z;
        const wy = s.y;
        const yaw = walkR > 0 ? Math.atan2(-Math.sin(ang), Math.cos(ang)) : s.yaw;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const swing = walkR > 0 ? Math.sin(t * 4.5 + s.phase) * 0.25 : 0;

        const place = (
          im: THREE.InstancedMesh,
          lx: number,
          ly: number,
          lz: number,
          rx = 0,
          ry = 0,
          rz = 0,
          sx = 1,
          sy = 1,
          sz = 1
        ) => {
          if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
            zeroScale(im, i);
            return;
          }
          dummy.position.set(wx + lx * cosY + lz * sinY, wy + ly, wz - lx * sinY + lz * cosY);
          dummy.rotation.order = 'YXZ';
          dummy.rotation.set(rx, yaw + ry, rz);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        };

        const usesShirtTorso = !tr.isFemale && tr.maleOutfit === 'shirt_trousers';
        const usesSuitJacket = !tr.isFemale && tr.maleOutfit === 'formal_suit';
        const usesTrousers =
          !tr.isFemale &&
          !tr.isIhram &&
          (tr.maleOutfit === 'shirt_trousers' ||
            tr.maleOutfit === 'tshirt_jeans' ||
            tr.maleOutfit === 'formal_suit' ||
            tr.maleOutfit === 'tracksuit');
        const usesShemagh = !tr.isFemale && tr.maleHeadgear === 'shemagh';
        const showHair = !tr.isFemale && !usesShemagh ? 1 : 0;
        const showTaqiyah = !tr.isFemale && tr.maleHeadgear === 'taqiyah' ? 1 : 0;
        const showShemagh = usesShemagh ? 1 : 0;
        const showNiqab =
          tr.isFemale &&
          (tr.femaleStyle === 'abaya_niqab' || tr.femaleStyle === 'female_ihram_niqab')
            ? 1
            : 0;
        const armX = tr.isFemale ? 0.164 : 0.19;
        const ss = !tr.isFemale && tr.shortSleeves ? 1 : 0;

        const placeTorso = (ty: number, tz: number, trx: number) => {
          if (usesShirtTorso) {
            zeroScale(torsoInst, i);
            place(shirtTorsoInst, 0, ty, tz, trx, 0, 0);
            zeroScale(suitJacketInst, i);
          } else if (usesSuitJacket) {
            place(torsoInst, 0, ty, tz, trx, 0, 0);
            zeroScale(shirtTorsoInst, i);
            place(suitJacketInst, 0, ty, tz, trx, 0, 0);
          } else {
            place(torsoInst, 0, ty, tz, trx, 0, 0);
            zeroScale(shirtTorsoInst, i);
            zeroScale(suitJacketInst, i);
          }
        };

        const placeFootwear = (lzBase: number, legRx: number, lSwing: number, visible = true) => {
          const snkS = visible && tr.footwear === 'sneaker' ? 1 : 0;
          const sndS = visible && tr.footwear === 'sandal' ? 1 : 0;
          const drsS = visible && tr.footwear === 'dress_shoe' ? 1 : 0;
          const fltS = visible && tr.footwear === 'female_flat' ? 0.92 : 0;
          const rxL = legRx !== 0 ? legRx : lSwing;
          const rxR = legRx !== 0 ? legRx : -lSwing;
          const legX = tr.isFemale ? 0.072 : 0.092;
          place(sandalLInst, legX, 0.80, lzBase, rxL, 0, 0, sndS, sndS, sndS);
          place(sandalRInst, -legX, 0.80, lzBase, rxR, 0, 0, sndS, sndS, sndS);
          place(sneakerLInst, legX, 0.80, lzBase, rxL, 0, 0, snkS, snkS, snkS);
          place(sneakerRInst, -legX, 0.80, lzBase, rxR, 0, 0, snkS, snkS, snkS);
          place(dressShoeLInst, legX, 0.80, lzBase, rxL, 0, 0, drsS, drsS, drsS);
          place(dressShoeRInst, -legX, 0.80, lzBase, rxR, 0, 0, drsS, drsS, drsS);
          place(femaleFlatLInst, legX, 0.80, lzBase, rxL, 0, 0, fltS, fltS, fltS);
          place(femaleFlatRInst, -legX, 0.80, lzBase, rxR, 0, 0, fltS, fltS, fltS);
        };

        place(shadowInst, 0, 0.015, 0);

        if (s.praying) {
          const cyc = ((t + s.phase * 26) % 26) / 26;
          const {
            takbirRaise,
            qiyamFold,
            rukuAmt,
            kneelAmt,
            sujoodAmt,
            tasleemYaw,
          } = evaluateSalahCycle(cyc);

          if (kneelAmt < 0.45) {
            zeroScale(seatedLowerInst, i);
            const hipBackZ = -0.12 * rukuAmt;
            const legRx = -0.20 * rukuAmt;
            const bend = rukuAmt * 1.38 + 0.03 * qiyamFold;
            const waistY = 0.92 - 0.05 * rukuAmt;
            const torsoY = waistY + 0.24 * Math.cos(bend);
            const torsoZ = hipBackZ + 0.24 * Math.sin(bend);
            const headY = waistY + 0.64 * Math.cos(bend);
            const headZ = hipBackZ + 0.64 * Math.sin(bend);
            const headRx = bend * 0.66 + 0.09 * qiyamFold;
            const shY = waistY + 0.44 * Math.cos(bend);
            const shZ = hipBackZ + 0.44 * Math.sin(bend);

            const armSy = THREE.MathUtils.lerp(1.0, 0.72, qiyamFold);
            const armRx = -2.20 * takbirRaise - 0.62 * qiyamFold + 0.66 * rukuAmt;
            const nw = Math.max(0, 1 - takbirRaise - qiyamFold - rukuAmt);
            const armRzL = 0.06 * nw + 0.16 * takbirRaise - 0.60 * qiyamFold - 0.18 * rukuAmt;
            const armRzR = -0.06 * nw - 0.16 * takbirRaise + 0.60 * qiyamFold + 0.18 * rukuAmt;

            place(headInst, 0, headY, headZ, headRx, 0, 0);
            place(scleraInst, 0, headY, headZ, headRx, 0, 0);
            place(detailInst, 0, headY, headZ, headRx, 0, 0);
            place(lipsInst, 0, headY, headZ, headRx, 0, 0);

            if (tr.isFemale) {
              zeroScale(torsoInst, i);
              zeroScale(shirtTorsoInst, i);
              zeroScale(suitJacketInst, i);
              zeroScale(izarInst, i);
              zeroScale(thobeInst, i);
              zeroScale(trouserPelvisInst, i);
              if (rukuAmt < 0.35) {
                place(trouserLegLInst, 0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
                place(trouserLegRInst, -0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
              } else {
                zeroScale(trouserLegLInst, i);
                zeroScale(trouserLegRInst, i);
              }
              zeroScale(hairInst, i);
              zeroScale(taqiyahInst, i);
              zeroScale(shemaghInst, i);
              zeroScale(agalInst, i);
              zeroScale(beardInst, i);
              place(abayaInst, 0, 0, hipBackZ, rukuAmt * 0.16, 0, 0, 1, 1 - rukuAmt * 0.36, 1 - rukuAmt * 0.42);
              place(hijabInst, 0, headY, headZ + 0.008, headRx, 0, 0);
              place(headInst, 0, headY, headZ + 0.008, headRx, 0, 0);
              place(scleraInst, 0, headY, headZ + 0.008, headRx, 0, 0);
              place(detailInst, 0, headY, headZ + 0.008, headRx, 0, 0);
              place(lipsInst, 0, headY, headZ + 0.008, headRx, 0, 0);
              place(khimarInst, 0, torsoY + 0.18, torsoZ + 0.005, bend * 0.65, 0, 0);
              place(niqabInst, 0, headY, headZ + 0.008, headRx, 0, 0, showNiqab, showNiqab, showNiqab);
              zeroScale(legLInst, i);
              zeroScale(legRInst, i);
              placeFootwear(hipBackZ, legRx, 0, true);
              const fShY = shY - 0.025;
              place(armLInst, armX, fShY, shZ, armRx, 0, armRzL, 1, armSy, 1);
              place(armRInst, -armX, fShY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
              zeroScale(shortSleeveLInst, i);
              zeroScale(shortSleeveRInst, i);
              place(handLInst, armX, fShY, shZ, armRx, 0, armRzL, 1, armSy, 1);
              place(handRInst, -armX, fShY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
            } else {
              zeroScale(abayaInst, i);
              zeroScale(hijabInst, i);
              zeroScale(khimarInst, i);
              zeroScale(niqabInst, i);
              placeTorso(torsoY, torsoZ, bend);
              if (tr.isIhram) {
                place(izarInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
                zeroScale(thobeInst, i);
                zeroScale(trouserPelvisInst, i);
                zeroScale(trouserLegLInst, i);
                zeroScale(trouserLegRInst, i);
              } else if (usesTrousers) {
                zeroScale(izarInst, i);
                zeroScale(thobeInst, i);
                place(trouserPelvisInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
                place(trouserLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0);
                place(trouserLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0);
              } else {
                zeroScale(izarInst, i);
                place(thobeInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
                zeroScale(trouserPelvisInst, i);
                zeroScale(trouserLegLInst, i);
                zeroScale(trouserLegRInst, i);
              }
              place(hairInst, 0, headY, headZ, headRx, 0, 0, showHair, showHair, showHair);
              place(taqiyahInst, 0, headY + 0.004, headZ, headRx, 0, 0, showTaqiyah, showTaqiyah, showTaqiyah);
              place(shemaghInst, 0, headY, headZ, headRx, 0, 0, showShemagh, showShemagh, showShemagh);
              place(agalInst, 0, headY, headZ, headRx, 0, 0, showShemagh, showShemagh, showShemagh);
              place(beardInst, 0, headY, headZ, headRx, 0, 0);
              if (usesTrousers) {
                zeroScale(legLInst, i);
                zeroScale(legRInst, i);
              } else {
                place(legLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0);
                place(legRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0);
              }
              placeFootwear(hipBackZ, legRx, 0, true);
              place(armLInst, 0.19, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
              place(armRInst, -0.19, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
              place(shortSleeveLInst, 0.19, shY, shZ, armRx, 0, armRzL, ss, ss * armSy, ss);
              place(shortSleeveRInst, -0.19, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, ss, ss * armSy, ss);
              place(handLInst, 0.19, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
              place(handRInst, -0.19, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
            }
          } else {
            zeroScale(izarInst, i);
            zeroScale(thobeInst, i);
            zeroScale(trouserPelvisInst, i);
            zeroScale(trouserLegLInst, i);
            zeroScale(trouserLegRInst, i);
            zeroScale(abayaInst, i);
            zeroScale(legLInst, i);
            zeroScale(legRInst, i);
            placeFootwear(0, 0, 0, false);

            const hipZ = THREE.MathUtils.lerp(0, -0.22, sujoodAmt);
            const bend = THREE.MathUtils.lerp(0.05, 1.42, sujoodAmt);
            const torsoY = 0.28 + 0.24 * Math.cos(bend);
            const torsoZ = hipZ + 0.24 * Math.sin(bend);
            const headY = THREE.MathUtils.lerp(0.89, 0.17, sujoodAmt);
            const headZ = THREE.MathUtils.lerp(0.02, 0.44, sujoodAmt);
            const headRx = THREE.MathUtils.lerp(0.14, 0.96, sujoodAmt);
            const shY = 0.28 + 0.43 * Math.cos(bend);
            const shZ = hipZ + 0.43 * Math.sin(bend);
            const armRx = THREE.MathUtils.lerp(-0.68, -1.32, sujoodAmt);

            place(headInst, 0, headY, headZ, headRx, tasleemYaw, 0);
            place(scleraInst, 0, headY, headZ, headRx, tasleemYaw, 0);
            place(detailInst, 0, headY, headZ, headRx, tasleemYaw, 0);
            place(lipsInst, 0, headY, headZ, headRx, tasleemYaw, 0);
            place(seatedLowerInst, 0, 0, hipZ);

            if (tr.isFemale) {
              place(torsoInst, 0, torsoY, torsoZ, bend, 0, 0);
              zeroScale(shirtTorsoInst, i);
              zeroScale(suitJacketInst, i);
              zeroScale(hairInst, i);
              zeroScale(taqiyahInst, i);
              zeroScale(shemaghInst, i);
              zeroScale(agalInst, i);
              zeroScale(beardInst, i);
              place(hijabInst, 0, headY, headZ, headRx, tasleemYaw, 0);
              place(khimarInst, 0, torsoY + 0.165, torsoZ + 0.02, bend * 0.6, tasleemYaw * 0.4, 0);
              place(niqabInst, 0, headY, headZ, headRx, tasleemYaw, 0, showNiqab, showNiqab, showNiqab);
              place(armLInst, armX, shY, shZ, armRx, -0.06, 0.06);
              place(armRInst, -armX, shY, shZ, armRx, 0.06, -0.06);
              zeroScale(shortSleeveLInst, i);
              zeroScale(shortSleeveRInst, i);
              place(handLInst, armX, shY, shZ, armRx, -0.06, 0.06);
              place(handRInst, -armX, shY, shZ, armRx, 0.06, -0.06);
            } else {
              zeroScale(hijabInst, i);
              zeroScale(khimarInst, i);
              zeroScale(niqabInst, i);
              placeTorso(torsoY, torsoZ, bend);
              place(hairInst, 0, headY, headZ, headRx, tasleemYaw, 0, showHair, showHair, showHair);
              place(taqiyahInst, 0, headY + 0.004, headZ, headRx, tasleemYaw, 0, showTaqiyah, showTaqiyah, showTaqiyah);
              place(shemaghInst, 0, headY, headZ, headRx, tasleemYaw, 0, showShemagh, showShemagh, showShemagh);
              place(agalInst, 0, headY, headZ, headRx, tasleemYaw, 0, showShemagh, showShemagh, showShemagh);
              place(beardInst, 0, headY, headZ, headRx, tasleemYaw, 0);
              place(armLInst, 0.19, shY, shZ, armRx, -0.06, 0.06);
              place(armRInst, -0.19, shY, shZ, armRx, 0.06, -0.06);
              place(shortSleeveLInst, 0.19, shY, shZ, armRx, -0.06, 0.06, ss, ss, ss);
              place(shortSleeveRInst, -0.19, shY, shZ, armRx, 0.06, -0.06, ss, ss, ss);
              place(handLInst, 0.19, shY, shZ, armRx, -0.06, 0.06);
              place(handRInst, -0.19, shY, shZ, armRx, 0.06, -0.06);
            }
          }
          continue;
        }

        zeroScale(seatedLowerInst, i);
        const duaLift = s.raisingHands ? -1.05 + Math.sin(t * 2.0 + s.phase) * 0.07 : 0;
        const armRxL = s.raisingHands ? duaLift : -swing * 0.65;
        const armRxR = s.raisingHands ? duaLift : swing * 0.65;

        place(headInst, 0, 1.56, 0);
        place(scleraInst, 0, 1.56, 0);
        place(detailInst, 0, 1.56, 0);
        place(lipsInst, 0, 1.56, 0);

        if (tr.isFemale) {
          place(headInst, 0, 1.56, 0.010);
          place(scleraInst, 0, 1.56, 0.010);
          place(detailInst, 0, 1.56, 0.010);
          place(lipsInst, 0, 1.56, 0.010);
          zeroScale(torsoInst, i);
          zeroScale(shirtTorsoInst, i);
          zeroScale(suitJacketInst, i);
          zeroScale(izarInst, i);
          zeroScale(thobeInst, i);
          zeroScale(trouserPelvisInst, i);
          place(trouserLegLInst, 0.072, 0.80, 0, swing * 0.14, 0, 0, 0.74, 1.0, 0.74);
          place(trouserLegRInst, -0.072, 0.80, 0, -swing * 0.14, 0, 0, 0.74, 1.0, 0.74);
          zeroScale(hairInst, i);
          zeroScale(taqiyahInst, i);
          zeroScale(shemaghInst, i);
          zeroScale(agalInst, i);
          zeroScale(beardInst, i);
          place(abayaInst, 0, 0, 0);
          place(hijabInst, 0, 1.56, 0.010);
          place(khimarInst, 0, 1.345, 0);
          place(niqabInst, 0, 1.56, 0.010, 0, 0, 0, showNiqab, showNiqab, showNiqab);
          zeroScale(legLInst, i);
          zeroScale(legRInst, i);
          placeFootwear(0, 0, swing * 0.14, true);
          place(armLInst, armX, 1.348, 0, armRxL, 0, 0.06);
          place(armRInst, -armX, 1.348, 0, armRxR, 0, -0.06);
          zeroScale(shortSleeveLInst, i);
          zeroScale(shortSleeveRInst, i);
          place(handLInst, armX, 1.348, 0, armRxL, 0, 0.06);
          place(handRInst, -armX, 1.348, 0, armRxR, 0, -0.06);
        } else {
          zeroScale(abayaInst, i);
          zeroScale(hijabInst, i);
          zeroScale(khimarInst, i);
          zeroScale(niqabInst, i);
          placeTorso(1.16, 0, 0);
          if (tr.isIhram) {
            place(izarInst, 0, 0, 0);
            zeroScale(thobeInst, i);
            zeroScale(trouserPelvisInst, i);
            zeroScale(trouserLegLInst, i);
            zeroScale(trouserLegRInst, i);
          } else if (usesTrousers) {
            zeroScale(izarInst, i);
            zeroScale(thobeInst, i);
            place(trouserPelvisInst, 0, 0, 0);
            place(trouserLegLInst, 0.092, 0.80, 0, swing, 0, 0);
            place(trouserLegRInst, -0.092, 0.80, 0, -swing, 0, 0);
          } else {
            zeroScale(izarInst, i);
            place(thobeInst, 0, 0, 0);
            zeroScale(trouserPelvisInst, i);
            zeroScale(trouserLegLInst, i);
            zeroScale(trouserLegRInst, i);
          }
          place(hairInst, 0, 1.56, 0, 0, 0, 0, showHair, showHair, showHair);
          place(taqiyahInst, 0, 1.564, 0, 0, 0, 0, showTaqiyah, showTaqiyah, showTaqiyah);
          place(shemaghInst, 0, 1.56, 0, 0, 0, 0, showShemagh, showShemagh, showShemagh);
          place(agalInst, 0, 1.56, 0, 0, 0, 0, showShemagh, showShemagh, showShemagh);
          place(beardInst, 0, 1.56, 0);
          if (usesTrousers) {
            zeroScale(legLInst, i);
            zeroScale(legRInst, i);
          } else {
            place(legLInst, 0.092, 0.80, 0, swing, 0, 0);
            place(legRInst, -0.092, 0.80, 0, -swing, 0, 0);
          }
          placeFootwear(0, 0, swing, true);
          place(armLInst, 0.19, 1.38, 0, armRxL, 0, 0.06);
          place(armRInst, -0.19, 1.38, 0, armRxR, 0, -0.06);
          place(shortSleeveLInst, 0.19, 1.38, 0, armRxL, 0, 0.06, ss, ss, ss);
          place(shortSleeveRInst, -0.19, 1.38, 0, armRxR, 0, -0.06, ss, ss, ss);
          place(handLInst, 0.19, 1.38, 0, armRxL, 0, 0.06);
          place(handRInst, -0.19, 1.38, 0, armRxR, 0, -0.06);
        }
      }
      allInst.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
      });
    };

    writeAll(0);
    return { updateCrowd: writeAll };
  };

  // =========================================================================
  // SITE 1: مِشعر منى (MINA VALLEY + MASJID AL-KHAYF + HADY + HALQ PAVILIONS)
  // =========================================================================
  const minaGroup = new THREE.Group();
  minaGroup.visible = false;
  root.add(minaGroup);

  const minaFloor = new THREE.Mesh(track(new THREE.CircleGeometry(460, 48)), desertFloorMat);
  minaFloor.rotation.x = -Math.PI / 2;
  minaFloor.receiveShadow = !isSoftwareGl;
  minaFloor.userData.noCameraOcclusion = true;
  minaGroup.add(minaFloor);

  // Pedestrian paved avenues with granite sidewalks through Mina tent blocks
  [-28, 0, 28].forEach((ax) => {
    const road = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, 0.08, 230)), asphaltRoadMat);
    road.position.set(ax, 0.04, 0);
    road.receiveShadow = !isSoftwareGl;
    road.userData.noCameraOcclusion = true;
    const curbL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.14, 230)), curbStoneMat);
    curbL.position.set(ax - 5.0, 0.07, 0);
    curbL.userData.noCameraOcclusion = true;
    const curbR = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.14, 230)), curbStoneMat);
    curbR.position.set(ax + 5.0, 0.07, 0);
    curbR.userData.noCameraOcclusion = true;
    minaGroup.add(road, curbL, curbR);
  });
  [-45, 0, 45].forEach((az) => {
    const crossRoad = new THREE.Mesh(track(new THREE.BoxGeometry(200, 0.08, 7.5)), asphaltRoadMat);
    crossRoad.position.set(0, 0.04, az);
    crossRoad.userData.noCameraOcclusion = true;
    minaGroup.add(crossRoad);
  });

  // Signature White Fireproof Tents of Mina (with arched doorways & roof finials)
  const tentBaseGeo = track(new THREE.BoxGeometry(7.2, 2.7, 7.2));
  const tentRoofGeo = track(new THREE.ConeGeometry(5.5, 3.2, 4));
  tentRoofGeo.rotateY(Math.PI / 4);
  const tentStripeGeo = track(new THREE.BoxGeometry(7.35, 0.32, 7.35));
  const tentDoorGeo = track(new THREE.BoxGeometry(1.5, 2.0, 7.38));

  const tentPositions: Array<[number, number]> = [];
  const blockXs = [-56, -44, -16, 16, 44, 56];
  const blockZs = [-72, -62, -52, -32, -22, -12, 12, 22, 32, 52, 62, 72];
  for (const bx of blockXs) {
    for (const bz of blockZs) {
      // Leave space for Masjid Al-Khayf at southern mountain base
      if (bz <= -46 && Math.abs(bx) < 34) continue;
      // Leave central plaza clear around (0, 14)
      if (Math.abs(bx) < 14 && bz > 2 && bz < 30) continue;
      // Leave space for Hady Pavilion at (+16, +12..24) and Halq Pavilion at (-16, -24..-10)
      if (bx === 16 && (bz === 12 || bz === 22)) continue;
      if (bx === -16 && (bz === -22 || bz === -12)) continue;
      tentPositions.push([bx, bz]);
    }
  }

  const tentBaseInst = track(new THREE.InstancedMesh(tentBaseGeo, tentMat, tentPositions.length));
  const tentRoofInst = track(new THREE.InstancedMesh(tentRoofGeo, tentMat, tentPositions.length));
  const tentTrimInst = track(new THREE.InstancedMesh(tentStripeGeo, tentTrimMat, tentPositions.length));
  const tentDoorInst = track(new THREE.InstancedMesh(tentDoorGeo, tentDoorMat, tentPositions.length));
  const _tDummy = new THREE.Object3D();
  tentPositions.forEach(([tx, tz], i) => {
    _tDummy.position.set(tx, 1.35, tz);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    tentBaseInst.setMatrixAt(i, _tDummy.matrix);

    _tDummy.position.set(tx, 2.7 + 1.6, tz);
    _tDummy.updateMatrix();
    tentRoofInst.setMatrixAt(i, _tDummy.matrix);

    _tDummy.position.set(tx, 2.68, tz);
    _tDummy.updateMatrix();
    tentTrimInst.setMatrixAt(i, _tDummy.matrix);

    _tDummy.position.set(tx, 1.0, tz);
    _tDummy.updateMatrix();
    tentDoorInst.setMatrixAt(i, _tDummy.matrix);
  });
  [tentBaseInst, tentRoofInst, tentTrimInst, tentDoorInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = !isSoftwareGl;
    im.receiveShadow = !isSoftwareGl;
    minaGroup.add(im);
  });

  // Masjid Al-Khayf (مسجد الخيف) with Full Pointed-Arch Colonnade & Courtyard
  const khayfGroup = new THREE.Group();
  khayfGroup.position.set(0, 0, -64);
  minaGroup.add(khayfGroup);

  const khayfPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(56, 0.7, 40)), whiteMarbleMat);
  khayfPlinth.position.set(0, 0.35, 4);
  khayfPlinth.userData.noCameraOcclusion = true;
  const khayfHall = new THREE.Mesh(track(new THREE.BoxGeometry(46, 9.5, 22)), stoneMat);
  khayfHall.position.set(0, 5.2, -1);
  const khayfWindows = new THREE.Mesh(track(new THREE.BoxGeometry(40, 4.2, 22.3)), mashrabiyaMat);
  khayfWindows.position.set(0, 5.8, -1);
  const khayfParapet = new THREE.Mesh(track(new THREE.BoxGeometry(47.4, 1.2, 23.4)), whiteMarbleMat);
  khayfParapet.position.set(0, 10.2, -1);
  const khayfPortal = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 11.4, 2.6)), whiteMarbleMat);
  khayfPortal.position.set(0, 5.9, 10.6);
  const khayfPortalTrim = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 8.2, 2.8)), goldMat);
  khayfPortalTrim.position.set(0, 4.5, 10.65);
  const khayfCourtyardCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(38, 0.06, 11.5)), carpetMat);
  khayfCourtyardCarpet.position.set(0, 0.72, 16.8);
  khayfCourtyardCarpet.userData.noCameraOcclusion = true;
  khayfGroup.add(
    khayfPlinth,
    khayfHall,
    khayfWindows,
    khayfParapet,
    khayfPortal,
    khayfPortalTrim,
    khayfCourtyardCarpet
  );
  buildArcadeColonnade(khayfGroup, 7, 6.2, 8.8, 12.2, 1.4);

  const khayfDome = createSaudiRibbedDome(archCtx, 5.2, 5.6, { domeMat: greenDomeMat });
  khayfDome.position.set(0, 10.6, -1);
  khayfGroup.add(khayfDome);
  [-13, 13].forEach((dx) => {
    const subDome = createSaudiRibbedDome(archCtx, 3.0, 3.3, { domeMat });
    subDome.position.set(dx, 10.6, -1);
    khayfGroup.add(subDome);
  });
  [-21, 21].forEach((mx) => {
    khayfGroup.add(buildMinaret(mx, 13, 'classic', 0.72));
  });
  const khayfSign = buildSignPost('مسجد الخيف — مِشعر منى', 'Masjid Al-Khayf • Mina Valley', '#065f46', 11, 3.4, 3.2);
  khayfSign.position.set(-20.5, 0, 20.5);
  khayfSign.rotation.y = 0.24;
  khayfGroup.add(khayfSign);

  // Dedicated Mina Saudi Hady & Adahi Project Building (at x = 18, z = 16) — organized Islamic facility
  const hadyGroup = new THREE.Group();
  hadyGroup.position.set(18, 0, 16);
  minaGroup.add(hadyGroup);

  const hadyFloor = new THREE.Mesh(track(new THREE.BoxGeometry(18, 0.36, 16)), whiteMarbleMat);
  hadyFloor.position.set(0, 0.18, 0.5);
  hadyFloor.userData.noCameraOcclusion = true;

  const hadyMainHall = new THREE.Mesh(track(new THREE.BoxGeometry(13.6, 6.2, 7.6)), stoneMat);
  hadyMainHall.position.set(0, 3.45, -2.6);
  const hadyWindows = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 2.4, 7.8)), mashrabiyaMat);
  hadyWindows.position.set(0, 4.1, -2.6);
  const hadyParapet = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.7, 8.4)), whiteMarbleMat);
  hadyParapet.position.set(0, 6.85, -2.6);
  const hadyEntranceFrame = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 5.4, 1.2)), whiteMarbleMat);
  hadyEntranceFrame.position.set(0, 3.05, 1.45);
  const hadyEntranceDoor = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 4.0, 1.35)), greenDomeMat);
  hadyEntranceDoor.position.set(0, 2.35, 1.5);
  const hadyEntranceArch = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.45, 1.45)), goldMat);
  hadyEntranceArch.position.set(0, 4.5, 1.5);

  const hadyDome = createSaudiRibbedDome(archCtx, 2.5, 2.7, { domeMat: greenDomeMat });
  hadyDome.position.set(0, 7.2, -2.6);

  const hadyFasciaTex = track(
    makeCanvasSignTexture(
      'مشروع المملكة للإفادة من الهدي والأضاحي',
      'Saudi Project for Utilization of Hady & Adahi',
      '#065f46',
      '#fbbf24',
      '#ffffff',
      maxAniso
    )
  );
  const hadyFasciaMat = track(
    new THREE.MeshStandardMaterial({ map: hadyFasciaTex, roughness: 0.4, metalness: 0.08 })
  );
  const hadyFasciaBoard = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 2.1, 0.28)), hadyFasciaMat);
  hadyFasciaBoard.position.set(0, 5.9, 1.6);

  hadyGroup.add(
    hadyFloor,
    hadyMainHall,
    hadyWindows,
    hadyParapet,
    hadyEntranceFrame,
    hadyEntranceDoor,
    hadyEntranceArch,
    hadyDome,
    hadyFasciaBoard
  );

  const hadyPillarGeo = track(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 8));
  [
    [-5.6, 2.8],
    [-2.4, 2.8],
    [2.4, 2.8],
    [5.6, 2.8],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(hadyPillarGeo, whiteMarbleMat);
    p.position.set(px, 2.7, pz);
    hadyGroup.add(p);
  });
  const hadyPorticoRoof = new THREE.Mesh(track(new THREE.BoxGeometry(12.8, 0.5, 2.8)), whiteMarbleMat);
  hadyPorticoRoof.position.set(0, 5.2, 2.2);
  hadyGroup.add(hadyPorticoRoof);

  const hadySign = buildSignPost(
    'مشروع المملكة للإفادة من الهدي والأضاحي',
    'Hady & Adahi Center • Mina',
    '#065f46',
    10.4,
    2.9,
    2.8
  );
  hadySign.position.set(-10.8, 0, 5.2);
  hadySign.rotation.y = 0.28;
  hadyGroup.add(hadySign);
  void woodFenceMat;
  void woolWhiteMat;

  // Dedicated Mina Halq & Taqsir Pavilion (at x = -18, z = -14) for Minor Tahallul
  const halqGroup = new THREE.Group();
  halqGroup.position.set(-18, 0, -14);
  minaGroup.add(halqGroup);

  const halqBase = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 7.6, 0.4, 8)), whiteMarbleMat);
  halqBase.position.y = 0.2;
  halqBase.userData.noCameraOcclusion = true;
  const halqRoof = new THREE.Mesh(track(new THREE.ConeGeometry(7.6, 2.6, 8)), domeMat);
  halqRoof.position.y = 6.2;
  const halqRing = new THREE.Mesh(track(new THREE.TorusGeometry(6.8, 0.2, 8, 24)), goldMat);
  halqRing.rotation.x = Math.PI / 2;
  halqRing.position.y = 4.9;
  halqGroup.add(halqBase, halqRoof, halqRing);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(hadyPillarGeo, whiteMarbleMat);
    col.position.set(Math.cos(a) * 5.8, 2.8, Math.sin(a) * 5.8);
    halqGroup.add(col);
  }
  const halqSign = buildSignPost('منطقة الحلق والتقصير', 'Halq & Taqsir Pavilion • Tahallul', '#92400e', 8.2, 2.7, 3.0);
  halqSign.position.set(10.5, 0, 4.2);
  halqSign.rotation.y = -0.25;
  halqGroup.add(halqSign);

  // Mina Avenue Palm Trees & Street Lamps (widened clear of x=0 camera corridor)
  buildPalmCluster(minaGroup, [
    [-10.5, -34],
    [10.5, -34],
    [-10.5, 0],
    [10.5, 0],
    [-10.5, 36],
    [10.5, 36],
    [-22, 34],
    [22, -34],
  ]);

  const minaLampLights: THREE.PointLight[] = [];
  const lampPoleGeo = track(new THREE.CylinderGeometry(0.14, 0.2, 6.2, 8));
  const lampHeadGeo = track(new THREE.SphereGeometry(0.42, 8, 8));
  [
    [-24, -22],
    [24, -22],
    [-24, 22],
    [24, 22],
    [-6.5, -34],
    [6.5, 34],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(lampPoleGeo, darkMarbleMat);
    pole.position.set(lx, 3.1, lz);
    const bulb = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    bulb.position.set(lx, 6.4, lz);
    minaGroup.add(pole, bulb);
  });
  const minaWarmLight = new THREE.PointLight(0xfde68a, 1.5, 110, 1.2);
  minaWarmLight.position.set(0, 14, -40);
  minaGroup.add(minaWarmLight);
  minaLampLights.push(minaWarmLight);

  // Full 360° Mountains framing Mina Valley (no open cut-off edges)
  buildMountainRange(minaGroup, [
    { x: -118, z: -85, rx: 48, rz: 50, h: 66 },
    { x: -124, z: -20, rx: 52, rz: 54, h: 74 },
    { x: -118, z: 45, rx: 48, rz: 52, h: 62 },
    { x: -114, z: 108, rx: 52, rz: 50, h: 60 },
    { x: 118, z: -85, rx: 48, rz: 50, h: 68 },
    { x: 124, z: -15, rx: 54, rz: 56, h: 78 },
    { x: 118, z: 50, rx: 48, rz: 50, h: 64 },
    { x: 114, z: 110, rx: 50, rz: 48, h: 58 },
    { x: -60, z: -122, rx: 58, rz: 44, h: 64 },
    { x: 0, z: -128, rx: 66, rz: 46, h: 72 },
    { x: 60, z: -122, rx: 58, rz: 44, h: 65 },
    { x: -60, z: 134, rx: 58, rz: 46, h: 60 },
    { x: 0, z: 140, rx: 64, rz: 48, h: 66 },
    { x: 60, z: 134, rx: 58, rz: 46, h: 62 },
  ]);

  const minaCrowdSeeds: MashairCrowdSeed[] = [];
  for (let i = 0; i < 48; i++) {
    const lane = i % 3 === 0 ? -28 : i % 3 === 1 ? 0 : 28;
    const zPos = -38 + ((i * 7.3) % 86);
    minaCrowdSeeds.push({
      x: lane + ((i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.8)),
      y: 0.08,
      z: zPos,
      yaw: i % 2 === 0 ? 0 : Math.PI,
      isFemale: i % 3 === 2,
      phase: i * 0.7,
      walkRadius: i % 4 === 0 ? 1.8 : 0,
      speed: 0.32,
    });
  }
  // Worshippers praying in congregation on Masjid Al-Khayf courtyard carpet (clear of hero center x=0)
  [-13, -9.5, -6, 6, 9.5, 13].forEach((kx, idx) => {
    minaCrowdSeeds.push({
      x: kx,
      y: 0.75,
      z: idx % 2 === 0 ? -48.5 : -45.5,
      yaw: Math.PI,
      isFemale: false,
      praying: true,
      phase: idx * 0.08,
    });
  });
  const minaCrowd = createStaticOrGentleCrowd(minaGroup, minaCrowdSeeds, true);

  // =========================================================================
  // SITE 2: مِشعر عرفات (ARAFAT PLAIN + JABAL AL-RAHMAH + MASJID NAMIRAH + BOUNDARY)
  // =========================================================================
  const arafatGroup = new THREE.Group();
  arafatGroup.visible = false;
  root.add(arafatGroup);

  const arafatFloor = new THREE.Mesh(track(new THREE.CircleGeometry(460, 48)), desertFloorMat);
  arafatFloor.rotation.x = -Math.PI / 2;
  arafatFloor.receiveShadow = !isSoftwareGl;
  arafatFloor.userData.noCameraOcclusion = true;
  arafatGroup.add(arafatFloor);

  // Jabal al-Rahmah (جبل الرحمة) — Sculpted Granite Rock Formation + Stone Stairway + Handrails + Obelisk
  const jabalGroup = new THREE.Group();
  jabalGroup.position.set(14, 0, -14);
  arafatGroup.add(jabalGroup);

  const boulderGeo = track(new THREE.DodecahedronGeometry(1, 1));
  const boulderSeeds: Array<[number, number, number, number, number, number]> = [];
  for (let ring = 0; ring < 3; ring++) {
    const rad = ring === 0 ? 28 : ring === 1 ? 19 : 11;
    const yBase = ring === 0 ? 3.8 : ring === 1 ? 11.2 : 17.5;
    const count = ring === 0 ? 18 : ring === 1 ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.35;
      // Leave front (+Z) stairway opening clear
      if (Math.sin(ang) > 0.78 && Math.abs(Math.cos(ang)) < 0.34) continue;
      boulderSeeds.push([
        Math.cos(ang) * rad,
        yBase,
        Math.sin(ang) * rad,
        5.5 - ring * 1.1 + (i % 3) * 0.9,
        4.6 - ring * 0.6 + (i % 2) * 1.2,
        5.2 - ring * 0.9,
      ]);
    }
  }
  const boulderInst = track(new THREE.InstancedMesh(boulderGeo, mountainMat, boulderSeeds.length));
  boulderSeeds.forEach(([bx, by, bz, sx, sy, sz], idx) => {
    _tDummy.position.set(bx, by, bz);
    _tDummy.rotation.set(idx * 0.3, idx * 0.9, idx * 0.2);
    _tDummy.scale.set(sx, sy, sz);
    _tDummy.updateMatrix();
    boulderInst.setMatrixAt(idx, _tDummy.matrix);
  });
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  jabalGroup.add(boulderInst);

  const hillTier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(23, 33, 9.5, 11)), mountainMat);
  hillTier1.position.y = 4.75;
  const hillTier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(13.5, 22, 8.5, 10)), mountainMat);
  hillTier2.position.y = 13.5;
  const hillSummit = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 12.5, 5.2, 9)), mountainMat);
  hillSummit.position.y = 20.1;
  const summitPlaza = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 7.6, 0.55, 14)), whiteMarbleMat);
  summitPlaza.position.y = 22.8;
  // Stepped pedestal & iconic white obelisk pillar (شاخصة جبل الرحمة البيضاء)
  const obeliskBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.9, 2.8)), whiteMarbleMat);
  obeliskBase.position.y = 23.4;
  const rahmahPillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 7.6, 1.45)), whiteMarbleMat);
  rahmahPillar.position.y = 27.6;
  const rahmahBand = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.35, 1.58)), goldMat);
  rahmahBand.position.y = 29.8;
  const rahmahCap = new THREE.Mesh(track(new THREE.ConeGeometry(1.15, 1.6, 4)), whiteMarbleMat);
  rahmahCap.rotation.y = Math.PI / 4;
  rahmahCap.position.y = 32.1;

  // Stone stairway + handrails ascending the front (+Z) face of Jabal al-Rahmah
  const railPostGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6));
  for (let s = 0; s < 14; s++) {
    const sy = 0.6 + s * 1.55;
    const sz = 29.5 - s * 1.65;
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 0.7, 1.75)), warmGraniteMat);
    step.position.set(0, sy, sz);
    jabalGroup.add(step);
    if (s % 2 === 0) {
      [-2.15, 2.15].forEach((rx) => {
        const post = new THREE.Mesh(railPostGeo, whiteMarbleMat);
        post.position.set(rx, sy + 0.85, sz);
        jabalGroup.add(post);
      });
    }
  }
  jabalGroup.add(
    hillTier1,
    hillTier2,
    hillSummit,
    summitPlaza,
    obeliskBase,
    rahmahPillar,
    rahmahBand,
    rahmahCap
  );

  const jabalSign = buildSignPost('جبل الرحمة — عرفات', 'Jabal al-Rahmah • Plain of Arafat', '#0f766e', 10, 3.2, 3.0);
  jabalSign.position.set(27, 0, 18);
  jabalSign.rotation.y = -0.25;
  arafatGroup.add(jabalSign);

  // Masjid Namirah (مسجد نمرة) on the western edge of Arafat with Full Pointed-Arch Arcade
  const namirahGroup = new THREE.Group();
  namirahGroup.position.set(-76, 0, 6);
  namirahGroup.rotation.y = Math.PI / 2;
  arafatGroup.add(namirahGroup);

  const namirahPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(68, 0.8, 42)), whiteMarbleMat);
  namirahPlinth.position.set(0, 0.4, 2);
  namirahPlinth.userData.noCameraOcclusion = true;
  const namirahHall = new THREE.Mesh(track(new THREE.BoxGeometry(58, 11.0, 26)), stoneMat);
  namirahHall.position.set(0, 6.2, -2);
  const namirahWindows = new THREE.Mesh(track(new THREE.BoxGeometry(52, 4.6, 26.3)), mashrabiyaMat);
  namirahWindows.position.set(0, 6.8, -2);
  const namirahRoofTrim = new THREE.Mesh(track(new THREE.BoxGeometry(59.4, 1.2, 27.4)), whiteMarbleMat);
  namirahRoofTrim.position.set(0, 12.1, -2);
  const namirahPortal = new THREE.Mesh(track(new THREE.BoxGeometry(10.5, 13.0, 2.8)), whiteMarbleMat);
  namirahPortal.position.set(0, 6.8, 11.6);
  const namirahCourtyardCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(48, 0.06, 9.5)), carpetMat);
  namirahCourtyardCarpet.position.set(0, 0.82, 16.5);
  namirahCourtyardCarpet.userData.noCameraOcclusion = true;
  namirahGroup.add(
    namirahPlinth,
    namirahHall,
    namirahWindows,
    namirahRoofTrim,
    namirahPortal,
    namirahCourtyardCarpet
  );
  buildArcadeColonnade(namirahGroup, 9, 6.0, 9.5, 13.2, 1.5);

  const namirahCenterDome = createSaudiRibbedDome(archCtx, 5.4, 5.8, { domeMat });
  namirahCenterDome.position.set(0, 12.6, -2);
  namirahGroup.add(namirahCenterDome);
  [-16, 16].forEach((dx) => {
    const d = createSaudiRibbedDome(archCtx, 3.4, 3.6, { domeMat });
    d.position.set(dx, 12.6, -2);
    namirahGroup.add(d);
  });
  [-26, 26].forEach((mx) => {
    namirahGroup.add(buildMinaret(mx, 15, 'classic', 0.85));
    namirahGroup.add(buildMinaret(mx * 0.65, -14, 'small', 0.85));
  });

  const namirahSign = buildSignPost('مسجد نمرة — حدود عرفات', 'Masjid Namirah • Arafat Boundary', '#047857', 11, 3.4, 3.2);
  namirahSign.position.set(-44, 0, 26);
  arafatGroup.add(namirahSign);

  // Arafat Boundary Pillars (أعلام حدود عرفات الصفراء والبيضاء)
  const boundaryCoords: Array<[number, number]> = [
    [-46, 48],
    [-46, -34],
    [64, -44],
    [64, 48],
  ];
  boundaryCoords.forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    const bBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 1.2, 1.6)), whiteMarbleMat);
    bBase.position.y = 0.6;
    const bShaft = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 5.4, 1.0)), yellowPaintMat);
    bShaft.position.y = 3.9;
    const bTop = new THREE.Mesh(track(new THREE.ConeGeometry(0.85, 1.4, 4)), whiteMarbleMat);
    bTop.rotation.y = Math.PI / 4;
    bTop.position.y = 7.3;
    bg.add(bBase, bShaft, bTop);
    arafatGroup.add(bg);
  });

  // Arafat Neem Trees & Palm Oasis
  const treeCoords: Array<[number, number]> = [
    [-22, 34],
    [-10, 44],
    [8, 48],
    [32, 36],
    [46, 18],
    [-34, -22],
    [-16, -38],
    [38, -42],
    [54, -18],
    [60, 12],
    [-40, 48],
    [22, 58],
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7));
  const canopyGeo = track(new THREE.SphereGeometry(2.6, 9, 8));
  const trunkInst = track(new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length));
  const canopyInst = track(new THREE.InstancedMesh(canopyGeo, foliageMat, treeCoords.length));
  treeCoords.forEach(([tx, tz], idx) => {
    _tDummy.position.set(tx, 1.6, tz);
    _tDummy.rotation.set(0, idx * 0.8, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    trunkInst.setMatrixAt(idx, _tDummy.matrix);

    _tDummy.position.set(tx, 4.2, tz);
    _tDummy.scale.set(1.15, 0.78, 1.15);
    _tDummy.updateMatrix();
    canopyInst.setMatrixAt(idx, _tDummy.matrix);
  });
  [trunkInst, canopyInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    arafatGroup.add(im);
  });
  buildPalmCluster(arafatGroup, [
    [-28, 14],
    [-28, 28],
    [40, 26],
    [42, -6],
  ]);

  // Arafat pilgrim shade tents
  const arafatTentCoords: Array<[number, number]> = [];
  for (let gx = -32; gx <= 72; gx += 16) {
    for (let gz = 54; gz <= 84; gz += 15) {
      arafatTentCoords.push([gx, gz]);
    }
  }
  const aTentBase = track(new THREE.InstancedMesh(tentBaseGeo, tentMat, arafatTentCoords.length));
  const aTentRoof = track(new THREE.InstancedMesh(tentRoofGeo, tentMat, arafatTentCoords.length));
  arafatTentCoords.forEach(([tx, tz], i) => {
    _tDummy.position.set(tx, 1.35, tz);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1.1, 0.95, 1.1);
    _tDummy.updateMatrix();
    aTentBase.setMatrixAt(i, _tDummy.matrix);
    _tDummy.position.set(tx, 4.1, tz);
    _tDummy.updateMatrix();
    aTentRoof.setMatrixAt(i, _tDummy.matrix);
  });
  [aTentBase, aTentRoof].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    arafatGroup.add(im);
  });

  // Full 360° distant Arafat mountains
  buildMountainRange(arafatGroup, [
    { x: -145, z: -115, rx: 56, rz: 54, h: 68 },
    { x: -152, z: -40, rx: 52, rz: 58, h: 62 },
    { x: -145, z: 50, rx: 54, rz: 58, h: 60 },
    { x: -135, z: 125, rx: 56, rz: 50, h: 58 },
    { x: -60, z: -138, rx: 64, rz: 48, h: 72 },
    { x: 25, z: -140, rx: 68, rz: 50, h: 76 },
    { x: 112, z: -115, rx: 58, rz: 52, h: 70 },
    { x: 148, z: -32, rx: 56, rz: 60, h: 68 },
    { x: 144, z: 58, rx: 52, rz: 56, h: 62 },
    { x: 118, z: 132, rx: 54, rz: 48, h: 58 },
    { x: 30, z: 148, rx: 66, rz: 48, h: 56 },
    { x: -55, z: 145, rx: 62, rz: 48, h: 54 },
  ]);

  const arafatCrowdSeeds: MashairCrowdSeed[] = [];
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const rad = 33 + (i % 4) * 6.5;
    const cx = 14 + Math.cos(angle) * rad;
    const cz = -14 + Math.sin(angle) * rad;
    if (Math.hypot(cx - -4, cz - 28) < 4.5) continue;
    arafatCrowdSeeds.push({
      x: cx,
      y: 0.02,
      z: cz,
      yaw: Math.atan2(-76 - cx, 6 - cz),
      isFemale: i % 3 === 1,
      raisingHands: true,
      phase: i * 0.45,
    });
  }
  const arafatCrowd = createStaticOrGentleCrowd(arafatGroup, arafatCrowdSeeds);

  // =========================================================================
  // SITE 3: مِشعر مزدلفة (MUZDALIFAH NIGHT VALLEY + CRESCENT MOON + PEBBLES)
  // =========================================================================
  const muzdalifahGroup = new THREE.Group();
  muzdalifahGroup.visible = false;
  root.add(muzdalifahGroup);

  const muzdalifahFloorMat = track(
    new THREE.MeshStandardMaterial({ map: muzdalifahGravelTex, roughness: 0.94, metalness: 0.03 })
  );
  const muzFloor = new THREE.Mesh(track(new THREE.CircleGeometry(460, 48)), muzdalifahFloorMat);
  muzFloor.rotation.x = -Math.PI / 2;
  muzFloor.receiveShadow = !isSoftwareGl;
  muzFloor.userData.noCameraOcclusion = true;
  muzdalifahGroup.add(muzFloor);

  // Starry Night Sky Canopy + Glowing 3D Crescent Moon
  const starCount = 750;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((Math.sin(i * 19.31) * 43758.5) % 1) * Math.PI * 2;
    const phi = 0.14 + Math.abs((Math.cos(i * 41.73) * 19842.1) % 1) * (Math.PI * 0.42);
    const r = 210;
    starPositions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPositions[i * 3 + 1] = Math.sin(phi) * r;
    starPositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = track(
    new THREE.PointsMaterial({ color: 0xfef9c3, size: 1.7, sizeAttenuation: true, transparent: true, opacity: 0.94 })
  );
  const starField = new THREE.Points(starGeo, starMat);
  starField.visible = false;
  root.add(starField);

  // Sculpted Glowing Crescent Moon for Night Sky
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-68, 96, -135);
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 9.5, 0.4, Math.PI * 1.65, false);
  moonShape.absarc(3.8, 1.2, 7.6, Math.PI * 1.55, 0.5, true);
  const moonMesh = new THREE.Mesh(
    track(new THREE.ShapeGeometry(moonShape, 18)),
    track(new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide }))
  );
  moonGroup.add(moonMesh);
  moonGroup.visible = false;
  root.add(moonGroup);

  // Masjid Al-Mash'ar Al-Haram (مسجد المشعر الحرام) with Full Pointed-Arch Colonnade
  const masharHaramGroup = new THREE.Group();
  masharHaramGroup.position.set(0, 0, -38);
  muzdalifahGroup.add(masharHaramGroup);

  const mhPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(56, 0.7, 34)), whiteMarbleMat);
  mhPlinth.position.set(0, 0.35, 2);
  mhPlinth.userData.noCameraOcclusion = true;
  const mhHall = new THREE.Mesh(track(new THREE.BoxGeometry(46, 9.0, 20)), whiteMarbleMat);
  mhHall.position.set(0, 5.0, -1);
  const mhWindows = new THREE.Mesh(track(new THREE.BoxGeometry(40, 4.0, 20.3)), mashrabiyaMat);
  mhWindows.position.set(0, 5.2, -1);
  const mhTrim = new THREE.Mesh(track(new THREE.BoxGeometry(47.4, 1.1, 21.4)), goldMat);
  mhTrim.position.set(0, 9.8, -1);
  const mhPortal = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 10.6, 2.4)), whiteMarbleMat);
  mhPortal.position.set(0, 5.5, 9.8);
  masharHaramGroup.add(mhPlinth, mhHall, mhWindows, mhTrim, mhPortal);
  buildArcadeColonnade(masharHaramGroup, 7, 6.2, 8.2, 11.4, 1.4);

  const mhDome = createSaudiRibbedDome(archCtx, 4.6, 5.0, { domeMat });
  mhDome.position.set(0, 10.2, -1);
  masharHaramGroup.add(mhDome);
  [-18, 18].forEach((mx) => {
    masharHaramGroup.add(buildMinaret(mx, 11, 'classic', 0.72));
  });
  const mhLight = new THREE.PointLight(0xfde68a, 3.0, 110, 1.1);
  mhLight.position.set(0, 14, 14);
  masharHaramGroup.add(mhLight);

  const mhSign = buildSignPost('مسجد المشعر الحرام — مزدلفة', 'Masjid Al-Mash‘ar Al-Haram • Muzdalifah', '#1e293b', 11, 3.4, 3.0);
  mhSign.position.set(-20.5, 0, 19);
  mhSign.rotation.y = 0.25;
  masharHaramGroup.add(mhSign);

  // Muzdalifah Lantern Poles & Prayer Carpets
  [
    [-18, -4],
    [18, -4],
    [-18, 18],
    [18, 18],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(lampPoleGeo, darkMarbleMat);
    pole.position.set(lx, 3.1, lz);
    const bulb = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    bulb.position.set(lx, 6.4, lz);
    muzdalifahGroup.add(pole, bulb);
  });

  const carpetPositions: Array<[number, number]> = [
    [-16, -2],
    [-16, 8],
    [16, -2],
    [16, 8],
    [-26, 16],
    [26, 16],
    [-12, 24],
    [14, 24],
    [0, 6],
  ];
  const carpetGeo = track(new THREE.BoxGeometry(5.6, 0.05, 3.8));
  carpetPositions.forEach(([cx, cz]) => {
    const matMesh = new THREE.Mesh(carpetGeo, carpetMat);
    matMesh.position.set(cx, 0.03, cz);
    matMesh.userData.noCameraOcclusion = true;
    muzdalifahGroup.add(matMesh);
  });

  // Interactive Pebble-Collection Spot in Muzdalifah (x = 3.2, z = 14)
  const pebbleSpotGroup = new THREE.Group();
  pebbleSpotGroup.position.set(3.2, 0.03, 14.0);
  muzdalifahGroup.add(pebbleSpotGroup);

  const pebbleRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  const pebbleRing = new THREE.Mesh(track(new THREE.RingGeometry(1.5, 1.85, 28)), pebbleRingMat);
  pebbleRing.rotation.x = -Math.PI / 2;
  pebbleRing.position.y = 0.03;
  pebbleRing.visible = false;
  pebbleRing.userData.noCameraOcclusion = true;
  pebbleSpotGroup.add(pebbleRing);

  const pebbleGlowLight = new THREE.PointLight(0xfbbf24, 1.8, 16, 1.4);
  pebbleGlowLight.position.set(0, 1.4, 0);
  pebbleSpotGroup.add(pebbleGlowLight);

  const singlePebbleGeo = track(new THREE.DodecahedronGeometry(0.032, 0));
  const pebbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.78, metalness: 0.08 })
  );
  const pebbleClusterInst = track(new THREE.InstancedMesh(singlePebbleGeo, pebbleMat, 36));
  pebbleClusterInst.userData.noCameraOcclusion = true;
  for (let i = 0; i < 36; i++) {
    const a = i * 2.39996;
    const r = 0.12 + Math.sqrt(i / 36) * 0.95;
    _tDummy.position.set(Math.cos(a) * r, 0.028, Math.sin(a) * r);
    _tDummy.rotation.set(i * 0.5, i * 0.9, 0);
    _tDummy.scale.setScalar(0.85 + (i % 4) * 0.12);
    _tDummy.updateMatrix();
    pebbleClusterInst.setMatrixAt(i, _tDummy.matrix);
  }
  pebbleClusterInst.instanceMatrix.needsUpdate = true;
  pebbleClusterInst.computeBoundingSphere();
  pebbleSpotGroup.add(pebbleClusterInst);

  const pebbleSpotSign = buildSignPost('التقاط حصى الجمرات', 'Collect Jamarat Pebbles', '#92400e', 5.2, 1.8, 2.2);
  pebbleSpotSign.position.set(4.6, 0, -2.8);
  pebbleSpotSign.rotation.y = -0.25;
  pebbleSpotGroup.add(pebbleSpotSign);

  const pebbleSpotHitbox = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 16)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  pebbleSpotHitbox.position.y = 0.8;
  pebbleSpotHitbox.layers.set(1);
  pebbleSpotHitbox.userData = { action: 'pick-pebbles', noCameraOcclusion: true };
  pebbleSpotGroup.add(pebbleSpotHitbox);

  buildMountainRange(muzdalifahGroup, [
    { x: -125, z: -75, rx: 52, rz: 54, h: 64 },
    { x: -130, z: 10, rx: 56, rz: 58, h: 68 },
    { x: -120, z: 95, rx: 50, rz: 52, h: 58 },
    { x: 125, z: -75, rx: 52, rz: 54, h: 66 },
    { x: 130, z: 10, rx: 56, rz: 58, h: 70 },
    { x: 120, z: 95, rx: 50, rz: 52, h: 60 },
    { x: -65, z: -132, rx: 58, rz: 45, h: 60 },
    { x: 0, z: -136, rx: 70, rz: 45, h: 64 },
    { x: 65, z: -132, rx: 58, rz: 45, h: 60 },
    { x: -55, z: 138, rx: 58, rz: 46, h: 56 },
    { x: 0, z: 142, rx: 66, rz: 48, h: 60 },
    { x: 55, z: 138, rx: 58, rz: 46, h: 56 },
  ]);

  const muzCrowdSeeds: MashairCrowdSeed[] = [];
  for (let i = 0; i < 36; i++) {
    const cx = -24 + ((i * 9.7) % 48);
    const cz = -12 + Math.floor(i / 6) * 7.5;
    if (Math.hypot(cx - 0, cz - 14) < 6) continue;
    muzCrowdSeeds.push({
      x: cx,
      y: 0.02,
      z: cz,
      yaw: Math.PI,
      isFemale: i % 3 === 0,
      praying: i % 4 !== 0,
      raisingHands: i % 4 === 0,
      phase: i * 0.6,
    });
  }
  const muzCrowd = createStaticOrGentleCrowd(muzdalifahGroup, muzCrowdSeeds);

  // =========================================================================
  // SITE 4: منشأة الجمرات بمنى (COMPLETE MULTI-LEVEL BRIDGE + RAMPS + 3 BASINS)
  // =========================================================================
  const jamaratGroup = new THREE.Group();
  jamaratGroup.visible = false;
  root.add(jamaratGroup);

  // Desert Valley Ground below Jamarat Bridge (prevents floating void underneath)
  const jamaratValleyGround = new THREE.Mesh(track(new THREE.CircleGeometry(460, 48)), desertFloorMat);
  jamaratValleyGround.rotation.x = -Math.PI / 2;
  jamaratValleyGround.position.y = -11;
  jamaratValleyGround.userData.noCameraOcclusion = true;
  jamaratGroup.add(jamaratValleyGround);

  const jamaratDeckMat = track(
    new THREE.MeshStandardMaterial({ map: marbleTex, color: 0xe2e8f0, roughness: 0.56, metalness: 0.08 })
  );
  const jamaratConcreteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68, metalness: 0.08 })
  );
  const jamaratCanopyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const basinWallMat = track(
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xd6cfc2, roughness: 0.52, metalness: 0.08 })
  );
  const pillarShakhisMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.14 })
  );

  // Main Jamarat Bridge Platform (188m long along Z, 64m wide along X)
  const bridgeFloor = new THREE.Mesh(track(new THREE.BoxGeometry(64, 1.6, 188)), jamaratDeckMat);
  bridgeFloor.position.y = -0.8;
  bridgeFloor.receiveShadow = !isSoftwareGl;
  bridgeFloor.userData.noCameraOcclusion = true;
  jamaratGroup.add(bridgeFloor);

  // Heavy Concrete Bridge Support Piers underneath down to valley ground
  const pierGeo = track(new THREE.BoxGeometry(5.5, 11, 5.5));
  [-24, 24].forEach((px) => {
    [-76, -32, 16, 64].forEach((pz) => {
      const pier = new THREE.Mesh(pierGeo, jamaratConcreteMat);
      pier.position.set(px, -6.2, pz);
      jamaratGroup.add(pier);
    });
  });

  // Sloped Entry & Exit Pedestrian Ramps at +Z and -Z bridge ends
  const rampGeo = track(new THREE.BoxGeometry(52, 1.4, 58));
  const southRamp = new THREE.Mesh(rampGeo, jamaratDeckMat);
  southRamp.position.set(0, -5.8, 121);
  southRamp.rotation.x = 0.18;
  southRamp.userData.noCameraOcclusion = true;
  const northRamp = new THREE.Mesh(rampGeo, jamaratDeckMat);
  northRamp.position.set(0, -5.8, -121);
  northRamp.rotation.x = -0.18;
  northRamp.userData.noCameraOcclusion = true;
  jamaratGroup.add(southRamp, northRamp);

  // Side parapet barriers + pedestrian lane guide rails
  [-31.2, 31.2].forEach((px) => {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 2.2, 188)), jamaratConcreteMat);
    wall.position.set(px, 1.1, 0);
    jamaratGroup.add(wall);
  });

  // Structural Columns & Modern White Tensile Shade Canopies above the 3 Jamarat
  const colGeo = track(new THREE.CylinderGeometry(1.1, 1.25, 22, 12));
  [-26, 26].forEach((cx) => {
    [-72, -24, 24, 72].forEach((cz) => {
      const col = new THREE.Mesh(colGeo, jamaratConcreteMat);
      col.position.set(cx, 11.0, cz);
      jamaratGroup.add(col);
    });
  });

  // Overhead Canopy Ceiling Beam Lights
  const jamaratLamp = new THREE.PointLight(0xfef3c7, 1.6, 130, 1.0);
  jamaratLamp.position.set(0, 17, 0);
  jamaratGroup.add(jamaratLamp);

  const pillarConfigs: Array<{
    id: JamaratPillarId;
    z: number;
    titleAr: string;
    titleEn: string;
    badgeColor: string;
  }> = [
    {
      id: 'sughra',
      z: 48,
      titleAr: '1. الجمرة الصغرى',
      titleEn: '1. Small Jamrah (Al-Sughra)',
      badgeColor: '#0369a1',
    },
    {
      id: 'wusta',
      z: 0,
      titleAr: '2. الجمرة الوسطى',
      titleEn: '2. Middle Jamrah (Al-Wusta)',
      badgeColor: '#047857',
    },
    {
      id: 'aqabah',
      z: -48,
      titleAr: '3. جمرة العقبة الكبرى',
      titleEn: '3. Grand Jamrah (Al-Aqabah)',
      badgeColor: '#b45309',
    },
  ];

  const activeBasinHighlightRings: Record<JamaratPillarId, THREE.Mesh> = {} as Record<
    JamaratPillarId,
    THREE.Mesh
  >;
  const jamaratBasinCenters: Record<JamaratPillarId, THREE.Vector3> = {
    sughra: new THREE.Vector3(0, 1.4, 48),
    wusta: new THREE.Vector3(0, 1.4, 0),
    aqabah: new THREE.Vector3(0, 1.4, -48),
  };

  // Pool of landed chickpea-sized pebbles inside basins so thrown stones stay visible
  const landedPebbleGeo = track(new THREE.DodecahedronGeometry(0.035, 0));
  const landedPebbleGroups: Record<JamaratPillarId, THREE.Mesh[]> = {
    sughra: [],
    wusta: [],
    aqabah: [],
  };

  pillarConfigs.forEach((cfg) => {
    const pg = new THREE.Group();
    pg.position.set(0, 0, cfg.z);
    jamaratGroup.add(pg);

    const basinOuter = new THREE.Mesh(
      track(new THREE.CylinderGeometry(8.8, 9.2, 1.5, 28, 1, true)),
      basinWallMat
    );
    basinOuter.scale.set(1.45, 1, 0.85);
    basinOuter.position.y = 0.75;
    const basinRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(8.8, 0.38, 8, 32)),
      whiteMarbleMat
    );
    basinRim.rotation.x = Math.PI / 2;
    basinRim.scale.set(1.45, 0.85, 1);
    basinRim.position.y = 1.5;

    const pitFloor = new THREE.Mesh(
      track(new THREE.CircleGeometry(8.6, 28)),
      muzdalifahFloorMat
    );
    pitFloor.rotation.x = -Math.PI / 2;
    pitFloor.scale.set(1.42, 0.83, 1);
    pitFloor.position.y = 0.08;

    // Pre-existing natural pebble mound around base of Shakhis inside basin
    const moundGeo = track(new THREE.ConeGeometry(5.8, 0.55, 20));
    moundGeo.scale(1.3, 1, 0.75);
    const moundMesh = new THREE.Mesh(moundGeo, muzdalifahFloorMat);
    moundMesh.position.y = 0.25;

    // Central Jamarat Stone Wall/Pillar (الشاخص البيضاوي)
    const shakhis = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.9, 13.5, 22)),
      pillarShakhisMat
    );
    shakhis.scale.set(1.75, 1, 0.55);
    shakhis.position.y = 6.75;
    const shakhisCrown = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.7, 2.7, 0.55, 22)),
      goldMat
    );
    shakhisCrown.scale.set(1.75, 1, 0.55);
    shakhisCrown.position.y = 13.5;

    // Overhead tensile roof beams & canopy ring (raised clear of camera angles)
    const canopyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(19, 4.2, 6, 24)),
      jamaratCanopyMat
    );
    canopyRing.rotation.x = Math.PI / 2;
    canopyRing.scale.set(1.35, 0.9, 0.35);
    canopyRing.position.y = 22.0;

    // Eye-level Shakhis front plaque + basin-side standing signboard (always visible in Third-Person view)
    const shakhisFrontSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 7.6, 2.3, 0.05);
    shakhisFrontSign.position.set(0, 4.35, 1.56);
    shakhisFrontSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const basinSideSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 7.2, 2.3, 2.1);
    basinSideSign.position.set(-9.6, 0, 6.2);
    basinSideSign.rotation.y = 0.34;
    basinSideSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const overheadSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 12, 3.2, 0.1);
    overheadSign.position.set(0, 9.6, 0.2);
    overheadSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const highlightRing = new THREE.Mesh(
      track(new THREE.RingGeometry(9.6, 10.6, 36)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      )
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.scale.set(1.45, 0.85, 1);
    highlightRing.position.y = 0.09;
    highlightRing.visible = false;
    highlightRing.userData.noCameraOcclusion = true;
    activeBasinHighlightRings[cfg.id] = highlightRing;

    const basinHitbox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(11.5, 11.5, 10, 16)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    basinHitbox.scale.set(1.35, 1, 0.85);
    basinHitbox.position.y = 5;
    basinHitbox.layers.set(1);
    basinHitbox.userData = { action: 'throw-jamarat', pillar: cfg.id, noCameraOcclusion: true };

    pg.add(
      basinOuter,
      basinRim,
      pitFloor,
      moundMesh,
      shakhis,
      shakhisCrown,
      canopyRing,
      shakhisFrontSign,
      basinSideSign,
      overheadSign,
      highlightRing,
      basinHitbox
    );

    // 7 landed pebble meshes inside the basin
    for (let k = 0; k < 7; k++) {
      const lp = new THREE.Mesh(landedPebbleGeo, emissiveGoldMat);
      lp.position.set(((k - 3) * 0.95), 0.32, 3.8 + (k % 3) * 0.7);
      lp.visible = false;
      pg.add(lp);
      landedPebbleGroups[cfg.id].push(lp);
    }
  });

  // Flying 3D Chickpea-Sized Pebble Projectile
  const flyingPebble = new THREE.Mesh(
    track(new THREE.DodecahedronGeometry(0.042, 1)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.85,
        roughness: 0.3,
      })
    )
  );
  flyingPebble.visible = false;
  jamaratGroup.add(flyingPebble);

  // Jamarat Crowd around the 3 basins
  const jamaratCrowdSeeds: MashairCrowdSeed[] = [];
  pillarConfigs.forEach((cfg, pIdx) => {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rx = 16.5 + (i % 2) * 2.5;
      const rz = 10.5 + (i % 2) * 2.0;
      const cx = Math.cos(ang) * rx;
      const cz = cfg.z + Math.sin(ang) * rz;
      if (Math.hypot(cx - 0, cz - (cfg.z + 11.8)) < 4.2) continue;
      jamaratCrowdSeeds.push({
        x: cx,
        y: 0.02,
        z: cz,
        yaw: Math.atan2(-cx, cfg.z - cz),
        isFemale: (i + pIdx) % 3 === 0,
        raisingHands: i % 5 === 0,
        phase: i * 0.5 + pIdx,
      });
    }
  });
  const jamaratCrowd = createStaticOrGentleCrowd(jamaratGroup, jamaratCrowdSeeds, true);

  // Full 360° Mountains framing Jamarat corridor outside the bridge
  buildMountainRange(jamaratGroup, [
    { x: -105, z: -85, rx: 45, rz: 50, h: 64 },
    { x: -105, z: 0, rx: 48, rz: 56, h: 72 },
    { x: -105, z: 85, rx: 46, rz: 52, h: 64 },
    { x: 105, z: -85, rx: 46, rz: 50, h: 66 },
    { x: 105, z: 0, rx: 48, rz: 56, h: 70 },
    { x: 105, z: 85, rx: 46, rz: 52, h: 62 },
    { x: -55, z: -165, rx: 56, rz: 46, h: 62 },
    { x: 55, z: -165, rx: 56, rz: 46, h: 62 },
    { x: -55, z: 165, rx: 56, rz: 46, h: 60 },
    { x: 55, z: 165, rx: 56, rz: 46, h: 60 },
  ]);

  // =========================================================================
  // INTERACTION & SMOOTH ANIMATION STATE
  // =========================================================================
  const siteGroups: Record<MashairOutsideId, THREE.Group> = {
    mina: minaGroup,
    arafat: arafatGroup,
    muzdalifah: muzdalifahGroup,
    jamarat: jamaratGroup,
  };

  let currentSite: MashairOutsideId | null = null;
  let currentHeroCfg: MashairHeroConfig = {
    site: 'mina',
    characterType: 'man',
    hairShort: false,
    wearingRegularClothes: false,
  };

  let throwAnimTimer = 0;
  const THROW_ANIM_DURATION = 0.78;
  const throwStartPos = new THREE.Vector3();
  const throwEndPos = new THREE.Vector3();
  const landedCounts: Record<JamaratPillarId, number> = {
    sughra: 0,
    wusta: 0,
    aqabah: 0,
  };

  let pickPebblesTimer = 0;
  const PICK_ANIM_DURATION = 1.6;

  const getDefaultHeroSpot = (
    site: MashairOutsideId,
    activePillar: JamaratPillarId = 'aqabah'
  ): { pos: [number, number, number]; yaw: number } => {
    if (site === 'mina') return { pos: [0, 0.08, 12], yaw: Math.PI };
    if (site === 'arafat') return { pos: [-4, 0.02, 28], yaw: Math.PI };
    if (site === 'muzdalifah') return { pos: [0.4, 0.04, 14.0], yaw: Math.PI * 0.65 };
    const pz = jamaratBasinCenters[activePillar].z;
    return { pos: [0, 0.04, pz + 11.8], yaw: Math.PI };
  };

  const setActiveSite = (site: MashairOutsideId | null) => {
    currentSite = site;
    root.visible = site !== null;
    (Object.keys(siteGroups) as MashairOutsideId[]).forEach((k) => {
      siteGroups[k].visible = k === site;
    });
  };

  const getMashairGroundHeightAt = (
    site: MashairOutsideId,
    x: number,
    z: number
  ): number => {
    if (site === 'mina') {
      if (Math.abs(x) <= 19.0 && z >= -52.95 && z <= -41.45) return 0.75; // Masjid Al-Khayf courtyard carpet
      if (Math.abs(x) <= 28.0 && z >= -80.0 && z <= -40.0) return 0.70; // Masjid Al-Khayf marble plinth
      if (x >= 9.0 && x <= 27.0 && z >= 8.5 && z <= 24.5) return 0.36; // Hady & Adahi terrace
      if (Math.hypot(x + 18, z + 14) <= 7.6) return 0.40; // Halq & Taqsir pavilion plinth
      const onVertRoad =
        (Math.abs(x + 28) <= 4.75 || Math.abs(x) <= 4.75 || Math.abs(x - 28) <= 4.75) &&
        Math.abs(z) <= 115;
      const onCrossRoad =
        (Math.abs(z + 45) <= 3.75 || Math.abs(z) <= 3.75 || Math.abs(z - 45) <= 3.75) &&
        Math.abs(x) <= 100;
      if (onVertRoad || onCrossRoad) return 0.08;
      return 0.0;
    }
    if (site === 'muzdalifah') {
      for (let i = 0; i < carpetPositions.length; i++) {
        const [cx, cz] = carpetPositions[i];
        if (Math.abs(x - cx) <= 2.8 && Math.abs(z - cz) <= 1.9) {
          return 0.055; // Prayer carpet top (y=0.03 + half-height 0.025)
        }
      }
      return 0.0;
    }
    return 0.0;
  };

  const setHeroConfig = (cfg: MashairHeroConfig) => {
    currentHeroCfg = cfg;
    const def = getDefaultHeroSpot(cfg.site, cfg.activePillar || 'aqabah');
    const [hx, rawHy, hz] = cfg.pos ?? def.pos;
    const surfaceY = getMashairGroundHeightAt(cfg.site, hx, hz);
    const hy = cfg.pos ? Math.max(surfaceY, rawHy) : surfaceY;
    heroRig.root.position.set(hx, hy, hz);
    heroRig.root.rotation.y = cfg.yaw ?? def.yaw;

    const ringProbeR = 0.78;
    const diagR = ringProbeR * 0.7071;
    let ringMaxY = surfaceY;
    const probes: Array<[number, number]> = [
      [hx + ringProbeR, hz],
      [hx - ringProbeR, hz],
      [hx, hz + ringProbeR],
      [hx, hz - ringProbeR],
      [hx + diagR, hz + diagR],
      [hx - diagR, hz + diagR],
      [hx + diagR, hz - diagR],
      [hx - diagR, hz - diagR],
    ];
    for (let i = 0; i < probes.length; i++) {
      const py = getMashairGroundHeightAt(cfg.site, probes[i][0], probes[i][1]);
      if (py > ringMaxY) ringMaxY = py;
    }
    heroRig.halo.rotation.set(-Math.PI / 2, 0, 0);
    heroRig.halo.position.y = Math.max(0.038, (ringMaxY - hy) + 0.038);

    heroRig.halo.visible = false;

    heroRig.setAppearance(
      cfg.characterType,
      false, // NEVER Idtiba' outside Tawaf
      cfg.hairShort,
      cfg.wearingRegularClothes,
      {
        barefoot: false, // Outdoor Mashair (Mina, Arafat, Muzdalifah, Jamarat): footwear always worn
        maleOutfit: cfg.wearingRegularClothes ? (cfg.maleOutfit ?? 'thobe') : 'ihram',
        maleHeadgear: cfg.wearingRegularClothes ? (cfg.maleHeadgear ?? 'taqiyah') : 'none',
        femaleStyle: cfg.femaleStyle,
      }
    );

    (Object.keys(activeBasinHighlightRings) as JamaratPillarId[]).forEach((pid) => {
      activeBasinHighlightRings[pid].visible = false;
    });
  };

  let pendingLanding: { pillar: JamaratPillarId; idx: number } | null = null;

  const flushPendingLanding = () => {
    if (!pendingLanding) return;
    const { pillar, idx } = pendingLanding;
    pendingLanding = null;
    if (idx < landedPebbleGroups[pillar].length) {
      landedPebbleGroups[pillar][idx].visible = true;
    }
  };

  const resetJamaratPebbles = () => {
    throwAnimTimer = 0;
    pendingLanding = null;
    flyingPebble.visible = false;
    (['sughra', 'wusta', 'aqabah'] as JamaratPillarId[]).forEach((pid) => {
      landedCounts[pid] = 0;
      landedPebbleGroups[pid].forEach((m) => {
        m.visible = false;
      });
    });
  };

  const triggerPebbleThrow = (pillar: JamaratPillarId) => {
    flushPendingLanding();
    throwAnimTimer = 0.001;
    const def = getDefaultHeroSpot('jamarat', pillar);
    const [hx, hy, hz] = currentHeroCfg.pos ?? def.pos;
    throwStartPos.set(hx - 0.24, hy + 1.54, hz - 0.16);
    const basin = jamaratBasinCenters[pillar];
    const idx = landedCounts[pillar];
    const scatterX = (idx - 3) * 0.85 + Math.sin(idx * 2.1) * 0.4;
    const scatterZ = 2.0 + (idx % 3) * 0.65;
    throwEndPos.set(basin.x + scatterX, 0.34, basin.z + scatterZ);
    flyingPebble.position.copy(throwStartPos);
    flyingPebble.visible = false;

    if (idx < landedPebbleGroups[pillar].length) {
      const lp = landedPebbleGroups[pillar][idx];
      lp.position.set(scatterX, 0.32, scatterZ);
      lp.visible = false;
      landedCounts[pillar] = idx + 1;
      pendingLanding = { pillar, idx };
    }
  };

  const triggerPickPebbles = () => {
    pickPebblesTimer = 0.001;
  };

  const applyLighting = (
    preset: LightingPreset,
    scene: THREE.Scene,
    activeSite: MashairOutsideId
  ) => {
    const effectivePreset = activeSite === 'muzdalifah' && preset === 'day' ? 'night' : preset;
    if (effectivePreset === 'day') {
      scene.background = new THREE.Color(0xdbeafe);
      scene.fog = new THREE.FogExp2(0xdbeafe, 0.0016);
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0xcab598);
      hemiLight.intensity = 1.05;
      sunLight.color.setHex(0xfff6e5);
      sunLight.intensity = 2.15;
      sunLight.position.set(110, 145, 90);
      fillLight.color.setHex(0xbae6fd);
      fillLight.intensity = 0.65;
      lampGlowMat.emissiveIntensity = 0.35;
      tentMat.emissiveIntensity = 0.03;
      minaWarmLight.intensity = 0.4;
      mhLight.intensity = 0.5;
      starField.visible = false;
      moonGroup.visible = false;
      sunOrb.visible = false;
    } else if (effectivePreset === 'sunset') {
      scene.background = new THREE.Color(0xfdba74);
      scene.fog = new THREE.FogExp2(0xf3a678, 0.0018);
      hemiLight.color.setHex(0xfed7aa);
      hemiLight.groundColor.setHex(0x5b4636);
      hemiLight.intensity = 0.88;
      sunLight.color.setHex(0xff9e54);
      sunLight.intensity = 2.25;
      sunLight.position.set(-140, 42, 65);
      fillLight.color.setHex(0x818cf8);
      fillLight.intensity = 0.58;
      lampGlowMat.emissiveIntensity = 1.15;
      tentMat.emissiveIntensity = 0.14;
      minaWarmLight.intensity = 1.6;
      mhLight.intensity = 1.8;
      starField.visible = false;
      moonGroup.visible = false;
      sunOrb.visible = true;
    } else {
      scene.background = new THREE.Color(0x070e1d);
      scene.fog = new THREE.FogExp2(0x070e1d, 0.0015);
      hemiLight.color.setHex(0x334155);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.96;
      sunLight.color.setHex(0x93c5fd);
      sunLight.intensity = 0.92;
      sunLight.position.set(-70, 125, -60);
      fillLight.color.setHex(0xfde68a);
      fillLight.intensity = 0.72;
      lampGlowMat.emissiveIntensity = 1.65;
      tentMat.emissiveIntensity = 0.24;
      minaWarmLight.intensity = 3.2;
      mhLight.intensity = 3.4;
      starField.visible = true;
      moonGroup.visible = true;
      sunOrb.visible = false;
    }
  };

  const getCameraPreset = (
    site: MashairOutsideId,
    activePillar: JamaratPillarId = 'aqabah',
    isPortrait = false
  ): { pos: [number, number, number]; target: [number, number, number] } => {
    const distScale = isPortrait ? 1.25 : 1;
    if (site === 'mina') {
      return {
        pos: [22 * distScale, 14 * distScale, 34 * distScale],
        target: [0, 3.2, -12],
      };
    }
    if (site === 'arafat') {
      return {
        pos: [-20 * distScale, 14 * distScale, 50 * distScale],
        target: [6, 7.5, -4],
      };
    }
    if (site === 'muzdalifah') {
      return {
        pos: [11 * distScale, 8.5 * distScale, 25 * distScale],
        target: [1.5, 1.5, 4],
      };
    }
    const pz = jamaratBasinCenters[activePillar].z;
    return {
      pos: [14 * distScale, 9.5 * distScale, pz + 22 * distScale],
      target: [0, 3.2, pz + 2],
    };
  };

  const getHeroWorldPosition = (out = new THREE.Vector3()): THREE.Vector3 => {
    return out.copy(heroRig.root.position);
  };

  // =========================================================================
  // MASHAIR CAMERA OCCLUSION GUARD (ENSURES HERO IS NEVER BEHIND ANY BARRIER)
  // =========================================================================
  const siteOccluders: Record<MashairOutsideId, THREE.Object3D[]> = {
    mina: [],
    arafat: [],
    muzdalifah: [],
    jamarat: [],
  };
  (Object.keys(siteGroups) as MashairOutsideId[]).forEach((siteKey) => {
    siteGroups[siteKey].updateMatrixWorld(true);
    siteGroups[siteKey].traverse((obj) => {
      if (obj === heroRig.root || heroRig.root.getObjectById(obj.id)) return;
      if (obj.userData?.noCameraOcclusion) return;
      if (!obj.matrixWorld.elements.every(Number.isFinite)) return;
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && (mat as THREE.Material).visible === false) return;
        siteOccluders[siteKey].push(obj);
      }
    });
  });

  const _occRaycaster = new THREE.Raycaster();
  const _occDir = new THREE.Vector3();
  const _occCand = new THREE.Vector3();
  const _occBest = new THREE.Vector3();
  const _occPerp = new THREE.Vector3();
  const _occProbeStart = new THREE.Vector3();
  const _occProbeEnd = new THREE.Vector3();
  const _occYawOffsets = [0, 0.35, -0.35, 0.72, -0.72, 1.15, -1.15, 1.55, -1.55];
  const _occYOffsets = [0, 1.4, 3.0, -0.4];
  const _occDistScales = [1.0, 0.78, 0.58];

  const isMashairCameraZoneUnsafe = (site: MashairOutsideId, pt: THREE.Vector3): boolean => {
    if (site === 'mina' && pt.z < -47.2) {
      // Never allow camera behind Masjid Al-Khayf arcade, lattice windows, or golden portal wall
      return true;
    }
    if (site === 'jamarat') {
      // Never allow camera inside any Jamrah basin or Shakhis wall
      const pzs = [48, 0, -48];
      for (let i = 0; i < pzs.length; i++) {
        if (Math.abs(pt.x) < 13.0 && Math.abs(pt.z - pzs[i]) < 8.8) return true;
      }
    }
    return false;
  };

  const measureMashairLineBlock = (
    site: MashairOutsideId,
    fromPt: THREE.Vector3,
    toPt: THREE.Vector3
  ): number => {
    const list = siteOccluders[site];
    if (!list || list.length === 0) return Infinity;
    if (
      !Number.isFinite(fromPt.x) ||
      !Number.isFinite(fromPt.y) ||
      !Number.isFinite(fromPt.z) ||
      !Number.isFinite(toPt.x) ||
      !Number.isFinite(toPt.y) ||
      !Number.isFinite(toPt.z)
    ) {
      return Infinity;
    }
    const dist = fromPt.distanceTo(toPt);
    if (!Number.isFinite(dist) || dist < 0.5) return Infinity;
    _occDir.subVectors(toPt, fromPt).normalize();
    _occRaycaster.set(fromPt, _occDir);
    _occRaycaster.near = 0.25;
    _occRaycaster.far = dist - 0.2;
    const hits = _occRaycaster.intersectObjects(list, false);
    for (let i = 0; i < hits.length; i++) {
      if (Number.isFinite(hits[i].distance)) return hits[i].distance;
    }

    // Sideways thickness guard so signposts/pillars cannot clip camera frustum edges
    _occPerp.set(-_occDir.z, 0, _occDir.x);
    if (_occPerp.lengthSq() > 1e-4) {
      _occPerp.normalize();
      for (const s of [-0.55, 0.55]) {
        _occProbeStart.copy(fromPt).addScaledVector(_occPerp, s * 0.25);
        _occProbeEnd.copy(toPt).addScaledVector(_occPerp, s);
        const pDist = _occProbeStart.distanceTo(_occProbeEnd);
        if (!Number.isFinite(pDist) || pDist < 0.5) continue;
        _occDir.subVectors(_occProbeEnd, _occProbeStart).normalize();
        _occRaycaster.set(_occProbeStart, _occDir);
        _occRaycaster.near = 0.25;
        _occRaycaster.far = pDist - 0.15;
        const sideHits = _occRaycaster.intersectObjects(list, false);
        for (let i = 0; i < sideHits.length; i++) {
          if (Number.isFinite(sideHits[i].distance)) return sideHits[i].distance;
        }
      }
    }
    return Infinity;
  };

  const resolveTourCameraOcclusion = (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos = new THREE.Vector3(),
    minDist = 3.2,
    preferredCamPos?: THREE.Vector3
  ): THREE.Vector3 => {
    const site = currentSite;
    if (
      !site ||
      !Number.isFinite(desiredCamPos.x) ||
      !Number.isFinite(desiredCamPos.y) ||
      !Number.isFinite(desiredCamPos.z) ||
      !Number.isFinite(focusPoint.x) ||
      !Number.isFinite(focusPoint.y) ||
      !Number.isFinite(focusPoint.z)
    ) {
      return outCamPos.copy(desiredCamPos);
    }
    const validPref =
      preferredCamPos &&
      Number.isFinite(preferredCamPos.x) &&
      Number.isFinite(preferredCamPos.y) &&
      Number.isFinite(preferredCamPos.z)
        ? preferredCamPos
        : undefined;

    const directHit = measureMashairLineBlock(site, focusPoint, desiredCamPos);
    if (!isMashairCameraZoneUnsafe(site, desiredCamPos) && (!Number.isFinite(directHit) || directHit === Infinity)) {
      return outCamPos.copy(desiredCamPos);
    }

    const baseDx = desiredCamPos.x - focusPoint.x;
    const baseDz = desiredCamPos.z - focusPoint.z;
    const baseHorizR = Math.hypot(baseDx, baseDz);
    const baseDist = Math.hypot(baseHorizR, desiredCamPos.y - focusPoint.y);
    if (!Number.isFinite(baseDist) || baseDist < 0.5) return outCamPos.copy(desiredCamPos);

    const baseAzimuth = Math.atan2(baseDx, baseDz);
    const baseDy = desiredCamPos.y - focusPoint.y;
    const minY = Math.max(1.8, focusPoint.y - 0.2);

    let bestScore = Infinity;
    let foundClear = false;

    if (directHit > minDist + 1.0 && Number.isFinite(directHit)) {
      const pullFrac = (directHit - 1.0) / baseDist;
      _occCand.set(
        focusPoint.x + baseDx * pullFrac,
        Math.max(minY, focusPoint.y + baseDy * pullFrac),
        focusPoint.z + baseDz * pullFrac
      );
      if (!isMashairCameraZoneUnsafe(site, _occCand) && measureMashairLineBlock(site, focusPoint, _occCand) === Infinity) {
        foundClear = true;
        _occBest.copy(_occCand);
        bestScore = (1 - pullFrac) * 6.0 + (validPref ? _occCand.distanceTo(validPref) * 0.4 : 0);
      }
    }

    for (let dIdx = 0; dIdx < _occDistScales.length; dIdx++) {
      const ds = _occDistScales[dIdx];
      const candDist = Math.max(minDist, baseDist * ds);
      const scaleF = candDist / baseDist;
      const horizR = Math.max(2.6, baseHorizR * scaleF);
      const distPenalty = (1 - scaleF) * 8.0;
      if (foundClear && dIdx > 0 && bestScore < distPenalty) break;

      for (let yIdx = 0; yIdx < _occYOffsets.length; yIdx++) {
        const yOff = _occYOffsets[yIdx];
        const candY = Math.max(minY, focusPoint.y + baseDy * ds + yOff);
        for (let aIdx = 0; aIdx < _occYawOffsets.length; aIdx++) {
          if (dIdx === 0 && yIdx === 0 && aIdx === 0) continue;
          const yawOff = _occYawOffsets[aIdx];
          const az = baseAzimuth + yawOff;
          _occCand.set(
            focusPoint.x + Math.sin(az) * horizR,
            candY,
            focusPoint.z + Math.cos(az) * horizR
          );
          if (!isMashairCameraZoneUnsafe(site, _occCand) && measureMashairLineBlock(site, focusPoint, _occCand) === Infinity) {
            const prefCost = validPref ? _occCand.distanceTo(validPref) * 0.45 : 0;
            const score = distPenalty + Math.abs(yOff) * 1.4 + Math.abs(yawOff) * 3.5 + prefCost;
            if (!foundClear || score < bestScore) {
              foundClear = true;
              bestScore = score;
              _occBest.copy(_occCand);
            }
          }
        }
      }
    }

    if (foundClear) return outCamPos.copy(_occBest);

    const safeFrac = THREE.MathUtils.clamp((directHit - 0.85) / baseDist, Math.min(0.95, minDist / baseDist), 0.95);
    return outCamPos.set(
      focusPoint.x + baseDx * safeFrac,
      Math.max(minY, focusPoint.y + baseDy * safeFrac),
      focusPoint.z + baseDz * safeFrac
    );
  };

  const update = (delta: number, elapsed: number, playing: boolean, speed: number) => {
    if (!currentSite) return;

    let throwingPhase = 0;
    if (throwAnimTimer > 0) {
      throwAnimTimer += delta;
      if (throwAnimTimer >= THROW_ANIM_DURATION) {
        throwAnimTimer = 0;
        flyingPebble.visible = false;
        flushPendingLanding();
      } else {
        const u = throwAnimTimer / THROW_ANIM_DURATION;
        throwingPhase = u;
        if (u > 0.28) {
          const flyT = (u - 0.28) / 0.72;
          flyingPebble.position.lerpVectors(throwStartPos, throwEndPos, flyT);
          flyingPebble.position.y += Math.sin(flyT * Math.PI) * 4.8;
          flyingPebble.rotation.set(flyT * 8, flyT * 10, 0);
          flyingPebble.visible = true;
          if (flyT >= 0.92) {
            flushPendingLanding();
          }
        } else {
          flyingPebble.visible = false;
        }
      }
    }

    let crouching = Boolean(currentHeroCfg.crouching);
    if (pickPebblesTimer > 0) {
      pickPebblesTimer += delta;
      if (pickPebblesTimer >= PICK_ANIM_DURATION) {
        pickPebblesTimer = 0;
      } else {
        crouching = true;
      }
    }

    heroRig.updateAnimation(
      {
        visible: true,
        walking: Boolean(currentHeroCfg.walking && playing),
        praying: currentHeroCfg.praying,
        prayPhase: currentHeroCfg.prayPhase,
        raisingHands: currentHeroCfg.raisingHands,
        crouching,
        harwalah: currentHeroCfg.harwalah,
        throwingPhase,
        hairShort: currentHeroCfg.hairShort,
        wearingRegularClothes: currentHeroCfg.wearingRegularClothes,
        characterType: currentHeroCfg.characterType,
      },
      elapsed,
      false
    );

    if (currentSite === 'muzdalifah' && pebbleRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.08;
      pebbleRing.scale.set(pulse, pulse, 1);
    }

    if (playing) {
      const crowdT = elapsed * speed;
      if (currentSite === 'mina') minaCrowd.updateCrowd(crowdT);
      if (currentSite === 'arafat') arafatCrowd.updateCrowd(crowdT);
      if (currentSite === 'muzdalifah') muzCrowd.updateCrowd(crowdT);
      if (currentSite === 'jamarat') jamaratCrowd.updateCrowd(crowdT);
    }
  };

  const dispose = () => {
    disposables.forEach((d) => {
      try {
        d.dispose();
      } catch {}
    });
  };

  return {
    root,
    siteGroups,
    interactiveMeshes: [pebbleSpotHitbox],
    applyLighting,
    setActiveSite,
    setHeroConfig,
    triggerPebbleThrow,
    resetJamaratPebbles,
    triggerPickPebbles,
    getCameraPreset,
    getHeroWorldPosition,
    resolveTourCameraOcclusion,
    update,
    dispose,
  };
}
