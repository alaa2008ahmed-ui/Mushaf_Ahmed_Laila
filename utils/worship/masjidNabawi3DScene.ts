import * as THREE from 'three';
import {
  NABAWI_27_DOMES_COORDS,
  NABAWI_DIMENSIONS,
  NABAWI_FOOTPRINT_POLYGON,
  NABAWI_GATES,
  NABAWI_MINARETS,
  NABAWI_PLAZA_PERIMETER_GATES,
  NABAWI_UMBRELLA_COORDS,
  NabawiGateInfo,
  RAWDAH_PILLARS,
  isInsideNabawiFootprint,
} from '../../data/worshipAndHistory/masjidNabawi3DData';
import {
  createAcGrilleLouverTexture,
  createBaqiArchedGrilleTexture,
  createBaqiAvenuePavingTexture,
  createBaqiGateSignTexture,
  createBaqiSandTexture,
  createBaqiStoneWalkwayTexture,
  createCourtyardAblaqStoneTexture,
  createCourtyardArchedRimTexture,
  createCourtyardColumnTexture,
  createCourtyardLatticeTexture,
  createCourtyardSpandrelStoneTexture,
  createDatePalmFrondTexture,
  createDatePalmTrunkTexture,
  createEscalatorSignTexture,
  createEscalatorStepTexture,
  createGreenDomeDrumTexture,
  createGreenDomeRibbedTexture,
  createGreenDomeWhiteBaseTexture,
  createHujrahCurtainTexture,
  createHujrahGrilleTexture,
  createInteriorAblaqStoneTexture,
  createInteriorGoldCapitalTexture,
  createInteriorGreyImpostTexture,
  createInteriorHistoricCupolaTexture,
  createInteriorMarbleColumnTexture,
  createInteriorSpandrelStoneTexture,
  createMetallicDomeDrumTexture,
  createMihrabMarbleMosaicTexture,
  createMinaretArchLanternTexture,
  createMinaretBalconyLatticeTexture,
  createMinaretExpansionChevronTexture,
  createMinaretMamlukChevronTexture,
  createMinaretStoneShaftTexture,
  createMinbarMarblePanelTexture,
  createMushafCabinetWoodTexture,
  createMushafVolumeTexture,
  createMuwajahahPanelTexture,
  createNabawiCeilingTexture,
  createNabawiCourtyardMarbleTexture,
  createNabawiDoorLeafTexture,
  createNabawiFacadeTexture,
  createNabawiGateLunetteTexture,
  createNabawiGatePlaqueTexture,
  createNabawiInteriorWallTexture,
  createNabawiPlazaGateAtlasTexture,
  createNabawiPortalPishtaqTexture,
  createNabawiQiblahWallTexture,
  createNabawiRedCarpetTexture,
  createNabawiRoofSurfaceTexture,
  createOldHaramAblaqStoneTexture,
  createOldHaramRedShaftTexture,
  createOldHaramStoneImpostTexture,
  createOldHaramStoneShaftTexture,
  createPlazaCartLaneTexture,
  createPlazaWalkwayTexture,
  createRawdahCorinthianCapitalTexture,
  createRawdahDadoTexture,
  createRawdahGreenCarpetTexture,
  createRawdahMedallionTexture,
  createRawdahNeckCollarTexture,
  createRawdahOrnateArchTexture,
  createRawdahOrnateSpandrelTexture,
  createRawdahShaftTexture,
  createRibbedMetallicDomeTexture,
  createSlidingDomeBaseFriezeTexture,
  createSlidingDomeCorniceTexture,
  createSlidingDomeInnerTexture,
  createSlidingDomeOuterTexture,
  createUmbrellaCanopyTopTexture,
  createUmbrellaCanopyUnderTexture,
  createUmbrellaCapitalTexture,
  createUmbrellaClosedCapTexture,
  createUmbrellaClosedSleeveTexture,
  createUmbrellaGraniteShaftTexture,
  createUmbrellaGreyCollarTexture,
  createUmbrellaLanternGlassTexture,
} from './masjidNabawi3DTextures';
import { createRealisticSkyDome } from './realisticSkyDome';
import type { LightingPreset } from './haramScene/typesAndPaths';
import { createNabawiCrowdSystem } from './nabawiCrowdSystem';

export interface NabawiSceneHandles {
  root: THREE.Group;
  sunLight: THREE.DirectionalLight;
  gateHitboxes: THREE.Mesh[];
  applyLighting: (preset: LightingPreset, scene: THREE.Scene, hasEnvMap?: boolean) => void;
  setUmbrellasTargetOpen: (open: boolean, instant?: boolean) => void;
  getUmbrellaOpenFactor: () => number;
  setSlidingDomesTargetOpen: (open: boolean) => void;
  getSlidingDomesOpenFactor: () => number;
  setHighlightGate: (gate: NabawiGateInfo | null) => void;
  raycastStructure: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist?: number,
    farDist?: number,
    outPoint?: THREE.Vector3
  ) => number;
  resolveWalkCollision: (
    x: number,
    z: number,
    bodyRadius?: number,
    out?: THREE.Vector3
  ) => THREE.Vector3;
  isWorldPointVisible: (
    camPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin?: number
  ) => boolean;
  update: (
    elapsed: number,
    delta: number,
    cameraPos?: THREE.Vector3,
    camera?: THREE.Camera
  ) => void;
  dispose: () => void;
}

interface WallAabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface CircleCol {
  x: number;
  z: number;
  r: number;
}

export function buildMasjidNabawiScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl = false
): NabawiSceneHandles {
  const root = new THREE.Group();
  root.name = 'masjidNabawiRoot';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const mergeStaticGeos = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const converted = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    for (const g of converted) totalVerts += g.attributes.position.count;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    let o3 = 0;
    let o2 = 0;
    for (let i = 0; i < converted.length; i++) {
      const g = converted[i];
      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uAttr = g.attributes.uv;
      for (let v = 0; v < pAttr.count; v++) {
        pos[o3] = pAttr.getX(v);
        pos[o3 + 1] = pAttr.getY(v);
        pos[o3 + 2] = pAttr.getZ(v);
        if (nAttr) {
          norm[o3] = nAttr.getX(v);
          norm[o3 + 1] = nAttr.getY(v);
          norm[o3 + 2] = nAttr.getZ(v);
        }
        if (uAttr) {
          uv[o2] = uAttr.getX(v);
          uv[o2 + 1] = uAttr.getY(v);
        }
        o3 += 3;
        o2 += 2;
      }
      if (converted[i] !== parts[i]) converted[i].dispose();
      parts[i].dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return merged;
  };

  const maxAniso = isSoftwareGl
    ? 2
    : Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4);

  const D = NABAWI_DIMENSIONS;
  const wallAabbs: WallAabb[] = [];
  const circleCols: CircleCol[] = [];
  const occluderMeshes: THREE.Object3D[] = [];
  const gateHitboxes: THREE.Mesh[] = [];
  const _dummy = new THREE.Object3D();

  // Shared PBR Materials
  const creamMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xefe9de,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  const darkGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c3f37,
      roughness: 0.45,
      metalness: 0.08,
    })
  );
  const warmStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdfd0b8,
      roughness: 0.55,
      metalness: 0.05,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6be53,
      roughness: 0.24,
      metalness: 0.88,
      emissive: 0x4a3408,
      emissiveIntensity: 0.15,
    })
  );
  const nightGoldGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf67,
      roughness: 0.22,
      metalness: 0.82,
      emissive: 0xffc645,
      emissiveIntensity: 0.42,
    })
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8d672b,
      roughness: 0.35,
      metalness: 0.78,
    })
  );
  const greenDomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a5a27,
      roughness: 0.42,
      metalness: 0.14,
      emissive: 0x05200e,
      emissiveIntensity: 0.14,
    })
  );
  const greenDomeRibbedTex = track(createGreenDomeRibbedTexture(maxAniso));
  const greenDomeRibbedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeRibbedTex,
      roughness: 0.44,
      metalness: 0.12,
      emissive: 0x07240d,
      emissiveIntensity: 0.14,
    })
  );
  const greenDomeDrumTex = track(createGreenDomeDrumTexture(maxAniso));
  const greenDomeDrumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeDrumTex,
      roughness: 0.48,
      metalness: 0.08,
      emissive: 0x051c0a,
      emissiveIntensity: 0.10,
    })
  );
  const greenDomeWhiteBaseTex = track(createGreenDomeWhiteBaseTexture(maxAniso));
  const greenDomeWhiteBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeWhiteBaseTex,
      roughness: 0.50,
      metalness: 0.03,
    })
  );
  const whiteMasonryMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.48,
      metalness: 0.03,
    })
  );
  const ribbedMetallicDomeTex = track(createRibbedMetallicDomeTexture(maxAniso));
  const ribbedMetallicDomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ribbedMetallicDomeTex,
      roughness: 0.34,
      metalness: 0.42,
    })
  );
  const metallicDomeDrumTex = track(createMetallicDomeDrumTexture(maxAniso));
  const metallicDomeDrumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: metallicDomeDrumTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const roofPavingTex = track(createNabawiRoofSurfaceTexture(maxAniso));
  const roofPavingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofPavingTex,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  // Photorealistic Interior Materials (veined marble, gold capitals, grey impost, ablaq arches, carved stone)
  const interiorMarbleTex = track(createInteriorMarbleColumnTexture(maxAniso));
  const interiorMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorMarbleTex,
      roughness: 0.24,
      metalness: 0.04,
    })
  );
  const interiorGoldCapTex = track(createInteriorGoldCapitalTexture(maxAniso));
  const interiorGoldCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorGoldCapTex,
      roughness: 0.26,
      metalness: 0.84,
      emissive: 0x3b2a06,
      emissiveIntensity: 0.14,
    })
  );
  const interiorGreyImpostTex = track(createInteriorGreyImpostTexture(maxAniso));
  const interiorGreyImpostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorGreyImpostTex,
      roughness: 0.54,
      metalness: 0.05,
    })
  );
  const interiorAblaqTex = track(createInteriorAblaqStoneTexture(maxAniso));
  const interiorAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorAblaqTex,
      roughness: 0.46,
      metalness: 0.04,
    })
  );
  const interiorSpandrelTex = track(createInteriorSpandrelStoneTexture(maxAniso));
  const interiorSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorSpandrelTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const interiorCupolaTex = track(createInteriorHistoricCupolaTexture(maxAniso));
  const interiorCupolaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorCupolaTex,
      roughness: 0.34,
      metalness: 0.28,
      emissive: 0x3b1f09,
      emissiveIntensity: 0.16,
      side: THREE.BackSide,
    })
  );
  const darkAcVentTex = track(createAcGrilleLouverTexture(maxAniso));
  const darkAcVentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkAcVentTex,
      roughness: 0.46,
      metalness: 0.34,
    })
  );
  const acBezelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa68c5e,
      roughness: 0.32,
      metalness: 0.68,
    })
  );
  const rawdahDadoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahDadoTexture(maxAniso)),
      roughness: 0.28,
      metalness: 0.14,
    })
  );
  const rawdahShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahShaftTexture(maxAniso)),
      roughness: 0.24,
      metalness: 0.05,
    })
  );
  const rawdahNeckCollarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahNeckCollarTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.28,
    })
  );
  const rawdahCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahCorinthianCapitalTexture(maxAniso)),
      roughness: 0.26,
      metalness: 0.84,
      emissive: 0x3b2a06,
      emissiveIntensity: 0.14,
    })
  );
  const terracottaRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b463b,
      roughness: 0.46,
      metalness: 0.12,
    })
  );
  const oldHaramRedShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramRedShaftTexture(maxAniso)),
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  const oldHaramStoneShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramStoneShaftTexture(maxAniso)),
      roughness: 0.56,
      metalness: 0.04,
    })
  );
  const oldHaramImpostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramStoneImpostTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const oldHaramAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramAblaqStoneTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const courtyardFloralShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardColumnTexture(maxAniso)),
      roughness: 0.26,
      metalness: 0.08,
    })
  );
  const courtyardAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardAblaqStoneTexture(maxAniso)),
      roughness: 0.46,
      metalness: 0.05,
    })
  );
  const courtyardSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardSpandrelStoneTexture(maxAniso)),
      roughness: 0.48,
      metalness: 0.04,
    })
  );
  const courtyardLatticeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardLatticeTexture(maxAniso)),
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4e321d,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const mushafWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createMushafCabinetWoodTexture(maxAniso)),
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const mushafBooksMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createMushafVolumeTexture(maxAniso)),
      roughness: 0.42,
      metalness: 0.18,
    })
  );
  const mushafPagesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4edd8,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const whiteSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      metalness: 0.42,
    })
  );
  const ptfeCanopyTopTex = track(createUmbrellaCanopyTopTexture(maxAniso));
  const ptfeCanopyUnderTex = track(createUmbrellaCanopyUnderTexture(maxAniso));
  // Note: canopyGeo winds clockwise from +Y -> BackSide faces sky (+Y), FrontSide faces worshippers (-Y)
  const ptfeCanopyTopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyTopTex,
      roughness: 0.54,
      metalness: 0.02,
      emissive: 0x3b352c,
      emissiveIntensity: 0.06,
      side: THREE.BackSide,
    })
  );
  const ptfeCanopyUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyUnderTex,
      roughness: 0.56,
      metalness: 0.02,
      emissive: 0x26353a,
      emissiveIntensity: 0.07,
      side: THREE.FrontSide,
    })
  );
  // Note: innerPeakGeo winds counter-clockwise from +Y -> FrontSide faces sky (+Y), BackSide faces worshippers (-Y)
  const ptfePeakTopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyTopTex,
      roughness: 0.54,
      metalness: 0.02,
      emissive: 0x3b352c,
      emissiveIntensity: 0.06,
      side: THREE.FrontSide,
    })
  );
  const ptfePeakUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyUnderTex,
      roughness: 0.56,
      metalness: 0.02,
      emissive: 0x26353a,
      emissiveIntensity: 0.07,
      side: THREE.BackSide,
    })
  );
  const umbPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.24,
      metalness: 0.05,
    })
  );
  const umbGraniteTex = track(createUmbrellaGraniteShaftTexture(maxAniso));
  const umbGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbGraniteTex,
      roughness: 0.22,
      metalness: 0.06,
    })
  );
  const umbCapitalTex = track(createUmbrellaCapitalTexture(maxAniso));
  const umbCapitalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbCapitalTex,
      roughness: 0.30,
      metalness: 0.58,
    })
  );
  const umbGreyCollarTex = track(createUmbrellaGreyCollarTexture(maxAniso));
  const umbGreyCollarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbGreyCollarTex,
      roughness: 0.28,
      metalness: 0.22,
    })
  );
  const umbChampagneArmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf9fafb,
      roughness: 0.26,
      metalness: 0.30,
    })
  );
  const umbFanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfafafa,
      roughness: 0.26,
      metalness: 0.14,
    })
  );
  const umbFanInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9aa3c,
      roughness: 0.26,
      metalness: 0.78,
    })
  );
  const umbLanternGlassTex = track(createUmbrellaLanternGlassTexture(maxAniso));
  const umbLanternGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbLanternGlassTex,
      emissive: 0xffd278,
      emissiveIntensity: 0.12,
      roughness: 0.24,
      metalness: 0.2,
    })
  );
  const umbClosedSleeveTex = track(createUmbrellaClosedSleeveTexture(maxAniso));
  const umbClosedSleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbClosedSleeveTex,
      roughness: 0.30,
      metalness: 0.12,
    })
  );
  const umbClosedCapTex = track(createUmbrellaClosedCapTexture(maxAniso));
  const umbClosedCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbClosedCapTex,
      roughness: 0.30,
      metalness: 0.22,
    })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd275,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    })
  );
  const minaretStoneTex = track(createMinaretStoneShaftTexture(maxAniso));
  const minaretStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretStoneTex,
      roughness: 0.56,
      metalness: 0.04,
    })
  );
  const minaretStoneWarmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe7d6bf,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  const minaretLatticeTex = track(createMinaretBalconyLatticeTexture(maxAniso));
  const minaretLatticeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretLatticeTex,
      roughness: 0.55,
      metalness: 0.04,
    })
  );
  const minaretExpChevronTex = track(createMinaretExpansionChevronTexture(maxAniso));
  const minaretExpChevronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretExpChevronTex,
      roughness: 0.54,
      metalness: 0.05,
    })
  );
  const minaretMamlukChevronTex = track(createMinaretMamlukChevronTexture(maxAniso));
  const minaretMamlukChevronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretMamlukChevronTex,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  const minaretArchLanternTex = track(createMinaretArchLanternTexture(maxAniso));
  const minaretArchLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretArchLanternTex,
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const minaretDarkVoidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x261e17,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const minaretIronRailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c3338,
      roughness: 0.42,
      metalness: 0.55,
    })
  );
  const minaretBrickAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7d2922,
      roughness: 0.62,
      metalness: 0.04,
    })
  );

  // =========================================================================
  // STAGE 0: LIGHTING & REALISTIC SKY DOME
  // =========================================================================
  const skyDome = createRealisticSkyDome(track, 720);
  root.add(skyDome.group);

  const ambientLight = new THREE.AmbientLight(0xfff9ee, 0.25);
  root.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0xa89278, 0.95);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e6, 1.85);
  sunLight.position.set(135, 145, -90);
  root.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xbfd8ff, 0.45);
  fillLight.position.set(-120, 75, 110);
  root.add(fillLight);

  // Subtle warm interior sacred core point light over Rawdah & Hujrah
  const rawdahGlowLight = new THREE.PointLight(0xffe199, 1.4, 54, 1.2);
  rawdahGlowLight.position.set(27, 8.8, 46);
  root.add(rawdahGlowLight);

  const hujrahGlowLight = new THREE.PointLight(0xffe8a3, 1.1, 34, 1.3);
  hujrahGlowLight.position.set(36, 7.2, 54.5);
  root.add(hujrahGlowLight);

  // =========================================================================
  // STAGE 1: EXTERIOR PLAZA MARBLE, MOSQUE SHELL, 5 GATES, 10 MINARETS, GREEN DOME
  // =========================================================================
  const marbleTex = track(createNabawiCourtyardMarbleTexture(34, 28, maxAniso));
  const marblePlazaMat = track(
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.38,
      metalness: 0.04,
    })
  );

  // Outer Surrounding Madinah Ground Apron
  const outerApron = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1150, 1150)),
    track(new THREE.MeshStandardMaterial({ color: 0xc9b99c, roughness: 0.92 }))
  );
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.y = -0.08;
  root.add(outerApron);

  // Heat-reflecting White Marble Courtyards Plaza
  const plazaMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(D.plazaHalfW * 2, 0.22, D.plazaHalfD * 2)),
    marblePlazaMat
  );
  plazaMesh.position.set(0, -0.02, -6);
  root.add(plazaMesh);
  occluderMeshes.push(plazaMesh);

  // Build stepped polygon THREE.Shape matching real Al-Masjid an-Nabawi footprint
  const buildNabawiFootprintShape = (): THREE.Shape => {
    const sh = new THREE.Shape();
    NABAWI_FOOTPRINT_POLYGON.forEach(([px, pz], idx) => {
      if (idx === 0) sh.moveTo(px, -pz);
      else sh.lineTo(px, -pz);
    });
    sh.closePath();
    return sh;
  };
  const mosqueFootprintShape = buildNabawiFootprintShape();

  // Main Mosque Raised Floor Slab (authentic stepped polygon silhouette)
  const mosquePlinthGeo = track(
    new THREE.ExtrudeGeometry(mosqueFootprintShape, {
      depth: D.floorY,
      bevelEnabled: false,
      curveSegments: 1,
    })
  );
  mosquePlinthGeo.rotateX(-Math.PI / 2);
  const mosquePlinth = new THREE.Mesh(mosquePlinthGeo, creamMarbleMat);
  root.add(mosquePlinth);
  occluderMeshes.push(mosquePlinth);

  // Exterior Facade Walls with Real Open Gate Portals following the stepped edges
  const facadeTexH = track(createNabawiFacadeTexture(1, 1, maxAniso));
  const facadeMatH = track(
    new THREE.MeshStandardMaterial({
      map: facadeTexH,
      roughness: 0.48,
      metalness: 0.05,
    })
  );
  const facadeMatV = facadeMatH;

  const wallH = D.roofHeight;
  const wallThick = 1.6;

  const addWallSegment = (minX: number, maxX: number, minZ: number, maxZ: number, mat: THREE.Material) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    if (w <= 0.1 || d <= 0.1) return;
    const geo = track(new THREE.BoxGeometry(w, wallH, d));
    const normAttr = geo.attributes.normal;
    const uvAttr = geo.attributes.uv;
    if (normAttr && uvAttr) {
      const repZ = Math.max(1, Math.round(d / 2.6)) / 4;
      const repX = Math.max(1, Math.round(w / 2.6)) / 4;
      for (let i = 0; i < uvAttr.count; i++) {
        if (Math.abs(normAttr.getX(i)) > 0.5) {
          uvAttr.setX(i, uvAttr.getX(i) * repZ);
        } else if (Math.abs(normAttr.getZ(i)) > 0.5) {
          uvAttr.setX(i, uvAttr.getX(i) * repX);
        }
      }
      uvAttr.needsUpdate = true;
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set((minX + maxX) * 0.5, wallH * 0.5, (minZ + maxZ) * 0.5);
    root.add(m);
    occluderMeshes.push(m);
    wallAabbs.push({ minX, maxX, minZ, maxZ });
  };

  const buildSplitSpans = (
    start: number,
    end: number,
    gatesList: NabawiGateInfo[],
    axis: 'x' | 'z',
    insetPad = 0.05
  ): Array<[number, number]> => {
    const sorted = [...gatesList].sort((a, b) =>
      axis === 'x' ? a.position[0] - b.position[0] : a.position[2] - b.position[2]
    );
    const spans: Array<[number, number]> = [];
    let cursor = start;
    for (const g of sorted) {
      const center = axis === 'x' ? g.position[0] : g.position[2];
      const openMin = center - g.width * 0.5 + insetPad;
      const openMax = center + g.width * 0.5 - insetPad;
      if (openMin > cursor + 0.15) spans.push([cursor, openMin]);
      cursor = Math.max(cursor, openMax);
    }
    if (end > cursor + 0.15) spans.push([cursor, end]);
    return spans;
  };

  // Interior Perimeter Arcade Wall Linings (Side walls: marble dado + windows; South Qiblah wall: solid marble & mosaic)
  const interiorWallPanelMats: THREE.MeshStandardMaterial[] = [];
  const qiblahWallMats: THREE.MeshStandardMaterial[] = [];
  const addInteriorWallLining = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    rotY: number,
    bayScale = 10,
    isQiblahSolid = false
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1) return;
    const innerH = D.roofHeight - 0.50 - D.floorY;
    const repX = Math.max(1, Math.round(len / bayScale));
    const tex = track(
      isQiblahSolid
        ? createNabawiQiblahWallTexture(repX, maxAniso)
        : createNabawiInteriorWallTexture(repX, maxAniso)
    );
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: isQiblahSolid ? 0.38 : 0.48,
        metalness: isQiblahSolid ? 0.08 : 0.05,
        emissive: isQiblahSolid ? 0xffe0a0 : 0xffd282,
        emissiveIntensity: isQiblahSolid ? 0.02 : 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(len, innerH)), mat);
    panel.position.set((x1 + x2) * 0.5, D.floorY + innerH * 0.5, (z1 + z2) * 0.5);
    panel.rotation.y = rotY;
    root.add(panel);
    occluderMeshes.push(panel);
    if (isQiblahSolid) {
      qiblahWallMats.push(mat);
    } else {
      interiorWallPanelMats.push(mat);
    }
  };

  // Build exterior walls, interior arcade linings, and crenellated rooftop parapet along all 20 polygon edges
  const parapetH = 1.65;
  const parapetCopingH = 0.22;
  const polyN = NABAWI_FOOTPRINT_POLYGON.length;
  const parapetPilasterCoords: Array<[number, number]> = [];

  for (let i = 0; i < polyN; i++) {
    const pPrev = NABAWI_FOOTPRINT_POLYGON[(i - 1 + polyN) % polyN];
    const p0 = NABAWI_FOOTPRINT_POLYGON[i];
    const p1 = NABAWI_FOOTPRINT_POLYGON[(i + 1) % polyN];
    const pNext = NABAWI_FOOTPRINT_POLYGON[(i + 2) % polyN];

    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;

    // Clockwise polygon outward normal in XZ
    const nx = dz / segLen;
    const nz = -dx / segLen;

    // Corner convexity check (clockwise: positive cross = convex outward turn, negative = concave inward turn)
    const crossStart = (p0[0] - pPrev[0]) * dz - (p0[1] - pPrev[1]) * dx;
    const crossEnd = dx * (pNext[1] - p1[1]) - dz * (pNext[0] - p1[0]);
    const trimStart = crossStart > 0 ? wallThick + 0.04 : -(wallThick + 0.04);
    const trimEnd = crossEnd > 0 ? wallThick + 0.04 : -(wallThick + 0.04);

    if (Math.abs(nz) > 0.5) {
      // Horizontal wall segment along zEdge
      const zEdge = p0[1];
      const xMin = Math.min(p0[0], p1[0]);
      const xMax = Math.max(p0[0], p1[0]);
      const wallMinZ = nz < 0 ? zEdge : zEdge - wallThick;
      const wallMaxZ = nz < 0 ? zEdge + wallThick : zEdge;
      const innerZ = zEdge - nz * (wallThick + 0.04);
      const innerRotY = nz < 0 ? 0 : Math.PI;

      const segGates = NABAWI_GATES.filter(
        (g) => Math.abs(g.position[2] - zEdge) < 0.6 && g.position[0] > xMin && g.position[0] < xMax
      );
      for (const [sMin, sMax] of buildSplitSpans(xMin, xMax, segGates, 'x')) {
        addWallSegment(sMin, sMax, wallMinZ, wallMaxZ, facadeMatH);
      }

      const isSouthQiblahEdge = nz > 0.5 && Math.abs(zEdge - 62) < 1.0;
      const linStart = dx > 0 ? p0[0] + trimStart : p1[0] + trimEnd;
      const linEnd = dx > 0 ? p1[0] - trimEnd : p0[0] - trimStart;
      for (const [sMin, sMax] of buildSplitSpans(
        Math.min(linStart, linEnd),
        Math.max(linStart, linEnd),
        segGates,
        'x',
        0
      )) {
        addInteriorWallLining(sMin, innerZ, sMax, innerZ, innerRotY, 10, isSouthQiblahEdge);
      }

      // Stepped stone rooftop parapet + molded coping cap
      const pZ = zEdge - nz * 0.62;
      const pBody = new THREE.Mesh(track(new THREE.BoxGeometry(segLen + 0.1, parapetH, 1.24)), warmStoneMat);
      pBody.position.set((xMin + xMax) * 0.5, D.roofHeight + parapetH * 0.5, pZ);
      root.add(pBody);

      const pCoping = new THREE.Mesh(
        track(new THREE.BoxGeometry(segLen + 0.25, parapetCopingH, 1.44)),
        whiteMasonryMat
      );
      pCoping.position.set((xMin + xMax) * 0.5, D.roofHeight + parapetH + parapetCopingH * 0.5, pZ);
      root.add(pCoping);

      const pSteps = Math.max(2, Math.round(segLen / 10));
      for (let k = 0; k <= pSteps; k++) {
        parapetPilasterCoords.push([xMin + (k / pSteps) * segLen, pZ]);
      }
    } else {
      // Vertical wall segment along xEdge
      const xEdge = p0[0];
      const zMin = Math.min(p0[1], p1[1]);
      const zMax = Math.max(p0[1], p1[1]);
      const wallMinX = nx < 0 ? xEdge : xEdge - wallThick;
      const wallMaxX = nx < 0 ? xEdge + wallThick : xEdge;
      const innerX = xEdge - nx * (wallThick + 0.04);
      const innerRotY = nx < 0 ? Math.PI / 2 : -Math.PI / 2;

      const segGates = NABAWI_GATES.filter(
        (g) => Math.abs(g.position[0] - xEdge) < 0.6 && g.position[2] > zMin && g.position[2] < zMax
      );
      for (const [sMin, sMax] of buildSplitSpans(zMin, zMax, segGates, 'z')) {
        addWallSegment(wallMinX, wallMaxX, sMin, sMax, facadeMatV);
      }

      const linStart = dz > 0 ? p0[1] + trimStart : p1[1] + trimEnd;
      const linEnd = dz > 0 ? p1[1] - trimEnd : p0[1] - trimStart;
      for (const [sMin, sMax] of buildSplitSpans(
        Math.min(linStart, linEnd),
        Math.max(linStart, linEnd),
        segGates,
        'z',
        0
      )) {
        addInteriorWallLining(innerX, sMin, innerX, sMax, innerRotY);
      }

      // Stepped stone rooftop parapet + molded coping cap
      const pX = xEdge - nx * 0.62;
      const pBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, parapetH, segLen + 0.1)), warmStoneMat);
      pBody.position.set(pX, D.roofHeight + parapetH * 0.5, (zMin + zMax) * 0.5);
      root.add(pBody);

      const pCoping = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.44, parapetCopingH, segLen + 0.25)),
        whiteMasonryMat
      );
      pCoping.position.set(pX, D.roofHeight + parapetH + parapetCopingH * 0.5, (zMin + zMax) * 0.5);
      root.add(pCoping);

      const pSteps = Math.max(2, Math.round(segLen / 10));
      for (let k = 0; k <= pSteps; k++) {
        parapetPilasterCoords.push([pX, zMin + (k / pSteps) * segLen]);
      }
    }
  }

  // Rhythmic crenellated stone parapet piers along the stepped roof crown (`InstancedMesh`)
  if (parapetPilasterCoords.length > 0) {
    const pilInst = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(1.48, parapetH + 0.52, 1.48)),
      whiteMasonryMat,
      parapetPilasterCoords.length
    );
    parapetPilasterCoords.forEach(([px, pz], idx) => {
      _dummy.position.set(px, D.roofHeight + (parapetH + 0.52) * 0.5, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pilInst.setMatrixAt(idx, _dummy.matrix);
    });
    pilInst.instanceMatrix.needsUpdate = true;
    pilInst.computeBoundingSphere();
    root.add(pilInst);
  }

  // Shared materials for Women's Entrance Accents & Accessibility Ramps
  const accessibleRampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2b7a3,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const womenCrestMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f5c35,
      roughness: 0.36,
      metalness: 0.16,
      emissive: 0x052414,
      emissiveIntensity: 0.14,
    })
  );

  // Shared monumental gate portal materials (ashlar stone pishtaq, carved gilded wood-brass doors, backlit pierced mashrabiya openings)
  const portalPishtaqTex = track(createNabawiPortalPishtaqTexture(maxAniso));
  const portalPishtaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: portalPishtaqTex,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  const nabawiDoorLeafTex = track(createNabawiDoorLeafTexture(maxAniso));
  const nabawiDoorLeafMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: nabawiDoorLeafTex,
      roughness: 0.34,
      metalness: 0.36,
    })
  );
  const nabawiGateLunetteTex = track(createNabawiGateLunetteTexture(maxAniso));
  const nabawiGateLunetteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: nabawiGateLunetteTex,
      roughness: 0.32,
      metalness: 0.32,
      emissive: 0x9b5a18,
      emissiveIntensity: 0.36,
    })
  );

  // Parametric Pointed Islamic Arch Geometry Builders
  const buildPointedArchSpandrelGeo = (
    spanW: number,
    archHalfW: number,
    springY: number,
    archRise: number,
    topY: number,
    depth: number
  ): THREE.BufferGeometry => {
    const hw = spanW * 0.5;
    const ahw = Math.min(archHalfW, hw - 0.12);
    const sh = new THREE.Shape();
    sh.moveTo(-hw, springY);
    sh.lineTo(-ahw, springY);
    sh.quadraticCurveTo(-ahw * 0.86, springY + archRise * 0.62, 0, springY + archRise);
    sh.quadraticCurveTo(ahw * 0.86, springY + archRise * 0.62, ahw, springY);
    sh.lineTo(hw, springY);
    sh.lineTo(hw, topY);
    sh.lineTo(-hw, topY);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: false,
      curveSegments: 14,
    });
    geo.translate(0, 0, -depth * 0.5);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    if (pos && uv) {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          (pos.getX(i) + pos.getZ(i) * 0.35 + hw) / 7.5,
          (pos.getY(i) - springY) / 7.5
        );
      }
      uv.needsUpdate = true;
    }
    return geo;
  };

  const buildPointedArchHoodGeo = (
    innerHalfW: number,
    springY: number,
    innerRise: number,
    rimW: number,
    depth: number
  ): THREE.BufferGeometry => {
    const ow = innerHalfW + rimW;
    const orise = innerRise + rimW * 1.15;
    const sh = new THREE.Shape();
    sh.moveTo(-ow, springY);
    sh.quadraticCurveTo(-ow * 0.86, springY + orise * 0.62, 0, springY + orise);
    sh.quadraticCurveTo(ow * 0.86, springY + orise * 0.62, ow, springY);
    sh.lineTo(innerHalfW, springY);
    sh.quadraticCurveTo(innerHalfW * 0.86, springY + innerRise * 0.62, 0, springY + innerRise);
    sh.quadraticCurveTo(-innerHalfW * 0.86, springY + innerRise * 0.62, -innerHalfW, springY);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: false,
      curveSegments: 14,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  };

  const buildPointedArchWindowGeo = (
    halfW: number,
    bottomY: number,
    rectH: number,
    archRise: number
  ): THREE.BufferGeometry => {
    const springY = bottomY + rectH;
    const sh = new THREE.Shape();
    sh.moveTo(-halfW, bottomY);
    sh.lineTo(halfW, bottomY);
    sh.lineTo(halfW, springY);
    sh.quadraticCurveTo(halfW * 0.86, springY + archRise * 0.62, 0, springY + archRise);
    sh.quadraticCurveTo(-halfW * 0.86, springY + archRise * 0.62, -halfW, springY);
    sh.closePath();

    const geo = new THREE.ShapeGeometry(sh, 14);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const totalH = Math.max(0.2, rectH + archRise);
    if (pos && uv) {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          (pos.getX(i) + halfW) / (halfW * 2),
          (pos.getY(i) - bottomY) / totalH
        );
      }
      uv.needsUpdate = true;
    }
    return geo;
  };

  const toWorldGatePoint = (
    gate: NabawiGateInfo,
    lx: number,
    lz: number
  ): [number, number] => {
    const cos = Math.cos(gate.rotY);
    const sin = Math.sin(gate.rotY);
    return [gate.position[0] + lx * cos + lz * sin, gate.position[2] - lx * sin + lz * cos];
  };

  // 17 Mosque Building Gates (Grand Royal Tripartite + Monumental & Numbered Portals)
  const gateHighlightRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.6, 5.8, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  gateHighlightRing.rotation.x = -Math.PI / 2;
  gateHighlightRing.position.y = 0.34;
  gateHighlightRing.visible = false;
  root.add(gateHighlightRing);

  NABAWI_GATES.forEach((gate) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(gate.position[0], 0, gate.position[2]);
    gGroup.rotation.y = gate.rotY;

    const gw = gate.width;
    const isRoyalFahd = gate.id === 'bab-al-malik-fahd' || gw >= 20;
    const isMonumental = Boolean(gate.isMain) || gw >= 11;
    const towerW = isRoyalFahd ? 2.65 : isMonumental ? 2.3 : 1.9;
    const portalH = isRoyalFahd ? 22.4 : isMonumental ? 19.6 : 17.4;
    const pylonDepth = isRoyalFahd ? 5.4 : isMonumental ? 4.6 : 3.9;
    const totalPortalW = gw + towerW * 2;
    const extFaceZ = -pylonDepth * 0.5;
    const intFaceZ = pylonDepth * 0.5;

    // 1. Flanking Monumental Pishtaq Pylon Towers + Stepped Granite Plinths + Blind Arched Niches + Turrets
    const pylonGeo = track(new THREE.BoxGeometry(towerW, portalH, pylonDepth));
    const plinthH = isRoyalFahd ? 2.75 : isMonumental ? 2.4 : 2.1;
    const plinthGeo = track(new THREE.BoxGeometry(towerW + 0.36, plinthH, pylonDepth + 0.36));
    const dadoBandGeo = track(new THREE.BoxGeometry(towerW + 0.42, 0.22, pylonDepth + 0.42));
    const capCollarGeo = track(new THREE.BoxGeometry(towerW + 0.45, 0.48, pylonDepth + 0.45));

    const leftPylon = new THREE.Mesh(pylonGeo, portalPishtaqMat);
    leftPylon.position.set(-gw * 0.5 - towerW * 0.5, portalH * 0.5, 0);
    const rightPylon = new THREE.Mesh(pylonGeo, portalPishtaqMat);
    rightPylon.position.set(gw * 0.5 + towerW * 0.5, portalH * 0.5, 0);
    gGroup.add(leftPylon, rightPylon);

    const towerPilotColGeo = track(new THREE.CylinderGeometry(0.24, 0.28, portalH - plinthH - 1.2, 12));
    const towerPilotCapGeo = track(new THREE.CylinderGeometry(0.38, 0.26, 0.52, 8));
    const nicheBackGeo = track(new THREE.BoxGeometry(towerW * 0.54, 4.4, 0.24));
    const nicheWinGeo = track(buildPointedArchWindowGeo(towerW * 0.26, 0, 2.8, 1.4));
    const nicheHoodGeo = track(buildPointedArchHoodGeo(towerW * 0.26, 2.8, 1.4, 0.16, 0.22));
    const turretShaftGeo = track(new THREE.CylinderGeometry(0.46, 0.54, 1.45, 8));
    const turretCapGeo = track(new THREE.ConeGeometry(0.52, 0.95, 8));
    const turretOrbGeo = track(new THREE.SphereGeometry(0.22, 10, 8));

    [-1, 1].forEach((side) => {
      const tx = side * (gw * 0.5 + towerW * 0.5);

      const lpBase = new THREE.Mesh(plinthGeo, darkGraniteMat);
      lpBase.position.set(tx, plinthH * 0.5, 0);
      const lpDado = new THREE.Mesh(dadoBandGeo, goldMat);
      lpDado.position.set(tx, plinthH + 0.11, 0);
      const towerCap = new THREE.Mesh(capCollarGeo, whiteMasonryMat);
      towerCap.position.set(tx, portalH - 0.24, 0);
      gGroup.add(lpBase, lpDado, towerCap);

      // Corner engaged marble colonnettes with gilded capitals along front of flanking towers
      for (const edgeX of [-towerW * 0.42, towerW * 0.42]) {
        const col = new THREE.Mesh(towerPilotColGeo, creamMarbleMat);
        col.position.set(tx + edgeX, plinthH + (portalH - plinthH - 1.2) * 0.5, extFaceZ - 0.04);
        const cap = new THREE.Mesh(towerPilotCapGeo, goldMat);
        cap.position.set(tx + edgeX, portalH - 1.15, extFaceZ - 0.04);
        gGroup.add(col, cap);
      }

      // Tower tall blind pointed-arch mashrabiya niche on exterior face
      const nicheY = plinthH + 2.4;
      const nBack = new THREE.Mesh(nicheBackGeo, minaretDarkVoidMat);
      nBack.position.set(tx, nicheY + 2.2, extFaceZ + 0.08);
      const nWin = new THREE.Mesh(nicheWinGeo, nabawiGateLunetteMat);
      nWin.position.set(tx, nicheY, extFaceZ - 0.05);
      nWin.rotation.y = Math.PI;
      const nHood = new THREE.Mesh(nicheHoodGeo, goldMat);
      nHood.position.set(tx, nicheY, extFaceZ - 0.06);
      gGroup.add(nBack, nWin, nHood);

      // Octagonal pinnacle turret + gilded spire crowning each tower
      const turret = new THREE.Mesh(turretShaftGeo, whiteMasonryMat);
      turret.position.set(tx, portalH + 0.72, extFaceZ * 0.5);
      const tCap = new THREE.Mesh(turretCapGeo, whiteMasonryMat);
      tCap.position.set(tx, portalH + 1.9, extFaceZ * 0.5);
      const tOrb = new THREE.Mesh(turretOrbGeo, goldMat);
      tOrb.position.set(tx, portalH + 2.52, extFaceZ * 0.5);
      gGroup.add(turret, tCap, tOrb);

      // Wall sconces flanking the outer gate face
      const lampY = plinthH + 5.8;
      const bracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.20, 0.52)), goldMat);
      bracket.position.set(tx, lampY, extFaceZ - 0.24);
      const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 12, 10)), lampGlowMat);
      lamp.position.set(tx, lampY - 0.16, extFaceZ - 0.52);
      gGroup.add(bracket, lamp);
    });

    // 2. Define Portal Arch Bays (3-Bay Tripartite for King Fahd Gate #21, Single Grand Portal for all others)
    type BaySpec = {
      cx: number;
      spanW: number;
      archHalfW: number;
      doorH: number;
      archRise: number;
      spandrelTopY: number;
      isCenter: boolean;
    };

    const plaqueBandH = isRoyalFahd ? 2.55 : isMonumental ? 2.4 : 2.15;
    const upperGalleryH = isRoyalFahd ? 3.85 : isMonumental ? 3.25 : 2.95;
    const galleryTopY = portalH - 0.45;
    const galleryBaseY = galleryTopY - upperGalleryH;
    const plaqueCenterY = galleryBaseY - plaqueBandH * 0.5 - 0.18;
    const mainSpandrelTopY = plaqueCenterY - plaqueBandH * 0.5 - 0.25;

    const bays: BaySpec[] = isRoyalFahd
      ? [
          {
            cx: -7.9,
            spanW: 5.5,
            archHalfW: 2.2,
            doorH: 7.4,
            archRise: 3.1,
            spandrelTopY: mainSpandrelTopY,
            isCenter: false,
          },
          {
            cx: 0,
            spanW: 10.3,
            archHalfW: 4.5,
            doorH: 9.6,
            archRise: 4.8,
            spandrelTopY: mainSpandrelTopY,
            isCenter: true,
          },
          {
            cx: 7.9,
            spanW: 5.5,
            archHalfW: 2.2,
            doorH: 7.4,
            archRise: 3.1,
            spandrelTopY: mainSpandrelTopY,
            isCenter: false,
          },
        ]
      : [
          {
            cx: 0,
            spanW: gw + 0.12,
            archHalfW: gw * 0.44,
            doorH: isMonumental ? 8.4 : 7.5,
            archRise: isMonumental ? 3.8 : 3.2,
            spandrelTopY: mainSpandrelTopY,
            isCenter: true,
          },
        ];

    // Inner Dividing Arcade Piers on Tripartite King Fahd Gate
    if (isRoyalFahd) {
      const midPierGeo = track(new THREE.BoxGeometry(1.42, mainSpandrelTopY, pylonDepth - 0.35));
      const midPlinthGeo = track(new THREE.BoxGeometry(1.74, 2.2, pylonDepth - 0.05));
      for (const px of [-5.15, 5.15]) {
        const pier = new THREE.Mesh(midPierGeo, portalPishtaqMat);
        pier.position.set(px, mainSpandrelTopY * 0.5, 0);
        const pierBase = new THREE.Mesh(midPlinthGeo, darkGraniteMat);
        pierBase.position.set(px, 1.1, 0);
        gGroup.add(pier, pierBase);
        occluderMeshes.push(pier);

        const [wx, wz] = toWorldGatePoint(gate, px, 0);
        circleCols.push({ x: wx, z: wz, r: 0.95 });
      }
    }

    // 3. Build Every Pointed Arch Bay: Spandrel + Gilded Archivolt + Columns + Arched Lunette Opening Above Door + Carved Doors
    const rosetteGeo = track(new THREE.CylinderGeometry(isRoyalFahd ? 0.62 : 0.48, isRoyalFahd ? 0.62 : 0.48, 0.14, 18));
    rosetteGeo.rotateX(Math.PI / 2);

    bays.forEach((bay) => {
      const springY = bay.doorH;
      const clampedTop = Math.max(springY + bay.archRise + 0.65, bay.spandrelTopY);

      // Solid carved limestone & marble arch spandrel extruding full portal depth
      const spandrelMesh = new THREE.Mesh(
        track(
          buildPointedArchSpandrelGeo(
            bay.spanW,
            bay.archHalfW,
            springY,
            bay.archRise,
            clampedTop,
            pylonDepth - 0.2
          )
        ),
        portalPishtaqMat
      );
      spandrelMesh.position.set(bay.cx, 0, 0);
      gGroup.add(spandrelMesh);
      occluderMeshes.push(spandrelMesh);

      // Raised Golden + Cream Stone Molded Archivolt Hoods on Exterior (-Z) and Interior (+Z) Faces
      const outerHoodGeo = track(
        buildPointedArchHoodGeo(bay.archHalfW, springY, bay.archRise, bay.isCenter ? 0.42 : 0.28, 0.22)
      );
      const innerGoldTrimGeo = track(
        buildPointedArchHoodGeo(bay.archHalfW - 0.14, springY, bay.archRise - 0.16, 0.16, 0.26)
      );
      for (const faceZ of [extFaceZ + 0.12, intFaceZ - 0.12]) {
        const hood = new THREE.Mesh(outerHoodGeo, whiteMasonryMat);
        hood.position.set(bay.cx, 0, faceZ);
        const trim = new THREE.Mesh(innerGoldTrimGeo, goldMat);
        trim.position.set(bay.cx, 0, faceZ + (faceZ < 0 ? -0.02 : 0.02));
        gGroup.add(hood, trim);
      }

      // Twin carved gold rosette bosses in upper spandrel triangles on exterior face
      const rosY = springY + bay.archRise * 0.72;
      const rosXOff = bay.archHalfW * 0.74;
      for (const sx of [-1, 1]) {
        const ros = new THREE.Mesh(rosetteGeo, goldMat);
        ros.position.set(bay.cx + sx * rosXOff, rosY, extFaceZ + 0.06);
        gGroup.add(ros);
      }

      // Engaged Supporting Marble Columns + Granite Bases + Gilded Capitals at Arch Springings
      const colR = bay.isCenter ? 0.34 : 0.26;
      const colH = springY - 1.1;
      const supBaseGeo = track(new THREE.BoxGeometry(colR * 2.8, 0.95, colR * 2.8));
      const supColGeo = track(new THREE.CylinderGeometry(colR * 0.92, colR, colH, 14));
      const supCapGeo = track(new THREE.CylinderGeometry(colR * 1.48, colR * 0.95, 0.55, 8));

      for (const sx of [-1, 1]) {
        const colX = bay.cx + sx * bay.archHalfW;
        for (const fz of [extFaceZ + 0.36, intFaceZ - 0.36]) {
          const cb = new THREE.Mesh(supBaseGeo, darkGraniteMat);
          cb.position.set(colX, 0.48, fz);
          const cc = new THREE.Mesh(supColGeo, creamMarbleMat);
          cc.position.set(colX, 0.95 + colH * 0.5, fz);
          const cap = new THREE.Mesh(supCapGeo, goldMat);
          cap.position.set(colX, springY - 0.16, fz);
          gGroup.add(cb, cc, cap);
        }
      }

      // Horizontal Carved Gilded Bronze Transom Beam separating Walkable Doorway from Arched Lunette Opening Above
      const transom = new THREE.Mesh(
        track(new THREE.BoxGeometry(bay.archHalfW * 2, 0.44, pylonDepth * 0.62)),
        bronzeMat
      );
      transom.position.set(bay.cx, bay.doorH + 0.12, 0);
      const transomGoldTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(bay.archHalfW * 2 + 0.08, 0.12, pylonDepth * 0.68)),
        goldMat
      );
      transomGoldTrim.position.set(bay.cx, bay.doorH + 0.36, 0);
      gGroup.add(transom, transomGoldTrim);

      // Arched Pierced Mashrabiya Lunette Window Opening ABOVE Door Transom (on both exterior & interior!)
      const lunWinGeo = track(
        buildPointedArchWindowGeo(bay.archHalfW - 0.12, bay.doorH + 0.36, 0.12, bay.archRise - 0.48)
      );
      const lunExt = new THREE.Mesh(lunWinGeo, nabawiGateLunetteMat);
      lunExt.position.set(bay.cx, 0, -pylonDepth * 0.24);
      lunExt.rotation.y = Math.PI;
      const lunInt = new THREE.Mesh(lunWinGeo, nabawiGateLunetteMat);
      lunInt.position.set(bay.cx, 0, pylonDepth * 0.24);
      gGroup.add(lunExt, lunInt);

      // Suspended Glowing Portal Chandelier Lantern under the Vault
      if (bay.isCenter) {
        const chain = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6)),
          goldMat
        );
        chain.position.set(bay.cx, bay.doorH - 0.62, 0);
        const lanternBody = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.46, 0.28, 0.72, 8)),
          lampGlowMat
        );
        lanternBody.position.set(bay.cx, bay.doorH - 1.42, 0);
        const lanternCrown = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.50, 0.38, 8)),
          goldMat
        );
        lanternCrown.position.set(bay.cx, bay.doorH - 0.92, 0);
        gGroup.add(chain, lanternBody, lanternCrown);
      }

      // Grand Carved Teakwood & Gilded Brass Double Doors swung welcomingly open (~76 deg) inside portal vestibule
      const leafW = Math.min(3.45, bay.archHalfW * 0.72);
      const leafGeo = track(new THREE.BoxGeometry(leafW, bay.doorH - 0.18, 0.22));
      const leafMedallionGeo = track(new THREE.CylinderGeometry(leafW * 0.28, leafW * 0.28, 0.30, 18));
      leafMedallionGeo.rotateX(Math.PI / 2);

      for (const sx of [-1, 1]) {
        const doorPivot = new THREE.Group();
        doorPivot.position.set(bay.cx + sx * (bay.archHalfW - 0.36), 0.28, -pylonDepth * 0.22);
        doorPivot.rotation.y = sx * (Math.PI * 0.42);

        const leafMesh = new THREE.Mesh(leafGeo, nabawiDoorLeafMat);
        leafMesh.position.set(-sx * leafW * 0.5, (bay.doorH - 0.18) * 0.5, 0);
        const bossMesh = new THREE.Mesh(leafMedallionGeo, goldMat);
        bossMesh.position.set(-sx * leafW * 0.5, (bay.doorH - 0.18) * 0.54, 0);
        doorPivot.add(leafMesh, bossMesh);
        gGroup.add(doorPivot);
      }
    });

    // 4. Monumental Framed Plaque Spandrel Frieze ("محمد رسول الله ﷺ" + Gate Name & Number)
    const plaqueBackedLint = new THREE.Mesh(
      track(new THREE.BoxGeometry(gw + 0.16, plaqueBandH + 0.56, pylonDepth - 0.12)),
      portalPishtaqMat
    );
    plaqueBackedLint.position.set(0, plaqueCenterY, 0);
    gGroup.add(plaqueBackedLint);
    occluderMeshes.push(plaqueBackedLint);

    // Horizontal gold cornice moldings framing the plaque zone
    for (const fy of [plaqueCenterY - plaqueBandH * 0.5 - 0.16, plaqueCenterY + plaqueBandH * 0.5 + 0.16]) {
      const fBelt = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw + 0.3, 0.18, pylonDepth + 0.1)),
        goldMat
      );
      fBelt.position.set(0, fy, 0);
      gGroup.add(fBelt);
    }

    const plaqueTex = track(
      createNabawiGatePlaqueTexture(gate.nameAr, 'محمد رسول الله ﷺ', gate.number, {
        isWomen: gate.isWomen,
        isAccessible: gate.isAccessible,
      })
    );
    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.35,
        metalness: 0.25,
        emissive: 0x201504,
        emissiveIntensity: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const plaqueW = isRoyalFahd ? 13.6 : Math.min(gw * 0.9, 10.6);
    const plaqueMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(plaqueW, plaqueBandH * 0.92)),
      plaqueMat
    );
    plaqueMesh.position.set(0, plaqueCenterY, extFaceZ + 0.02);
    plaqueMesh.rotation.y = Math.PI;
    gGroup.add(plaqueMesh);

    const innerPlaque = new THREE.Mesh(
      track(new THREE.PlaneGeometry(plaqueW * 0.88, plaqueBandH * 0.82)),
      plaqueMat
    );
    innerPlaque.position.set(0, D.roofHeight - 1.65, intFaceZ - 0.02);
    innerPlaque.rotation.y = 0;
    gGroup.add(innerPlaque);

    // 5. UPPER GALLERY: Pierced Arched Clerestory Openings ABOVE the Portal Arches (فتحات أعلى الأقواس)
    const upperCoreBlock = new THREE.Mesh(
      track(new THREE.BoxGeometry(gw + 0.2, upperGalleryH + 0.4, pylonDepth - 0.85)),
      portalPishtaqMat
    );
    upperCoreBlock.position.set(0, galleryBaseY + upperGalleryH * 0.5, 0);
    gGroup.add(upperCoreBlock);
    occluderMeshes.push(upperCoreBlock);

    const upperOpenCount = isRoyalFahd ? 5 : 3;
    const upperSpanW = gw * 0.92;
    const upperSlotStep = upperSpanW / upperOpenCount;
    const upperWinHalfW = Math.min(1.12, upperSlotStep * 0.32);
    const upperWinRectH = upperGalleryH * 0.38;
    const upperWinRise = upperGalleryH * 0.34;
    const upperWinBottomY = galleryBaseY + 0.36;

    const uWinGeo = track(buildPointedArchWindowGeo(upperWinHalfW, upperWinBottomY, upperWinRectH, upperWinRise));
    const uWinVoidGeo = track(new THREE.BoxGeometry(upperWinHalfW * 2.04, upperWinRectH + upperWinRise * 0.85, pylonDepth - 0.45));
    const uWinHoodGeo = track(buildPointedArchHoodGeo(upperWinHalfW, upperWinBottomY + upperWinRectH, upperWinRise, 0.16, 0.22));
    const uSillGeo = track(new THREE.BoxGeometry(upperWinHalfW * 2.3, 0.16, pylonDepth + 0.06));
    const uColGeo = track(new THREE.CylinderGeometry(0.11, 0.12, upperWinRectH + 0.2, 8));

    // Solid stone piers framing the ends & gaps between the pierced upper arched openings
    const uPierW = Math.max(0.45, upperSlotStep - upperWinHalfW * 2);
    const uFrontWallGeo = track(new THREE.BoxGeometry(uPierW, upperGalleryH, 0.46));
    const uHeaderBandGeo = track(new THREE.BoxGeometry(gw + 0.2, 0.45, 0.48));

    for (const faceDir of [-1, 1]) {
      const fz = faceDir * (pylonDepth * 0.5 - 0.22);
      const topBar = new THREE.Mesh(uHeaderBandGeo, portalPishtaqMat);
      topBar.position.set(0, galleryTopY - 0.22, fz);
      gGroup.add(topBar);
    }

    for (let k = 0; k <= upperOpenCount; k++) {
      const pierX = -upperSpanW * 0.5 + k * upperSlotStep;
      for (const fz of [extFaceZ + 0.22, intFaceZ - 0.22]) {
        const uPier = new THREE.Mesh(uFrontWallGeo, portalPishtaqMat);
        uPier.position.set(pierX, galleryBaseY + upperGalleryH * 0.5, fz);
        gGroup.add(uPier);
      }
    }

    for (let k = 0; k < upperOpenCount; k++) {
      const wx = -upperSpanW * 0.5 + (k + 0.5) * upperSlotStep;
      // Recessed dark window reveal cavity
      const wVoid = new THREE.Mesh(uWinVoidGeo, minaretDarkVoidMat);
      wVoid.position.set(wx, upperWinBottomY + (upperWinRectH + upperWinRise * 0.85) * 0.5, 0);
      const wSill = new THREE.Mesh(uSillGeo, whiteMasonryMat);
      wSill.position.set(wx, upperWinBottomY - 0.08, 0);
      gGroup.add(wVoid, wSill);

      // Exterior & interior backlit mashrabiya arched lattice panes + stone hoods + flanking colonnettes
      const extPane = new THREE.Mesh(uWinGeo, nabawiGateLunetteMat);
      extPane.position.set(wx, 0, extFaceZ + 0.28);
      extPane.rotation.y = Math.PI;

      const intPane = new THREE.Mesh(uWinGeo, nabawiGateLunetteMat);
      intPane.position.set(wx, 0, intFaceZ - 0.28);

      gGroup.add(extPane, intPane);

      for (const fz of [extFaceZ + 0.08, intFaceZ - 0.08]) {
        const uHood = new THREE.Mesh(uWinHoodGeo, goldMat);
        uHood.position.set(wx, 0, fz);
        gGroup.add(uHood);
        for (const sx of [-1, 1]) {
          const uc = new THREE.Mesh(uColGeo, creamMarbleMat);
          uc.position.set(wx + sx * upperWinHalfW, upperWinBottomY + upperWinRectH * 0.5, fz);
          gGroup.add(uc);
        }
      }
    }

    // 6. Monumental Corbelled Cornice & Stepped Islamic Crenellated Battlements (`الشرفات المدرجة`)
    const crownBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(totalPortalW + 0.5, 0.44, pylonDepth + 0.5)),
      whiteMasonryMat
    );
    crownBase.position.set(0, portalH + 0.14, 0);
    gGroup.add(crownBase);

    const merlonCount = Math.max(7, Math.round(totalPortalW / 1.15));
    const merlonGeo = track(new THREE.BoxGeometry(0.56, 0.92, 0.42));
    const merlonCapGeo = track(new THREE.BoxGeometry(0.32, 0.34, 0.42));
    for (let m = 0; m < merlonCount; m++) {
      const mx = -totalPortalW * 0.46 + (m / (merlonCount - 1)) * (totalPortalW * 0.92);
      const merl = new THREE.Mesh(merlonGeo, whiteMasonryMat);
      merl.position.set(mx, portalH + 0.78, extFaceZ + 0.24);
      const mCap = new THREE.Mesh(merlonCapGeo, whiteMasonryMat);
      mCap.position.set(mx, portalH + 1.38, extFaceZ + 0.24);
      gGroup.add(merl, mCap);
    }

    // Emerald & Gold crest trim for dedicated Women's entrances
    if (gate.isWomen) {
      const crest = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw * 0.65, 0.46, 0.55)),
        womenCrestMat
      );
      crest.position.set(0, portalH + 0.58, extFaceZ + 0.42);
      const crestTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw * 0.68, 0.12, 0.6)),
        goldMat
      );
      crestTrim.position.set(0, portalH + 0.85, extFaceZ + 0.42);
      gGroup.add(crest, crestTrim);
    }

    // Raycast Hitbox for tapping gate on 3D canvas (Layer 1)
    const hitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(totalPortalW + 1.0, portalH + 2.0, pylonDepth + 1.5)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitbox.position.set(0, portalH * 0.5, 0);
    hitbox.layers.set(1);
    hitbox.userData = { gateId: gate.id };
    gGroup.add(hitbox);
    gateHitboxes.push(hitbox);

    root.add(gGroup);
    occluderMeshes.push(leftPylon, rightPylon);
  });

  // =========================================================================
  // EXTERIOR PLAZA PERIMETER FENCE & 35 NUMBERED GATES (301–369)
  // Includes crowd-flow bollards, women's access badges, and accessibility ramps
  // =========================================================================
  const plazaFenceGroup = new THREE.Group();
  plazaFenceGroup.name = 'exteriorPlazaPerimeterFence';
  root.add(plazaFenceGroup);

  const plazaAtlasTex = track(
    createNabawiPlazaGateAtlasTexture(NABAWI_PLAZA_PERIMETER_GATES, maxAniso)
  );
  const plazaAtlasMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plazaAtlasTex,
      roughness: 0.36,
      metalness: 0.18,
      emissive: 0x0a2e18,
      emissiveIntensity: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const fenceGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c3f37,
      roughness: 0.45,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const fenceCurbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xefe9de,
      roughness: 0.36,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const fenceY0 = 0.12; // +0.03m explicit elevation above plazaMesh (0.09) to eliminate Z-fighting
  const fenceCurbGeos: THREE.BufferGeometry[] = [];
  const fenceGraniteGeos: THREE.BufferGeometry[] = [];
  const fenceRailGeos: THREE.BufferGeometry[] = [];
  const fenceStoneGeos: THREE.BufferGeometry[] = [];
  const fenceGoldGeos: THREE.BufferGeometry[] = [];
  const fenceRampGeos: THREE.BufferGeometry[] = [];
  const fenceWomenCrestGeos: THREE.BufferGeometry[] = [];

  const pushBoxAt = (
    bucket: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    rotX = 0
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotX !== 0) g.rotateX(rotX);
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
    bucket.push(g);
  };

  // Pier, Finial, & Crowd-Flow Bollard transforms collected for InstancedMesh
  const fencePierMatrices: THREE.Matrix4[] = [];
  const fenceFinialMatrices: THREE.Matrix4[] = [];
  const bollardMatrices: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);

  // Build spans along each of the 4 exterior perimeter boundaries
  type FenceSideSpec = {
    dir: 'south' | 'west' | 'north' | 'east';
    fixedCoord: number;
    startCoord: number;
    endCoord: number;
    axis: 'x' | 'z';
  };
  const fenceSides: FenceSideSpec[] = [
    { dir: 'south', fixedCoord: D.fenceSouthZ, startCoord: D.fenceWestX, endCoord: D.fenceEastX, axis: 'x' },
    { dir: 'north', fixedCoord: D.fenceNorthZ, startCoord: D.fenceWestX, endCoord: D.fenceEastX, axis: 'x' },
    { dir: 'west', fixedCoord: D.fenceWestX, startCoord: D.fenceNorthZ, endCoord: D.fenceSouthZ, axis: 'z' },
    { dir: 'east', fixedCoord: D.fenceEastX, startCoord: D.fenceNorthZ, endCoord: D.fenceSouthZ, axis: 'z' },
  ];

  for (const side of fenceSides) {
    const sideGates = NABAWI_PLAZA_PERIMETER_GATES.filter((g) => g.direction === side.dir).sort((a, b) =>
      side.axis === 'x' ? a.x - b.x : a.z - b.z
    );
    const spans: Array<[number, number]> = [];
    let cursor = side.startCoord;
    for (const g of sideGates) {
      const center = side.axis === 'x' ? g.x : g.z;
      const gMin = center - g.width * 0.5;
      const gMax = center + g.width * 0.5;
      if (gMin > cursor + 0.4) spans.push([cursor, gMin]);
      cursor = Math.max(cursor, gMax);
    }
    if (side.endCoord > cursor + 0.4) spans.push([cursor, side.endCoord]);

    const rotY = side.axis === 'x' ? 0 : Math.PI / 2;

    for (const [sA, sB] of spans) {
      const spanLen = sB - sA;
      const mid = (sA + sB) * 0.5;
      const wx = side.axis === 'x' ? mid : side.fixedCoord;
      const wz = side.axis === 'x' ? side.fixedCoord : mid;

      // Solid collision barrier for Walk Mode along fence spans (open at every gate)
      const halfThick = 0.45;
      if (side.axis === 'x') {
        wallAabbs.push({ minX: sA, maxX: sB, minZ: side.fixedCoord - halfThick, maxZ: side.fixedCoord + halfThick });
      } else {
        wallAabbs.push({ minX: side.fixedCoord - halfThick, maxX: side.fixedCoord + halfThick, minZ: sA, maxZ: sB });
      }

      // Granite lower base + Cream Marble coping curb
      pushBoxAt(fenceGraniteGeos, spanLen, 0.46, 0.48, wx, fenceY0 + 0.23, wz, rotY);
      pushBoxAt(fenceCurbGeos, spanLen, 0.24, 0.54, wx, fenceY0 + 0.58, wz, rotY);

      // Top and bottom wrought-iron horizontal rails
      pushBoxAt(fenceRailGeos, spanLen, 0.08, 0.09, wx, fenceY0 + 0.86, wz, rotY);
      pushBoxAt(fenceRailGeos, spanLen, 0.09, 0.10, wx, fenceY0 + 2.18, wz, rotY);

      // Vertical bronze/iron pickets every ~0.55m across bay intervals
      const numPiers = Math.max(2, Math.round(spanLen / 6.4) + 1);
      const bayStep = spanLen / (numPiers - 1);
      for (let p = 0; p < numPiers; p++) {
        const posAlong = sA + p * bayStep;
        const px = side.axis === 'x' ? posAlong : side.fixedCoord;
        const pz = side.axis === 'x' ? side.fixedCoord : posAlong;

        // Avoid duplicating gate-flanking piers right on span boundaries
        if (p > 0 && p < numPiers - 1) {
          tmpM.makeTranslation(px, fenceY0 + 1.18, pz);
          fencePierMatrices.push(tmpM.clone());
          tmpM.makeTranslation(px, fenceY0 + 2.48, pz);
          fenceFinialMatrices.push(tmpM.clone());
        }

        if (p < numPiers - 1) {
          const bayMid = posAlong + bayStep * 0.5;
          const picketCount = Math.max(2, Math.floor((bayStep - 0.6) / 0.58));
          for (let k = 0; k < picketCount; k++) {
            const offset = -((picketCount - 1) * 0.5) * 0.55 + k * 0.55;
            const pkAlong = bayMid + offset;
            const pkx = side.axis === 'x' ? pkAlong : side.fixedCoord;
            const pkz = side.axis === 'x' ? side.fixedCoord : pkAlong;
            pushBoxAt(fenceRailGeos, 0.055, 1.32, 0.055, pkx, fenceY0 + 1.52, pkz, rotY);
          }
        }
      }
    }
  }

  // 4 Corner Fence Anchor Piers
  const cornerCoords: Array<[number, number]> = [
    [D.fenceWestX, D.fenceNorthZ],
    [D.fenceEastX, D.fenceNorthZ],
    [D.fenceEastX, D.fenceSouthZ],
    [D.fenceWestX, D.fenceSouthZ],
  ];
  for (const [cx, cz] of cornerCoords) {
    pushBoxAt(fenceGraniteGeos, 1.1, 0.9, 1.1, cx, fenceY0 + 0.45, cz);
    pushBoxAt(fenceStoneGeos, 0.92, 2.8, 0.92, cx, fenceY0 + 1.4, cz);
    const sph = new THREE.SphereGeometry(0.28, 10, 8);
    sph.translate(cx, fenceY0 + 3.05, cz);
    fenceGoldGeos.push(sph);
  }

  // Build 35 Numbered Plaza Gates (301–369) + Single Texture-Atlas Signboard Geometry
  const plazaPylonMatrices: THREE.Matrix4[] = [];
  const plazaPlinthMatrices: THREE.Matrix4[] = [];
  const plazaLampMatrices: THREE.Matrix4[] = [];
  const atlasSignGeos: THREE.BufferGeometry[] = [];
  const atlasCols = 6;
  const atlasRows = 6;

  const transformLocalOffset = (
    gx: number,
    gz: number,
    rotY: number,
    lx: number,
    ly: number,
    lz: number
  ): [number, number, number] => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    return [gx + lx * cos + lz * sin, ly, gz - lx * sin + lz * cos];
  };

  NABAWI_PLAZA_PERIMETER_GATES.forEach((g, idx) => {
    const pylonOffset = g.width * 0.5 + 0.56;

    // Left & Right Stone Gate Pylons + Granite Plinths + Glowing Lanterns
    for (const side of [-1, 1]) {
      const [px, py, pz] = transformLocalOffset(g.x, g.z, g.rotY, side * pylonOffset, fenceY0 + 2.55, 0);
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.rotY);
      tmpV.set(px, py, pz);
      plazaPylonMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());

      tmpV.set(px, fenceY0 + 0.55, pz);
      plazaPlinthMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());

      tmpV.set(px, fenceY0 + 5.42, pz);
      plazaLampMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());
    }

    // Overhead Signboard Architrave Beam spanning across gate width
    pushBoxAt(fenceStoneGeos, g.width + 1.2, 1.46, 0.70, g.x, fenceY0 + 4.35, g.z, g.rotY);

    // Optional Green-Gold Women's Entrance Header Crest
    if (g.isWomen) {
      const [cx, , cz] = transformLocalOffset(g.x, g.z, g.rotY, 0, fenceY0 + 5.28, 0);
      pushBoxAt(fenceWomenCrestGeos, g.width * 0.58, 0.38, 0.44, cx, fenceY0 + 5.26, cz, g.rotY);
      pushBoxAt(fenceGoldGeos, g.width * 0.62, 0.08, 0.48, cx, fenceY0 + 5.48, cz, g.rotY);
    }

    // Exterior Approach Apron Slab connecting outerApron (y=-0.08) cleanly up to gate threshold (top y = 0.105, clear below fenceY0 = 0.12)
    const [ax, , az] = transformLocalOffset(g.x, g.z, g.rotY, 0, 0, -2.2);
    pushBoxAt(fenceGraniteGeos, g.width + 0.8, 0.21, 3.2, ax, 0.0, az, g.rotY);

    // Dedicated Wheelchair Accessibility Ramp & Handrails
    if (g.isAccessible) {
      const rampX = g.width * 0.25;
      const [rx, , rz] = transformLocalOffset(g.x, g.z, g.rotY, rampX, 0, -2.55);
      pushBoxAt(fenceRampGeos, 2.8, 0.08, 3.8, rx, 0.015, rz, g.rotY, -0.044);
      for (const s of [-1, 1]) {
        const [rlx, , rlz] = transformLocalOffset(g.x, g.z, g.rotY, rampX + s * 1.44, 0, -2.55);
        pushBoxAt(fenceRailGeos, 0.07, 0.72, 3.6, rlx, 0.39, rlz, g.rotY);
      }
    }

    // Crowd-Flow Organizing Bollards on major gates, women's gates, and accessible routes
    if (g.width >= 8.6 || g.isWomen || g.isAccessible) {
      const laneOffsets = g.width >= 10 ? [-g.width * 0.28, 0, g.width * 0.28] : [-g.width * 0.24, g.width * 0.24];
      for (const lx of laneOffsets) {
        for (const lz of [-3.4, 2.6, 5.2]) {
          const [bx, , bz] = transformLocalOffset(g.x, g.z, g.rotY, lx, 0, lz);
          tmpM.makeTranslation(bx, fenceY0 + 0.45, bz);
          bollardMatrices.push(tmpM.clone());
        }
      }
    }

    // Double-Sided Numbered Gate Sign Quads mapped directly to 6x6 Texture Atlas cell (col, row)
    if (idx < atlasCols * atlasRows) {
      const col = idx % atlasCols;
      const row = Math.floor(idx / atlasCols);
      const uMin = col / atlasCols + 0.002;
      const uMax = (col + 1) / atlasCols - 0.002;
      const vMax = 1 - row / atlasRows - 0.004;
      const vMin = 1 - (row + 1) / atlasRows + 0.004;

      const signW = Math.min(g.width * 0.90, 7.6);
      const signH = 1.24;

      // Exterior-facing plane (-Z local -> facing outward) & Interior-facing plane (+Z local -> facing plaza), +0.04m off beam face
      const faceConfigs: Array<{ lz: number; localRotY: number }> = [
        { lz: -0.39, localRotY: Math.PI },
        { lz: 0.39, localRotY: 0 },
      ];
      for (const fc of faceConfigs) {
        const qGeo = new THREE.PlaneGeometry(signW, signH);
        const uvAttr = qGeo.attributes.uv;
        for (let v = 0; v < uvAttr.count; v++) {
          const u = uvAttr.getX(v);
          const tv = uvAttr.getY(v);
          uvAttr.setXY(v, uMin + u * (uMax - uMin), vMin + tv * (vMax - vMin));
        }
        qGeo.rotateY(fc.localRotY + g.rotY);
        const [sx, sy, sz] = transformLocalOffset(g.x, g.z, g.rotY, 0, fenceY0 + 4.35, fc.lz);
        qGeo.translate(sx, sy, sz);
        atlasSignGeos.push(qGeo);
      }
    }
  });

  // Merge & Mount Static Perimeter Fence Geometry Batches
  if (fenceCurbGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceCurbGeos)), fenceCurbMat));
  }
  if (fenceGraniteGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceGraniteGeos)), fenceGraniteMat));
  }
  if (fenceRailGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceRailGeos)), minaretIronRailMat));
  }
  if (fenceStoneGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceStoneGeos)), warmStoneMat));
  }
  if (fenceGoldGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceGoldGeos)), goldMat));
  }
  if (fenceRampGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceRampGeos)), accessibleRampMat));
  }
  if (fenceWomenCrestGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceWomenCrestGeos)), womenCrestMat));
  }
  if (atlasSignGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(atlasSignGeos)), plazaAtlasMat));
  }

  // Instanced Fence Piers, Finials, Gate Pylons, Gate Lanterns, & Crowd-Flow Bollards
  const addInstancedBatch = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[]
  ) => {
    if (matrices.length === 0) {
      geo.dispose();
      return;
    }
    const inst = new THREE.InstancedMesh(track(geo), mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    plazaFenceGroup.add(inst);
  };

  addInstancedBatch(new THREE.BoxGeometry(0.56, 2.36, 0.56), fenceCurbMat, fencePierMatrices);
  addInstancedBatch(new THREE.SphereGeometry(0.18, 8, 6), goldMat, fenceFinialMatrices);
  addInstancedBatch(new THREE.BoxGeometry(1.12, 5.1, 1.24), fenceCurbMat, plazaPylonMatrices);
  addInstancedBatch(new THREE.BoxGeometry(1.30, 1.1, 1.42), fenceGraniteMat, plazaPlinthMatrices);
  addInstancedBatch(new THREE.SphereGeometry(0.32, 10, 8), lampGlowMat, plazaLampMatrices);
  addInstancedBatch(new THREE.CylinderGeometry(0.11, 0.14, 0.90, 10), bronzeMat, bollardMatrices);

  // =========================================================================
  // THE 10 MINARETS (6 SAUDI EXPANSION + 1 OTTOMAN AL-RA'ISIYYAH + 3 HISTORIC MAMLUK)
  // =========================================================================
  const minaretCrescentGroup: THREE.Mesh[] = [];

  interface MinaretGeoBundle {
    shaftStoneGeo: THREE.BufferGeometry;
    warmStoneGeo: THREE.BufferGeometry;
    dadoGraniteGeo: THREE.BufferGeometry;
    latticeGeo: THREE.BufferGeometry;
    archedPavilionGeo?: THREE.BufferGeometry;
    chevronGeo?: THREE.BufferGeometry;
    darkVoidGeo?: THREE.BufferGeometry;
    ironRailGeo?: THREE.BufferGeometry;
    ottomanSpireGeo?: THREE.BufferGeometry;
    brickAccentGeo?: THREE.BufferGeometry;
    finialGeo: THREE.BufferGeometry;
    crescentY: number;
    crescentRadius: number;
  }

  const pushMuqarnasFlare = (
    parts: THREE.BufferGeometry[],
    yBottom: number,
    rBottom: number,
    rTop: number,
    totalH: number,
    radialSegs: number,
    rotY = 0
  ) => {
    const tiers = 3;
    const tierH = totalH / tiers;
    for (let t = 0; t < tiers; t++) {
      const f0 = t / tiers;
      const f1 = (t + 1) / tiers;
      const rb = THREE.MathUtils.lerp(rBottom, rTop, f0 * 0.85);
      const rt = THREE.MathUtils.lerp(rBottom, rTop, f1);
      const g = new THREE.CylinderGeometry(rt, rb, tierH * 1.04, radialSegs);
      if (rotY !== 0) g.rotateY(rotY);
      g.translate(0, yBottom + (f0 + 0.5 / tiers) * totalH, 0);
      parts.push(g);
    }
  };

  const pushIronRailing = (parts: THREE.BufferGeometry[], yBase: number, r: number, segs: number) => {
    const topRing = new THREE.TorusGeometry(r, 0.055, 6, segs);
    topRing.rotateX(Math.PI / 2);
    topRing.translate(0, yBase + 0.95, 0);
    parts.push(topRing);
    const midRing = new THREE.TorusGeometry(r, 0.04, 6, segs);
    midRing.rotateX(Math.PI / 2);
    midRing.translate(0, yBase + 0.48, 0);
    parts.push(midRing);
    const postCount = Math.min(12, segs);
    for (let p = 0; p < postCount; p++) {
      const ang = (p / postCount) * Math.PI * 2;
      const post = new THREE.CylinderGeometry(0.045, 0.045, 0.98, 6);
      post.translate(Math.sin(ang) * r, yBase + 0.49, Math.cos(ang) * r);
      parts.push(post);
    }
  };

  const buildFinialStemParts = (parts: THREE.BufferGeometry[], baseY: number, scale = 1.0): number => {
    const stemH = 3.8 * scale;
    const rod = new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, stemH, 10);
    rod.translate(0, baseY + stemH * 0.5, 0);
    parts.push(rod);
    const orb1 = new THREE.SphereGeometry(0.32 * scale, 12, 10);
    orb1.translate(0, baseY + 0.72 * scale, 0);
    parts.push(orb1);
    const orb2 = new THREE.SphereGeometry(0.24 * scale, 10, 8);
    orb2.translate(0, baseY + 1.85 * scale, 0);
    parts.push(orb2);
    const orb3 = new THREE.SphereGeometry(0.18 * scale, 10, 8);
    orb3.translate(0, baseY + 2.85 * scale, 0);
    parts.push(orb3);
    return baseY + stemH + 0.52 * scale;
  };

  // Style 1: 6 Saudi Expansion Minarets (ref height = 76m, matching image_36797a37 left & IMG_5653)
  const buildExpansionMinaretBundle = (): MinaretGeoBundle => {
    const shaftParts: THREE.BufferGeometry[] = [];
    const warmParts: THREE.BufferGeometry[] = [];
    const dadoParts: THREE.BufferGeometry[] = [];
    const latticeParts: THREE.BufferGeometry[] = [];
    const archParts: THREE.BufferGeometry[] = [];
    const chevParts: THREE.BufferGeometry[] = [];
    const voidParts: THREE.BufferGeometry[] = [];
    const finialParts: THREE.BufferGeometry[] = [];

    // 1. Granite base & tall square Madinah limestone shaft (0 -> 25.5m)
    const dado = new THREE.BoxGeometry(5.15, 3.6, 5.15);
    dado.translate(0, 1.8, 0);
    dadoParts.push(dado);

    const sqShaft = new THREE.BoxGeometry(4.75, 25.5, 4.75);
    sqShaft.translate(0, 12.75, 0);
    shaftParts.push(sqShaft);

    // 2. 1st Balcony: 3-stepped square muqarnas flare + pierced square parapet (25.2 -> 30.1m)
    pushMuqarnasFlare(warmParts, 25.1, 3.35, 4.68, 2.9, 4, Math.PI / 4);
    const balc1Floor = new THREE.BoxGeometry(6.85, 0.45, 6.85);
    balc1Floor.translate(0, 28.1, 0);
    warmParts.push(balc1Floor);
    const balc1Rail = new THREE.CylinderGeometry(4.70, 4.70, 2.05, 4);
    balc1Rail.rotateY(Math.PI / 4);
    balc1Rail.translate(0, 29.15, 0);
    latticeParts.push(balc1Rail);

    // 3. Octagonal Arched Pavilion (30.1 -> 42.8m) with slender marble corner colonnettes
    const octArched = new THREE.CylinderGeometry(2.38, 2.46, 12.6, 8);
    octArched.rotateY(Math.PI / 8);
    octArched.translate(0, 36.4, 0);
    archParts.push(octArched);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.CylinderGeometry(0.14, 0.16, 12.6, 8);
      col.translate(Math.sin(a) * 2.42, 36.4, Math.cos(a) * 2.42);
      warmParts.push(col);
    }
    const octRing = new THREE.CylinderGeometry(2.58, 2.58, 0.55, 8);
    octRing.rotateY(Math.PI / 8);
    octRing.translate(0, 38.2, 0);
    warmParts.push(octRing);

    // 4. 2nd Balcony: Flared octagonal muqarnas + pierced parapet (42.6 -> 46.7m)
    pushMuqarnasFlare(warmParts, 42.6, 2.38, 3.32, 2.25, 8, Math.PI / 8);
    const balc2Floor = new THREE.CylinderGeometry(3.42, 3.36, 0.42, 8);
    balc2Floor.rotateY(Math.PI / 8);
    balc2Floor.translate(0, 44.95, 0);
    warmParts.push(balc2Floor);
    const balc2Rail = new THREE.CylinderGeometry(3.28, 3.28, 1.85, 8);
    balc2Rail.rotateY(Math.PI / 8);
    balc2Rail.translate(0, 45.95, 0);
    latticeParts.push(balc2Rail);

    // 5. Cylindrical Chevron-Zigzag Carved Tier (46.7 -> 57.6m)
    const chevCyl = new THREE.CylinderGeometry(2.04, 2.12, 10.9, 24);
    chevCyl.translate(0, 52.15, 0);
    chevParts.push(chevCyl);

    // 6. 3rd Balcony: Circular muqarnas + pierced parapet (57.5 -> 61.1m)
    pushMuqarnasFlare(warmParts, 57.4, 2.04, 2.94, 2.05, 16);
    const balc3Floor = new THREE.CylinderGeometry(3.04, 2.98, 0.4, 20);
    balc3Floor.translate(0, 59.55, 0);
    warmParts.push(balc3Floor);
    const balc3Rail = new THREE.CylinderGeometry(2.90, 2.90, 1.65, 20);
    balc3Rail.translate(0, 60.45, 0);
    latticeParts.push(balc3Rail);

    // 7. Upper Open 8-Column Arched Lantern Jawsaq (61.1 -> 67.3m)
    const lanternVoid = new THREE.CylinderGeometry(1.12, 1.18, 5.8, 12);
    lanternVoid.translate(0, 64.0, 0);
    voidParts.push(lanternVoid);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const pil = new THREE.CylinderGeometry(0.16, 0.18, 5.9, 8);
      pil.translate(Math.sin(a) * 1.74, 64.05, Math.cos(a) * 1.74);
      warmParts.push(pil);
    }
    const lanternCap = new THREE.CylinderGeometry(1.94, 1.86, 1.05, 16);
    lanternCap.translate(0, 66.85, 0);
    warmParts.push(lanternCap);

    // 8. 4th Small Balcony + Ribbed Neck (67.3 -> 70.8m)
    pushMuqarnasFlare(warmParts, 67.2, 1.82, 2.38, 1.15, 16);
    const balc4Rail = new THREE.CylinderGeometry(2.32, 2.32, 1.15, 16);
    balc4Rail.translate(0, 68.7, 0);
    latticeParts.push(balc4Rail);
    const neckCyl = new THREE.CylinderGeometry(1.18, 1.32, 1.95, 16);
    neckCyl.translate(0, 69.95, 0);
    warmParts.push(neckCyl);

    // 9. Iconic Cream-Stone Ovoid Teardrop Bulb (Qullah, 70.8 -> 75.8m)
    const qullahProfile = [
      new THREE.Vector2(1.18, 0.0),
      new THREE.Vector2(1.38, 0.25),
      new THREE.Vector2(0.95, 0.85),
      new THREE.Vector2(1.42, 2.15),
      new THREE.Vector2(1.46, 2.95),
      new THREE.Vector2(1.12, 3.85),
      new THREE.Vector2(0.55, 4.60),
      new THREE.Vector2(0.24, 5.05),
      new THREE.Vector2(0.0, 5.15),
    ];
    const qullahGeo = new THREE.LatheGeometry(qullahProfile, 20);
    qullahGeo.translate(0, 70.75, 0);
    warmParts.push(qullahGeo);

    // 10. Golden Finial Stem & Orbs (75.8 -> 79.8m)
    const crescentY = buildFinialStemParts(finialParts, 75.75, 1.05);

    return {
      shaftStoneGeo: track(mergeStaticGeos(shaftParts)),
      warmStoneGeo: track(mergeStaticGeos(warmParts)),
      dadoGraniteGeo: track(mergeStaticGeos(dadoParts)),
      latticeGeo: track(mergeStaticGeos(latticeParts)),
      archedPavilionGeo: track(mergeStaticGeos(archParts)),
      chevronGeo: track(mergeStaticGeos(chevParts)),
      darkVoidGeo: track(mergeStaticGeos(voidParts)),
      finialGeo: track(mergeStaticGeos(finialParts)),
      crescentY,
      crescentRadius: 1.32,
    };
  };

  // Style 2: Historic Mamluk Stone Minarets — Bab al-Salam & Corner Towers (ref = 58m, matching image_2fa5e3e8 & image_36797a37 right)
  const buildMamlukMinaretBundle = (): MinaretGeoBundle => {
    const shaftParts: THREE.BufferGeometry[] = [];
    const warmParts: THREE.BufferGeometry[] = [];
    const dadoParts: THREE.BufferGeometry[] = [];
    const latticeParts: THREE.BufferGeometry[] = [];
    const archParts: THREE.BufferGeometry[] = [];
    const chevParts: THREE.BufferGeometry[] = [];
    const railParts: THREE.BufferGeometry[] = [];
    const brickParts: THREE.BufferGeometry[] = [];
    const voidParts: THREE.BufferGeometry[] = [];
    const finialParts: THREE.BufferGeometry[] = [];

    const dado = new THREE.BoxGeometry(4.7, 3.0, 4.7);
    dado.translate(0, 1.5, 0);
    dadoParts.push(dado);

    const sqShaft = new THREE.BoxGeometry(4.35, 24.5, 4.35);
    sqShaft.translate(0, 12.25, 0);
    shaftParts.push(sqShaft);

    // Sculpted Projecting Mamluk Bay Balconets on 4 Square Faces (matching image_2fa5e3e8!)
    for (let f = 0; f < 4; f++) {
      const ang = (f * Math.PI) / 2;
      const niche = new THREE.BoxGeometry(0.75, 1.55, 0.42);
      niche.translate(0, 16.4, 2.34);
      niche.rotateY(ang);
      brickParts.push(niche);

      const hood = new THREE.BoxGeometry(1.38, 0.65, 0.56);
      hood.translate(0, 17.5, 2.38);
      hood.rotateY(ang);
      warmParts.push(hood);

      const sill = new THREE.BoxGeometry(1.48, 0.72, 0.64);
      sill.translate(0, 15.25, 2.38);
      sill.rotateY(ang);
      warmParts.push(sill);
    }

    // 1. 1st Square Balcony with rich overhanging muqarnas + pierced parapet (24.4 -> 28.9m)
    pushMuqarnasFlare(warmParts, 24.3, 3.05, 4.25, 2.45, 4, Math.PI / 4);
    const balc1Floor = new THREE.BoxGeometry(6.1, 0.4, 6.1);
    balc1Floor.translate(0, 26.85, 0);
    warmParts.push(balc1Floor);
    const balc1Rail = new THREE.CylinderGeometry(4.17, 4.17, 1.9, 4);
    balc1Rail.rotateY(Math.PI / 4);
    balc1Rail.translate(0, 27.9, 0);
    latticeParts.push(balc1Rail);

    // 2. Iconic Octagonal Burgundy-Terracotta & Cream Chevron Zigzag Tier (28.9 -> 38.0m)
    const octChevron = new THREE.CylinderGeometry(1.98, 2.04, 9.2, 8);
    octChevron.rotateY(Math.PI / 8);
    octChevron.translate(0, 33.4, 0);
    chevParts.push(octChevron);

    // 3. 2nd Balcony: Flared octagonal muqarnas + iron railing (38.0 -> 41.3m)
    pushMuqarnasFlare(warmParts, 37.9, 1.98, 2.84, 2.15, 8, Math.PI / 8);
    const balc2Floor = new THREE.CylinderGeometry(2.92, 2.84, 0.36, 8);
    balc2Floor.rotateY(Math.PI / 8);
    balc2Floor.translate(0, 40.15, 0);
    warmParts.push(balc2Floor);
    pushIronRailing(railParts, 40.3, 2.78, 8);

    // 4. Cylindrical Arched Drum (41.3 -> 47.2m)
    const cylArched = new THREE.CylinderGeometry(1.62, 1.68, 6.1, 16);
    cylArched.translate(0, 44.3, 0);
    archParts.push(cylArched);

    // 5. 3rd Balcony: Circular muqarnas + iron railing (47.2 -> 50.0m)
    pushMuqarnasFlare(warmParts, 47.1, 1.62, 2.42, 1.85, 16);
    const balc3Floor = new THREE.CylinderGeometry(2.48, 2.42, 0.32, 16);
    balc3Floor.translate(0, 49.05, 0);
    warmParts.push(balc3Floor);
    pushIronRailing(railParts, 49.2, 2.36, 16);

    // 6. Upper Open Lantern + Fluted/Ribbed Cream Melon Dome (50.0 -> 56.2m)
    const lanternCore = new THREE.CylinderGeometry(0.86, 0.90, 2.7, 12);
    lanternCore.translate(0, 50.55, 0);
    voidParts.push(lanternCore);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const pil = new THREE.CylinderGeometry(0.12, 0.13, 2.8, 8);
      pil.translate(Math.sin(a) * 1.32, 50.6, Math.cos(a) * 1.32);
      warmParts.push(pil);
    }
    const drumCap = new THREE.CylinderGeometry(1.48, 1.44, 0.45, 16);
    drumCap.translate(0, 52.15, 0);
    warmParts.push(drumCap);

    // Vertical fluted cylindrical crown & rounded top dome
    const flutedBody = new THREE.CylinderGeometry(1.26, 1.34, 2.6, 16);
    flutedBody.translate(0, 53.6, 0);
    warmParts.push(flutedBody);
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      const rib = new THREE.CylinderGeometry(0.11, 0.11, 2.5, 6);
      rib.translate(Math.sin(a) * 1.30, 53.6, Math.cos(a) * 1.30);
      warmParts.push(rib);
    }
    const topCap = new THREE.SphereGeometry(1.26, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    topCap.scale(1, 0.85, 1);
    topCap.translate(0, 54.85, 0);
    warmParts.push(topCap);

    const crescentY = buildFinialStemParts(finialParts, 55.9, 0.82);

    return {
      shaftStoneGeo: track(mergeStaticGeos(shaftParts)),
      warmStoneGeo: track(mergeStaticGeos(warmParts)),
      dadoGraniteGeo: track(mergeStaticGeos(dadoParts)),
      latticeGeo: track(mergeStaticGeos(latticeParts)),
      archedPavilionGeo: track(mergeStaticGeos(archParts)),
      chevronGeo: track(mergeStaticGeos(chevParts)),
      ironRailGeo: track(mergeStaticGeos(railParts)),
      brickAccentGeo: track(mergeStaticGeos(brickParts)),
      darkVoidGeo: track(mergeStaticGeos(voidParts)),
      finialGeo: track(mergeStaticGeos(finialParts)),
      crescentY,
      crescentRadius: 1.02,
    };
  };

  const expansionMinaretBundle = buildExpansionMinaretBundle();
  const mamlukMinaretBundle = buildMamlukMinaretBundle();

  NABAWI_MINARETS.forEach((spec) => {
    const mGroup = new THREE.Group();
    mGroup.position.set(spec.x, 0, spec.z);

    let bundle: MinaretGeoBundle;
    let scaleRatio: number;
    if (spec.tier === 'expansion') {
      bundle = expansionMinaretBundle;
      scaleRatio = spec.height / 76;
    } else {
      bundle = mamlukMinaretBundle;
      scaleRatio = spec.height / 58;
    }
    mGroup.scale.setScalar(scaleRatio);

    const shaftMesh = new THREE.Mesh(bundle.shaftStoneGeo, minaretStoneMat);
    mGroup.add(shaftMesh);
    mGroup.add(new THREE.Mesh(bundle.warmStoneGeo, minaretStoneWarmMat));
    mGroup.add(new THREE.Mesh(bundle.dadoGraniteGeo, darkGraniteMat));
    mGroup.add(new THREE.Mesh(bundle.latticeGeo, minaretLatticeMat));
    if (bundle.archedPavilionGeo) {
      mGroup.add(new THREE.Mesh(bundle.archedPavilionGeo, minaretArchLanternMat));
    }

    if (bundle.chevronGeo) {
      mGroup.add(
        new THREE.Mesh(
          bundle.chevronGeo,
          spec.tier === 'expansion' ? minaretExpChevronMat : minaretMamlukChevronMat
        )
      );
    }
    if (bundle.darkVoidGeo) {
      mGroup.add(new THREE.Mesh(bundle.darkVoidGeo, minaretDarkVoidMat));
    }
    if (bundle.ironRailGeo) {
      mGroup.add(new THREE.Mesh(bundle.ironRailGeo, minaretIronRailMat));
    }
    if (bundle.brickAccentGeo) {
      mGroup.add(new THREE.Mesh(bundle.brickAccentGeo, minaretBrickAccentMat));
    }
    mGroup.add(new THREE.Mesh(bundle.finialGeo, nightGoldGlowMat));

    const crescent = new THREE.Mesh(
      track(new THREE.TorusGeometry(bundle.crescentRadius * 1.18, 0.25, 12, 24, Math.PI * 1.5)),
      nightGoldGlowMat
    );
    crescent.position.y = bundle.crescentY;
    crescent.rotation.z = Math.PI * 0.25;
    mGroup.add(crescent);
    minaretCrescentGroup.push(crescent);

    root.add(mGroup);
    occluderMeshes.push(shaftMesh);
    circleCols.push({ x: spec.x, z: spec.z, r: 2.75 * scaleRatio });
  });

  // =========================================================================
  // THE ICONIC GREEN DOME (القبة الخضراء) + ADJACENT METALLIC DOME & HISTORIC ROOF CUPOLAS
  // =========================================================================
  const buildRibbedDomeLathe = (
    profile: THREE.Vector2[],
    radialSegs: number,
    ribCount: number,
    ribDepth: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.LatheGeometry(profile, radialSegs);
    if (ribDepth > 0 && ribCount > 0) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.35) {
          const theta = Math.atan2(z, x);
          const wave = Math.pow(Math.abs(Math.sin(theta * ribCount * 0.5)), 6);
          const scale = (r + ribDepth * wave) / r;
          pos.setX(i, x * scale);
          pos.setZ(i, z * scale);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  };

  const greenDomeGroup = new THREE.Group();
  greenDomeGroup.position.set(D.greenDomeX, D.roofHeight, D.greenDomeZ);

  // 1. Whitewashed square masonry base with triple/rosette dark oculus windows (0 -> 4.3m)
  const gdWhiteCube = new THREE.Mesh(
    track(new THREE.BoxGeometry(16.6, 4.3, 16.6)),
    greenDomeWhiteBaseMat
  );
  gdWhiteCube.position.y = 2.15;
  greenDomeGroup.add(gdWhiteCube);

  // 8 Triangular white chamfer corner buttresses transitioning square -> octagon (matching image_60b4db81 & image_2fa5e3e8)
  const gdChamferParts: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 4; c++) {
    const ang = (c * Math.PI) / 2 + Math.PI / 4;
    const cornerWing = new THREE.CylinderGeometry(0.4, 2.35, 3.9, 4);
    cornerWing.rotateY(Math.PI / 4);
    cornerWing.translate(0, 2.2, 8.95);
    cornerWing.rotateY(ang);
    gdChamferParts.push(cornerWing);
  }
  // White octagonal crown collar cap at top of square base
  const gdWhiteCap = new THREE.CylinderGeometry(8.55, 8.85, 0.55, 8);
  gdWhiteCap.rotateY(Math.PI / 8);
  gdWhiteCap.translate(0, 4.2, 0);
  gdChamferParts.push(gdWhiteCap);
  greenDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(gdChamferParts)), whiteMasonryMat));

  // 2. Stepped Octagonal & 16-Sided Dark-Green Clerestory Drum (4.3 -> 8.2m)
  const gdDrumParts: THREE.BufferGeometry[] = [];
  const gdOctLower = new THREE.CylinderGeometry(8.2, 8.55, 2.05, 8);
  gdOctLower.rotateY(Math.PI / 8);
  gdOctLower.translate(0, 5.25, 0);
  gdDrumParts.push(gdOctLower);

  const gdOctUpper = new THREE.CylinderGeometry(7.68, 7.98, 1.85, 16);
  gdOctUpper.translate(0, 7.05, 0);
  gdDrumParts.push(gdOctUpper);

  const gdCornice = new THREE.CylinderGeometry(7.74, 7.60, 0.42, 32);
  gdCornice.translate(0, 8.12, 0);
  gdDrumParts.push(gdCornice);

  const gdDrumMesh = new THREE.Mesh(track(mergeStaticGeos(gdDrumParts)), greenDomeDrumMat);
  greenDomeGroup.add(gdDrumMesh);

  // 3. Sculpted Pointed-Ogee 32-Ribbed Olive-Emerald Green Cupola (8.2 -> 19.3m)
  const gdProfile = [
    new THREE.Vector2(7.52, 0.0),
    new THREE.Vector2(7.55, 1.25),
    new THREE.Vector2(7.30, 3.10),
    new THREE.Vector2(6.65, 5.15),
    new THREE.Vector2(5.48, 7.20),
    new THREE.Vector2(3.85, 9.00),
    new THREE.Vector2(1.90, 10.35),
    new THREE.Vector2(0.55, 11.05),
    new THREE.Vector2(0.0, 11.20),
  ];
  const gdCupolaGeo = track(buildRibbedDomeLathe(gdProfile, 96, 32, 0.055));
  const gdCupolaMesh = new THREE.Mesh(gdCupolaGeo, greenDomeRibbedMat);
  gdCupolaMesh.position.y = 8.2;
  greenDomeGroup.add(gdCupolaMesh);

  // 4. Lobed/Fluted Golden-Bronze Lotus Collar + 3-Orb Brass Finial & Crescent (19.1 -> 24.4m, matching image_60b4db81)
  const lotusProfile = [
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.18, 0.35),
    new THREE.Vector2(0.75, 0.72),
    new THREE.Vector2(0.32, 1.02),
    new THREE.Vector2(0.18, 1.18),
  ];
  const gdLotusGeo = track(buildRibbedDomeLathe(lotusProfile, 36, 12, 0.09));
  const gdLotusMesh = new THREE.Mesh(gdLotusGeo, goldMat);
  gdLotusMesh.position.y = 18.85;
  greenDomeGroup.add(gdLotusMesh);

  const gdFinialParts: THREE.BufferGeometry[] = [];
  const gdCrescentY = buildFinialStemParts(gdFinialParts, 19.95, 0.96);
  greenDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(gdFinialParts)), nightGoldGlowMat));

  const gdCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.95, 0.16, 10, 22, Math.PI * 1.48)),
    nightGoldGlowMat
  );
  gdCrescent.position.y = gdCrescentY;
  gdCrescent.rotation.z = Math.PI * 0.25;
  greenDomeGroup.add(gdCrescent);

  root.add(greenDomeGroup);
  occluderMeshes.push(gdWhiteCube, gdDrumMesh, gdCupolaMesh);

  // -------------------------------------------------------------------------
  // ADJACENT LARGE RIBBED METALLIC / COPPER-LEAD DOME (القبة النحاسية/الفضية المضلعة)
  // Positioned directly SW-South beside Green Dome over Al-Mihrab/Qiblah gallery (matching image_3224087d & image_36797a37)
  // -------------------------------------------------------------------------
  const heroMetalDomeGroup = new THREE.Group();
  heroMetalDomeGroup.position.set(20.5, D.roofHeight, 54.0);

  const hmdDrum = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.4, 4.1, 9.4)),
    metallicDomeDrumMat
  );
  hmdDrum.position.y = 2.05;
  heroMetalDomeGroup.add(hmdDrum);

  const hmdOctCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.55, 4.78, 0.85, 8)),
    whiteMasonryMat
  );
  hmdOctCollar.rotation.y = Math.PI / 8;
  hmdOctCollar.position.y = 4.50;
  heroMetalDomeGroup.add(hmdOctCollar);

  const hmdProfile = [
    new THREE.Vector2(4.42, 0.0),
    new THREE.Vector2(4.36, 1.05),
    new THREE.Vector2(3.98, 2.25),
    new THREE.Vector2(3.15, 3.35),
    new THREE.Vector2(1.92, 4.20),
    new THREE.Vector2(0.65, 4.68),
    new THREE.Vector2(0.0, 4.78),
  ];
  const hmdCupolaMesh = new THREE.Mesh(
    track(buildRibbedDomeLathe(hmdProfile, 72, 24, 0.05)),
    ribbedMetallicDomeMat
  );
  hmdCupolaMesh.position.y = 4.90;
  heroMetalDomeGroup.add(hmdCupolaMesh);

  const hmdFinialParts: THREE.BufferGeometry[] = [];
  const hmdCrescentY = buildFinialStemParts(hmdFinialParts, 9.65, 0.56);
  heroMetalDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(hmdFinialParts)), goldMat));
  const hmdCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.55, 0.09, 8, 18, Math.PI * 1.48)),
    goldMat
  );
  hmdCrescent.position.y = hmdCrescentY;
  hmdCrescent.rotation.z = Math.PI * 0.25;
  heroMetalDomeGroup.add(hmdCrescent);

  root.add(heroMetalDomeGroup);
  occluderMeshes.push(hmdDrum, hmdCupolaMesh);

  // Small Octagonal Open-Arched Pavilion Cupola adjacent NW of Green Dome (matching image_3224087d!)
  const smallPavDome = new THREE.Group();
  smallPavDome.position.set(23.5, D.roofHeight, 34.5);
  const spdBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.35, 2.35, 2.35, 8)),
    minaretArchLanternMat
  );
  spdBase.rotation.y = Math.PI / 8;
  spdBase.position.y = 1.18;
  const spdEave = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.85, 2.55, 0.28, 8)),
    whiteMasonryMat
  );
  spdEave.rotation.y = Math.PI / 8;
  spdEave.position.y = 2.45;
  const spdCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.35, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    ribbedMetallicDomeMat
  );
  spdCap.scale.set(1, 0.85, 1);
  spdCap.position.y = 2.52;
  const spdFin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.09, 1.35, 8)), goldMat);
  spdFin.position.y = 5.05;
  smallPavDome.add(spdBase, spdEave, spdCap, spdFin);
  root.add(smallPavDome);

  // Central Elongated Oval Ribbed Silver Cupola west-northwest of Green Dome (matching image_3224087d!)
  const ovalRoofDome = new THREE.Group();
  ovalRoofDome.position.set(11.5, D.roofHeight, 34.5);
  const ordBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.6, 2.15, 4.6)),
    metallicDomeDrumMat
  );
  ordBase.position.y = 1.08;
  const ordEave = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.28, 5.1)),
    whiteMasonryMat
  );
  ordEave.position.y = 2.26;
  const ordCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.35, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    ribbedMetallicDomeMat
  );
  ordCap.scale.set(1.62, 0.82, 0.98);
  ordCap.position.y = 2.34;
  ovalRoofDome.add(ordBase, ordEave, ordCap);
  root.add(ovalRoofDome);

  // Elevated Historic Ottoman Roof Terrace Deck around the Green Dome & Sacred Chamber (safely inset from East & South edges)
  const ottomanTerraceBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(88, 0.34, 32)),
    warmStoneMat
  );
  ottomanTerraceBase.position.set(4, D.roofHeight + 0.17, 43.5);
  root.add(ottomanTerraceBase);

  const ottomanTerraceRim = new THREE.Mesh(
    track(new THREE.BoxGeometry(88.6, 0.42, 0.7)),
    whiteMasonryMat
  );
  ottomanTerraceRim.position.set(4, D.roofHeight + 0.21, 27.5);
  root.add(ottomanTerraceRim);

  const ottomanTerraceY = D.roofHeight + 0.34;

  // Tightly ordered Historic Ottoman Rooftop Ribbed Lead Cupolas cleanly inset away from exterior perimeter walls
  const historicLowCupolaCoords: Array<[number, number]> = [];
  const historicTallCupolaCoords: Array<[number, number]> = [];
  for (let rx = -35; rx <= 42; rx += 7.0) {
    for (let rz = 30.0; rz <= 51.0; rz += 7.0) {
      if (!isInsideNabawiFootprint(rx, rz, -5.0)) continue;
      if (Math.hypot(rx - D.greenDomeX, rz - D.greenDomeZ) < 13.6) continue;
      if (Math.hypot(rx - 20.5, rz - 54.0) < 8.4) continue;
      if (Math.hypot(rx - 23.5, rz - 34.5) < 5.4) continue;
      if (Math.hypot(rx - 11.5, rz - 34.5) < 6.4) continue;
      let nearMinaret = false;
      for (const m of NABAWI_MINARETS) {
        if (Math.hypot(rx - m.x, rz - m.z) < 6.6) {
          nearMinaret = true;
          break;
        }
      }
      if (nearMinaret) continue;
      const gx = Math.round((rx + 35) / 7.0);
      const gz = Math.round((rz - 30.0) / 7.0);
      if ((gx + gz) % 3 === 0 || (gx % 4 === 0 && gz % 2 === 1)) {
        historicTallCupolaCoords.push([rx, rz]);
      } else {
        historicLowCupolaCoords.push([rx, rz]);
      }
    }
  }

  const _domeDummy = new THREE.Object3D();
  if (historicLowCupolaCoords.length > 0) {
    const lowPlinthInst = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(5.9, 0.38, 5.9)),
      whiteMasonryMat,
      historicLowCupolaCoords.length
    );
    const lowCapInst = new THREE.InstancedMesh(
      track(new THREE.SphereGeometry(2.65, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      ribbedMetallicDomeMat,
      historicLowCupolaCoords.length
    );
    historicLowCupolaCoords.forEach(([cx, cz], idx) => {
      _domeDummy.position.set(cx, ottomanTerraceY + 0.19, cz);
      _domeDummy.rotation.set(0, 0, 0);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      lowPlinthInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 0.32, cz);
      _domeDummy.scale.set(1, 0.64, 1);
      _domeDummy.updateMatrix();
      lowCapInst.setMatrixAt(idx, _domeDummy.matrix);
    });
    lowPlinthInst.instanceMatrix.needsUpdate = true;
    lowCapInst.instanceMatrix.needsUpdate = true;
    lowPlinthInst.computeBoundingSphere();
    lowCapInst.computeBoundingSphere();
    root.add(lowPlinthInst, lowCapInst);
  }

  if (historicTallCupolaCoords.length > 0) {
    const tallDrumInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(2.62, 2.74, 1.48, 8)),
      minaretArchLanternMat,
      historicTallCupolaCoords.length
    );
    const tallCapInst = new THREE.InstancedMesh(
      track(new THREE.SphereGeometry(2.58, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      ribbedMetallicDomeMat,
      historicTallCupolaCoords.length
    );
    const tallFinInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.05, 0.08, 0.85, 6)),
      goldMat,
      historicTallCupolaCoords.length
    );
    historicTallCupolaCoords.forEach(([cx, cz], idx) => {
      _domeDummy.position.set(cx, ottomanTerraceY + 0.74, cz);
      _domeDummy.rotation.set(0, Math.PI / 8, 0);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      tallDrumInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 1.42, cz);
      _domeDummy.rotation.set(0, 0, 0);
      _domeDummy.scale.set(1, 0.86, 1);
      _domeDummy.updateMatrix();
      tallCapInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 3.92, cz);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      tallFinInst.setMatrixAt(idx, _domeDummy.matrix);
    });
    tallDrumInst.instanceMatrix.needsUpdate = true;
    tallCapInst.instanceMatrix.needsUpdate = true;
    tallFinInst.instanceMatrix.needsUpdate = true;
    tallDrumInst.computeBoundingSphere();
    tallCapInst.computeBoundingSphere();
    tallFinInst.computeBoundingSphere();
    root.add(tallDrumInst, tallCapInst, tallFinInst);
  }

  // =========================================================================
  // STAGE 2: 250 GIANT RETRACTABLE UMBRELLAS (REAL-WORLD DESIGN + INSTANCED MESH)
  // =========================================================================

  const umbCount = NABAWI_UMBRELLA_COORDS.length;
  const totalArmPerSideCount = umbCount * 4;
  const totalStrutCount = umbCount * 8;

  // Alternating checkerboard heights (+0.55m / -0.40m) just like real Masjid an-Nabawi overlapping canopies
  const umbHeightShifts = NABAWI_UMBRELLA_COORDS.map(([ux, uz]) => {
    const gx = Math.round(ux / 14.0);
    const gz = Math.round(uz / 14.0);
    return ((gx + gz) & 1) === 0 ? 0.55 : -0.4;
  });

  // 1. Bright pure white marble chamfered ground plinth + gilded-bronze base & plinth-cap molding
  const plinthGeo = track(new THREE.CylinderGeometry(1.04, 1.16, 1.08, 8));
  plinthGeo.rotateY(Math.PI / 8);
  const umbPlinthInst = new THREE.InstancedMesh(plinthGeo, umbPlinthMat, umbCount);

  const plinthBronzeParts: THREE.BufferGeometry[] = [];
  const plinthBaseShoe = new THREE.CylinderGeometry(1.19, 1.24, 0.12, 8);
  plinthBaseShoe.rotateY(Math.PI / 8);
  plinthBaseShoe.translate(0, 0.06, 0);
  plinthBronzeParts.push(plinthBaseShoe);
  const plinthCapMolding = new THREE.CylinderGeometry(0.76, 1.07, 0.12, 8);
  plinthCapMolding.rotateY(Math.PI / 8);
  plinthCapMolding.translate(0, 1.12, 0);
  plinthBronzeParts.push(plinthCapMolding);
  const umbPlinthBronzeInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(plinthBronzeParts)),
    goldMat,
    umbCount
  );

  // 2. Pure white Madinah marble octagonal column shaft + gilded-bronze capital-neck astragal collar
  const shaftGeo = track(new THREE.CylinderGeometry(0.56, 0.64, 5.8, 8));
  shaftGeo.rotateY(Math.PI / 8);
  const umbColInst = new THREE.InstancedMesh(shaftGeo, umbGraniteMat, umbCount);

  const capNeckParts: THREE.BufferGeometry[] = [];
  const neckCollarLower = new THREE.CylinderGeometry(0.66, 0.62, 0.11, 8);
  neckCollarLower.rotateY(Math.PI / 8);
  neckCollarLower.translate(0, 0.0, 0);
  capNeckParts.push(neckCollarLower);
  const neckTorus = new THREE.TorusGeometry(0.62, 0.045, 8, 16);
  neckTorus.rotateX(Math.PI / 2);
  neckTorus.translate(0, 0.075, 0);
  capNeckParts.push(neckTorus);
  const umbColCapNeckGoldInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(capNeckParts)),
    goldMat,
    umbCount
  );

  // 3. Realistic Paired Open-Duct Circular Misting Fans (hollow bell shroud + top gooseneck bracket + 5-blade rotor + front mist ring)
  const fanTiltZ = -0.28; // ~16 deg gentle downward angle along plaza walkways
  const fanCenterX = 1.04;
  const fanShellParts: THREE.BufferGeometry[] = [];
  // Hollow bell-mouth outer & inner duct profile via LatheGeometry (axis Y -> rotated onto +X)
  const shroudProfile = [
    new THREE.Vector2(0.42, 0.17),
    new THREE.Vector2(0.49, 0.16),
    new THREE.Vector2(0.51, 0.11),
    new THREE.Vector2(0.47, -0.14),
    new THREE.Vector2(0.37, -0.20),
    new THREE.Vector2(0.16, -0.18),
    new THREE.Vector2(0.16, -0.12),
    new THREE.Vector2(0.39, -0.10),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.42, 0.17),
  ];
  const fanShroud = new THREE.LatheGeometry(shroudProfile, 22);
  fanShroud.rotateZ(-Math.PI / 2);
  fanShroud.rotateZ(fanTiltZ);
  fanShroud.translate(fanCenterX, 0, 0);
  fanShellParts.push(fanShroud);

  // Curved top gooseneck mounting bracket clamping from column shaft onto top saddle of shroud
  const clampCollar = new THREE.BoxGeometry(0.10, 0.42, 0.24);
  clampCollar.translate(0.57, 0.34, 0);
  fanShellParts.push(clampCollar);
  const topArm = new THREE.BoxGeometry(0.48, 0.11, 0.16);
  topArm.translate(0.80, 0.50, 0);
  fanShellParts.push(topArm);
  const dropNeck = new THREE.CylinderGeometry(0.085, 0.11, 0.16, 10);
  dropNeck.translate(1.01, 0.42, 0);
  fanShellParts.push(dropNeck);

  const fanShellGeo = track(mergeStaticGeos(fanShellParts));
  const umbFanShellInst = new THREE.InstancedMesh(fanShellGeo, umbFanMat, umbCount * 2);

  // Internal 5-blade rotor, motor nacelle pod & front concentric misting nozzle ring
  const fanInnerParts: THREE.BufferGeometry[] = [];
  const motorPod = new THREE.CylinderGeometry(0.105, 0.135, 0.24, 12);
  motorPod.rotateZ(-Math.PI / 2);
  motorPod.rotateZ(fanTiltZ);
  motorPod.translate(fanCenterX - 0.02, 0, 0);
  fanInnerParts.push(motorPod);

  for (let b = 0; b < 5; b++) {
    const bladeAng = (b / 5) * Math.PI * 2;
    const blade = new THREE.BoxGeometry(0.018, 0.11, 0.28);
    blade.rotateY(0.52); // aerodynamic pitch
    blade.translate(0, 0, 0.21);
    blade.rotateX(bladeAng);
    blade.rotateZ(fanTiltZ);
    blade.translate(fanCenterX - 0.02, 0, 0);
    fanInnerParts.push(blade);
  }

  const mistRing = new THREE.TorusGeometry(0.31, 0.015, 6, 20);
  mistRing.rotateY(Math.PI / 2);
  mistRing.rotateZ(fanTiltZ);
  mistRing.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(mistRing);

  const spokeV = new THREE.BoxGeometry(0.016, 0.80, 0.018);
  spokeV.rotateZ(fanTiltZ);
  spokeV.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(spokeV);

  const spokeH = new THREE.BoxGeometry(0.016, 0.018, 0.80);
  spokeH.rotateZ(fanTiltZ);
  spokeH.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(spokeH);

  const fanInnerGeo = track(mergeStaticGeos(fanInnerParts));
  const umbFanInnerInst = new THREE.InstancedMesh(fanInnerGeo, umbFanInnerMat, umbCount * 2);

  // 3b. Mid-column White & Gold Directed Uplight Fixtures (mounted orthogonally on ±Z around y = 4.75m)
  const uplightWhiteParts: THREE.BufferGeometry[] = [];
  const uplightBelt = new THREE.CylinderGeometry(0.645, 0.645, 0.22, 8);
  uplightBelt.rotateY(Math.PI / 8);
  uplightWhiteParts.push(uplightBelt);

  const uplightGoldParts: THREE.BufferGeometry[] = [];
  const uplightGoldBandTop = new THREE.CylinderGeometry(0.66, 0.66, 0.04, 8);
  uplightGoldBandTop.rotateY(Math.PI / 8);
  uplightGoldBandTop.translate(0, 0.11, 0);
  uplightGoldParts.push(uplightGoldBandTop);
  const uplightGoldBandBot = new THREE.CylinderGeometry(0.66, 0.66, 0.04, 8);
  uplightGoldBandBot.rotateY(Math.PI / 8);
  uplightGoldBandBot.translate(0, -0.11, 0);
  uplightGoldParts.push(uplightGoldBandBot);

  const uplightLensParts: THREE.BufferGeometry[] = [];
  const uplightTilt = 0.42; // tilted upward (~24 deg from vertical) toward underside of canopy
  for (const zSign of [1, -1]) {
    const bracketArm = new THREE.BoxGeometry(0.10, 0.09, 0.34);
    bracketArm.translate(0, 0.0, zSign * 0.72);
    uplightWhiteParts.push(bracketArm);

    const swivelDrum = new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10);
    swivelDrum.rotateZ(Math.PI / 2);
    swivelDrum.translate(0, 0.02, zSign * 0.88);
    uplightGoldParts.push(swivelDrum);

    const lampBody = new THREE.CylinderGeometry(0.145, 0.10, 0.30, 14);
    lampBody.rotateX(zSign * uplightTilt);
    lampBody.translate(0, 0.14, zSign * 0.94);
    uplightWhiteParts.push(lampBody);

    const lampBezel = new THREE.CylinderGeometry(0.16, 0.15, 0.06, 14);
    lampBezel.rotateX(zSign * uplightTilt);
    lampBezel.translate(0, 0.29, zSign * (0.94 + Math.sin(uplightTilt) * 0.15));
    uplightGoldParts.push(lampBezel);

    const lampLens = new THREE.CylinderGeometry(0.132, 0.132, 0.025, 14);
    lampLens.rotateX(zSign * uplightTilt);
    lampLens.translate(0, 0.315, zSign * (0.94 + Math.sin(uplightTilt) * 0.16));
    uplightLensParts.push(lampLens);
  }
  const umbUplightWhiteInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightWhiteParts)),
    umbFanMat,
    umbCount
  );
  const umbUplightGoldInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightGoldParts)),
    goldMat,
    umbCount
  );
  const umbUplightLensInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightLensParts)),
    lampGlowMat,
    umbCount
  );

  // 4. Flared carved warm taupe stone capital with sculpted Arabesque medallions
  const capitalGeo = track(new THREE.CylinderGeometry(0.95, 0.57, 1.38, 8));
  capitalGeo.rotateY(Math.PI / 8);
  const umbCapitalInst = new THREE.InstancedMesh(capitalGeo, umbCapitalMat, umbCount);

  // 5. Deep slate-grey carved frieze collar block with sculpted rosettes + granite lantern core block
  const collarCoreParts: THREE.BufferGeometry[] = [];
  const greyCollarGeo = new THREE.CylinderGeometry(1.03, 0.99, 0.80, 8);
  greyCollarGeo.rotateY(Math.PI / 8);
  collarCoreParts.push(greyCollarGeo);
  const collarCoreGeo = track(mergeStaticGeos(collarCoreParts));
  const umbGreyCollarInst = new THREE.InstancedMesh(collarCoreGeo, umbGreyCollarMat, umbCount);

  const lanternStoneCore = track(new THREE.BoxGeometry(1.44, 1.56, 1.44));
  const umbLanternCoreInst = new THREE.InstancedMesh(lanternStoneCore, umbPlinthMat, umbCount);

  // 6. Four projecting bay-window louvered lantern panes (on +X, -X, +Z, -Z)
  const glassParts: THREE.BufferGeometry[] = [];
  const bayAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (const ang of bayAngles) {
    const pane = new THREE.BoxGeometry(0.84, 1.18, 0.24);
    pane.translate(0, 0.02, 0.78);
    pane.rotateY(ang);
    glassParts.push(pane);
  }
  const lanternGlassGeo = track(mergeStaticGeos(glassParts));
  const umbLanternGlassInst = new THREE.InstancedMesh(
    lanternGlassGeo,
    umbLanternGlassMat,
    umbCount
  );

  // 7. Ornate golden lantern bay frames + flared pediment roofs + scalloped top crown collar
  const lanternGoldParts: THREE.BufferGeometry[] = [];
  for (const ang of bayAngles) {
    const frameL = new THREE.BoxGeometry(0.11, 1.34, 0.28);
    frameL.translate(-0.46, 0.02, 0.79);
    frameL.rotateY(ang);
    lanternGoldParts.push(frameL);

    const frameR = new THREE.BoxGeometry(0.11, 1.34, 0.28);
    frameR.translate(0.46, 0.02, 0.79);
    frameR.rotateY(ang);
    lanternGoldParts.push(frameR);

    const frameTop = new THREE.BoxGeometry(1.04, 0.12, 0.30);
    frameTop.translate(0, 0.65, 0.79);
    frameTop.rotateY(ang);
    lanternGoldParts.push(frameTop);

    const frameBot = new THREE.BoxGeometry(1.04, 0.12, 0.30);
    frameBot.translate(0, -0.60, 0.79);
    frameBot.rotateY(ang);
    lanternGoldParts.push(frameBot);

    const bayRoof = new THREE.CylinderGeometry(0.38, 0.62, 0.34, 4);
    bayRoof.rotateY(Math.PI / 4);
    bayRoof.translate(0, 0.88, 0.74);
    bayRoof.rotateY(ang);
    lanternGoldParts.push(bayRoof);
  }
  const topGoldenBelt = new THREE.BoxGeometry(1.66, 0.22, 1.66);
  topGoldenBelt.translate(0, 0.88, 0);
  lanternGoldParts.push(topGoldenBelt);
  const hoodPyramid = new THREE.CylinderGeometry(0.84, 1.18, 0.40, 8);
  hoodPyramid.rotateY(Math.PI / 8);
  hoodPyramid.translate(0, 1.14, 0);
  lanternGoldParts.push(hoodPyramid);
  const hubCollar = new THREE.CylinderGeometry(0.62, 0.86, 0.42, 8);
  hubCollar.rotateY(Math.PI / 8);
  hubCollar.translate(0, 1.44, 0);
  lanternGoldParts.push(hubCollar);

  // Eight lower brass clevis anchor knuckles anchoring the inner white bracing struts (at y = 1.70, r = 0.56)
  for (let q = 0; q < 8; q++) {
    const yaw = (q * Math.PI) / 4;
    const clevisLug = new THREE.BoxGeometry(0.20, 0.20, 0.24);
    clevisLug.translate(0, 1.70, 0.55);
    clevisLug.rotateY(yaw);
    lanternGoldParts.push(clevisLug);

    const clevisPin = new THREE.CylinderGeometry(0.055, 0.055, 0.26, 10);
    clevisPin.rotateZ(Math.PI / 2);
    clevisPin.translate(0, 1.70, 0.56);
    clevisPin.rotateY(yaw);
    lanternGoldParts.push(clevisPin);
  }
  const lanternGoldGeo = track(mergeStaticGeos(lanternGoldParts));
  const umbLanternGoldInst = new THREE.InstancedMesh(lanternGoldGeo, goldMat, umbCount);

  // 8. Continuous Articulated Full-360° PTFE Canopy Mesh (8 pleated bays x 6 ang x 14 rad = 840 verts, 1 InstancedMesh draw call)
  const CANOPY_BAYS = 8;
  const CANOPY_ANG_SEGS = 6;
  const CANOPY_RAD_SEGS = 14;
  const CANOPY_COLS = CANOPY_ANG_SEGS + 1;
  const CANOPY_ROWS = CANOPY_RAD_SEGS + 1;
  const CANOPY_VERT_COUNT = CANOPY_BAYS * CANOPY_COLS * CANOPY_ROWS;

  // Precomputed static angular/bay lookups (zero per-frame allocations during open/close)
  const baySinArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayCosArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayWCardArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayMidArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayFluteArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayEdgeOpenArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayEdgeRatioArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);

  const buildArticulatedCanopyGeo = (): THREE.BufferGeometry => {
    const verts = new Float32Array(CANOPY_VERT_COUNT * 3);
    const uvs = new Float32Array(CANOPY_VERT_COUNT * 2);
    const indices: number[] = [];

    let uvPtr = 0;
    for (let b = 0; b < CANOPY_BAYS; b++) {
      const yaw0 = b * (Math.PI / 4);
      const isEven = (b & 1) === 0;
      const bayOffset = b * CANOPY_COLS * CANOPY_ROWS;

      for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
        const s = ia / CANOPY_ANG_SEGS;
        const theta = yaw0 + s * (Math.PI / 4);
        const localTheta = isEven ? s * (Math.PI / 4) : (1 - s) * (Math.PI / 4);
        const wCard = isEven ? 1 - s : s;
        const midBay = Math.sin(s * Math.PI);
        const scallop = 1 - 0.036 * Math.sin(Math.abs(localTheta) * 4);
        const rEdgeOpen = (7.12 / Math.cos(localTheta)) * scallop;
        const rLinearTip = THREE.MathUtils.lerp(10.07, 7.125, wCard);

        const slot = b * CANOPY_COLS + ia;
        baySinArr[slot] = Math.sin(theta);
        bayCosArr[slot] = Math.cos(theta);
        bayWCardArr[slot] = wCard;
        bayMidArr[slot] = midBay;
        bayFluteArr[slot] = 0.11 * Math.abs(Math.sin(theta * 4));
        bayEdgeOpenArr[slot] = rEdgeOpen;
        bayEdgeRatioArr[slot] = rEdgeOpen / rLinearTip;
      }

      for (let ir = 0; ir <= CANOPY_RAD_SEGS; ir++) {
        const v = ir / CANOPY_RAD_SEGS;
        for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
          const s = ia / CANOPY_ANG_SEGS;
          const uTex = isEven ? s * 0.5 : 0.5 + s * 0.5;
          uvs[uvPtr++] = uTex;
          uvs[uvPtr++] = v;
        }
      }

      for (let ir = 0; ir < CANOPY_RAD_SEGS; ir++) {
        for (let ia = 0; ia < CANOPY_ANG_SEGS; ia++) {
          const a = bayOffset + ir * CANOPY_COLS + ia;
          const bIdx = a + 1;
          const c = a + CANOPY_COLS;
          const d = c + 1;
          indices.push(a, bIdx, d, a, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const canopyGeo = track(buildArticulatedCanopyGeo());
  const umbCanopyInst = new THREE.InstancedMesh(canopyGeo, ptfeCanopyTopMat, umbCount);
  const umbCanopyUnderInst = new THREE.InstancedMesh(canopyGeo, ptfeCanopyUnderMat, umbCount);

  // 9 & 10. Sculpted Fluted Articulated Outer Arm Casings (4 Cardinal + 4 Diagonal)
  // Built along +Z [0=shoulder hinge .. 1=outer tip], with proud V-fluted exterior face pointing +Y.
  // When open, they sit horizontally above the PTFE membrane; when closed (rotateX +89.1 deg),
  // they hang vertically downward side-by-side to form the iconic 8-fluted closed obelisk tower.
  const buildArticulatedArmCasingGeo = (): THREE.BufferGeometry => {
    const rings = [
      { z: 0.0, hw: 0.28, yCrest: 0.10, yEdge: 0.02, yBack: -0.07, v: 0.94 },
      { z: 0.06, hw: 0.355, yCrest: 0.21, yEdge: 0.03, yBack: -0.09, v: 0.88 },
      { z: 0.25, hw: 0.355, yCrest: 0.22, yEdge: 0.03, yBack: -0.09, v: 0.70 },
      { z: 0.65, hw: 0.355, yCrest: 0.20, yEdge: 0.02, yBack: -0.08, v: 0.32 },
      { z: 0.94, hw: 0.34, yCrest: 0.17, yEdge: 0.01, yBack: -0.07, v: 0.05 },
      { z: 1.0, hw: 0.26, yCrest: 0.08, yEdge: -0.01, yBack: -0.05, v: 0.0 },
    ];

    const verts: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      ax: number, ay: number, az: number, au: number, av: number,
      bx: number, by: number, bz: number, bu: number, bv: number,
      cx: number, cy: number, cz: number, cu: number, cv: number
    ) => {
      verts.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      uvs.push(au, av, bu, bv, cu, cv);
    };

    const pushQuad = (
      p0: [number, number, number, number, number],
      p1: [number, number, number, number, number],
      p2: [number, number, number, number, number],
      p3: [number, number, number, number, number]
    ) => {
      pushTri(p0[0], p0[1], p0[2], p0[3], p0[4], p1[0], p1[1], p1[2], p1[3], p1[4], p2[0], p2[1], p2[2], p2[3], p2[4]);
      pushTri(p0[0], p0[1], p0[2], p0[3], p0[4], p2[0], p2[1], p2[2], p2[3], p2[4], p3[0], p3[1], p3[2], p3[3], p3[4]);
    };

    for (let r = 0; r < rings.length - 1; r++) {
      const a = rings[r];
      const b = rings[r + 1];
      const abwA = a.hw * 0.76;
      const abwB = b.hw * 0.76;

      // Left outer bevel facet (valley -> central golden-diamond crest)
      pushQuad(
        [-a.hw, a.yEdge, a.z, 0.0625, a.v],
        [0, a.yCrest, a.z, 0.125, a.v],
        [0, b.yCrest, b.z, 0.125, b.v],
        [-b.hw, b.yEdge, b.z, 0.0625, b.v]
      );
      // Right outer bevel facet (central golden-diamond crest -> valley)
      pushQuad(
        [0, a.yCrest, a.z, 0.125, a.v],
        [a.hw, a.yEdge, a.z, 0.1875, a.v],
        [b.hw, b.yEdge, b.z, 0.1875, b.v],
        [0, b.yCrest, b.z, 0.125, b.v]
      );
      // Left side skirt
      pushQuad(
        [-abwA, a.yBack, a.z, 0.05, a.v],
        [-a.hw, a.yEdge, a.z, 0.0625, a.v],
        [-b.hw, b.yEdge, b.z, 0.0625, b.v],
        [-abwB, b.yBack, b.z, 0.05, b.v]
      );
      // Right side skirt
      pushQuad(
        [a.hw, a.yEdge, a.z, 0.1875, a.v],
        [abwA, a.yBack, a.z, 0.20, a.v],
        [abwB, b.yBack, b.z, 0.20, b.v],
        [b.hw, b.yEdge, b.z, 0.1875, b.v]
      );
      // Inner backing face (clean champagne tone without chevrons)
      pushQuad(
        [abwA, a.yBack, a.z, 0.04, 0.45],
        [-abwA, a.yBack, a.z, 0.04, 0.45],
        [-abwB, b.yBack, b.z, 0.04, 0.45],
        [abwB, b.yBack, b.z, 0.04, 0.45]
      );
    }

    // Close front/back caps
    const r0 = rings[0];
    pushTri(-r0.hw, r0.yEdge, r0.z, 0.06, 0.92, 0, r0.yCrest, r0.z, 0.125, 0.92, r0.hw, r0.yEdge, r0.z, 0.18, 0.92);
    const rN = rings[rings.length - 1];
    pushTri(rN.hw, rN.yEdge, rN.z, 0.18, 0.02, 0, rN.yCrest, rN.z, 0.125, 0.02, -rN.hw, rN.yEdge, rN.z, 0.06, 0.02);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const armCasingGeo = track(buildArticulatedArmCasingGeo());
  const umbCardArmInst = new THREE.InstancedMesh(armCasingGeo, umbClosedSleeveMat, totalArmPerSideCount);
  const umbDiagArmInst = new THREE.InstancedMesh(armCasingGeo, umbClosedSleeveMat, totalArmPerSideCount);

  // 11. Eight Unit-Length Diagonal Bracing Struts pivoting from collar (z=0) to moving shoulder (z=1)
  const buildUnitStrutGeo = (): THREE.BufferGeometry => {
    const strut = new THREE.BoxGeometry(0.14, 0.14, 1.0);
    strut.translate(0, 0, 0.5);
    return strut;
  };
  const umbStrutInst = new THREE.InstancedMesh(track(buildUnitStrutGeo()), umbChampagneArmMat, totalStrutCount);

  // 11b. Eight Gilded-Brass Hinged Shoulder Joints (at moving junction between white inner struts & outer arms)
  const buildShoulderJointGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const block = new THREE.BoxGeometry(0.24, 0.22, 0.26);
    parts.push(block);
    const pin = new THREE.CylinderGeometry(0.065, 0.065, 0.30, 10);
    pin.rotateZ(Math.PI / 2);
    parts.push(pin);
    return mergeStaticGeos(parts);
  };
  const umbShoulderJointInst = new THREE.InstancedMesh(
    track(buildShoulderJointGeo()),
    goldMat,
    totalStrutCount
  );

  // 12. Raised Central Secondary 8-Pointed Star Tent Peak Canopy (Ivory PTFE Top + Turquoise & Gold Underside)
  const buildInnerStarPeakGeo = (): THREE.BufferGeometry => {
    const segs = 16;
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    verts.push(0, 1.28, 0);
    uvs.push(0.5, 0);
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const isPeakArm = i % 2 === 0;
      const r = isPeakArm ? 2.75 : 2.02;
      const y = isPeakArm ? -0.06 : 0.08;
      verts.push(Math.sin(ang) * r, y, Math.cos(ang) * r);
      uvs.push((i % 4) / 4, 0.92);
    }
    for (let i = 1; i <= segs; i++) {
      indices.push(0, i, i + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };
  const innerPeakGeo = track(buildInnerStarPeakGeo());
  const umbInnerPeakInst = new THREE.InstancedMesh(innerPeakGeo, ptfePeakTopMat, umbCount);
  const umbInnerPeakUnderInst = new THREE.InstancedMesh(innerPeakGeo, ptfePeakUnderMat, umbCount);

  // 13. Central Ornate Golden Finial Spire (crowns open star peak & closed obelisk cap)
  const spireParts: THREE.BufferGeometry[] = [];
  const spireBaseRing = new THREE.CylinderGeometry(0.42, 0.58, 0.18, 12);
  spireBaseRing.translate(0, 0.08, 0);
  spireParts.push(spireBaseRing);
  const spireOrbLower = new THREE.SphereGeometry(0.24, 12, 10);
  spireOrbLower.translate(0, 0.38, 0);
  spireParts.push(spireOrbLower);
  const spireNeck = new THREE.CylinderGeometry(0.10, 0.14, 0.24, 10);
  spireNeck.translate(0, 0.62, 0);
  spireParts.push(spireNeck);
  const spireOrbUpper = new THREE.SphereGeometry(0.15, 10, 8);
  spireOrbUpper.translate(0, 0.80, 0);
  spireParts.push(spireOrbUpper);
  const spireTip = new THREE.ConeGeometry(0.13, 0.96, 10);
  spireTip.translate(0, 1.32, 0);
  spireParts.push(spireTip);
  const umbSpireInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(spireParts)),
    goldMat,
    umbCount
  );

  // 14. Dark Conical Fluted Shoulder Dome Cap (pivots flush with top of 8 vertical arm casings at y=0..0.96)
  const buildFlutedCapGeo = (): THREE.BufferGeometry => {
    const rings = [
      { y: 0.0, rRidge: 0.86, rValley: 0.64, v: 0.0 },
      { y: 0.55, rRidge: 0.55, rValley: 0.44, v: 0.62 },
      { y: 0.96, rRidge: 0.26, rValley: 0.22, v: 1.0 },
    ];
    const segs = 16;
    const verts: number[] = [];
    const uvs: number[] = [];
    const getRadius = (ring: { rRidge: number; rValley: number }, idx: number) =>
      idx % 2 === 0 ? ring.rRidge : ring.rValley;

    for (let r = 0; r < rings.length - 1; r++) {
      const r0 = rings[r];
      const r1 = rings[r + 1];
      for (let k = 0; k < segs; k++) {
        const kNext = k + 1;
        const a0 = (k / segs) * Math.PI * 2;
        const a1 = (kNext / segs) * Math.PI * 2;
        const u0 = k / segs;
        const u1 = kNext / segs;

        const rad00 = getRadius(r0, k);
        const rad01 = getRadius(r0, kNext);
        const rad10 = getRadius(r1, k);
        const rad11 = getRadius(r1, kNext);

        const x00 = Math.sin(a0) * rad00;
        const z00 = Math.cos(a0) * rad00;
        const x01 = Math.sin(a1) * rad01;
        const z01 = Math.cos(a1) * rad01;
        const x10 = Math.sin(a0) * rad10;
        const z10 = Math.cos(a0) * rad10;
        const x11 = Math.sin(a1) * rad11;
        const z11 = Math.cos(a1) * rad11;

        verts.push(x00, r0.y, z00, x01, r0.y, z01, x11, r1.y, z11);
        uvs.push(u0, r0.v, u1, r0.v, u1, r1.v);

        verts.push(x00, r0.y, z00, x11, r1.y, z11, x10, r1.y, z10);
        uvs.push(u0, r0.v, u1, r1.v, u0, r1.v);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const umbClosedCapInst = new THREE.InstancedMesh(track(buildFlutedCapGeo()), umbClosedCapMat, umbCount);

  for (let i = 0; i < umbCount; i++) {
    const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
    const hs = umbHeightShifts[i];

    _dummy.position.set(ux, 0.55, uz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    umbPlinthInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 0, uz);
    _dummy.updateMatrix();
    umbPlinthBronzeInst.setMatrixAt(i, _dummy.matrix);

    const shaftH = 5.8 + hs;
    _dummy.position.set(ux, 1.1 + shaftH * 0.5, uz);
    _dummy.scale.set(1, shaftH / 5.8, 1);
    _dummy.updateMatrix();
    umbColInst.setMatrixAt(i, _dummy.matrix);

    _dummy.scale.set(1, 1, 1);
    _dummy.position.set(ux, 6.90 + hs, uz);
    _dummy.updateMatrix();
    umbColCapNeckGoldInst.setMatrixAt(i, _dummy.matrix);

    // Dual opposite realistic ducted misting fans at y = 4.95m & white-and-gold directed uplights at y = 4.75m
    _dummy.position.set(ux, 4.95, uz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    umbFanShellInst.setMatrixAt(i * 2, _dummy.matrix);
    umbFanInnerInst.setMatrixAt(i * 2, _dummy.matrix);
    _dummy.rotation.set(0, Math.PI, 0);
    _dummy.updateMatrix();
    umbFanShellInst.setMatrixAt(i * 2 + 1, _dummy.matrix);
    umbFanInnerInst.setMatrixAt(i * 2 + 1, _dummy.matrix);

    _dummy.rotation.set(0, 0, 0);
    _dummy.position.set(ux, 4.75, uz);
    _dummy.updateMatrix();
    umbUplightWhiteInst.setMatrixAt(i, _dummy.matrix);
    umbUplightGoldInst.setMatrixAt(i, _dummy.matrix);
    umbUplightLensInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 7.59 + hs, uz);
    _dummy.updateMatrix();
    umbCapitalInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 8.67 + hs, uz);
    _dummy.updateMatrix();
    umbGreyCollarInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 9.8 + hs, uz);
    _dummy.updateMatrix();
    umbLanternCoreInst.setMatrixAt(i, _dummy.matrix);
    umbLanternGlassInst.setMatrixAt(i, _dummy.matrix);
    umbLanternGoldInst.setMatrixAt(i, _dummy.matrix);

    circleCols.push({ x: ux, z: uz, r: 1.45 });
  }
  [
    umbPlinthInst,
    umbPlinthBronzeInst,
    umbColInst,
    umbColCapNeckGoldInst,
    umbFanShellInst,
    umbFanInnerInst,
    umbUplightWhiteInst,
    umbUplightGoldInst,
    umbUplightLensInst,
    umbCapitalInst,
    umbGreyCollarInst,
    umbLanternCoreInst,
    umbLanternGlassInst,
    umbLanternGoldInst,
  ].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  [
    umbCanopyInst,
    umbCanopyUnderInst,
    umbCardArmInst,
    umbDiagArmInst,
    umbStrutInst,
    umbShoulderJointInst,
    umbInnerPeakInst,
    umbInnerPeakUnderInst,
    umbSpireInst,
    umbClosedCapInst,
  ].forEach((im) => {
    im.frustumCulled = false;
    root.add(im);
  });
  occluderMeshes.push(umbColInst, umbPlinthInst);

  let umbLinearProgress = 1.0;
  let umbOpenFactor = 1.0;
  let umbTargetOpen = 1.0;
  let umbLastApplied = -1.0;

  const updateCanopyVertices = (
    u: number,
    diagTipR: number,
    diagTipY: number,
    cardTipR: number,
    cardTipY: number
  ) => {
    const posAttr = canopyGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const vSplit = 0.46;
    const oneMinusU = 1 - u;
    const midSinU = Math.sin(u * Math.PI);
    const rSplitCurve = Math.pow(u, 0.88);
    const ySplitCurve = Math.pow(u, 0.68);
    const rTulipPow = THREE.MathUtils.lerp(1.0, 0.88, u);
    const yTulipPow = THREE.MathUtils.lerp(1.0, 0.68, u);
    const yWingPow = THREE.MathUtils.lerp(0.95, 0.62, u);
    const pleatPow = Math.pow(oneMinusU, 0.85);

    for (let b = 0; b < CANOPY_BAYS; b++) {
      const bayOffset = b * CANOPY_COLS * CANOPY_ROWS;
      for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
        const slot = b * CANOPY_COLS + ia;
        const sinT = baySinArr[slot];
        const cosT = bayCosArr[slot];
        const wCard = bayWCardArr[slot];
        const midBay = bayMidArr[slot];
        const fluteAmp = bayFluteArr[slot];
        const rEdgeOpen = bayEdgeOpenArr[slot];
        const edgeRatio = bayEdgeRatioArr[slot];

        const rSplitOpen = 0.52 + (rEdgeOpen - 0.52) * vSplit;
        const ySplitOpen = 3.22 * Math.pow(vSplit, 0.64) + fluteAmp * Math.sin(vSplit * Math.PI);
        const rSplitClosed = 0.58 - 0.16 * midBay;
        const ySplitClosed = 6.95 - 0.25 * midBay;

        const rSplit = THREE.MathUtils.lerp(rSplitClosed, rSplitOpen, rSplitCurve);
        const ySplit = THREE.MathUtils.lerp(ySplitClosed, ySplitOpen, ySplitCurve);

        const rArmInterp = THREE.MathUtils.lerp(diagTipR, cardTipR, wCard);
        const yArmInterp = THREE.MathUtils.lerp(diagTipY, cardTipY, wCard);
        const rOuter = Math.max(
          0.42,
          rArmInterp * THREE.MathUtils.lerp(1.0, edgeRatio, u) * (1 - 0.38 * pleatPow * midBay) -
            0.22 * oneMinusU
        );
        const yOuter =
          u > 0.995
            ? 3.22
            : Math.max(0.24, yArmInterp - 0.08 - 0.36 * midSinU * midBay + 0.14 * oneMinusU);

        for (let ir = 0; ir <= CANOPY_RAD_SEGS; ir++) {
          const v = ir / CANOPY_RAD_SEGS;
          let r: number;
          let y: number;

          if (v <= vSplit) {
            const f = v / vSplit;
            const sinF = Math.sin(f * Math.PI);
            r =
              THREE.MathUtils.lerp(0.52, rSplit, Math.pow(f, rTulipPow)) -
              0.11 * oneMinusU * midBay * sinF;
            y = THREE.MathUtils.lerp(0.02, ySplit, Math.pow(f, yTulipPow));
          } else {
            const g = (v - vSplit) / (1 - vSplit);
            const sinG = Math.sin(g * Math.PI);
            r =
              THREE.MathUtils.lerp(rSplit, rOuter, g) -
              0.18 * midSinU * midBay * sinG;
            y =
              THREE.MathUtils.lerp(ySplit, yOuter, Math.pow(g, yWingPow)) -
              0.26 * midSinU * sinG +
              fluteAmp * u * Math.sin(v * Math.PI);
          }

          const vIdx = (bayOffset + ir * CANOPY_COLS + ia) * 3;
          arr[vIdx] = r * sinT;
          arr[vIdx + 1] = y;
          arr[vIdx + 2] = r * cosT;
        }
      }
    }

    posAttr.needsUpdate = true;
    canopyGeo.computeVertexNormals();
  };

  const applyUmbrellaArticulation = (openFactor: number) => {
    const u = THREE.MathUtils.clamp(openFactor, 0, 1);

    // Real hydraulic mast lift & radial shoulder contraction matching Madinah videos
    const shoulderY = THREE.MathUtils.lerp(8.30, 3.52, Math.pow(u, 1.48));
    const cardShoulderR = THREE.MathUtils.lerp(0.73, 2.08, Math.pow(u, 0.78));
    const diagShoulderR = THREE.MathUtils.lerp(0.73, 2.18, Math.pow(u, 0.78));

    // Outer wing arm beams rotate around their upper shoulder hinge from horizontal (+0.042) to vertical down (+1.555)
    const armPitch = THREE.MathUtils.lerp(1.555, 0.042, Math.pow(u, 0.85));
    const cosP = Math.cos(armPitch);
    const sinP = Math.sin(armPitch);

    const diagArmLen = THREE.MathUtils.lerp(8.15, 7.89, u);
    const cardArmLen = THREE.MathUtils.lerp(8.15, 5.05, Math.pow(u, 0.85));

    const diagTipR = diagShoulderR + diagArmLen * cosP;
    const diagTipY = shoulderY - diagArmLen * sinP;
    const cardTipR = cardShoulderR + cardArmLen * cosP;
    const cardTipY = shoulderY - cardArmLen * sinP;

    // Update shared articulated 360° canopy membrane vertices
    updateCanopyVertices(u, diagTipR, diagTipY, cardTipR, cardTipY);

    // Flared arm beam widths lock flush side-by-side around octagon at u=0, slim down cleanly when open
    const armScaleX = THREE.MathUtils.lerp(1.01, 0.56, THREE.MathUtils.smoothstep(u, 0.0, 0.42));
    const armScaleY = THREE.MathUtils.lerp(1.0, 0.72, u);

    // Raised 8-pointed star tent peak & dark fluted shoulder dome cap
    const peakScaleXZ = THREE.MathUtils.lerp(0.17, 1.0, Math.pow(u, 0.78));
    const peakScaleY = THREE.MathUtils.lerp(0.66, 1.0, u);
    const peakOffsetY = shoulderY - 0.08;

    const capScaleXZ = THREE.MathUtils.lerp(1.02, 0.36, Math.pow(u, 0.62));
    const capScaleY = THREE.MathUtils.lerp(1.0, 0.65, u);
    const capOffsetY = shoulderY - 0.06;

    const peakApexY = peakOffsetY + 1.28 * peakScaleY;
    const capApexY = capOffsetY + 0.96 * capScaleY;
    const spireOffsetY = Math.max(peakApexY, capApexY) - 0.06;

    // Bracing struts geometry kinematics
    const strutStartR = 0.56;
    const strutStartY = 0.16;
    const cardStrutDz = cardShoulderR - strutStartR;
    const cardStrutDy = shoulderY - 0.05 - strutStartY;
    const cardStrutLen = Math.hypot(cardStrutDz, cardStrutDy);
    const cardStrutPitch = Math.atan2(cardStrutDy, cardStrutDz);

    const diagStrutDz = diagShoulderR - strutStartR;
    const diagStrutDy = shoulderY - 0.05 - strutStartY;
    const diagStrutLen = Math.hypot(diagStrutDz, diagStrutDy);
    const diagStrutPitch = Math.atan2(diagStrutDy, diagStrutDz);

    let armQuadIdx = 0;
    let strutIdx = 0;
    for (let i = 0; i < umbCount; i++) {
      const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
      const hubY = 11.34 + umbHeightShifts[i];

      // Full 360° articulated canopy mesh (top Ivory + underside Turquoise & Gold)
      _dummy.position.set(ux, hubY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      umbCanopyInst.setMatrixAt(i, _dummy.matrix);
      umbCanopyUnderInst.setMatrixAt(i, _dummy.matrix);

      for (let q = 0; q < 4; q++) {
        const yaw = (q * Math.PI) / 2;
        const cSin = Math.sin(yaw);
        const cCos = Math.cos(yaw);

        // Cardinal structural fluted arm casing
        _dummy.position.set(ux + cSin * cardShoulderR, hubY + shoulderY, uz + cCos * cardShoulderR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.rotateX(armPitch);
        _dummy.scale.set(armScaleX, armScaleY, cardArmLen);
        _dummy.updateMatrix();
        umbCardArmInst.setMatrixAt(armQuadIdx, _dummy.matrix);

        // Diagonal corner structural fluted arm casing
        const dYaw = yaw + Math.PI / 4;
        const dSin = Math.sin(dYaw);
        const dCos = Math.cos(dYaw);
        _dummy.position.set(ux + dSin * diagShoulderR, hubY + shoulderY, uz + dCos * diagShoulderR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.rotateX(armPitch);
        _dummy.scale.set(armScaleX, armScaleY, diagArmLen);
        _dummy.updateMatrix();
        umbDiagArmInst.setMatrixAt(armQuadIdx, _dummy.matrix);

        armQuadIdx++;

        // Cardinal brass shoulder hinge joint
        _dummy.position.set(ux + cSin * cardShoulderR, hubY + shoulderY - 0.03, uz + cCos * cardShoulderR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        umbShoulderJointInst.setMatrixAt(strutIdx, _dummy.matrix);

        // Cardinal bracing strut (pure white inner arm)
        _dummy.position.set(ux + cSin * strutStartR, hubY + strutStartY, uz + cCos * strutStartR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.rotateX(-cardStrutPitch);
        _dummy.scale.set(1, 1, cardStrutLen);
        _dummy.updateMatrix();
        umbStrutInst.setMatrixAt(strutIdx++, _dummy.matrix);

        // Diagonal brass shoulder hinge joint
        _dummy.position.set(ux + dSin * diagShoulderR, hubY + shoulderY - 0.03, uz + dCos * diagShoulderR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        umbShoulderJointInst.setMatrixAt(strutIdx, _dummy.matrix);

        // Diagonal bracing strut (pure white inner arm)
        _dummy.position.set(ux + dSin * strutStartR, hubY + strutStartY, uz + dCos * strutStartR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.rotateX(-diagStrutPitch);
        _dummy.scale.set(1, 1, diagStrutLen);
        _dummy.updateMatrix();
        umbStrutInst.setMatrixAt(strutIdx++, _dummy.matrix);
      }

      // Central raised 8-pointed star tent peak canopy (top Ivory + underside Turquoise & Gold)
      _dummy.position.set(ux, hubY + peakOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(peakScaleXZ, peakScaleY, peakScaleXZ);
      _dummy.updateMatrix();
      umbInnerPeakInst.setMatrixAt(i, _dummy.matrix);
      umbInnerPeakUnderInst.setMatrixAt(i, _dummy.matrix);

      // White fluted shoulder crown dome cap with bronze strips & golden collar
      _dummy.position.set(ux, hubY + capOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(capScaleXZ, capScaleY, capScaleXZ);
      _dummy.updateMatrix();
      umbClosedCapInst.setMatrixAt(i, _dummy.matrix);

      // Central golden finial spire
      _dummy.position.set(ux, hubY + spireOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      umbSpireInst.setMatrixAt(i, _dummy.matrix);
    }

    umbCanopyInst.instanceMatrix.needsUpdate = true;
    umbCanopyUnderInst.instanceMatrix.needsUpdate = true;
    umbCardArmInst.instanceMatrix.needsUpdate = true;
    umbDiagArmInst.instanceMatrix.needsUpdate = true;
    umbStrutInst.instanceMatrix.needsUpdate = true;
    umbShoulderJointInst.instanceMatrix.needsUpdate = true;
    umbInnerPeakInst.instanceMatrix.needsUpdate = true;
    umbInnerPeakUnderInst.instanceMatrix.needsUpdate = true;
    umbClosedCapInst.instanceMatrix.needsUpdate = true;
    umbSpireInst.instanceMatrix.needsUpdate = true;
  };
  applyUmbrellaArticulation(umbOpenFactor);
  umbLastApplied = umbOpenFactor;

  // =========================================================================
  // STAGE 2B: EXTERIOR PLAZA SERVICE & ARCHITECTURAL INFRASTRUCTURE (INSTANCED MESH)
  // (Escalator/Elevator Pavilions, Drinking Fountains, Zamzam Points, Adhan Light Poles,
  //  Eastern Pyramidal Canopies, Date-Palm Planters, Pedestrian & Elderly Cart Lanes)
  // =========================================================================
  const plazaTopY = 0.09;
  const isClearOfUmbrellas = (x: number, z: number, minReach = 8.4): boolean => {
    for (let i = 0; i < NABAWI_UMBRELLA_COORDS.length; i++) {
      const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
      if (Math.abs(x - ux) < minReach && Math.abs(z - uz) < minReach) return false;
    }
    return true;
  };
  const isClearOfPerimeterGates = (x: number, z: number, pad = 7.8): boolean => {
    for (let i = 0; i < NABAWI_PLAZA_PERIMETER_GATES.length; i++) {
      const g = NABAWI_PLAZA_PERIMETER_GATES[i];
      if (Math.hypot(x - g.x, z - g.z) < pad) return false;
    }
    return true;
  };
  const isClearOfMosqueGates = (x: number, z: number, pad = 9.2): boolean => {
    for (let i = 0; i < NABAWI_GATES.length; i++) {
      const g = NABAWI_GATES[i];
      if (Math.hypot(x - g.position[0], z - g.position[2]) < pad) return false;
    }
    return true;
  };
  const isClearOfGateCorridors = (x: number, z: number): boolean => {
    for (let i = 0; i < NABAWI_GATES.length; i++) {
      const g = NABAWI_GATES[i];
      const cos = Math.cos(g.rotY);
      const sin = Math.sin(g.rotY);
      const dx = x - g.position[0];
      const dz = z - g.position[2];
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (lz < 0 && lz > -28 && Math.abs(lx) < g.width * 0.5 + 2.0) return false;
    }
    for (let i = 0; i < NABAWI_PLAZA_PERIMETER_GATES.length; i++) {
      const pg = NABAWI_PLAZA_PERIMETER_GATES[i];
      const cos = Math.cos(pg.rotY);
      const sin = Math.sin(pg.rotY);
      const dx = x - pg.x;
      const dz = z - pg.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (lz > 0 && lz < 16 && Math.abs(lx) < pg.width * 0.5 + 1.6) return false;
    }
    return true;
  };
  const isInsidePlazaBounds = (x: number, z: number, margin = 2.0): boolean =>
    Math.abs(x) <= D.plazaHalfW - margin &&
    z >= -D.plazaHalfD + D.plazaCenterZ + margin &&
    z <= D.plazaHalfD + D.plazaCenterZ - margin;

  const escIvoryMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5efe2,
      roughness: 0.25,
      metalness: 0.04,
    })
  );
  const escRoofWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfcfcfc,
      roughness: 0.30,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const escPitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.85,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const escSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createEscalatorSignTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.14,
      emissive: 0x0b3a22,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const escStepMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createEscalatorStepTexture(maxAniso)),
      roughness: 0.38,
      metalness: 0.62,
    })
  );
  const escGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8eef6,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.44,
    })
  );
  const plazaIronPoleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.34,
      metalness: 0.76,
    })
  );
  const extZamzamBeigeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1e8d6,
      roughness: 0.30,
      metalness: 0.04,
    })
  );
  const extZamzamBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3898d4,
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  const coolerStandGreyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7b8490,
      roughness: 0.40,
      metalness: 0.52,
    })
  );
  const coolerLidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8ccb4,
      roughness: 0.34,
      metalness: 0.05,
    })
  );
  const coolerDarkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d343e,
      roughness: 0.38,
      metalness: 0.35,
    })
  );
  const cupDispenserMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.30,
      metalness: 0.06,
    })
  );
  const palmTrunkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createDatePalmTrunkTexture(maxAniso)),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const palmFrondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createDatePalmFrondTexture(maxAniso)),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.64,
      metalness: 0.04,
    })
  );
  const palmSoilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x453222,
      roughness: 0.94,
      metalness: 0.01,
    })
  );
  const flowerGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe69f24,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const flowerCrimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc22b3e,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const plazaCartLaneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createPlazaCartLaneTexture(maxAniso)),
      roughness: 0.56,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const plazaWalkwayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createPlazaWalkwayTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Track placed exterior footprint centers so service structures never overlap one another
  const placedPlazaProps: Array<{ x: number; z: number; r: number }> = [];
  const isClearOfPlacedProps = (x: number, z: number, minR: number): boolean => {
    for (let i = 0; i < placedPlazaProps.length; i++) {
      const p = placedPlazaProps[i];
      if (Math.hypot(x - p.x, z - p.z) < p.r + minR) return false;
    }
    return true;
  };

  // --- 1. ESCALATOR & ELEVATOR ENTRANCE KIOSKS (16 Units along North, West & East Outer Perimeters: 7.0m L x 3.5m W x 3.5m H) ---
  interface EscPavilionSpec {
    x: number;
    z: number;
    rotY: number;
  }
  const escCandidates: EscPavilionSpec[] = [
    // North outer plaza perimeter belt between perimeter gates & outer umbrella row (6 units facing South +Z)
    { x: -122, z: -142.8, rotY: 0 },
    { x: -86, z: -142.8, rotY: 0 },
    { x: -51, z: -142.8, rotY: 0 },
    { x: 51, z: -142.8, rotY: 0 },
    { x: 86, z: -142.8, rotY: 0 },
    { x: 122, z: -142.8, rotY: 0 },
    // West outer plaza perimeter belt between perimeter gates & outer umbrella row (5 units facing East +X)
    { x: -165.4, z: -95, rotY: Math.PI / 2 },
    { x: -165.4, z: -63, rotY: Math.PI / 2 },
    { x: -165.4, z: -33, rotY: Math.PI / 2 },
    { x: -165.4, z: 29, rotY: Math.PI / 2 },
    { x: -165.4, z: 91, rotY: Math.PI / 2 },
    // East outer plaza perimeter belt between perimeter gates & outer umbrella row (5 units facing West -X)
    { x: 165.4, z: -95, rotY: -Math.PI / 2 },
    { x: 165.4, z: -63, rotY: -Math.PI / 2 },
    { x: 165.4, z: -33, rotY: -Math.PI / 2 },
    { x: 165.4, z: 65, rotY: -Math.PI / 2 },
    { x: 165.4, z: 93, rotY: -Math.PI / 2 },
  ];
  const escPavilions = escCandidates.filter(
    (c) =>
      isInsidePlazaBounds(c.x, c.z, 2.2) &&
      !isInsideNabawiFootprint(c.x, c.z, 8.0) &&
      isClearOfUmbrellas(c.x, c.z, 8.8) &&
      isClearOfPerimeterGates(c.x, c.z, 10.5) &&
      isClearOfMosqueGates(c.x, c.z, 12.0) &&
      isClearOfGateCorridors(c.x, c.z)
  );

  if (escPavilions.length > 0) {
    // Crisp pure-white small pyramidal / hipped-domed roof (7.00m x 3.50m eaves at y=2.72m -> peak at y=3.24m)
    const buildEscWhiteRoofGeo = (w = 7.00, d = 3.50, eaveY = 2.72, peakY = 3.24): THREE.BufferGeometry => {
      const geo = new THREE.PlaneGeometry(w, d, 10, 8);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const hw = w * 0.5;
      const hd = d * 0.5;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.abs(vx) / hw;
        const nz = Math.abs(vz) / hd;
        const pyr = Math.max(nx, nz);
        const rad = Math.min(1, Math.hypot(nx, nz) / Math.SQRT2);
        const blend = pyr * 0.68 + rad * 0.32;
        const domeCurve = Math.pow(Math.max(0, 1 - blend), 0.78);
        pos.setY(i, eaveY + (peakY - eaveY) * domeCurve);
      }
      geo.computeVertexNormals();
      return geo;
    };

    // Ivory-white marble kiosk enclosure (strictly 7.00m L x 3.50m W, height up to cornice y=2.72m)
    const buildEscMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // Pierced U-shaped plinth & elevator bay floor leaving escalator descent pit open (x: -2.90..+0.90, z: -1.35..+1.18)
      const frontCurb = new THREE.BoxGeometry(7.00, 0.08, 0.56);
      frontCurb.translate(0, 0.04, 1.47);
      parts.push(frontCurb);

      const rearPlinth = new THREE.BoxGeometry(7.00, 0.08, 0.40);
      rearPlinth.translate(0, 0.04, -1.55);
      parts.push(rearPlinth);

      const leftPlinth = new THREE.BoxGeometry(0.60, 0.08, 2.54);
      leftPlinth.translate(-3.20, 0.04, -0.08);
      parts.push(leftPlinth);

      const rightElevFloor = new THREE.BoxGeometry(2.60, 0.10, 2.54);
      rightElevFloor.translate(2.20, 0.05, -0.08);
      parts.push(rightElevFloor);

      // Rear & side ivory marble walls (open plaza-facing facade on +Z)
      const rearWall = new THREE.BoxGeometry(6.74, 2.38, 0.20);
      rearWall.translate(0, 1.25, -1.50);
      parts.push(rearWall);

      const leftRearWall = new THREE.BoxGeometry(0.20, 2.38, 1.72);
      leftRearWall.translate(-3.27, 1.25, -0.64);
      parts.push(leftRearWall);

      const leftFrontPier = new THREE.BoxGeometry(0.22, 2.38, 0.42);
      leftFrontPier.translate(-3.27, 1.25, 1.38);
      parts.push(leftFrontPier);

      const leftLowParapet = new THREE.BoxGeometry(0.18, 0.96, 0.98);
      leftLowParapet.translate(-3.27, 0.54, 0.68);
      parts.push(leftLowParapet);

      const rightWall = new THREE.BoxGeometry(0.20, 2.38, 2.98);
      rightWall.translate(3.27, 1.25, -0.06);
      parts.push(rightWall);

      // Elevator bay marble portal surround on right side (+X, facing +Z plaza)
      for (const ex of [1.26, 2.98]) {
        const elevPier = new THREE.BoxGeometry(0.36, 2.36, 1.50);
        elevPier.translate(ex, 1.24, -0.62);
        parts.push(elevPier);
      }
      const elevLint = new THREE.BoxGeometry(2.08, 0.36, 1.50);
      elevLint.translate(2.12, 2.24, -0.62);
      parts.push(elevLint);

      const elevBack = new THREE.BoxGeometry(1.36, 2.08, 0.14);
      elevBack.translate(2.12, 1.10, 0.02);
      parts.push(elevBack);

      // Portal divider pier separating escalator opening & elevator porch
      const midPier = new THREE.BoxGeometry(0.22, 2.36, 0.24);
      midPier.translate(1.04, 1.24, 1.52);
      parts.push(midPier);

      // Upper marble cornice & flat shaded ceiling soffit slab (y=2.40..2.72)
      const entablature = new THREE.BoxGeometry(6.84, 0.26, 3.34);
      entablature.translate(0, 2.53, 0);
      parts.push(entablature);

      const corniceLip = new THREE.BoxGeometry(6.96, 0.06, 3.46);
      corniceLip.translate(0, 2.69, 0);
      parts.push(corniceLip);

      return mergeStaticGeos(parts);
    };

    // Dark recessed underground escalator shaft pit & sloped interior tunnel throat
    const buildEscPitGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const pitFloor = new THREE.BoxGeometry(3.78, 0.03, 2.50);
      pitFloor.translate(-0.98, 0.018, -0.08);
      parts.push(pitFloor);

      const throatSlope = new THREE.BoxGeometry(3.56, 0.10, 1.10);
      throatSlope.translate(-0.98, 0.05, -0.88);
      parts.push(throatSlope);

      // Inner dark escalator side cheek skirts flanking the twin tread banks (sloping down toward rear -Z)
      for (const sx of [-2.48, -0.98, 0.52]) {
        const skirt = new THREE.BoxGeometry(0.09, 0.30, 2.24);
        skirt.rotateX(-0.14);
        skirt.translate(sx, 0.22, -0.06);
        parts.push(skirt);
      }
      return mergeStaticGeos(parts);
    };

    // Distinct stepped descending brushed-metal escalator treads
    const buildEscTreadsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const bx of [-1.73, -0.23]) {
        // Front flush entry comb-plate
        const entryPlate = new THREE.BoxGeometry(1.18, 0.06, 0.32);
        entryPlate.translate(bx, 0.14, 1.04);
        parts.push(entryPlate);

        // 7 descending escalator step treads sloping down into the dark pit
        for (let s = 0; s < 7; s++) {
          const step = new THREE.BoxGeometry(1.14, 0.055, 0.24);
          step.translate(bx, 0.145 - s * 0.018, 0.78 - s * 0.23);
          parts.push(step);
        }
      }
      return mergeStaticGeos(parts);
    };

    // Slender gilded corner columns, gilded portal moldings, handrails & simple golden roof crown (capped at y=3.50m)
    const buildEscGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // 4 slender gilded corner colonnettes + front portal divider colonnette
      const colCoords: Array<[number, number]> = [
        [-3.38, 1.62],
        [3.38, 1.62],
        [-3.38, -1.62],
        [3.38, -1.62],
        [1.04, 1.64],
      ];
      for (const [cx, cz] of colCoords) {
        const shaft = new THREE.CylinderGeometry(0.065, 0.072, 2.34, 10);
        shaft.translate(cx, 1.24, cz);
        parts.push(shaft);

        const baseRing = new THREE.CylinderGeometry(0.098, 0.108, 0.08, 10);
        baseRing.translate(cx, 0.11, cz);
        parts.push(baseRing);

        const capRing = new THREE.CylinderGeometry(0.105, 0.072, 0.10, 10);
        capRing.translate(cx, 2.38, cz);
        parts.push(capRing);
      }

      // Slender gilded cornice trim frame bands (front, rear, left, right)
      for (const fy of [2.41, 2.67]) {
        const frontTrim = new THREE.BoxGeometry(6.92, 0.035, 0.04);
        frontTrim.translate(0, fy, 1.69);
        parts.push(frontTrim);

        const rearTrim = new THREE.BoxGeometry(6.92, 0.035, 0.04);
        rearTrim.translate(0, fy, -1.69);
        parts.push(rearTrim);

        for (const sx of [-3.44, 3.44]) {
          const sideTrim = new THREE.BoxGeometry(0.04, 0.035, 3.40);
          sideTrim.translate(sx, fy, 0);
          parts.push(sideTrim);
        }
      }

      // Gilded elevator doorway trim frame & signboard bezel
      for (const ex of [1.54, 2.70]) {
        const jamb = new THREE.BoxGeometry(0.07, 1.94, 0.08);
        jamb.translate(ex, 1.07, 0.14);
        parts.push(jamb);
      }
      const doorHead = new THREE.BoxGeometry(1.24, 0.08, 0.09);
      doorHead.translate(2.12, 2.02, 0.14);
      parts.push(doorHead);

      const signBezel = new THREE.BoxGeometry(3.62, 0.72, 0.05);
      signBezel.translate(0, 2.54, 1.70);
      parts.push(signBezel);

      // Sloped gilded metal handrails descending toward rear basement shaft (-Z)
      for (const hx of [-2.48, -0.98, 0.52]) {
        const rail = new THREE.BoxGeometry(0.075, 0.07, 2.28);
        rail.rotateX(-0.22);
        rail.translate(hx, 0.76, -0.06);
        parts.push(rail);

        const frontPost = new THREE.CylinderGeometry(0.036, 0.042, 0.96, 8);
        frontPost.translate(hx, 0.54, 1.04);
        parts.push(frontPost);
      }

      // Simple small golden crown finial on white roof peak (strictly y = 3.22..3.50m total height)
      const crownBase = new THREE.CylinderGeometry(0.18, 0.26, 0.07, 8);
      crownBase.translate(0, 3.255, 0);
      parts.push(crownBase);

      const crownOrb = new THREE.SphereGeometry(0.11, 10, 8);
      crownOrb.translate(0, 3.36, 0);
      parts.push(crownOrb);

      const crownTip = new THREE.ConeGeometry(0.055, 0.14, 8);
      crownTip.translate(0, 3.43, 0);
      parts.push(crownTip);

      return mergeStaticGeos(parts);
    };

    // Tempered glass escalator balustrades + elevator transom glass
    const buildEscGlassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const gx of [-2.48, -0.98, 0.52]) {
        const panel = new THREE.BoxGeometry(0.035, 0.44, 2.20);
        panel.rotateX(-0.22);
        panel.translate(gx, 0.50, -0.06);
        parts.push(panel);
      }
      const elevTransom = new THREE.BoxGeometry(1.10, 0.24, 0.04);
      elevTransom.translate(2.12, 1.88, 0.14);
      parts.push(elevTransom);
      return mergeStaticGeos(parts);
    };

    // Brushed stainless-steel twin sliding elevator doors + call button panel
    const buildEscElevatorDoorsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const dx of [-0.275, 0.275]) {
        const leaf = new THREE.BoxGeometry(0.52, 1.78, 0.05);
        leaf.translate(2.12 + dx, 0.99, 0.12);
        parts.push(leaf);
      }
      const callPlate = new THREE.BoxGeometry(0.12, 0.28, 0.04);
      callPlate.translate(2.82, 1.05, 0.14);
      parts.push(callPlate);
      return mergeStaticGeos(parts);
    };

    // Crisp 5.33:1 aspect signboard matching 1024x192 green plaque texture (+0.035m proud of bezel front 1.725)
    const escSignPlaneGeo = new THREE.PlaneGeometry(3.52, 0.66);
    escSignPlaneGeo.translate(0, 2.54, 1.76);

    const escMarbleInst = new THREE.InstancedMesh(track(buildEscMarbleGeo()), escIvoryMarbleMat, escPavilions.length);
    const escRoofInst = new THREE.InstancedMesh(track(buildEscWhiteRoofGeo()), escRoofWhiteMat, escPavilions.length);
    const escPitInst = new THREE.InstancedMesh(track(buildEscPitGeo()), escPitMat, escPavilions.length);
    const escTreadInst = new THREE.InstancedMesh(track(buildEscTreadsGeo()), escStepMat, escPavilions.length);
    const escGoldInst = new THREE.InstancedMesh(track(buildEscGoldGeo()), goldMat, escPavilions.length);
    const escGlassInst = new THREE.InstancedMesh(track(buildEscGlassGeo()), escGlassMat, escPavilions.length);
    const escElevatorInst = new THREE.InstancedMesh(track(buildEscElevatorDoorsGeo()), chromeMat, escPavilions.length);
    const escSignInst = new THREE.InstancedMesh(track(escSignPlaneGeo), escSignMat, escPavilions.length);

    escPavilions.forEach((p, idx) => {
      _dummy.position.set(p.x, plazaTopY, p.z);
      _dummy.rotation.set(0, p.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();

      escMarbleInst.setMatrixAt(idx, _dummy.matrix);
      escRoofInst.setMatrixAt(idx, _dummy.matrix);
      escPitInst.setMatrixAt(idx, _dummy.matrix);
      escTreadInst.setMatrixAt(idx, _dummy.matrix);
      escGoldInst.setMatrixAt(idx, _dummy.matrix);
      escGlassInst.setMatrixAt(idx, _dummy.matrix);
      escElevatorInst.setMatrixAt(idx, _dummy.matrix);
      escSignInst.setMatrixAt(idx, _dummy.matrix);

      placedPlazaProps.push({ x: p.x, z: p.z, r: 4.5 });
      const rotated = Math.abs(Math.sin(p.rotY)) > 0.5;
      const hx = rotated ? 1.75 : 3.50;
      const hz = rotated ? 3.50 : 1.75;
      wallAabbs.push({ minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz });
    });

    [
      escMarbleInst,
      escRoofInst,
      escPitInst,
      escTreadInst,
      escGoldInst,
      escGlassInst,
      escElevatorInst,
      escSignInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(escMarbleInst, escRoofInst);
  }

  // --- 2. WHITE MARBLE DRINKING FOUNTAINS (سبل مياه الشرب) & EXTERIOR ZAMZAM COOLERS ---
  const fountainCoords: Array<[number, number]> = [];
  const umbSet = new Set(NABAWI_UMBRELLA_COORDS.map(([ux, uz]) => `${Math.round(ux)},${Math.round(uz)}`));
  const hasUmbrellaAt = (ux: number, uz: number): boolean =>
    umbSet.has(`${Math.round(ux)},${Math.round(uz)}`);

  // Regular geometric rows aligned with umbrella column lines & side walkway edges
  // (completely clear of open prayer spaces, pedestrian walkways, and elderly cart lanes)
  const rawFountainCandidates: Array<[number, number]> = [
    // North outer side walkway edge (aligned to umbrella column X lines)
    ...[-140, -112, -84, -56, -28, 28, 56, 84, 112, 140]
      .filter((x) => hasUmbrellaAt(x, -126))
      .map((x): [number, number] => [x, -129.0]),
    // North Grand Promenade flanking edges (aligned to umbrella column Z lines)
    ...[-126, -112, -98].flatMap((z): Array<[number, number]> => [
      ...(hasUmbrellaAt(-14, z) ? [[-11.0, z] as [number, number]] : []),
      ...(hasUmbrellaAt(14, z) ? [[11.0, z] as [number, number]] : []),
    ]),
    // North inner mosque-apron edge (aligned to umbrella column X lines)
    ...[-140, -112, 112, 140]
      .filter((x) => hasUmbrellaAt(x, -70))
      .map((x): [number, number] => [x, -67.0]),
    ...[-84, -56, 56, 84]
      .filter((x) => hasUmbrellaAt(x, -84))
      .map((x): [number, number] => [x, -81.0]),
    ...[-28, 28]
      .filter((x) => hasUmbrellaAt(x, -98))
      .map((x): [number, number] => [x, -95.0]),
    // West outer side walkway edge (aligned to umbrella column Z lines)
    ...[-112, -84, -56, -28, 0, 28, 70, 98]
      .filter((z) => hasUmbrellaAt(-154, z))
      .map((z): [number, number] => [-157.0, z]),
    // East outer side walkway edge (aligned to umbrella column Z lines)
    ...[-112, -84, -56, -28, 0, 70, 98]
      .filter((z) => hasUmbrellaAt(154, z))
      .map((z): [number, number] => [157.0, z]),
    // West & East inner mosque-apron edges (aligned to umbrella column Z lines)
    ...[-56, -28].flatMap((z): Array<[number, number]> => [
      ...(hasUmbrellaAt(-112, z) ? [[-109.0, z] as [number, number]] : []),
      ...(hasUmbrellaAt(112, z) ? [[109.0, z] as [number, number]] : []),
    ]),
    // West lateral corridor edges (Bab al-Rahmah & Bab al-Salam walkways)
    ...[-140, -112].flatMap((x): Array<[number, number]> => [
      ...(hasUmbrellaAt(x, 0) ? [[x, 3.0] as [number, number]] : []),
      ...(hasUmbrellaAt(x, 28) ? [[x, 25.0] as [number, number], [x, 31.0] as [number, number]] : []),
    ]),
    // East lateral corridor edges (Bab al-Nisa' & Bab Jibril walkways)
    ...[112, 140].flatMap((x): Array<[number, number]> => [
      ...(hasUmbrellaAt(x, 0) ? [[x, 3.0] as [number, number]] : []),
      ...(hasUmbrellaAt(x, 42) ? [[x, 39.2] as [number, number]] : []),
    ]),
    // South inner mosque-apron edge (aligned to umbrella column X lines)
    ...[-140, -112, -84, -56, -28, 28, 56, 84, 112, 140]
      .filter((x) => hasUmbrellaAt(x, 84))
      .map((x): [number, number] => [x, 81.0]),
    // South outer side walkway edge (aligned to umbrella column X lines)
    ...[-154, -98, -84, -14, 14, 84, 98, 154]
      .filter((x) => hasUmbrellaAt(x, 126))
      .map((x): [number, number] => [x, 128.8]),
  ];

  for (const [fx, fz] of rawFountainCandidates) {
    if (!isInsidePlazaBounds(fx, fz, 2.8)) continue;
    if (isInsideNabawiFootprint(fx, fz, 6.0)) continue;
    if (!isClearOfMosqueGates(fx, fz, 10.5)) continue;
    if (!isClearOfPerimeterGates(fx, fz, 9.5)) continue;
    if (!isClearOfUmbrellas(fx, fz, 2.4)) continue;
    if (!isClearOfPlacedProps(fx, fz, 2.5)) continue;
    fountainCoords.push([fx, fz]);
    placedPlazaProps.push({ x: fx, z: fz, r: 1.5 });
  }

  if (fountainCoords.length > 0) {
    const buildFountainMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // Cylindrical marble pedestal (height = 70 cm = 0.70 m above plaza tile surface)
      // lifting the lower circular basin cleanly off the floor
      const pedestalCol = new THREE.CylinderGeometry(0.38, 0.42, 0.70, 24);
      pedestalCol.translate(0, 0.35, 0);
      parts.push(pedestalCol);

      const basinRim = new THREE.CylinderGeometry(0.82, 0.78, 0.14, 24);
      basinRim.translate(0, 0.77, 0);
      parts.push(basinRim);

      const drum = new THREE.CylinderGeometry(0.42, 0.46, 0.62, 8);
      drum.rotateY(Math.PI / 8);
      drum.translate(0, 1.12, 0);
      parts.push(drum);

      const capDome = new THREE.CylinderGeometry(0.14, 0.46, 0.24, 16);
      capDome.translate(0, 1.55, 0);
      parts.push(capDome);

      return mergeStaticGeos(parts);
    };

    const buildFountainBasinGeo = (): THREE.BufferGeometry => {
      const trough = new THREE.CylinderGeometry(0.72, 0.72, 0.04, 24);
      trough.translate(0, 0.83, 0);
      return trough;
    };

    const buildFountainBrassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // 8 radial chilled water tap faucets + push buttons
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const nozzle = new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6);
        nozzle.rotateZ(Math.PI / 2);
        nozzle.translate(0.50, 0, 0);
        nozzle.rotateY(ang);
        nozzle.translate(0, 0.98, 0);
        parts.push(nozzle);

        const tip = new THREE.CylinderGeometry(0.018, 0.015, 0.08, 6);
        tip.translate(0.57, -0.04, 0);
        tip.rotateY(ang);
        tip.translate(0, 0.98, 0);
        parts.push(tip);
      }
      const crownCollar = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16);
      crownCollar.translate(0, 1.43, 0);
      parts.push(crownCollar);

      const finial = new THREE.SphereGeometry(0.08, 8, 6);
      finial.translate(0, 1.72, 0);
      parts.push(finial);
      return mergeStaticGeos(parts);
    };

    const fMarbleInst = new THREE.InstancedMesh(track(buildFountainMarbleGeo()), umbPlinthMat, fountainCoords.length);
    const fBasinInst = new THREE.InstancedMesh(track(buildFountainBasinGeo()), darkGraniteMat, fountainCoords.length);
    const fBrassInst = new THREE.InstancedMesh(track(buildFountainBrassGeo()), goldMat, fountainCoords.length);

    fountainCoords.forEach(([fx, fz], idx) => {
      _dummy.position.set(fx, plazaTopY, fz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fMarbleInst.setMatrixAt(idx, _dummy.matrix);
      fBasinInst.setMatrixAt(idx, _dummy.matrix);
      fBrassInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: fx, z: fz, r: 1.05 });
    });

    [fMarbleInst, fBasinInst, fBrassInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(fMarbleInst);
  }

  // Exterior Zamzam Distribution Stations (Organized & shaded beside umbrella columns:
  // Sleek grey floor stand + light-beige & sky-blue insulated barrels + tight lids w/ 2 side handles + lower spigot + side paper-cup dispenser)
  const extZamzamSpots: Array<{ x: number; z: number; rotY: number }> = [];
  const rawZamzamCandidates: Array<{ x: number; z: number; rotY: number }> = [
    // North shaded umbrella rows (under z=-112 & z=-84 canopies, clear of fountains & walkways)
    ...[-126, -98, -70, -42, 42, 70, 98, 126]
      .filter((x) => hasUmbrellaAt(x, -112))
      .map((x) => ({ x, z: -112 + 2.45, rotY: 0 })),
    ...[-126, -98, -70, 70, 98, 126]
      .filter((x) => hasUmbrellaAt(x, -84))
      .map((x) => ({ x, z: -84 - 2.45, rotY: Math.PI })),
    // West shaded umbrella columns (under x=-126 & x=-112 canopies)
    ...[-70, -42, -14, 70, 98]
      .filter((z) => hasUmbrellaAt(-126, z))
      .map((z) => ({ x: -126 + 2.45, z, rotY: Math.PI / 2 })),
    ...[-42, -14]
      .filter((z) => hasUmbrellaAt(-112, z))
      .map((z) => ({ x: -112 - 2.45, z, rotY: -Math.PI / 2 })),
    // East shaded umbrella columns (under x=126 & x=112 canopies)
    ...[-70, -42, -14, 70, 98]
      .filter((z) => hasUmbrellaAt(126, z))
      .map((z) => ({ x: 126 - 2.45, z, rotY: -Math.PI / 2 })),
    ...[-42, -14]
      .filter((z) => hasUmbrellaAt(112, z))
      .map((z) => ({ x: 112 + 2.45, z, rotY: Math.PI / 2 })),
    // South shaded umbrella row (under z=98 canopies, facing north toward mosque)
    ...[-112, -84, -56, -28, 28, 56, 84, 112]
      .filter((x) => hasUmbrellaAt(x, 98))
      .map((x) => ({ x, z: 98 - 2.45, rotY: Math.PI })),
  ];
  for (const c of rawZamzamCandidates) {
    if (!isInsidePlazaBounds(c.x, c.z, 3.0)) continue;
    if (isInsideNabawiFootprint(c.x, c.z, 3.2)) continue;
    if (!isClearOfMosqueGates(c.x, c.z, 9.0)) continue;
    if (!isClearOfPerimeterGates(c.x, c.z, 8.0)) continue;
    if (!isClearOfUmbrellas(c.x, c.z, 2.2)) continue;
    if (!isClearOfGateCorridors(c.x, c.z)) continue;
    if (!isClearOfPlacedProps(c.x, c.z, 2.0)) continue;
    extZamzamSpots.push(c);
    placedPlazaProps.push({ x: c.x, z: c.z, r: 1.8 });
  }

  if (extZamzamSpots.length > 0) {
    const coolerOffsetsX = [-1.20, -0.40, 0.40, 1.20];

    // 1. Sleek raised grey metal floor stand with drip-tray ledge & rear guard bar
    const buildCoolerStandGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const lx of [-1.52, 0, 1.52]) {
        for (const lz of [-0.27, 0.27]) {
          const leg = new THREE.CylinderGeometry(0.032, 0.036, 0.36, 8);
          leg.translate(lx, 0.18, lz);
          parts.push(leg);

          const foot = new THREE.CylinderGeometry(0.05, 0.056, 0.025, 8);
          foot.translate(lx, 0.0125, lz);
          parts.push(foot);
        }
      }
      const deck = new THREE.BoxGeometry(3.26, 0.06, 0.62);
      deck.translate(0, 0.38, 0);
      parts.push(deck);

      const dripShelf = new THREE.BoxGeometry(3.22, 0.04, 0.20);
      dripShelf.translate(0, 0.36, 0.39);
      parts.push(dripShelf);

      const backRail = new THREE.BoxGeometry(3.22, 0.045, 0.045);
      backRail.translate(0, 0.60, -0.29);
      parts.push(backRail);

      for (const rx of [-1.52, 1.52]) {
        const post = new THREE.CylinderGeometry(0.024, 0.024, 0.22, 6);
        post.translate(rx, 0.49, -0.29);
        parts.push(post);
      }
      return mergeStaticGeos(parts);
    };

    // 2. Insulated cylindrical barrel geometry (used for Beige & Sky-Blue coolers)
    const buildCoolerBarrelGeo = (xOffsets: number[]): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of xOffsets) {
        const body = new THREE.CylinderGeometry(0.235, 0.232, 0.78, 16);
        body.translate(cx, 0.80, 0);
        parts.push(body);

        const baseRim = new THREE.CylinderGeometry(0.244, 0.246, 0.06, 16);
        baseRim.translate(cx, 0.44, 0);
        parts.push(baseRim);

        const neckRim = new THREE.CylinderGeometry(0.244, 0.238, 0.05, 16);
        neckRim.translate(cx, 1.17, 0);
        parts.push(neckRim);
      }
      return mergeStaticGeos(parts);
    };

    // 3. Tight top lids for all 4 coolers
    const buildCoolerLidsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const lidRim = new THREE.CylinderGeometry(0.252, 0.258, 0.065, 16);
        lidRim.translate(cx, 1.225, 0);
        parts.push(lidRim);

        const lidDome = new THREE.CylinderGeometry(0.145, 0.185, 0.038, 16);
        lidDome.translate(cx, 1.275, 0);
        parts.push(lidDome);
      }
      return mergeStaticGeos(parts);
    };

    // 4. Twin side handles on every cooler + drain grates + cup tube caps + faucet levers
    const buildCoolerDarkTrimGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const drainGrate = new THREE.BoxGeometry(3.10, 0.015, 0.14);
      drainGrate.translate(0, 0.386, 0.39);
      parts.push(drainGrate);

      for (const cx of coolerOffsetsX) {
        // Two side handles on -X and +X of each cooler lid/upper rim
        for (const sx of [-1, 1]) {
          const topArm = new THREE.BoxGeometry(0.065, 0.022, 0.11);
          topArm.translate(cx + sx * 0.258, 1.21, 0);
          parts.push(topArm);

          const botArm = new THREE.BoxGeometry(0.065, 0.022, 0.11);
          botArm.translate(cx + sx * 0.258, 1.12, 0);
          parts.push(botArm);

          const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.11, 8);
          grip.translate(cx + sx * 0.285, 1.165, 0);
          parts.push(grip);
        }

        // Faucet push-lever
        const lever = new THREE.BoxGeometry(0.028, 0.048, 0.022);
        lever.translate(cx, 0.585, 0.34);
        parts.push(lever);

        // Paper-cup dispenser top cap & mounting clamp
        const cupCap = new THREE.CylinderGeometry(0.058, 0.060, 0.038, 12);
        cupCap.translate(cx + 0.285, 1.07, 0.18);
        parts.push(cupCap);

        const cupClamp = new THREE.BoxGeometry(0.09, 0.036, 0.045);
        cupClamp.rotateY(-0.56);
        cupClamp.translate(cx + 0.235, 0.82, 0.15);
        parts.push(cupClamp);
      }
      return mergeStaticGeos(parts);
    };

    // 5. Lower protruding chrome water faucet/spigot on every cooler
    const buildCoolerFaucetsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const flange = new THREE.CylinderGeometry(0.038, 0.044, 0.028, 10);
        flange.rotateX(Math.PI / 2);
        flange.translate(cx, 0.545, 0.245);
        parts.push(flange);

        const spout = new THREE.CylinderGeometry(0.019, 0.021, 0.13, 8);
        spout.rotateX(Math.PI / 2);
        spout.translate(cx, 0.545, 0.305);
        parts.push(spout);

        const tip = new THREE.CylinderGeometry(0.015, 0.012, 0.072, 8);
        tip.translate(cx, 0.51, 0.365);
        parts.push(tip);
      }
      return mergeStaticGeos(parts);
    };

    // 6. Side cylindrical paper-cup dispenser tubes mounted beside every cooler
    const buildCoolerCupTubesGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const tube = new THREE.CylinderGeometry(0.050, 0.050, 0.52, 12);
        tube.translate(cx + 0.285, 0.795, 0.18);
        parts.push(tube);

        const cupRim = new THREE.CylinderGeometry(0.054, 0.054, 0.028, 12);
        cupRim.translate(cx + 0.285, 0.535, 0.18);
        parts.push(cupRim);
      }
      return mergeStaticGeos(parts);
    };

    const coolerStandInst = new THREE.InstancedMesh(track(buildCoolerStandGeo()), coolerStandGreyMat, extZamzamSpots.length);
    const coolerBeigeInst = new THREE.InstancedMesh(track(buildCoolerBarrelGeo([-1.20, 0.40])), extZamzamBeigeMat, extZamzamSpots.length);
    const coolerBlueInst = new THREE.InstancedMesh(track(buildCoolerBarrelGeo([-0.40, 1.20])), extZamzamBlueMat, extZamzamSpots.length);
    const coolerLidInst = new THREE.InstancedMesh(track(buildCoolerLidsGeo()), coolerLidMat, extZamzamSpots.length);
    const coolerTrimInst = new THREE.InstancedMesh(track(buildCoolerDarkTrimGeo()), coolerDarkTrimMat, extZamzamSpots.length);
    const coolerFaucetInst = new THREE.InstancedMesh(track(buildCoolerFaucetsGeo()), chromeMat, extZamzamSpots.length);
    const coolerCupTubeInst = new THREE.InstancedMesh(track(buildCoolerCupTubesGeo()), cupDispenserMat, extZamzamSpots.length);

    extZamzamSpots.forEach((s, idx) => {
      _dummy.position.set(s.x, plazaTopY, s.z);
      _dummy.rotation.set(0, s.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      coolerStandInst.setMatrixAt(idx, _dummy.matrix);
      coolerBeigeInst.setMatrixAt(idx, _dummy.matrix);
      coolerBlueInst.setMatrixAt(idx, _dummy.matrix);
      coolerLidInst.setMatrixAt(idx, _dummy.matrix);
      coolerTrimInst.setMatrixAt(idx, _dummy.matrix);
      coolerFaucetInst.setMatrixAt(idx, _dummy.matrix);
      coolerCupTubeInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: s.x, z: s.z, r: 1.55 });
    });

    [
      coolerStandInst,
      coolerBeigeInst,
      coolerBlueInst,
      coolerLidInst,
      coolerTrimInst,
      coolerFaucetInst,
      coolerCupTubeInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 3. ISLAMIC PLAZA LIGHT POLES & INTEGRATED ADHAN SPEAKERS ---
  const lightPoleSpots: Array<[number, number]> = [];
  const rawPoleCandidates: Array<[number, number]> = [
    // North King Fahd Grand Avenue flanks (outside the 22.8m portal opening, along flanking curbs)
    [-14.8, -74],
    [14.8, -74],
    // West Bab al-Salam & Bab al-Rahmah axial avenues
    ...[-152, -134, -116, -98, -78].flatMap((x): Array<[number, number]> => [
      [x, 40.4],
      [x, 53.6],
    ]),
    ...[-152, -134, -116, -98].flatMap((x): Array<[number, number]> => [
      [x, 7.0],
      [x, 20.0],
    ]),
    // East Bab al-Baqi', Bab Jibril & Bab al-Nisa' axial avenues
    ...[78, 98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 44.8],
      [x, 58.0],
    ]),
    ...[78, 98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 25.6],
      [x, 38.4],
    ]),
    ...[98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 7.0],
      [x, 20.0],
    ]),
    // Outer West & East promenade ring poles (flanking perimeter gates cleanly on sides)
    ...[-124, -86, -68, -26, -10, 68, 118].flatMap((z): Array<[number, number]> => [
      [-162.4, z],
      [162.4, z],
    ]),
    // Inner Mosque Apron Flanking Poles (off cart lanes, positioned strictly on the sides BETWEEN doorways)
    [-68.5, -59.5],
    [-48.5, -59.5],
    [48.5, -59.5],
    [68.5, -59.5],
    [-90.2, -43.0],
    [-90.2, -26.0],
    [-90.2, -10.0],
    [90.2, -43.0],
    [90.2, -26.0],
    [90.2, -10.0],
    [90.2, 5.75],
    [-58, 66.2],
    [-22, 66.2],
    [22, 66.2],
    [58, 66.2],
  ];

  for (const [px, pz] of rawPoleCandidates) {
    if (!isInsidePlazaBounds(px, pz, 2.5)) continue;
    if (isInsideNabawiFootprint(px, pz, 3.6)) continue;
    if (!isClearOfUmbrellas(px, pz, 7.6)) continue;
    if (!isClearOfPerimeterGates(px, pz, 6.8)) continue;
    if (!isClearOfMosqueGates(px, pz, 7.6)) continue;
    if (!isClearOfGateCorridors(px, pz)) continue;
    if (!isClearOfPlacedProps(px, pz, 2.5)) continue;
    lightPoleSpots.push([px, pz]);
    placedPlazaProps.push({ x: px, z: pz, r: 1.0 });
  }

  if (lightPoleSpots.length > 0) {
    const buildPoleBodyGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const plinth = new THREE.CylinderGeometry(0.32, 0.38, 0.56, 8);
      plinth.translate(0, 0.28, 0);
      parts.push(plinth);

      const lowerShaft = new THREE.CylinderGeometry(0.16, 0.24, 2.1, 10);
      lowerShaft.translate(0, 1.61, 0);
      parts.push(lowerShaft);

      const upperShaft = new THREE.CylinderGeometry(0.095, 0.14, 3.3, 10);
      upperShaft.translate(0, 4.31, 0);
      parts.push(upperShaft);

      // Quad lantern cross-arms + Islamic domed cap
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const arm = new THREE.BoxGeometry(0.12, 0.09, 0.72);
        arm.translate(0, 0, 0.36);
        arm.rotateY(ang);
        arm.translate(0, 5.88, 0);
        parts.push(arm);

        const cap = new THREE.ConeGeometry(0.24, 0.22, 6);
        cap.translate(0, 6.54, 0.66);
        cap.rotateY(ang);
        parts.push(cap);
      }
      return mergeStaticGeos(parts);
    };

    const buildPoleGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const ry of [0.58, 2.66, 5.15, 5.95]) {
        const collar = new THREE.CylinderGeometry(0.20, 0.22, 0.12, 10);
        collar.translate(0, ry, 0);
        parts.push(collar);
      }
      const centerCrown = new THREE.ConeGeometry(0.16, 0.45, 8);
      centerCrown.translate(0, 6.32, 0);
      parts.push(centerCrown);
      return mergeStaticGeos(parts);
    };

    const buildPoleSpeakerGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // 4 directional outdoor Adhan horn/column speakers angled gently downward toward plaza
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const horn = new THREE.CylinderGeometry(0.14, 0.06, 0.34, 8);
        horn.rotateX(Math.PI / 2 + 0.24);
        horn.translate(0, 0, 0.28);
        horn.rotateY(ang);
        horn.translate(0, 5.15, 0);
        parts.push(horn);
      }
      return mergeStaticGeos(parts);
    };

    const buildPoleLampGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const glass = new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6);
        glass.translate(0, 6.26, 0.66);
        glass.rotateY(ang);
        parts.push(glass);
      }
      return mergeStaticGeos(parts);
    };

    const poleBodyInst = new THREE.InstancedMesh(track(buildPoleBodyGeo()), plazaIronPoleMat, lightPoleSpots.length);
    const poleGoldInst = new THREE.InstancedMesh(track(buildPoleGoldGeo()), goldMat, lightPoleSpots.length);
    const poleSpeakerInst = new THREE.InstancedMesh(track(buildPoleSpeakerGeo()), acBezelMat, lightPoleSpots.length);
    const poleLampInst = new THREE.InstancedMesh(track(buildPoleLampGeo()), lampGlowMat, lightPoleSpots.length);

    lightPoleSpots.forEach(([px, pz], idx) => {
      _dummy.position.set(px, plazaTopY, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      poleBodyInst.setMatrixAt(idx, _dummy.matrix);
      poleGoldInst.setMatrixAt(idx, _dummy.matrix);
      poleSpeakerInst.setMatrixAt(idx, _dummy.matrix);
      poleLampInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: px, z: pz, r: 0.55 });
    });

    [poleBodyInst, poleGoldInst, poleSpeakerInst, poleLampInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 4. EASTERN PLAZA PYRAMIDAL / DOMED TENSILE CANOPIES (مظلات الساحة الشرقية الهرمية) ---
  const eastPeakCandidates: Array<[number, number]> = [
    // Eastern outer promenade flanking walkways (clear of gates & giant 250 umbrellas)
    [164.6, -126],
    [164.6, -63],
    [164.6, +14],
    [164.6, +65],
    [164.6, +121],
    // Eastern inner courtyard flank bays (between Bab al-Baqi' / Bab Jibril / Bab Ali corridors)
    [74.5, 41.7],
    [93.2, -39],
    [93.2, -10],
    [93.2, 22],
    // North-East & South-East outer corner terrace canopies
    [152, -138],
    [152, +124],
  ];
  const eastPeakCanopies = eastPeakCandidates.filter(
    ([cx, cz]) =>
      isInsidePlazaBounds(cx, cz, 3.0) &&
      !isInsideNabawiFootprint(cx, cz, 5.2) &&
      isClearOfUmbrellas(cx, cz, 8.2) &&
      isClearOfPerimeterGates(cx, cz, 8.2) &&
      isClearOfMosqueGates(cx, cz, 7.6) &&
      isClearOfPlacedProps(cx, cz, 4.2)
  );

  if (eastPeakCanopies.length > 0) {
    const buildEastCanopyMembraneGeo = (span = 5.2, eaveY = 3.55, peakY = 5.45): THREE.BufferGeometry => {
      const geo = new THREE.PlaneGeometry(span, span, 6, 6);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const half = span * 0.5;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.abs(vx) / half;
        const nz = Math.abs(vz) / half;
        const r = Math.min(1, Math.hypot(nx, nz) / Math.SQRT2);
        const scallop = 0.24 * (1 - Math.min(nx, nz) * Math.min(nx, nz));
        const dome = (peakY - eaveY - 0.24) * Math.pow(1 - r, 1.45);
        pos.setY(i, eaveY + scallop + dome);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const buildEastCanopyFrameGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sx of [-2.45, 2.45]) {
        for (const sz of [-2.45, 2.45]) {
          const post = new THREE.CylinderGeometry(0.11, 0.13, 3.55, 8);
          post.translate(sx, 1.775, sz);
          parts.push(post);
        }
      }
      // Edge tension beams connecting posts at eave level
      for (const sz of [-2.45, 2.45]) {
        const beamX = new THREE.CylinderGeometry(0.06, 0.06, 4.9, 6);
        beamX.rotateZ(Math.PI / 2);
        beamX.translate(0, 3.55, sz);
        parts.push(beamX);
      }
      for (const sx of [-2.45, 2.45]) {
        const beamZ = new THREE.CylinderGeometry(0.06, 0.06, 4.9, 6);
        beamZ.rotateX(Math.PI / 2);
        beamZ.translate(sx, 3.55, 0);
        parts.push(beamZ);
      }
      return mergeStaticGeos(parts);
    };

    const buildEastCanopyGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sx of [-2.45, 2.45]) {
        for (const sz of [-2.45, 2.45]) {
          const shoe = new THREE.CylinderGeometry(0.18, 0.22, 0.24, 8);
          shoe.translate(sx, 0.12, sz);
          parts.push(shoe);
        }
      }
      const spire = new THREE.CylinderGeometry(0.04, 0.12, 0.62, 8);
      spire.translate(0, 5.72, 0);
      parts.push(spire);
      return mergeStaticGeos(parts);
    };

    const eastPeakTopInst = new THREE.InstancedMesh(track(buildEastCanopyMembraneGeo()), ptfePeakTopMat, eastPeakCanopies.length);
    const eastPeakUnderInst = new THREE.InstancedMesh(track(buildEastCanopyMembraneGeo()), ptfePeakUnderMat, eastPeakCanopies.length);
    const eastPeakFrameInst = new THREE.InstancedMesh(track(buildEastCanopyFrameGeo()), whiteSteelMat, eastPeakCanopies.length);
    const eastPeakGoldInst = new THREE.InstancedMesh(track(buildEastCanopyGoldGeo()), goldMat, eastPeakCanopies.length);

    eastPeakCanopies.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, plazaTopY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      eastPeakTopInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakUnderInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakFrameInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakGoldInst.setMatrixAt(idx, _dummy.matrix);
      placedPlazaProps.push({ x: cx, z: cz, r: 3.4 });
    });

    [eastPeakTopInst, eastPeakUnderInst, eastPeakFrameInst, eastPeakGoldInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 5. MARBLE DATE-PALM & FLOWER PLANTERS + DEDICATED PEDESTRIAN & ELDERLY CART LANES ---
  const palmSpots: Array<[number, number]> = [];
  const rawPalmCandidates: Array<[number, number]> = [];
  // Outer East & West perimeter borders
  for (let pz = -134; pz <= 118; pz += 14) {
    rawPalmCandidates.push([-164.8, pz], [164.8, pz]);
  }
  // Outer North & South perimeter borders flanking gates
  for (let px = -152; px <= 152; px += 16) {
    rawPalmCandidates.push([px, -143.2], [px, 130.8]);
  }
  // Flanking gate apron planters inside major plaza entrances
  NABAWI_PLAZA_PERIMETER_GATES.filter((g) => g.width >= 10).forEach((g) => {
    const signZ = g.direction === 'north' ? 6.8 : g.direction === 'south' ? -6.8 : 0;
    const signX = g.direction === 'west' ? 6.8 : g.direction === 'east' ? -6.8 : 0;
    if (g.direction === 'north' || g.direction === 'south') {
      rawPalmCandidates.push([g.x - 8.2, g.z + signZ], [g.x + 8.2, g.z + signZ]);
    } else {
      rawPalmCandidates.push([g.x + signX, g.z - 8.2], [g.x + signX, g.z + 8.2]);
    }
  });

  for (const [px, pz] of rawPalmCandidates) {
    if (!isInsidePlazaBounds(px, pz, 2.2)) continue;
    if (isInsideNabawiFootprint(px, pz, 5.5)) continue;
    if (!isClearOfUmbrellas(px, pz, 7.6)) continue;
    if (!isClearOfPerimeterGates(px, pz, 7.2)) continue;
    if (!isClearOfMosqueGates(px, pz, 8.0)) continue;
    if (!isClearOfPlacedProps(px, pz, 3.0)) continue;
    palmSpots.push([px, pz]);
    placedPlazaProps.push({ x: px, z: pz, r: 1.8 });
  }

  if (palmSpots.length > 0) {
    const buildPalmPlanterMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const base = new THREE.CylinderGeometry(1.48, 1.56, 0.20, 8);
      base.rotateY(Math.PI / 8);
      base.translate(0, 0.10, 0);
      parts.push(base);

      const wall = new THREE.CylinderGeometry(1.36, 1.42, 0.44, 8);
      wall.rotateY(Math.PI / 8);
      wall.translate(0, 0.42, 0);
      parts.push(wall);

      const coping = new THREE.CylinderGeometry(1.46, 1.40, 0.10, 8);
      coping.rotateY(Math.PI / 8);
      coping.translate(0, 0.68, 0);
      parts.push(coping);
      return mergeStaticGeos(parts);
    };

    const buildPalmSoilFlowerParts = (): {
      soil: THREE.BufferGeometry;
      goldFlowers: THREE.BufferGeometry;
      crimsonFlowers: THREE.BufferGeometry;
    } => {
      const soil = new THREE.CylinderGeometry(1.26, 1.28, 0.14, 12);
      soil.translate(0, 0.66, 0);

      const gParts: THREE.BufferGeometry[] = [];
      const cParts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 10; k++) {
        const ang = (k * Math.PI * 2) / 10;
        const rad = 0.86 + (k % 2) * 0.16;
        const mound = new THREE.DodecahedronGeometry(0.24, 0);
        mound.scale(1.1, 0.65, 1.1);
        mound.translate(Math.cos(ang) * rad, 0.78, Math.sin(ang) * rad);
        if (k % 2 === 0) gParts.push(mound);
        else cParts.push(mound);
      }
      return {
        soil,
        goldFlowers: mergeStaticGeos(gParts),
        crimsonFlowers: mergeStaticGeos(cParts),
      };
    };

    const buildPalmTrunkGeo = (): THREE.BufferGeometry => {
      // Tapered segmented date-palm trunk rising 5.6m
      const pts = [
        new THREE.Vector2(0.32, 0.68),
        new THREE.Vector2(0.28, 1.40),
        new THREE.Vector2(0.25, 2.80),
        new THREE.Vector2(0.22, 4.30),
        new THREE.Vector2(0.20, 5.35),
        new THREE.Vector2(0.26, 5.68),
        new THREE.Vector2(0.05, 5.82),
      ];
      return new THREE.LatheGeometry(pts, 10);
    };

    const buildPalmFrondsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // 2 tiers of gracefully arching pinnate date-palm fronds (14 fronds total)
      const tiers = [
        { count: 8, pitch: 0.48, droop: 0.72, len: 2.55, w: 0.92, yOff: 5.68, phase: 0 },
        { count: 6, pitch: 0.88, droop: 0.46, len: 2.15, w: 0.80, yOff: 5.76, phase: Math.PI / 6 },
      ];
      for (const tier of tiers) {
        for (let k = 0; k < tier.count; k++) {
          const yaw = (k * Math.PI * 2) / tier.count + tier.phase;
          const frond = new THREE.PlaneGeometry(tier.w, tier.len, 2, 6);
          const pos = frond.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i) + tier.len * 0.5; // 0..len along frond length
            const t = vy / tier.len;
            const archY = Math.sin(t * Math.PI * 0.72) * tier.pitch * 1.45 - t * t * tier.droop;
            const zOut = t * tier.len;
            const foldDrop = Math.abs(vx) * 0.24;
            pos.setXYZ(i, vx, archY - foldDrop, zOut);
          }
          frond.computeVertexNormals();
          frond.rotateY(yaw);
          frond.translate(0, tier.yOff, 0);
          parts.push(frond);
        }
      }
      return mergeStaticGeos(parts);
    };

    const flowerParts = buildPalmSoilFlowerParts();
    const palmMarbleInst = new THREE.InstancedMesh(track(buildPalmPlanterMarbleGeo()), umbPlinthMat, palmSpots.length);
    const palmSoilInst = new THREE.InstancedMesh(track(flowerParts.soil), palmSoilMat, palmSpots.length);
    const palmGoldFlwInst = new THREE.InstancedMesh(track(flowerParts.goldFlowers), flowerGoldMat, palmSpots.length);
    const palmCrimFlwInst = new THREE.InstancedMesh(track(flowerParts.crimsonFlowers), flowerCrimsonMat, palmSpots.length);
    const palmTrunkInst = new THREE.InstancedMesh(track(buildPalmTrunkGeo()), palmTrunkMat, palmSpots.length);
    const palmFrondInst = new THREE.InstancedMesh(track(buildPalmFrondsGeo()), palmFrondMat, palmSpots.length);

    const tmpPalmColor = new THREE.Color();
    palmSpots.forEach(([px, pz], idx) => {
      const scaleH = 0.90 + ((idx * 17) % 7) * 0.032;
      _dummy.position.set(px, plazaTopY, pz);
      _dummy.rotation.set(0, (idx * 0.95) % (Math.PI * 2), 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      palmMarbleInst.setMatrixAt(idx, _dummy.matrix);
      palmSoilInst.setMatrixAt(idx, _dummy.matrix);
      palmGoldFlwInst.setMatrixAt(idx, _dummy.matrix);
      palmCrimFlwInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.scale.set(1, scaleH, 1);
      _dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, _dummy.matrix);
      palmFrondInst.setMatrixAt(idx, _dummy.matrix);

      tmpPalmColor.setHSL(0.27 + (idx % 3) * 0.015, 0.56, 0.92 + (idx % 2) * 0.08);
      palmFrondInst.setColorAt(idx, tmpPalmColor);

      circleCols.push({ x: px, z: pz, r: 1.65 });
    });

    if (palmFrondInst.instanceColor) palmFrondInst.instanceColor.needsUpdate = true;
    [
      palmMarbleInst,
      palmSoilInst,
      palmGoldFlwInst,
      palmCrimFlwInst,
      palmTrunkInst,
      palmFrondInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(palmMarbleInst);
  }

  // Dedicated Pedestrian Walkways & Elderly Electric Cart / Wheelchair Corridors
  const cartLaneGeos: THREE.BufferGeometry[] = [];
  const walkwayGeos: THREE.BufferGeometry[] = [];
  const addLaneStrip = (
    bucket: THREE.BufferGeometry[],
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    width: number,
    y: number
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const g = new THREE.PlaneGeometry(width, len);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, uv.getY(i) * (len / 12));
    }
    uv.needsUpdate = true;
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((x0 + x1) * 0.5, y, (z0 + z1) * 0.5);
    bucket.push(g);
  };

  // Continuous Elderly Cart & Wheelchair Ring Boulevard hugging mosque perimeter apron (disjoint segments, +0.05m above plaza tiles & +0.025m above walkways)
  const cartLaneY = plazaTopY + 0.05;
  const walkwayY = plazaTopY + 0.025;
  addLaneStrip(cartLaneGeos, -93.5, -60.8, -93.5, 34.0, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 93.5, -60.8, 93.5, 34.0, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -95.2, -62.5, -35.0, -62.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 35.0, -62.5, 95.2, -62.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -35.0, -72.5, 35.0, -72.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -75.2, 69.5, 75.2, 69.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -73.5, 34.0, -73.5, 67.8, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 73.5, 34.0, 73.5, 67.8, 3.4, cartLaneY);
  // Radial Cart Lanes connecting to main accessible exterior plaza gates (stopped cleanly at ring edge)
  addLaneStrip(cartLaneGeos, -7.2, -145.5, -7.2, -74.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 7.2, -145.5, 7.2, -74.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, -167.5, 43.0, -75.2, 43.0, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 75.2, 55.2, 167.5, 55.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 95.2, 10.2, 167.5, 10.2, 3.0, cartLaneY);

  // Dedicated Travertine-Marble Pedestrian Walkways aligning major mosque & perimeter gates (+0.025m above tiles)
  addLaneStrip(walkwayGeos, 0, -145.5, 0, -67.5, 8.8, walkwayY);
  addLaneStrip(walkwayGeos, -167.5, 48.2, -67.5, 48.2, 6.2, walkwayY);
  addLaneStrip(walkwayGeos, -167.5, 13.5, -87.5, 13.5, 6.2, walkwayY);
  addLaneStrip(walkwayGeos, 67.5, 50.8, 167.5, 50.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 67.5, 31.8, 167.5, 31.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 87.5, 14.8, 167.5, 14.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 0, 63.5, 0, 133.5, 6.2, walkwayY);

  if (cartLaneGeos.length > 0) {
    root.add(new THREE.Mesh(track(mergeStaticGeos(cartLaneGeos)), plazaCartLaneMat));
  }
  if (walkwayGeos.length > 0) {
    root.add(new THREE.Mesh(track(mergeStaticGeos(walkwayGeos)), plazaWalkwayMat));
  }

  // Parked Electric Elderly Golf Carts staged cleanly along designated cart corridor bays
  const cartParkSpots: Array<{ x: number; z: number; rotY: number }> = [
    { x: -7.2, z: -84, rotY: 0 },
    { x: -7.2, z: -90, rotY: 0 },
    { x: 7.2, z: -84, rotY: Math.PI },
    { x: -84, z: 43.0, rotY: Math.PI / 2 },
    { x: -90, z: 43.0, rotY: Math.PI / 2 },
    { x: 84, z: 55.2, rotY: -Math.PI / 2 },
    { x: 90, z: 55.2, rotY: -Math.PI / 2 },
    { x: 104, z: 10.2, rotY: -Math.PI / 2 },
    { x: -34, z: 69.5, rotY: Math.PI / 2 },
    { x: 34, z: 69.5, rotY: -Math.PI / 2 },
  ];
  const buildCartBodyGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const chassis = new THREE.BoxGeometry(1.36, 0.42, 3.05);
    chassis.translate(0, 0.42, 0);
    parts.push(chassis);

    const hood = new THREE.BoxGeometry(1.28, 0.34, 0.78);
    hood.translate(0, 0.76, 1.05);
    parts.push(hood);

    const seats = new THREE.BoxGeometry(1.22, 0.38, 1.85);
    seats.translate(0, 0.76, -0.35);
    parts.push(seats);

    const roof = new THREE.BoxGeometry(1.34, 0.09, 2.75);
    roof.translate(0, 1.86, -0.10);
    parts.push(roof);
    return mergeStaticGeos(parts);
  };
  const buildCartTrimGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-1.25, 0.05, 1.08]) {
        const strut = new THREE.CylinderGeometry(0.028, 0.028, 1.18, 6);
        strut.translate(px, 1.26, pz);
        parts.push(strut);
      }
    }
    const roofTrim = new THREE.BoxGeometry(1.38, 0.04, 2.79);
    roofTrim.translate(0, 1.86, -0.10);
    parts.push(roofTrim);
    return mergeStaticGeos(parts);
  };
  const buildCartWheelGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.66, 0.66]) {
      for (const wz of [-0.98, 1.02]) {
        const wheel = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10);
        wheel.rotateZ(Math.PI / 2);
        wheel.translate(wx, 0.24, wz);
        parts.push(wheel);
      }
    }
    return mergeStaticGeos(parts);
  };

  const cartBodyInst = new THREE.InstancedMesh(track(buildCartBodyGeo()), whiteSteelMat, cartParkSpots.length);
  const cartTrimInst = new THREE.InstancedMesh(track(buildCartTrimGeo()), goldMat, cartParkSpots.length);
  const cartWheelInst = new THREE.InstancedMesh(track(buildCartWheelGeo()), plazaIronPoleMat, cartParkSpots.length);

  cartParkSpots.forEach((c, idx) => {
    _dummy.position.set(c.x, plazaTopY + 0.046, c.z);
    _dummy.rotation.set(0, c.rotY, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    cartBodyInst.setMatrixAt(idx, _dummy.matrix);
    cartTrimInst.setMatrixAt(idx, _dummy.matrix);
    cartWheelInst.setMatrixAt(idx, _dummy.matrix);
    circleCols.push({ x: c.x, z: c.z, r: 1.55 });
  });
  [cartBodyInst, cartTrimInst, cartWheelInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  // =========================================================================
  // STAGE 2B: BAQI' AL-GHARQAD (بقيع الغرقد) SOUTHEASTERN HISTORIC CEMETERY
  // Positioned directly opposite Bab al-Baqi (#41) & Green Dome behind East Piazza
  // =========================================================================
  const baqiMinX = 188.0;
  const baqiMaxX = 324.0;
  const baqiMinZ = -10.0;
  const baqiMaxZ = 128.0;
  const baqiW = baqiMaxX - baqiMinX; // 136m
  const baqiD = baqiMaxZ - baqiMinZ; // 138m
  const baqiCenterX = (baqiMinX + baqiMaxX) * 0.5;
  const baqiCenterZ = (baqiMinZ + baqiMaxZ) * 0.5;
  const baqiGateZ = 52.0; // Strictly aligned with Plaza Gate #365 (52.0) & Bab al-Baqi' (#41, 51.4)
  const baqiGateHalfW = 5.0; // 10.0m clear open entrance portal
  const baqiWallH = 4.5;

  const baqiGroup = new THREE.Group();
  baqiGroup.name = 'baqiAlGharqad';
  root.add(baqiGroup);

  const baqiWallStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeee6d7,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  const baqiWallPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9ccb6,
      roughness: 0.52,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiWallGrilleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiArchedGrilleTexture(maxAniso)),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.46,
    })
  );
  const baqiCanopyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const baqiSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiGateSignTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.16,
      emissive: 0x0b3a22,
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiAvenueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiAvenuePavingTexture(4, 26, maxAniso)),
      roughness: 0.56,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiSandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiSandTexture(22, 22, maxAniso)),
      roughness: 0.94,
      metalness: 0.01,
    })
  );
  const baqiWalkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiStoneWalkwayTexture(1, 10, maxAniso)),
      roughness: 0.58,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const baqiGraveMoundMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.01,
    })
  );
  const baqiGravePebbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c7061,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const baqiShrubMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4f6b3a,
      roughness: 0.82,
      metalness: 0.02,
    })
  );

  // 1. Wide Exterior White/Grey Paved Boulevard separating East Plaza (x=170.0) and Baqi' West Wall (x=188.0)
  const avenueMinX = D.plazaHalfW - 0.05; // 169.95 (tucks 5cm beneath plazaMesh top 0.09 at y = -0.02)
  const avenueMaxX = baqiMinX - 0.02; // 187.98 (terminates strictly before Baqi' threshold & sand floor)
  const avenueMinZ = -18.0;
  const avenueMaxZ = D.fenceSouthZ + 1.5; // 136.7
  const avenueW = avenueMaxX - avenueMinX;
  const avenueD = avenueMaxZ - avenueMinZ;
  const baqiAvenueMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(avenueW, 0.12, avenueD)),
    baqiAvenueMat
  );
  baqiAvenueMesh.position.set((avenueMinX + avenueMaxX) * 0.5, -0.08, (avenueMinZ + avenueMaxZ) * 0.5); // top y = -0.02
  baqiGroup.add(baqiAvenueMesh);
  occluderMeshes.push(baqiAvenueMesh);

  // Axial travertine-bordered approach walkway linking Plaza Gate #365 granite apron (173.02) strictly up to Baqi' Gate threshold (187.98)
  const axialStartX = 173.02;
  const axialEndX = baqiMinX - 0.02;
  const axialApronGeo = track(new THREE.BoxGeometry(axialEndX - axialStartX, 0.08, 10.6));
  const axialApronMesh = new THREE.Mesh(axialApronGeo, baqiWalkMat);
  axialApronMesh.position.set((axialStartX + axialEndX) * 0.5, -0.035, baqiGateZ); // top y = +0.005 (zero overlap inside Baqi')
  baqiGroup.add(axialApronMesh);

  // 2. Perimeter Wall (~4.5m high, light beige-off-white marble/stone, instanced arched bays with dark-green metal grilles & brass frames)
  const bayW = 5.0;
  const bayWallDepth = 0.58;
  const archHalfW = 1.52;
  const archSpringY = 2.74;
  const archApexY = 3.72;
  const sillY = 1.36;

  // Modular Wall Stone Bay Geometry (centered at origin along X: -2.5..+2.5, bottom at y=0, top at y=4.5)
  const buildBaqiBayStoneParts = (): { stoneGeo: THREE.BufferGeometry; plinthGeo: THREE.BufferGeometry } => {
    const stoneParts: THREE.BufferGeometry[] = [];
    const plinthParts: THREE.BufferGeometry[] = [];

    // Lower solid dado & plinth
    const plinth = new THREE.BoxGeometry(bayW + 0.04, 0.34, bayWallDepth + 0.14);
    plinth.translate(0, 0.17, 0);
    plinthParts.push(plinth);

    const dado = new THREE.BoxGeometry(bayW, sillY - 0.34, bayWallDepth);
    dado.translate(0, 0.34 + (sillY - 0.34) * 0.5, 0);
    stoneParts.push(dado);

    const sillLip = new THREE.BoxGeometry(bayW + 0.04, 0.10, bayWallDepth + 0.10);
    sillLip.translate(0, sillY - 0.05, 0);
    plinthParts.push(sillLip);

    // Side structural pilasters (x = +-2.02..2.50)
    for (const sx of [-1, 1]) {
      const pier = new THREE.BoxGeometry(0.98, baqiWallH - 0.22 - sillY, bayWallDepth + 0.06);
      pier.translate(sx * (bayW * 0.5 - 0.49), sillY + (baqiWallH - 0.22 - sillY) * 0.5, 0);
      stoneParts.push(pier);
    }

    // Upper Arched Spandrel Wall with true Arched Opening Cutout
    const hw = bayW * 0.5;
    const spShape = new THREE.Shape();
    spShape.moveTo(-hw, sillY);
    spShape.lineTo(-archHalfW, sillY);
    spShape.lineTo(-archHalfW, archSpringY);
    spShape.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    spShape.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, archHalfW, archSpringY);
    spShape.lineTo(archHalfW, sillY);
    spShape.lineTo(hw, sillY);
    spShape.lineTo(hw, baqiWallH - 0.22);
    spShape.lineTo(-hw, baqiWallH - 0.22);
    spShape.closePath();

    const spGeo = new THREE.ExtrudeGeometry(spShape, {
      depth: bayWallDepth - 0.08,
      bevelEnabled: false,
      curveSegments: 10,
    });
    spGeo.translate(0, 0, -(bayWallDepth - 0.08) * 0.5);
    stoneParts.push(spGeo);

    // Molded coping cornice along wall crown (y = 4.28..4.52)
    const cornice = new THREE.BoxGeometry(bayW + 0.06, 0.24, bayWallDepth + 0.18);
    cornice.translate(0, baqiWallH - 0.10, 0);
    plinthParts.push(cornice);

    return {
      stoneGeo: mergeStaticGeos(stoneParts),
      plinthGeo: mergeStaticGeos(plinthParts),
    };
  };

  // Arched Grille Window Shape Geometry (fits inside bay arch cutout with UV 0..1)
  const buildBaqiGrilleGeo = (): THREE.BufferGeometry => {
    const sh = new THREE.Shape();
    sh.moveTo(-archHalfW, sillY);
    sh.lineTo(archHalfW, sillY);
    sh.lineTo(archHalfW, archSpringY);
    sh.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    sh.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, -archHalfW, archSpringY);
    sh.closePath();

    const geo = new THREE.ShapeGeometry(sh, 10);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const totalH = archApexY - sillY;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + archHalfW) / (archHalfW * 2), (pos.getY(i) - sillY) / totalH);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Simple Gilded Brass Arch Molding & Sill Trim Geometry per bay
  const buildBaqiBrassFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const rimW = 0.08;
    const sh = new THREE.Shape();
    sh.moveTo(-archHalfW - rimW, archSpringY);
    sh.quadraticCurveTo(-(archHalfW + rimW) * 0.84, archSpringY + (archApexY - archSpringY + rimW) * 0.68, 0, archApexY + rimW);
    sh.quadraticCurveTo((archHalfW + rimW) * 0.84, archSpringY + (archApexY - archSpringY + rimW) * 0.68, archHalfW + rimW, archSpringY);
    sh.lineTo(archHalfW, archSpringY);
    sh.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    sh.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, -archHalfW, archSpringY);
    sh.closePath();

    const archRim = new THREE.ExtrudeGeometry(sh, {
      depth: bayWallDepth + 0.04,
      bevelEnabled: false,
      curveSegments: 10,
    });
    archRim.translate(0, 0, -(bayWallDepth + 0.04) * 0.5);
    parts.push(archRim);

    const sillBrass = new THREE.BoxGeometry(archHalfW * 2 + 0.12, 0.06, bayWallDepth + 0.06);
    sillBrass.translate(0, sillY + 0.03, 0);
    parts.push(sillBrass);

    return mergeStaticGeos(parts);
  };

  const baqiBayTransforms: Array<{ x: number; z: number; rotY: number; scaleX: number }> = [];
  const pushBaqiWallRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    rotY: number
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const count = Math.max(1, Math.round(len / bayW));
    const step = len / count;
    const scaleX = step / bayW;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      baqiBayTransforms.push({
        x: THREE.MathUtils.lerp(x1, x2, t),
        z: THREE.MathUtils.lerp(z1, z2, t),
        rotY,
        scaleX,
      });
    }
  };

  // Corner piers sit at the 4 corners (+-0.8m inset for neat wall-bay joints)
  const cornerInset = 0.8;
  // North wall (z = baqiMinZ)
  pushBaqiWallRun(baqiMinX + cornerInset, baqiMinZ, baqiMaxX - cornerInset, baqiMinZ, 0);
  // South wall (z = baqiMaxZ)
  pushBaqiWallRun(baqiMinX + cornerInset, baqiMaxZ, baqiMaxX - cornerInset, baqiMaxZ, Math.PI);
  // East wall (x = baqiMaxX)
  pushBaqiWallRun(baqiMaxX, baqiMinZ + cornerInset, baqiMaxX, baqiMaxZ - cornerInset, Math.PI / 2);
  // West wall North & South segments stop 0.05m clear of gate pylon bases (±6.79m) to eliminate coplanar overlap
  pushBaqiWallRun(baqiMinX, baqiMinZ + cornerInset, baqiMinX, baqiGateZ - 6.84, -Math.PI / 2);
  pushBaqiWallRun(baqiMinX, baqiGateZ + 6.84, baqiMinX, baqiMaxZ - cornerInset, -Math.PI / 2);

  const bayGeoParts = buildBaqiBayStoneParts();
  const baqiBayStoneInst = new THREE.InstancedMesh(track(bayGeoParts.stoneGeo), baqiWallStoneMat, baqiBayTransforms.length);
  const baqiBayPlinthInst = new THREE.InstancedMesh(track(bayGeoParts.plinthGeo), baqiWallPlinthMat, baqiBayTransforms.length);
  const baqiBayGrilleInst = new THREE.InstancedMesh(track(buildBaqiGrilleGeo()), baqiWallGrilleMat, baqiBayTransforms.length);
  const baqiBayBrassInst = new THREE.InstancedMesh(track(buildBaqiBrassFrameGeo()), goldMat, baqiBayTransforms.length);

  baqiBayTransforms.forEach((b, idx) => {
    _dummy.position.set(b.x, 0, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(b.scaleX, 1, 1);
    _dummy.updateMatrix();
    baqiBayStoneInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayPlinthInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayGrilleInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayBrassInst.setMatrixAt(idx, _dummy.matrix);
  });
  [baqiBayStoneInst, baqiBayPlinthInst, baqiBayGrilleInst, baqiBayBrassInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    baqiGroup.add(im);
  });
  occluderMeshes.push(baqiBayStoneInst);

  // 4 Corner Anchor Piers + Collision AABBs for Baqi' Perimeter Walls
  const baqiCorners: Array<[number, number]> = [
    [baqiMinX, baqiMinZ],
    [baqiMaxX, baqiMinZ],
    [baqiMaxX, baqiMaxZ],
    [baqiMinX, baqiMaxZ],
  ];
  const baqiCornerStoneParts: THREE.BufferGeometry[] = [];
  const baqiCornerPlinthParts: THREE.BufferGeometry[] = [];
  for (const [cx, cz] of baqiCorners) {
    const pBase = new THREE.BoxGeometry(1.76, 0.42, 1.76);
    pBase.translate(cx, 0.21, cz);
    baqiCornerPlinthParts.push(pBase);

    const pBody = new THREE.BoxGeometry(1.56, baqiWallH + 0.16, 1.56);
    pBody.translate(cx, (baqiWallH + 0.16) * 0.5, cz);
    baqiCornerStoneParts.push(pBody);

    const pCap = new THREE.BoxGeometry(1.76, 0.24, 1.76);
    pCap.translate(cx, baqiWallH + 0.28, cz);
    baqiCornerPlinthParts.push(pCap);
  }
  const baqiCornersMesh = new THREE.Mesh(track(mergeStaticGeos(baqiCornerStoneParts)), baqiWallStoneMat);
  baqiGroup.add(
    baqiCornersMesh,
    new THREE.Mesh(track(mergeStaticGeos(baqiCornerPlinthParts)), baqiWallPlinthMat)
  );
  occluderMeshes.push(baqiCornersMesh);

  // Solid Wall Collision AABBs (Main West Entrance Gate z: 47.0..57.0 remains completely open!)
  wallAabbs.push(
    { minX: baqiMinX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiMinZ + 0.6 }, // North wall
    { minX: baqiMinX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMaxZ - 0.6, maxZ: baqiMaxZ + 0.6 }, // South wall
    { minX: baqiMaxX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiMaxZ + 0.6 }, // East wall
    { minX: baqiMinX - 0.6, maxX: baqiMinX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiGateZ - baqiGateHalfW }, // West North
    { minX: baqiMinX - 0.6, maxX: baqiMinX + 0.6, minZ: baqiGateZ + baqiGateHalfW, maxZ: baqiMaxZ + 0.6 } // West South
  );

  // 3. Baqi' Main West Entrance Gate ("بقيع الغرقد") at [188.0, 0, 52.0] facing West toward Bab al-Baqi'
  const baqiGateGroup = new THREE.Group();
  baqiGateGroup.position.set(baqiMinX, 0, baqiGateZ);
  baqiGroup.add(baqiGateGroup);

  const gatePylonH = 5.4;
  const gatePylonW = 1.65;
  const gatePylonD = 1.75;
  for (const sideZ of [-1, 1]) {
    const pz = sideZ * (baqiGateHalfW + gatePylonW * 0.5);
    const pylonBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.28, 0.45, gatePylonW + 0.28)),
      baqiWallPlinthMat
    );
    pylonBase.position.set(0, 0.225, pz);

    const pylonShaft = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD, gatePylonH - 0.45, gatePylonW)),
      baqiWallStoneMat
    );
    pylonShaft.position.set(0, 0.45 + (gatePylonH - 0.45) * 0.5, pz);
    occluderMeshes.push(pylonShaft);

    // Recessed shadow-gap stone reveal bridging the 5cm architectural separation between wall end and gate pylon
    const shadowJoint = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 4.30, 0.14)),
      baqiWallStoneMat
    );
    shadowJoint.position.set(0, 2.15, sideZ * 6.815);

    const pylonCap = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.26, 0.26, gatePylonW + 0.26)),
      baqiWallPlinthMat
    );
    pylonCap.position.set(0, gatePylonH + 0.13, pz);

    const brassBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.08, 0.08, gatePylonW + 0.08)),
      goldMat
    );
    brassBand.position.set(0, gatePylonH - 0.36, pz);

    baqiGateGroup.add(pylonBase, pylonShaft, shadowJoint, pylonCap, brassBand);

    // Gate pylon collision AABBs (keeping center 10m open for walking in!)
    wallAabbs.push({
      minX: baqiMinX - gatePylonD * 0.5 - 0.15,
      maxX: baqiMinX + gatePylonD * 0.5 + 0.15,
      minZ: baqiGateZ + pz - gatePylonW * 0.5 - 0.1,
      maxZ: baqiGateZ + pz + gatePylonW * 0.5 + 0.1,
    });
  }

  // Overhead Marble Portal Header Beam & Green Signboard ("بقيع الغرقد") with strict 0.03-0.05m layered geometric separation
  const portalBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.40, 1.12, baqiGateHalfW * 2 - 0.04)),
    baqiWallStoneMat
  );
  portalBeam.position.set(0, 4.52, 0);
  occluderMeshes.push(portalBeam);
  baqiGateGroup.add(portalBeam);

  const portalGoldTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.48, 0.08, baqiGateHalfW * 2 - 0.02)),
    goldMat
  );
  portalGoldTrim.position.set(0, 3.92, 0);
  baqiGateGroup.add(portalGoldTrim);

  // Exterior (-X facing Bab al-Baqi') & Interior (+X) Green Signboards reading "بقيع الغرقد" (+0.04m proud of bezel, +0.12m proud of beam)
  const baqiSignBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.56, 1.04, 6.2)),
    goldMat
  );
  baqiSignBezel.position.set(0, 4.52, 0);
  baqiGateGroup.add(baqiSignBezel);

  const baqiExtSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.96, 0.96)),
    baqiSignMat
  );
  baqiExtSign.position.set(-0.82, 4.52, 0);
  baqiExtSign.rotation.y = -Math.PI / 2;

  const baqiIntSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.96, 0.96)),
    baqiSignMat
  );
  baqiIntSign.position.set(0.82, 4.52, 0);
  baqiIntSign.rotation.y = Math.PI / 2;
  baqiGateGroup.add(baqiExtSign, baqiIntSign);

  // Light Crisp White Architectural Entrance Canopy over Baqi' Gate
  const buildBaqiCanopyGeo = (): THREE.BufferGeometry => {
    const cW = 4.6; // X depth across portal
    const cD = 12.2; // Z width covering gate & pylons
    const geo = new THREE.PlaneGeometry(cW, cD, 10, 12);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const nx = Math.abs(vx) / (cW * 0.5);
      const nz = Math.abs(vz) / (cD * 0.5);
      const blend = Math.max(nx, nz) * 0.65 + Math.min(1, Math.hypot(nx, nz) / Math.SQRT2) * 0.35;
      const yOff = 5.22 + 0.72 * Math.pow(Math.max(0, 1 - blend), 0.82);
      pos.setY(i, yOff);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const baqiCanopy = new THREE.Mesh(track(buildBaqiCanopyGeo()), baqiCanopyMat);
  baqiGateGroup.add(baqiCanopy);

  // Slender white canopy support struts + subtle finial spire
  const canopyStrutParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-5.2, 5.2]) {
      const strut = new THREE.CylinderGeometry(0.055, 0.065, 0.52, 8);
      strut.rotateZ(sx > 0 ? -0.45 : 0.45);
      strut.translate(sx * 0.72, 5.05, sz);
      canopyStrutParts.push(strut);
    }
  }
  baqiGateGroup.add(new THREE.Mesh(track(mergeStaticGeos(canopyStrutParts)), whiteSteelMat));

  const canopyFinial = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), goldMat);
  canopyFinial.position.set(0, 6.06, 0);
  baqiGateGroup.add(canopyFinial);

  // 4. Baqi' Interior Ground, Geometric Light-Stone Walkways & Plot Grid
  const baqiSandGround = new THREE.Mesh(
    track(new THREE.BoxGeometry(baqiW - 0.5, 0.04, baqiD - 0.5)),
    baqiSandMat
  );
  baqiSandGround.position.set(baqiCenterX, -0.02, baqiCenterZ); // top at y = 0.00
  baqiGroup.add(baqiSandGround);
  occluderMeshes.push(baqiSandGround);

  const baqiWalkGeos: THREE.BufferGeometry[] = [];
  const baqiCurbGeos: THREE.BufferGeometry[] = [];
  const BAQI_WALK_Y = 0.03; // Explicitly +0.03m above baqiSandGround top (0.00)
  const addBaqiWalkway = (x0: number, z0: number, x1: number, z1: number, width: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const g = new THREE.PlaneGeometry(width, len);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, uv.getY(i) * (len / 10));
    }
    uv.needsUpdate = true;
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((x0 + x1) * 0.5, BAQI_WALK_Y, (z0 + z1) * 0.5);
    baqiWalkGeos.push(g);
  };

  // N–S Walkways dividing into 4 neat East–West columns of plots (continuous north-to-south)
  const baqiNsCols = [
    { x: 191.2, w: 3.4 }, // [189.5..192.9]
    { x: 223.5, w: 3.2 }, // [221.9..225.1]
    { x: 255.0, w: 3.2 }, // [253.4..256.6]
    { x: 286.5, w: 3.2 }, // [284.9..288.1]
    { x: 316.6, w: 3.2 }, // [315.0..318.2]
  ];
  for (const col of baqiNsCols) {
    addBaqiWalkway(col.x, baqiMinZ + 2.1, col.x, baqiMaxZ - 2.1, col.w);
  }

  // Disjoint E–W Walkways strictly filling gaps between N–S columns (zero crossing coplanar overlap!)
  // & main gate boulevard terminates cleanly AT baqiMinX (188.0) threshold (zero overlap onto exterior plaza/avenue)
  addBaqiWalkway(baqiMinX, baqiGateZ, 189.5, baqiGateZ, 5.8);
  const ewGapRanges: Array<[number, number]> = [
    [192.9, 221.9],
    [225.1, 253.4],
    [256.6, 284.9],
    [288.1, 315.0],
  ];
  const ewRows: Array<{ z: number; w: number }> = [
    { z: -6.4, w: 3.0 },
    { z: 22.0, w: 3.2 },
    { z: baqiGateZ, w: 5.8 },
    { z: 88.0, w: 3.2 },
    { z: 124.4, w: 3.0 },
  ];
  for (const row of ewRows) {
    for (const [gx0, gx1] of ewGapRanges) {
      addBaqiWalkway(gx0, row.z, gx1, row.z, row.w);
    }
  }
  baqiGroup.add(new THREE.Mesh(track(mergeStaticGeos(baqiWalkGeos)), baqiWalkMat));

  // Regular Geometric Rectangular Cemetery Plots (16 plots = 4 E–W cols x 4 N–S rows)
  const plotXRanges: Array<[number, number]> = [
    [193.0, 221.8],
    [225.2, 253.3],
    [256.7, 284.8],
    [288.2, 314.9],
  ];
  const plotZRanges: Array<[number, number]> = [
    [-4.8, 20.3],
    [23.7, 49.0],
    [55.0, 86.3],
    [89.7, 122.8],
  ];

  // Low light-stone borders framing every rectangular plot cleanly (trimmed at corners to prevent overlap)
  for (const [px0, px1] of plotXRanges) {
    for (const [pz0, pz1] of plotZRanges) {
      const pw = px1 - px0 + 0.18;
      const pd = Math.max(0.2, pz1 - pz0 - 0.18);
      const pmx = (px0 + px1) * 0.5;
      const pmz = (pz0 + pz1) * 0.5;
      const curbN = new THREE.BoxGeometry(pw, 0.06, 0.18);
      curbN.translate(pmx, 0.03, pz0);
      const curbS = new THREE.BoxGeometry(pw, 0.06, 0.18);
      curbS.translate(pmx, 0.03, pz1);
      const curbW = new THREE.BoxGeometry(0.18, 0.06, pd);
      curbW.translate(px0, 0.03, pmz);
      const curbE = new THREE.BoxGeometry(0.18, 0.06, pd);
      curbE.translate(px1, 0.03, pmz);
      baqiCurbGeos.push(curbN, curbS, curbW, curbE);
    }
  }
  baqiGroup.add(new THREE.Mesh(track(mergeStaticGeos(baqiCurbGeos)), baqiWallPlinthMat));

  // 5. Instanced Low-Mounded Musannam Graves (Strictly 15-20 cm high, zero domes or tall monuments!)
  const buildGraveMoundGeo = (): THREE.BufferGeometry => {
    // Low trapezoidal / softly rounded earthen grave ridge: 1.76m E-W (X), 0.64m N-S (Z), 0.175m tall (15-20cm)
    const geo = new THREE.BoxGeometry(1.76, 0.175, 0.64, 4, 2, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i) + 0.0875; // shift base flush to y=0
      let z = pos.getZ(i);
      const t = Math.min(1, y / 0.175);
      // Taper inward gently toward soft camel-hump crest
      x *= 1 - t * 0.18;
      z *= 1 - t * 0.34;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const buildGraveMarkerPebblesGeo = (): THREE.BufferGeometry => {
    // Subtle uncarved low natural stone pebbles (~12cm) at head & foot, faithful to Madinah Sunnah
    const headStone = new THREE.DodecahedronGeometry(0.068, 0);
    headStone.scale(0.85, 1.05, 1.15);
    headStone.translate(-0.76, 0.075, 0);
    const footStone = new THREE.DodecahedronGeometry(0.056, 0);
    footStone.scale(0.85, 0.95, 1.05);
    footStone.translate(0.76, 0.065, 0);
    return mergeStaticGeos([headStone, footStone]);
  };

  const gravePositions: Array<{ x: number; z: number; yaw: number; scaleY: number; shadeIdx: number }> = [];
  const stepX = 2.65;
  const stepZ = 1.65;
  const plotPad = 1.45;
  let gCounter = 0;
  for (const [px0, px1] of plotXRanges) {
    for (const [pz0, pz1] of plotZRanges) {
      for (let gx = px0 + plotPad + 0.7; gx <= px1 - plotPad - 0.7; gx += stepX) {
        for (let gz = pz0 + plotPad; gz <= pz1 - plotPad; gz += stepZ) {
          const jitter = Math.sin(gCounter * 12.9898) * 0.02;
          const scaleY = 0.88 + ((gCounter * 7) % 11) * 0.026; // 0.154m..0.199m (15-20cm)
          gravePositions.push({
            x: gx,
            z: gz,
            yaw: jitter,
            scaleY,
            shadeIdx: gCounter % 4,
          });
          gCounter++;
        }
      }
    }
  }

  if (gravePositions.length > 0) {
    const graveMoundInst = new THREE.InstancedMesh(
      track(buildGraveMoundGeo()),
      baqiGraveMoundMat,
      gravePositions.length
    );
    const gravePebbleInst = new THREE.InstancedMesh(
      track(buildGraveMarkerPebblesGeo()),
      baqiGravePebbleMat,
      gravePositions.length
    );
    const graveTints = [
      new THREE.Color(0xd2bc97),
      new THREE.Color(0xcab28b),
      new THREE.Color(0xd8c4a0),
      new THREE.Color(0xc2aa82),
    ];

    gravePositions.forEach((gp, idx) => {
      _dummy.position.set(gp.x, 0, gp.z);
      _dummy.rotation.set(0, gp.yaw, 0);
      _dummy.scale.set(1, gp.scaleY, 1);
      _dummy.updateMatrix();
      graveMoundInst.setMatrixAt(idx, _dummy.matrix);
      gravePebbleInst.setMatrixAt(idx, _dummy.matrix);
      graveMoundInst.setColorAt(idx, graveTints[gp.shadeIdx]);
    });
    if (graveMoundInst.instanceColor) graveMoundInst.instanceColor.needsUpdate = true;
    [graveMoundInst, gravePebbleInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      baqiGroup.add(im);
    });
  }

  // 6. Widely Spaced Date Palms & Desert Shrubs STRICTLY along the far Eastern Boundary Wall ONLY
  const baqiEastPalmZs = [1.5, 17.5, 34.0, 62.5, 79.0, 96.5, 114.0];
  const buildBaqiPalmTrunkGeo = (): THREE.BufferGeometry => {
    const pts = [
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.27, 0.8),
      new THREE.Vector2(0.24, 2.2),
      new THREE.Vector2(0.21, 3.8),
      new THREE.Vector2(0.19, 5.1),
      new THREE.Vector2(0.24, 5.45),
      new THREE.Vector2(0.05, 5.62),
    ];
    return new THREE.LatheGeometry(pts, 10);
  };
  const buildBaqiPalmFrondsGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const tiers = [
      { count: 8, pitch: 0.48, droop: 0.74, len: 2.50, w: 0.90, yOff: 5.46, phase: 0 },
      { count: 6, pitch: 0.86, droop: 0.45, len: 2.10, w: 0.78, yOff: 5.54, phase: Math.PI / 6 },
    ];
    for (const tier of tiers) {
      for (let k = 0; k < tier.count; k++) {
        const yaw = (k * Math.PI * 2) / tier.count + tier.phase;
        const frond = new THREE.PlaneGeometry(tier.w, tier.len, 2, 6);
        const pos = frond.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i) + tier.len * 0.5;
          const t = vy / tier.len;
          const archY = Math.sin(t * Math.PI * 0.72) * tier.pitch * 1.45 - t * t * tier.droop;
          const zOut = t * tier.len;
          const foldDrop = Math.abs(vx) * 0.22;
          pos.setXYZ(i, vx, archY - foldDrop, zOut);
        }
        frond.computeVertexNormals();
        frond.rotateY(yaw);
        frond.translate(0, tier.yOff, 0);
        parts.push(frond);
      }
    }
    return mergeStaticGeos(parts);
  };

  const baqiPalmTrunkInst = new THREE.InstancedMesh(
    track(buildBaqiPalmTrunkGeo()),
    palmTrunkMat,
    baqiEastPalmZs.length
  );
  const baqiPalmFrondInst = new THREE.InstancedMesh(
    track(buildBaqiPalmFrondsGeo()),
    palmFrondMat,
    baqiEastPalmZs.length
  );
  const tmpBaqiPalmColor = new THREE.Color();
  baqiEastPalmZs.forEach((pz, idx) => {
    const scaleH = 0.88 + (idx % 3) * 0.08;
    _dummy.position.set(320.5, 0, pz);
    _dummy.rotation.set(0, (idx * 1.15) % (Math.PI * 2), 0);
    _dummy.scale.set(1, scaleH, 1);
    _dummy.updateMatrix();
    baqiPalmTrunkInst.setMatrixAt(idx, _dummy.matrix);
    baqiPalmFrondInst.setMatrixAt(idx, _dummy.matrix);
    tmpBaqiPalmColor.setHSL(0.26 + (idx % 2) * 0.015, 0.48, 0.90);
    baqiPalmFrondInst.setColorAt(idx, tmpBaqiPalmColor);
    circleCols.push({ x: 320.5, z: pz, r: 0.65 });
  });
  if (baqiPalmFrondInst.instanceColor) baqiPalmFrondInst.instanceColor.needsUpdate = true;
  [baqiPalmTrunkInst, baqiPalmFrondInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    baqiGroup.add(im);
  });

  // Few low desert shrubs scattered strictly along the same far-eastern boundary strip
  const buildDesertShrubGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const blobs: Array<[number, number, number, number]> = [
      [0, 0.46, 0, 0.62],
      [-0.42, 0.34, 0.24, 0.46],
      [0.44, 0.32, -0.22, 0.44],
      [0.12, 0.38, 0.40, 0.42],
    ];
    for (const [bx, by, bz, r] of blobs) {
      const b = new THREE.DodecahedronGeometry(r, 1);
      b.scale(1.1, 0.78, 1.1);
      b.translate(bx, by, bz);
      parts.push(b);
    }
    return mergeStaticGeos(parts);
  };
  const baqiShrubZs = [-4.2, 9.5, 25.8, 43.0, 58.2, 70.5, 87.5, 105.0, 121.5];
  const baqiShrubInst = new THREE.InstancedMesh(
    track(buildDesertShrubGeo()),
    baqiShrubMat,
    baqiShrubZs.length
  );
  baqiShrubZs.forEach((sz, idx) => {
    const s = 0.85 + (idx % 3) * 0.14;
    _dummy.position.set(320.2 + (idx % 2) * 0.8, 0, sz);
    _dummy.rotation.set(0, idx * 0.9, 0);
    _dummy.scale.set(s, s * 0.92, s);
    _dummy.updateMatrix();
    baqiShrubInst.setMatrixAt(idx, _dummy.matrix);
  });
  baqiShrubInst.instanceMatrix.needsUpdate = true;
  baqiShrubInst.computeBoundingSphere();
  baqiGroup.add(baqiShrubInst);

  // =========================================================================
  // STAGE 3: INTERIOR ARCHITECTURE (CARPETS, COLUMNS, ARCHES, CEILING, 27 DOMES, MUSHAFS, ZAMZAM)
  // =========================================================================
  // Main Red Patterned Prayer Hall Carpet matching stepped mosque polygon
  const redCarpetTex = track(createNabawiRedCarpetTexture(1, 1, maxAniso));
  const redCarpetGeo = track(new THREE.ShapeGeometry(mosqueFootprintShape));
  redCarpetGeo.rotateX(-Math.PI / 2);
  const rcPos = redCarpetGeo.attributes.position;
  const rcUv = redCarpetGeo.attributes.uv;
  if (rcPos && rcUv) {
    for (let i = 0; i < rcPos.count; i++) {
      rcUv.setXY(i, (rcPos.getX(i) + 86) / 6.1, (rcPos.getZ(i) + 66) / 6.1);
    }
    rcUv.needsUpdate = true;
  }
  const redCarpetMesh = new THREE.Mesh(
    redCarpetGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: redCarpetTex,
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  redCarpetMesh.position.set(0, D.floorY + 0.025, 0);
  root.add(redCarpetMesh);

  // Internal Courtyard Marble Floors under the 3 Courtyard Openings (so red carpet isn't rained on!)
  const courtyardCenters: Array<[number, number]> = [
    [-50, -10],
    [0, -20],
    [50, -10],
  ];
  const interiorOverlayPlazaMat = track(
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.38,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  courtyardCenters.forEach(([cx, cz]) => {
    const cyFloor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(30, 30)),
      interiorOverlayPlazaMat
    );
    cyFloor.rotation.x = -Math.PI / 2;
    cyFloor.position.set(cx, D.floorY + 0.05, cz);
    root.add(cyFloor);
  });

  // Polished White Marble Interior Walkways crossing the Red Prayer Carpet (disjoint segments, +0.025m above red carpet)
  const addMarbleAisle = (x: number, z: number, w: number, d: number) => {
    const aisle = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, d)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xf4f0e8,
          map: interiorMarbleTex,
          roughness: 0.20,
          metalness: 0.06,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    aisle.rotation.x = -Math.PI / 2;
    aisle.position.set(x, D.floorY + 0.05, z);
    root.add(aisle);
  };
  // Main North-South Bab King Fahd marble corridor (disjoint segments avoiding courtyards & transversal intersections)
  addMarbleAisle(0, -48.5, 5.2, 26.8);
  addMarbleAisle(0, 2.7, 5.2, 15.2);
  addMarbleAisle(0, 29.15, 5.2, 29.1);
  addMarbleAisle(0, 54.1, 5.2, 11.6);
  // Bab al-Salam West-to-Rawdah marble corridor (split cleanly around central N-S aisle [-2.6..+2.6])
  addMarbleAisle(-33.8, 46.0, 62.4, 4.6);
  addMarbleAisle(5.8, 46.0, 6.4, 4.6);
  // Central transversal corridor (strictly within Band 3 [-84..+84] at z = 12.5)
  addMarbleAisle(0, 12.5, 168.0, 4.2);

  // Iconic Emerald-Green Al-Rawdah al-Sharifah Carpet (+0.030m above red carpet)
  const rawdahTex = track(createRawdahGreenCarpetTexture(5, 5, maxAniso));
  const rawdahW = D.rawdahMaxX - D.rawdahMinX;
  const rawdahD = D.rawdahMaxZ - D.rawdahMinZ;
  const rawdahCenterX = (D.rawdahMinX + D.rawdahMaxX) * 0.5;
  const rawdahCenterZ = (D.rawdahMinZ + D.rawdahMaxZ) * 0.5;

  const rawdahCarpetMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(rawdahW, rawdahD)),
    track(
      new THREE.MeshStandardMaterial({
        map: rawdahTex,
        roughness: 0.82,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    )
  );
  rawdahCarpetMesh.rotation.x = -Math.PI / 2;
  rawdahCarpetMesh.position.set(rawdahCenterX, D.floorY + 0.055, rawdahCenterZ);
  root.add(rawdahCarpetMesh);

  // Brass & Oak Perimeter Trim Framing Al-Rawdah (trimmed at corners to prevent overlap)
  const trimThickness = 0.22;
  const trimH = 0.08;
  const addRawdahBorder = (x: number, z: number, w: number, d: number) => {
    const bm = new THREE.Mesh(track(new THREE.BoxGeometry(w, trimH, d)), goldMat);
    bm.position.set(x, D.floorY + 0.055, z);
    root.add(bm);
  };
  addRawdahBorder(rawdahCenterX, D.rawdahMinZ, rawdahW + trimThickness, trimThickness);
  addRawdahBorder(rawdahCenterX, D.rawdahMaxZ, rawdahW + trimThickness, trimThickness);
  addRawdahBorder(D.rawdahMinX, rawdahCenterZ, trimThickness, rawdahD - trimThickness);
  addRawdahBorder(D.rawdahMaxX, rawdahCenterZ, trimThickness, rawdahD - trimThickness);

  // Helper: check if (x,z) falls inside one of the 3 open internal courtyards
  const isInInternalCourtyard = (x: number, z: number, margin = 0): boolean => {
    for (const [cx, cz] of courtyardCenters) {
      if (Math.abs(x - cx) < 15 - margin && Math.abs(z - cz) < 15 - margin) {
        return true;
      }
    }
    return false;
  };

  // True 3D Recessed Multi-Tier Coffered Islamic Ceiling Grid (cream stone beams + sage-olive sunken star coffers)
  const ceilingTex = track(createNabawiCeilingTexture(1, 1, maxAniso));
  const ceilingUnderMat = track(
    new THREE.MeshStandardMaterial({
      map: ceilingTex,
      roughness: 0.52,
      metalness: 0.06,
      side: THREE.FrontSide,
    })
  );

  // Collect all ceiling/roof bays on a 10m grid strictly inside stepped NABAWI_FOOTPRINT_POLYGON excluding the 27 dome openings
  const domeCoordSet = new Set(NABAWI_27_DOMES_COORDS.map((d) => `${d.x},${d.z}`));
  const roofBayCoords: Array<[number, number]> = [];
  for (let bx = -80; bx <= 80; bx += 10) {
    for (let bz = -60; bz <= 50; bz += 10) {
      if (domeCoordSet.has(`${bx},${bz}`)) continue;
      if (!isInsideNabawiFootprint(bx, bz, -0.5)) continue;
      roofBayCoords.push([bx, bz]);
    }
  }

  // Build 3D stepped coffered bay ribs (spandrel stone) + 3x3 recessed cassette ceiling squares
  const buildCofferedCeilingFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    // Outer bay cross-girder soffit beams (stepped down 0.28m)
    const beamB = new THREE.BoxGeometry(10.0, 0.28, 0.72);
    beamB.translate(0, -0.14, -4.64);
    parts.push(beamB);
    const beamF = new THREE.BoxGeometry(10.0, 0.28, 0.72);
    beamF.translate(0, -0.14, 4.64);
    parts.push(beamF);
    const beamL = new THREE.BoxGeometry(0.72, 0.28, 8.56);
    beamL.translate(-4.64, -0.14, 0);
    parts.push(beamL);
    const beamR = new THREE.BoxGeometry(0.72, 0.28, 8.56);
    beamR.translate(4.64, -0.14, 0);
    parts.push(beamR);

    // Inner 3x3 grid subdivision coffer ribs (matching image_61238ee2 & image_9e3b7b1f)
    for (const off of [-1.45, 1.45]) {
      const rx = new THREE.BoxGeometry(8.64, 0.24, 0.34);
      rx.translate(0, -0.12, off);
      parts.push(rx);

      const rz = new THREE.BoxGeometry(0.34, 0.24, 8.64);
      rz.translate(off, -0.12, 0);
      parts.push(rz);
    }

    // Corner octagonal stone junction bosses
    for (const cx of [-4.55, 4.55]) {
      for (const cz of [-4.55, 4.55]) {
        const boss = new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8);
        boss.rotateY(Math.PI / 8);
        boss.translate(cx, -0.30, cz);
        parts.push(boss);
      }
    }
    return mergeStaticGeos(parts);
  };

  const buildCofferedCassettesGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const centers = [-2.92, 0, 2.92];
    for (const px of centers) {
      for (const pz of centers) {
        const tile = new THREE.PlaneGeometry(2.68, 2.68);
        tile.rotateX(Math.PI / 2);
        tile.translate(px, -0.02, pz);
        parts.push(tile);
      }
    }
    return mergeStaticGeos(parts);
  };

  const roofSlabGroup = new THREE.Group();
  const topRoofGeo = track(new THREE.BoxGeometry(10.0, 0.65, 10.0));
  const topRoofInst = new THREE.InstancedMesh(topRoofGeo, roofPavingMat, roofBayCoords.length);
  const cofferFrameInst = new THREE.InstancedMesh(
    track(buildCofferedCeilingFrameGeo()),
    interiorSpandrelMat,
    roofBayCoords.length
  );
  const cofferUnderInst = new THREE.InstancedMesh(
    track(buildCofferedCassettesGeo()),
    ceilingUnderMat,
    roofBayCoords.length
  );

  roofBayCoords.forEach(([bx, bz], idx) => {
    _dummy.position.set(bx, D.roofHeight - 0.15, bz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    topRoofInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(bx, D.roofHeight - 0.49, bz);
    _dummy.updateMatrix();
    cofferFrameInst.setMatrixAt(idx, _dummy.matrix);
    cofferUnderInst.setMatrixAt(idx, _dummy.matrix);
  });
  topRoofInst.instanceMatrix.needsUpdate = true;
  cofferFrameInst.instanceMatrix.needsUpdate = true;
  cofferUnderInst.instanceMatrix.needsUpdate = true;
  topRoofInst.computeBoundingSphere();
  cofferFrameInst.computeBoundingSphere();
  cofferUnderInst.computeBoundingSphere();
  roofSlabGroup.add(topRoofInst, cofferFrameInst, cofferUnderInst);

  // Historic Gilded & Terracotta Painted Interior Dome Cupola over Al-Rawdah / Mihrab
  const rawdahInteriorDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(4.15, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    interiorCupolaMat
  );
  rawdahInteriorDome.scale.set(1, 0.24, 1);
  rawdahInteriorDome.position.set(20.0, D.roofHeight - 1.05, 50.0);
  root.add(rawdahInteriorDome);

  const rawdahDomeRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.15, 0.18, 10, 32)),
    goldMat
  );
  rawdahDomeRim.rotation.x = Math.PI / 2;
  rawdahDomeRim.position.set(20.0, D.roofHeight - 1.05, 50.0);
  root.add(rawdahDomeRim);

  // Exact polygon-aligned roof & ceiling edge skirts closing Band 5 South Qiblah overhang and all 1m wall margins (-0.025m below topRoofInst to prevent coplanar Z-fighting)
  const addSkirt = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.65, d)), roofPavingMat);
    m.position.set(x, D.roofHeight - 0.175, z);
    roofSlabGroup.add(m);

    const cm = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), ceilingUnderMat);
    cm.rotation.x = Math.PI / 2;
    cm.position.set(x, D.roofHeight - 0.535, z);
    roofSlabGroup.add(cm);
  };
  // Band 4 South Qiblah overhang [x: -66..+66, z: +55..+62]
  addSkirt(0, 58.5, 132, 7.0);
  // Thin perimeter edge strips bridging outer wall edge to 10m bays along all 20 polygon edges
  for (let i = 0; i < polyN; i++) {
    const p0 = NABAWI_FOOTPRINT_POLYGON[i];
    const p1 = NABAWI_FOOTPRINT_POLYGON[(i + 1) % polyN];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;
    const nx = dz / segLen;
    const nz = -dx / segLen;
    if (Math.abs(nz) > 0.5) {
      addSkirt((p0[0] + p1[0]) * 0.5, p0[1] - nz * 0.65, segLen + 0.2, 1.35);
    } else {
      addSkirt(p0[0] - nx * 0.65, (p0[1] + p1[1]) * 0.5, 1.35, segLen + 0.2);
    }
  }
  root.add(roofSlabGroup);

  // Rooftop Stairwell / Escalator Access Pavilions & Clerestory Service Kiosks along Expansion Terraces
  const roofPavilionCoords: Array<[number, number]> = [
    [-10, -60],
    [10, -60],
    [-50, -50],
    [-30, -50],
    [30, -50],
    [50, -50],
    [-70, -30],
    [-70, 10],
    [70, -30],
    [70, 10],
  ];
  const pavBodyInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.2, 2.35, 5.4)),
    whiteMasonryMat,
    roofPavilionCoords.length
  );
  const pavLouverInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.32, 0.72, 5.52)),
    darkAcVentMat,
    roofPavilionCoords.length
  );
  const pavCapInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.8, 0.34, 6.0)),
    warmStoneMat,
    roofPavilionCoords.length
  );
  roofPavilionCoords.forEach(([px, pz], idx) => {
    _dummy.position.set(px, D.roofHeight + 0.195 + 1.175, pz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    pavBodyInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(px, D.roofHeight + 0.175 + 1.65, pz);
    _dummy.updateMatrix();
    pavLouverInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(px, D.roofHeight + 0.175 + 2.48, pz);
    _dummy.updateMatrix();
    pavCapInst.setMatrixAt(idx, _dummy.matrix);
  });
  [pavBodyInst, pavLouverInst, pavCapInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  // =========================================================================
  // ARCHITECTURALLY DISTINCT INTERIOR COLUMNS & ARCHES BY MOSQUE ZONE:
  // 1) Saudi Expansion Marble Columns + AC Pedestals + Black/Cream Ablaq Arches
  // 2) Courtyard Perimeter Fluted Floral Columns + Slate-Blue Lattice Arches
  // 3) Old Haram Ottoman Crimson/Stone Columns + Carved Stone Arches & Lanterns
  // =========================================================================
  const isInOldHaramZone = (x: number, z: number): boolean =>
    x >= -40 && x <= 48 && z >= 22 && z <= 60;

  const isOnCourtyardRim = (x: number, z: number): boolean =>
    !isInInternalCourtyard(x, z, 0.5) && isInInternalCourtyard(x, z, -0.5);

  const columnCoords: Array<[number, number]> = [];
  for (let cx = -75; cx <= 75; cx += 10) {
    for (let cz = -55; cz <= 55; cz += 10) {
      if (!isInsideNabawiFootprint(cx, cz, -1.8)) continue;
      if (isInInternalCourtyard(cx, cz, 0.5)) continue;
      if (cx >= 27.5 && cx <= 44.5 && cz >= 35.5 && cz <= 52.5) continue;
      if (cx >= 12 && cx <= 26 && cz >= 35 && cz <= 56) continue;
      columnCoords.push([cx, cz]);
    }
  }
  const colCoordSet = new Set(columnCoords.map(([cx, cz]) => `${cx},${cz}`));

  const saudiColCoords: Array<[number, number]> = [];
  const courtyardColCoords: Array<[number, number]> = [];
  const oldHaramRedCols: Array<[number, number]> = [];
  const oldHaramStoneCols: Array<[number, number]> = [];
  const rawdahCompanionCols: Array<{ x: number; z: number; labelAr: string }> = [];

  columnCoords.forEach(([cx, cz]) => {
    if (isOnCourtyardRim(cx, cz)) {
      courtyardColCoords.push([cx, cz]);
    } else if (isInOldHaramZone(cx, cz)) {
      if (cx === 35 && cz === 55) {
        rawdahCompanionCols.push({ x: cx, z: cz, labelAr: 'المواجهة الشريفة' });
      } else if (cx === 35 && cz === 35) {
        rawdahCompanionCols.push({ x: cx, z: cz, labelAr: 'الحجرة الشريفة' });
      } else if (cz >= 32) {
        oldHaramRedCols.push([cx, cz]);
      } else {
        oldHaramStoneCols.push([cx, cz]);
      }
    } else {
      saudiColCoords.push([cx, cz]);
    }
  });

  // 1. Saudi Expansion Chamfered White Marble AC Pedestal + Stepped Circular Base Collar
  const buildColumnPlinthGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const octPlinth = new THREE.CylinderGeometry(1.16, 1.18, 1.04, 8);
    octPlinth.rotateY(Math.PI / 8);
    octPlinth.translate(0, 0.52, 0);
    parts.push(octPlinth);

    const collarLower = new THREE.CylinderGeometry(0.74, 0.80, 0.14, 20);
    collarLower.translate(0, 1.11, 0);
    parts.push(collarLower);

    const collarUpper = new THREE.CylinderGeometry(0.56, 0.68, 0.18, 20);
    collarUpper.translate(0, 1.27, 0);
    parts.push(collarUpper);
    return mergeStaticGeos(parts);
  };

  // 2. Four Architectural Linear Bar-Grille AC Diffusers on Saudi Pedestal Cardinal Faces
  const buildColumnAcPlenumGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [vx, vz, ry] of [
      [0, 1.088, 0],
      [0, -1.088, Math.PI],
      [1.088, 0, Math.PI / 2],
      [-1.088, 0, -Math.PI / 2],
    ]) {
      const plenum = new THREE.BoxGeometry(0.74, 0.31, 0.028);
      plenum.rotateY(ry);
      plenum.translate(vx, 0.52, vz);
      parts.push(plenum);
    }
    return mergeStaticGeos(parts);
  };

  const buildColumnAcFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [dx, dz, ry] of [
      [0, 1, 0],
      [0, -1, Math.PI],
      [1, 0, Math.PI / 2],
      [-1, 0, -Math.PI / 2],
    ]) {
      const addPart = (geo: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
        geo.translate(lx, ly, lz);
        geo.rotateY(ry);
        geo.translate(dx * 1.094, 0.52, dz * 1.094);
        parts.push(geo);
      };

      // Top & bottom chamfered brushed-bronze bezel rails
      for (const railY of [-0.165, 0.165]) {
        addPart(new THREE.BoxGeometry(0.80, 0.032, 0.042), 0, railY, 0);
      }
      // Left & right brushed-bronze bezel stiles
      for (const stileX of [-0.384, 0.384]) {
        addPart(new THREE.BoxGeometry(0.032, 0.362, 0.042), stileX, 0, 0);
      }
      // 3 vertical structural support mullions behind louver front edge
      for (const mulX of [-0.184, 0, 0.184]) {
        addPart(new THREE.BoxGeometry(0.014, 0.30, 0.022), mulX, 0, -0.004);
      }
      // 5 crisp 3D angled horizontal louver blades
      for (let i = 0; i < 5; i++) {
        const blade = new THREE.BoxGeometry(0.736, 0.014, 0.034);
        blade.rotateX(-0.34);
        addPart(blade, 0, (i - 2) * 0.056, 0.004);
      }
    }
    return mergeStaticGeos(parts);
  };

  // 2b. Courtyard & Old Haram Stepped Octagonal Stone Plinth (no boxy AC units)
  const buildHistoricOctPlinthGeo = (baseR = 0.86, topR = 0.56, h = 0.72): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const step1 = new THREE.CylinderGeometry(baseR, baseR + 0.05, h * 0.56, 8);
    step1.rotateY(Math.PI / 8);
    step1.translate(0, h * 0.28, 0);
    parts.push(step1);

    const step2 = new THREE.CylinderGeometry(topR + 0.12, baseR * 0.88, h * 0.24, 16);
    step2.translate(0, h * 0.68, 0);
    parts.push(step2);

    const neck = new THREE.CylinderGeometry(topR, topR + 0.10, h * 0.20, 20);
    neck.translate(0, h * 0.90, 0);
    parts.push(neck);
    return mergeStaticGeos(parts);
  };

  // 3. Flared Square-to-Round Embossed Golden Brass Capital (matching image_9e3b7b1f & image_bfdcbf64)
  const buildGoldCapitalGeo = (flareTop = 0.60, capH = 0.92): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const botRing = new THREE.CylinderGeometry(0.54, 0.52, 0.10, 20);
    botRing.translate(0, 0.05, 0);
    parts.push(botRing);

    const segsU = 24;
    const segsV = 6;
    const r0 = 0.48;
    const pos: number[] = [];
    const uv: number[] = [];
    const idxList: number[] = [];

    for (let iv = 0; iv <= segsV; iv++) {
      const fv = iv / segsV;
      const y = 0.08 + fv * capH;
      const tSq = Math.pow(fv, 1.25);
      for (let iu = 0; iu <= segsU; iu++) {
        const fu = iu / segsU;
        const ang = fu * Math.PI * 2 + Math.PI / 4;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const cx = r0 * cosA;
        const cz = r0 * sinA;
        const m = Math.max(Math.abs(cosA), Math.abs(sinA), 1e-4);
        const sx = (cosA / m) * flareTop;
        const sz = (sinA / m) * flareTop;
        pos.push(THREE.MathUtils.lerp(cx, sx, tSq), y, THREE.MathUtils.lerp(cz, sz, tSq));
        uv.push(fu, 1 - fv);
      }
    }
    const stride = segsU + 1;
    for (let iv = 0; iv < segsV; iv++) {
      for (let iu = 0; iu < segsU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idxList.push(a, d, b, a, c, d);
      }
    }
    const flare = new THREE.BufferGeometry();
    flare.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    flare.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    flare.setIndex(idxList);
    flare.computeVertexNormals();
    parts.push(flare);

    const abacusW = flareTop * 2.12;
    const abacus = new THREE.BoxGeometry(abacusW, 0.12, abacusW);
    abacus.translate(0, 0.08 + capH + 0.06, 0);
    parts.push(abacus);
    return mergeStaticGeos(parts);
  };

  // 4. Slate-Grey Carved 3-Star Impost Block
  const buildGreyImpostGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const main = new THREE.BoxGeometry(1.34, 0.62, 1.34);
    main.translate(0, 0.39, 0);
    parts.push(main);

    const botTrim = new THREE.BoxGeometry(1.42, 0.08, 1.42);
    botTrim.translate(0, 0.04, 0);
    parts.push(botTrim);

    const topTrim = new THREE.BoxGeometry(1.44, 0.10, 1.44);
    topTrim.translate(0, 0.74, 0);
    parts.push(topTrim);
    return mergeStaticGeos(parts);
  };

  // 5. Four Projecting Brass & Frosted-Glass Sconce Lanterns per Pier (matching every photo!)
  const buildPierSconcesParts = (): { frame: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const frames: THREE.BufferGeometry[] = [];
    const glows: THREE.BufferGeometry[] = [];
    for (const [dx, dz, ry] of [
      [0, 0.68, 0],
      [0, -0.68, Math.PI],
      [0.68, 0, Math.PI / 2],
      [-0.68, 0, -Math.PI / 2],
    ]) {
      const topCap = new THREE.BoxGeometry(0.42, 0.09, 0.18);
      topCap.rotateY(ry);
      topCap.translate(dx, 0.27, dz);
      frames.push(topCap);

      const botCap = new THREE.BoxGeometry(0.42, 0.09, 0.18);
      botCap.rotateY(ry);
      botCap.translate(dx, -0.27, dz);
      frames.push(botCap);

      for (const sx of [-0.18, 0.18]) {
        const bar = new THREE.BoxGeometry(0.05, 0.46, 0.16);
        bar.translate(sx, 0, 0);
        bar.rotateY(ry);
        bar.translate(dx, 0, dz);
        frames.push(bar);
      }

      const pane = new THREE.BoxGeometry(0.32, 0.44, 0.13);
      pane.rotateY(ry);
      pane.translate(dx, 0, dz);
      glows.push(pane);
    }
    return {
      frame: mergeStaticGeos(frames),
      glow: mergeStaticGeos(glows),
    };
  };

  const buildHorizontalAblaqBoxGeo = (
    w: number,
    h: number,
    d: number,
    bandPairs = 1.5
  ): THREE.BufferGeometry => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, v * bandPairs, u);
    }
    uv.needsUpdate = true;
    return geo;
  };

  const sconceParts = buildPierSconcesParts();
  const sharedSconceFrameGeo = track(sconceParts.frame);
  const sharedSconceGlowGeo = track(sconceParts.glow);
  const sharedGreyImpostGeo = track(buildGreyImpostGeo());
  const sharedPierAblaqGeo = track(buildHorizontalAblaqBoxGeo(1.28, 0.94, 1.28, 1.5));

  // --- ZONE A BUILD: Saudi Expansion White Marble Columns (matching image_f14562ca & image_29d7bb2c right) ---
  if (saudiColCoords.length > 0) {
    const n = saudiColCoords.length;
    const colPlinthInst = new THREE.InstancedMesh(track(buildColumnPlinthGeo()), interiorMarbleMat, n);
    const colAcVentInst = new THREE.InstancedMesh(track(buildColumnAcPlenumGeo()), darkAcVentMat, n);
    const colAcFrameInst = new THREE.InstancedMesh(track(buildColumnAcFrameGeo()), acBezelMat, n);
    const colShaftInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.46, 0.50, 4.05, 20)),
      interiorMarbleMat,
      n
    );
    const colGoldRingInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.54, 0.54, 0.14, 20)),
      goldMat,
      n
    );
    const colGoldCapInst = new THREE.InstancedMesh(track(buildGoldCapitalGeo(0.60, 0.92)), interiorGoldCapMat, n);
    const colGreyImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, interiorGreyImpostMat, n);
    const colPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, interiorAblaqMat, n);
    const colSconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const colSconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    saudiColCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      colPlinthInst.setMatrixAt(idx, _dummy.matrix);
      colAcVentInst.setMatrixAt(idx, _dummy.matrix);
      colAcFrameInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.36, cz);
      _dummy.updateMatrix();
      colShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 1.48, cz);
      _dummy.updateMatrix();
      colGoldRingInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.38, cz);
      _dummy.updateMatrix();
      colGoldCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      colGreyImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      colPierCapInst.setMatrixAt(idx, _dummy.matrix);
      colSconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      colSconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 1.18 });
    });

    [
      colPlinthInst,
      colAcVentInst,
      colAcFrameInst,
      colShaftInst,
      colGoldRingInst,
      colGoldCapInst,
      colGreyImpostInst,
      colPierCapInst,
      colSconceFrameInst,
      colSconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(colPlinthInst, colGoldRingInst, colShaftInst, colGoldCapInst, colGreyImpostInst, colPierCapInst);
  }

  // --- ZONE B BUILD: Courtyard Arcade Fluted Floral Marble Columns + Lush Basket Capitals (image_0af24394 right) ---
  if (courtyardColCoords.length > 0) {
    const n = courtyardColCoords.length;
    const cyPlinthInst = new THREE.InstancedMesh(
      track(buildHistoricOctPlinthGeo(0.96, 0.54, 1.02)),
      interiorMarbleMat,
      n
    );
    const cyShaftGeo = new THREE.CylinderGeometry(0.47, 0.50, 4.30, 8);
    cyShaftGeo.rotateY(Math.PI / 8);
    const cyShaftInst = new THREE.InstancedMesh(track(cyShaftGeo), courtyardFloralShaftMat, n);
    const cyBaseRingInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.55, 0.57, 0.14, 16)),
      goldMat,
      n
    );
    const cyBasketCapInst = new THREE.InstancedMesh(
      track(buildGoldCapitalGeo(0.68, 1.06)),
      interiorGoldCapMat,
      n
    );
    const cyImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, interiorGreyImpostMat, n);
    const cyPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, courtyardAblaqMat, n);
    const cySconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const cySconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    courtyardColCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      cyPlinthInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.16, cz);
      _dummy.updateMatrix();
      cyShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 1.06, cz);
      _dummy.updateMatrix();
      cyBaseRingInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.26, cz);
      _dummy.updateMatrix();
      cyBasketCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      cyImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      cyPierCapInst.setMatrixAt(idx, _dummy.matrix);
      cySconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      cySconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 0.98 });
    });

    [
      cyPlinthInst,
      cyShaftInst,
      cyBaseRingInst,
      cyBasketCapInst,
      cyImpostInst,
      cyPierCapInst,
      cySconceFrameInst,
      cySconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(cyPlinthInst, cyBaseRingInst, cyShaftInst, cyBasketCapInst, cyImpostInst, cyPierCapInst);
  }

  // --- ZONE C BUILD: Historic Old Haram (Ottoman Crimson & Cream Stone Columns, image_0af24394 left & middle) ---
  const addOldHaramColumnGroup = (
    coords: Array<[number, number]>,
    shaftMat: THREE.Material
  ) => {
    if (coords.length === 0) return;
    const n = coords.length;
    const ohPlinthInst = new THREE.InstancedMesh(
      track(buildHistoricOctPlinthGeo(0.88, 0.55, 0.74)),
      warmStoneMat,
      n
    );
    const ohCollarInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.58, 0.60, 0.16, 20)),
      goldMat,
      n
    );
    const ohShaftInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.49, 0.53, 4.62, 20)),
      shaftMat,
      n
    );
    const ohGoldCapInst = new THREE.InstancedMesh(
      track(buildGoldCapitalGeo(0.63, 0.96)),
      rawdahCapMat,
      n
    );
    const ohStoneImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, oldHaramImpostMat, n);
    const ohPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, oldHaramAblaqMat, n);
    const ohSconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const ohSconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    coords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ohPlinthInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 0.76, cz);
      _dummy.updateMatrix();
      ohCollarInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.09, cz);
      _dummy.updateMatrix();
      ohShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.36, cz);
      _dummy.updateMatrix();
      ohGoldCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      ohStoneImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      ohPierCapInst.setMatrixAt(idx, _dummy.matrix);
      ohSconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      ohSconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 0.92 });
    });

    [
      ohPlinthInst,
      ohCollarInst,
      ohShaftInst,
      ohGoldCapInst,
      ohStoneImpostInst,
      ohPierCapInst,
      ohSconceFrameInst,
      ohSconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(ohPlinthInst, ohCollarInst, ohShaftInst, ohGoldCapInst, ohStoneImpostInst, ohPierCapInst);
  };

  addOldHaramColumnGroup(oldHaramRedCols, oldHaramRedShaftMat);
  addOldHaramColumnGroup(oldHaramStoneCols, oldHaramStoneShaftMat);

  // True 3D Pointed Islamic Ablaq Voussoir Arches + Carved Spandrels + Oculus Lamps + Courtyard Lattice Screens
  const buildPointedAblaqArchParts = (includeLattice = false): {
    ablaqGeo: THREE.BufferGeometry;
    spandrelGeo: THREE.BufferGeometry;
    oculusGeo: THREE.BufferGeometry;
    latticeGeo: THREE.BufferGeometry | null;
  } => {
    const halfSpan = 4.38;
    const archRise = 2.98;
    const archThick = 0.62;
    const ringDepth = 0.88;
    const spandrelDepth = 0.66;
    const topY = 3.68;

    const evalRightBezier = (t: number): [number, number, number, number] => {
      const p0x = 0, p0y = archRise;
      const p1x = 0.46 * halfSpan, p1y = 0.88 * archRise;
      const p2x = 1.0 * halfSpan, p2y = 0.56 * archRise;
      const p3x = halfSpan, p3y = 0;

      const mt = 1 - t;
      const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
      const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;

      const dx = 3 * mt * mt * (p1x - p0x) + 6 * mt * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
      const dy = 3 * mt * mt * (p1y - p0y) + 6 * mt * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      return [x, y, nx, ny];
    };

    const halfSegs = 12;
    const inPts: Array<[number, number]> = [];
    const outPts: Array<[number, number]> = [];

    for (let i = halfSegs; i >= 1; i--) {
      const t = i / halfSegs;
      const [rx, ry, rnx, rny] = evalRightBezier(t);
      const lx = -rx;
      const lnx = -rnx;
      inPts.push([lx, ry]);
      outPts.push([lx + lnx * archThick, ry + rny * archThick]);
    }
    inPts.push([0, archRise]);
    outPts.push([0, Math.min(topY - 0.04, archRise + archThick * 1.08)]);

    for (let i = 1; i <= halfSegs; i++) {
      const t = i / halfSegs;
      const [rx, ry, rnx, rny] = evalRightBezier(t);
      inPts.push([rx, ry]);
      outPts.push([rx + rnx * archThick, ry + rny * archThick]);
    }

    const pushQuad = (
      arrPos: number[],
      arrUv: number[],
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      u0: number,
      v0: number,
      u1: number,
      v1: number
    ) => {
      arrPos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      arrUv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };

    const aPos: number[] = [];
    const aUv: number[] = [];
    const sPos: number[] = [];
    const sUv: number[] = [];

    const hdA = ringDepth * 0.5;
    const hdS = spandrelDepth * 0.5;
    const totalSegs = inPts.length - 1;

    for (let i = 0; i < totalSegs; i++) {
      const [ix0, iy0] = inPts[i];
      const [ox0, oy0] = outPts[i];
      const [ix1, iy1] = inPts[i + 1];
      const [ox1, oy1] = outPts[i + 1];
      const u0 = i * 0.5;
      const u1 = (i + 1) * 0.5;

      pushQuad(aPos, aUv, [ix0, iy0, hdA], [ix1, iy1, hdA], [ox1, oy1, hdA], [ox0, oy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix1, iy1, -hdA], [ix0, iy0, -hdA], [ox0, oy0, -hdA], [ox1, oy1, -hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix0, iy0, -hdA], [ix1, iy1, -hdA], [ix1, iy1, hdA], [ix0, iy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ox0, oy0, hdA], [ox1, oy1, hdA], [ox1, oy1, -hdA], [ox0, oy0, -hdA], u0, 0, u1, 1);

      const sy0 = Math.min(topY, oy0);
      const sy1 = Math.min(topY, oy1);
      const su0 = (ox0 + halfSpan) / (halfSpan * 2);
      const su1 = (ox1 + halfSpan) / (halfSpan * 2);
      const sv0 = sy0 / topY;
      const sv1 = sy1 / topY;

      pushQuad(sPos, sUv, [ox0, sy0, hdS], [ox1, sy1, hdS], [ox1, topY, hdS], [ox0, topY, hdS], su0, sv0, su1, 1);
      pushQuad(sPos, sUv, [ox1, sy1, -hdS], [ox0, sy0, -hdS], [ox0, topY, -hdS], [ox1, topY, -hdS], su1, sv1, su0, 1);
    }

    for (const side of [-1, 1]) {
      const xIn = side * halfSpan;
      const xOut = side * (halfSpan + 0.62);
      const lx0 = Math.min(xIn, xOut);
      const lx1 = Math.max(xIn, xOut);
      pushQuad(sPos, sUv, [lx0, 0, hdS], [lx1, 0, hdS], [lx1, topY, hdS], [lx0, topY, hdS], 0, 0, 0.1, 1);
      pushQuad(sPos, sUv, [lx1, 0, -hdS], [lx0, 0, -hdS], [lx0, topY, -hdS], [lx1, topY, -hdS], 0, 0, 0.1, 1);
    }

    const ablaqGeo = new THREE.BufferGeometry();
    ablaqGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    ablaqGeo.setAttribute('uv', new THREE.Float32BufferAttribute(aUv, 2));
    ablaqGeo.computeVertexNormals();

    const spandrelGeo = new THREE.BufferGeometry();
    spandrelGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    spandrelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    spandrelGeo.computeVertexNormals();

    const oculusParts: THREE.BufferGeometry[] = [];
    for (const ox of [-3.35, 3.35]) {
      for (const oz of [hdS + 0.025, -(hdS + 0.025)]) {
        const lamp = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14);
        lamp.rotateX(Math.PI / 2);
        lamp.translate(ox, 2.86, oz);
        oculusParts.push(lamp);
      }
    }

    let latticeGeo: THREE.BufferGeometry | null = null;
    if (includeLattice) {
      const shape = new THREE.Shape();
      shape.moveTo(inPts[0][0], inPts[0][1]);
      for (let i = 1; i < inPts.length; i++) {
        shape.lineTo(inPts[i][0], inPts[i][1]);
      }
      shape.closePath();
      latticeGeo = new THREE.ShapeGeometry(shape, 1);
      const lUv = latticeGeo.attributes.uv;
      const lPos = latticeGeo.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        const px = lPos.getX(i);
        const py = lPos.getY(i);
        lUv.setXY(i, (px / (halfSpan * 2) + 0.5) * 1.45, (py / archRise) * 1.15);
      }
      lUv.needsUpdate = true;
      latticeGeo.computeVertexNormals();
    }

    return {
      ablaqGeo,
      spandrelGeo,
      oculusGeo: mergeStaticGeos(oculusParts),
      latticeGeo,
    };
  };

  // Collect exact valid bay arch spans and classify them into Saudi, Courtyard Lattice, and Old Haram Stone Arches
  const saudiArchSpans: Array<{ x: number; z: number; rotY: number }> = [];
  const courtyardArchSpans: Array<{ x: number; z: number; rotY: number }> = [];
  const oldHaramArchSpans: Array<{ x: number; z: number; rotY: number }> = [];

  const classifyArchSpan = (sx: number, sz: number, rotY: number) => {
    const sp = { x: sx, z: sz, rotY };
    if (isOnCourtyardRim(sx, sz)) {
      courtyardArchSpans.push(sp);
    } else if (isInOldHaramZone(sx, sz)) {
      oldHaramArchSpans.push(sp);
    } else {
      saudiArchSpans.push(sp);
    }
  };

  columnCoords.forEach(([cx, cz]) => {
    if (colCoordSet.has(`${cx + 10},${cz}`) && !isInInternalCourtyard(cx + 5, cz, 0.5)) {
      classifyArchSpan(cx + 5, cz, 0);
    }
    if (colCoordSet.has(`${cx},${cz + 10}`) && !isInInternalCourtyard(cx, cz + 5, 0.5)) {
      classifyArchSpan(cx, cz + 5, Math.PI / 2);
    }
  });

  const mountArchSpanGroup = (
    spans: Array<{ x: number; z: number; rotY: number }>,
    ablaqMat: THREE.Material,
    spandrelMat: THREE.Material,
    withLattice: boolean
  ) => {
    if (spans.length === 0) return;
    const parts = buildPointedAblaqArchParts(withLattice);
    const ablaqInst = new THREE.InstancedMesh(track(parts.ablaqGeo), ablaqMat, spans.length);
    const spandrelInst = new THREE.InstancedMesh(track(parts.spandrelGeo), spandrelMat, spans.length);
    const oculusInst = new THREE.InstancedMesh(track(parts.oculusGeo), lampGlowMat, spans.length);
    const latticeInst =
      withLattice && parts.latticeGeo
        ? new THREE.InstancedMesh(track(parts.latticeGeo), courtyardLatticeMat, spans.length)
        : null;

    spans.forEach((sp, idx) => {
      _dummy.position.set(sp.x, D.floorY + 8.18, sp.z);
      _dummy.rotation.set(0, sp.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ablaqInst.setMatrixAt(idx, _dummy.matrix);
      spandrelInst.setMatrixAt(idx, _dummy.matrix);
      oculusInst.setMatrixAt(idx, _dummy.matrix);
      if (latticeInst) latticeInst.setMatrixAt(idx, _dummy.matrix);
    });

    [ablaqInst, spandrelInst, oculusInst, latticeInst].forEach((im) => {
      if (!im) return;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  };

  mountArchSpanGroup(saudiArchSpans, interiorAblaqMat, interiorSpandrelMat, false);
  mountArchSpanGroup(courtyardArchSpans, courtyardAblaqMat, courtyardSpandrelMat, true);
  mountArchSpanGroup(oldHaramArchSpans, oldHaramAblaqMat, interiorSpandrelMat, false);

  // Monumental Double-Tier Circular Brass Wheel Chandeliers across Saudi Expansion Bays (matching image_61238ee2)
  const buildWheelChandelierParts = (): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const bParts: THREE.BufferGeometry[] = [];
    const gParts: THREE.BufferGeometry[] = [];

    const rose = new THREE.CylinderGeometry(0.32, 0.42, 0.14, 16);
    rose.translate(0, 3.04, 0);
    bParts.push(rose);

    const stem = new THREE.CylinderGeometry(0.045, 0.055, 2.95, 10);
    stem.translate(0, 1.56, 0);
    bParts.push(stem);

    const hubCap = new THREE.CylinderGeometry(0.18, 0.52, 0.34, 16);
    hubCap.translate(0, 0.48, 0);
    bParts.push(hubCap);

    const hubBot = new THREE.CylinderGeometry(0.88, 0.34, 0.22, 16);
    hubBot.translate(0, -0.18, 0);
    bParts.push(hubBot);

    const hubCoreGlow = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 14);
    hubCoreGlow.translate(0, 0.14, 0);
    gParts.push(hubCoreGlow);

    const innerRing = new THREE.TorusGeometry(0.88, 0.065, 8, 24);
    innerRing.rotateX(Math.PI / 2);
    innerRing.translate(0, -0.14, 0);
    bParts.push(innerRing);

    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const spoke = new THREE.BoxGeometry(0.06, 0.08, 2.34);
      spoke.translate(0, -0.02, 1.19);
      spoke.rotateY(ang);
      bParts.push(spoke);

      const innerBulb = new THREE.SphereGeometry(0.065, 8, 6);
      innerBulb.translate(Math.sin(ang) * 0.88, -0.24, Math.cos(ang) * 0.88);
      gParts.push(innerBulb);
    }

    const outerWheelTop = new THREE.TorusGeometry(2.38, 0.075, 8, 36);
    outerWheelTop.rotateX(Math.PI / 2);
    outerWheelTop.translate(0, 0.14, 0);
    bParts.push(outerWheelTop);

    const outerWheelBot = new THREE.TorusGeometry(2.38, 0.075, 8, 36);
    outerWheelBot.rotateX(Math.PI / 2);
    outerWheelBot.translate(0, -0.12, 0);
    bParts.push(outerWheelBot);

    const wheelWall = new THREE.LatheGeometry(
      [
        new THREE.Vector2(2.33, -0.12),
        new THREE.Vector2(2.41, -0.12),
        new THREE.Vector2(2.43, 0.14),
        new THREE.Vector2(2.33, 0.14),
        new THREE.Vector2(2.33, -0.12),
      ],
      36
    );
    bParts.push(wheelWall);

    const lanterns = 12;
    for (let l = 0; l < lanterns; l++) {
      const ang = (l / lanterns) * Math.PI * 2;
      const armH = new THREE.BoxGeometry(0.05, 0.06, 0.56);
      armH.translate(0, 0.36, 2.58);
      armH.rotateY(ang);
      bParts.push(armH);

      const armPost = new THREE.BoxGeometry(0.05, 0.32, 0.05);
      armPost.translate(0, 0.22, 2.38);
      armPost.rotateY(ang);
      bParts.push(armPost);

      const lCap = new THREE.ConeGeometry(0.11, 0.10, 8);
      lCap.translate(Math.sin(ang) * 2.84, 0.28, Math.cos(ang) * 2.84);
      bParts.push(lCap);

      const lGlow = new THREE.CylinderGeometry(0.10, 0.085, 0.28, 10);
      lGlow.translate(Math.sin(ang) * 2.84, 0.10, Math.cos(ang) * 2.84);
      gParts.push(lGlow);
    }

    const bulbs = 24;
    for (let b = 0; b < bulbs; b++) {
      const ang = (b / bulbs) * Math.PI * 2;
      const globe = new THREE.SphereGeometry(0.075, 8, 6);
      globe.translate(Math.sin(ang) * 2.36, -0.21, Math.cos(ang) * 2.36);
      gParts.push(globe);
    }

    return {
      body: mergeStaticGeos(bParts),
      glow: mergeStaticGeos(gParts),
    };
  };

  const chandelierCoords: Array<[number, number]> = [];
  for (let bx = -70; bx <= 70; bx += 20) {
    for (let bz = -50; bz <= 50; bz += 20) {
      if (!isInsideNabawiFootprint(bx, bz, -3.5)) continue;
      if (isInInternalCourtyard(bx, bz, -2)) continue;
      if (isInOldHaramZone(bx, bz)) continue;
      chandelierCoords.push([bx, bz]);
    }
  }
  if (chandelierCoords.length > 0) {
    const chandParts = buildWheelChandelierParts();
    const chandBodyInst = new THREE.InstancedMesh(track(chandParts.body), goldMat, chandelierCoords.length);
    const chandGlowInst = new THREE.InstancedMesh(track(chandParts.glow), lampGlowMat, chandelierCoords.length);
    chandelierCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, 8.95, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      chandBodyInst.setMatrixAt(idx, _dummy.matrix);
      chandGlowInst.setMatrixAt(idx, _dummy.matrix);
    });
    chandBodyInst.instanceMatrix.needsUpdate = true;
    chandGlowInst.instanceMatrix.needsUpdate = true;
    chandBodyInst.computeBoundingSphere();
    chandGlowInst.computeBoundingSphere();
    root.add(chandBodyInst, chandGlowInst);
  }

  // Historic Ottoman Frosted Mosque Pendant Lamps across Old Haram & Rawdah bays (matching image_0af24394 middle & image_9f5d4543 middle)
  const buildOttomanPendantParts = (): { brass: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const bParts: THREE.BufferGeometry[] = [];
    const gParts: THREE.BufferGeometry[] = [];

    const stem = new THREE.CylinderGeometry(0.03, 0.035, 4.45, 8);
    stem.translate(0, 2.55, 0);
    bParts.push(stem);

    const crown = new THREE.ConeGeometry(0.24, 0.22, 12);
    crown.translate(0, 0.42, 0);
    bParts.push(crown);

    const collar = new THREE.CylinderGeometry(0.26, 0.28, 0.08, 12);
    collar.translate(0, 0.29, 0);
    bParts.push(collar);

    const tip = new THREE.ConeGeometry(0.10, 0.20, 10);
    tip.rotateX(Math.PI);
    tip.translate(0, -0.34, 0);
    bParts.push(tip);

    const shade = new THREE.CylinderGeometry(0.24, 0.14, 0.50, 14);
    shade.translate(0, 0.02, 0);
    gParts.push(shade);

    return {
      brass: mergeStaticGeos(bParts),
      glow: mergeStaticGeos(gParts),
    };
  };

  const ottomanPendantCoords: Array<[number, number]> = [];
  for (let px = -30; px <= 40; px += 10) {
    for (let pz = 30; pz <= 50; pz += 10) {
      if (!isInsideNabawiFootprint(px, pz, -2.0)) continue;
      if (px >= 27 && px <= 45 && pz >= 35 && pz <= 53) continue;
      ottomanPendantCoords.push([px, pz]);
    }
  }
  if (ottomanPendantCoords.length > 0) {
    const pParts = buildOttomanPendantParts();
    const pendantBrassInst = new THREE.InstancedMesh(track(pParts.brass), goldMat, ottomanPendantCoords.length);
    const pendantGlowInst = new THREE.InstancedMesh(track(pParts.glow), lampGlowMat, ottomanPendantCoords.length);
    ottomanPendantCoords.forEach(([px, pz], idx) => {
      _dummy.position.set(px, 7.25, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pendantBrassInst.setMatrixAt(idx, _dummy.matrix);
      pendantGlowInst.setMatrixAt(idx, _dummy.matrix);
    });
    pendantBrassInst.instanceMatrix.needsUpdate = true;
    pendantGlowInst.instanceMatrix.needsUpdate = true;
    pendantBrassInst.computeBoundingSphere();
    pendantGlowInst.computeBoundingSphere();
    root.add(pendantBrassInst, pendantGlowInst);
  }

  // 27 Sliding / Retractable Domes over the 3 Internal Courtyards (carved wood, turquoise & gold interior + circular base frieze)
  const dome27InnerTex = track(createSlidingDomeInnerTexture(maxAniso));
  const dome27BaseFriezeTex = track(createSlidingDomeBaseFriezeTexture(maxAniso));
  const dome27OuterTex = track(createSlidingDomeOuterTexture(maxAniso));
  const dome27CorniceTex = track(createSlidingDomeCorniceTexture(maxAniso));
  const courtyardRimTex = track(createCourtyardArchedRimTexture(maxAniso));

  const dome27InnerMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27InnerTex,
      roughness: 0.36,
      metalness: 0.22,
      emissive: 0x1a1207,
      emissiveIntensity: 0.10,
      side: THREE.BackSide,
    })
  );
  const dome27BaseFriezeMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27BaseFriezeTex,
      roughness: 0.38,
      metalness: 0.24,
      emissive: 0x1a1207,
      emissiveIntensity: 0.12,
      side: THREE.BackSide,
    })
  );
  const dome27OuterMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27OuterTex,
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.08,
      emissive: 0x16120c,
      emissiveIntensity: 0.08,
    })
  );
  const dome27CorniceMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27CorniceTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const courtyardRimMat = track(
    new THREE.MeshStandardMaterial({
      map: courtyardRimTex,
      roughness: 0.45,
      metalness: 0.06,
      emissive: 0xffb84d,
      emissiveMap: courtyardRimTex,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  const domeRailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c646e,
      roughness: 0.38,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Ornamental glowing arched courtyard clerestory rims + marble curbs around all 3 courtyards (trimmed at corners to prevent overlap)
  courtyardCenters.forEach(([cx, cz]) => {
    const rimSpecs: Array<{ x: number; z: number; ry: number; curbLen: number }> = [
      { x: cx, z: cz - 14.92, ry: 0, curbLen: 30.32 },
      { x: cx, z: cz + 14.92, ry: Math.PI, curbLen: 30.32 },
      { x: cx - 14.92, z: cz, ry: Math.PI / 2, curbLen: 29.36 },
      { x: cx + 14.92, z: cz, ry: -Math.PI / 2, curbLen: 29.36 },
    ];
    rimSpecs.forEach((rs) => {
      const archWall = new THREE.Mesh(
        track(new THREE.PlaneGeometry(29.8, 1.35)),
        courtyardRimMat
      );
      archWall.position.set(rs.x, D.roofHeight - 0.50, rs.z);
      archWall.rotation.y = rs.ry;
      root.add(archWall);

      const curbBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(rs.curbLen, 0.16, 0.48)),
        whiteMasonryMat
      );
      curbBeam.position.set(rs.x, D.roofHeight + 0.16, rs.z);
      curbBeam.rotation.y = rs.ry;
      root.add(curbBeam);
    });
  });

  // Top-down polar-mapped shallow-crowned ceramic dome geometry (zero polar pinching on central star arabesque)
  const buildPolarSlidingDomeGeo = (
    radius: number,
    height: number,
    radialSegs: number,
    ringSegs: number
  ): THREE.BufferGeometry => {
    const pts: THREE.Vector2[] = [];
    for (let ir = 0; ir <= ringSegs; ir++) {
      const theta = (ir / ringSegs) * (Math.PI * 0.5);
      pts.push(new THREE.Vector2(radius * Math.cos(theta), height * Math.sin(theta)));
    }
    const geo = new THREE.LatheGeometry(pts, radialSegs);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const denom = radius * 2.04;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, 0.5 + pos.getX(i) / denom, 0.5 + pos.getZ(i) / denom);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  // Hollow pierced square deck with circular opening so courtyard visitors see straight up into the decorated dome interior
  const buildHollowSquareDeckRingGeo = (
    outerHalf: number,
    holeRadius: number,
    depth: number,
    yCenter: number
  ): THREE.BufferGeometry => {
    const outer = new THREE.Shape();
    outer.moveTo(-outerHalf, -outerHalf);
    outer.lineTo(outerHalf, -outerHalf);
    outer.lineTo(outerHalf, outerHalf);
    outer.lineTo(-outerHalf, outerHalf);
    outer.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: false,
      curveSegments: 32,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, yCenter - depth * 0.5, 0);
    return geo;
  };

  // Hollow square perimeter frieze wall (leaves center 8.56m x 8.56m wide open for the dome vault)
  const buildHollowSquareFrameGeo = (
    outerHalf: number,
    innerHalf: number,
    height: number
  ): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const barW = outerHalf - innerHalf;
    const mid = (outerHalf + innerHalf) * 0.5;

    const northBar = new THREE.BoxGeometry(outerHalf * 2, height, barW);
    northBar.translate(0, 0, -mid);
    parts.push(northBar);

    const southBar = new THREE.BoxGeometry(outerHalf * 2, height, barW);
    southBar.translate(0, 0, mid);
    parts.push(southBar);

    const westBar = new THREE.BoxGeometry(barW, height, innerHalf * 2);
    westBar.translate(-mid, 0, 0);
    parts.push(westBar);

    const eastBar = new THREE.BoxGeometry(barW, height, innerHalf * 2);
    eastBar.translate(mid, 0, 0);
    parts.push(eastBar);

    return mergeStaticGeos(parts);
  };

  // Multi-tiered HOLLOW rolling carriage trim (open circular oculus below -> open dome vault inside!)
  const buildDomeCarriageTrimGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(buildHollowSquareDeckRingGeo(5.01, 4.14, 0.22, 0.68));
    parts.push(buildHollowSquareDeckRingGeo(4.92, 4.14, 0.10, 0.54));
    parts.push(buildHollowSquareFrameGeo(4.69, 4.26, 0.16));

    for (const sx of [-4.72, 4.72]) {
      for (const sz of [-4.72, 4.72]) {
        const cap = new THREE.BoxGeometry(0.62, 0.80, 0.62);
        cap.translate(sx, 0.40, sz);
        parts.push(cap);
      }
    }

    // Open circular drum collar ring (inner radius 4.12m, outer 4.46m -> zero solid bottom cap!)
    const collarRing = new THREE.LatheGeometry(
      [
        new THREE.Vector2(4.14, 0.77),
        new THREE.Vector2(4.46, 0.77),
        new THREE.Vector2(4.32, 1.11),
        new THREE.Vector2(4.12, 1.11),
        new THREE.Vector2(4.14, 0.77),
      ],
      36
    );
    parts.push(collarRing);

    return mergeStaticGeos(parts);
  };

  // Subtle rounded gilded apex bud finial (matching image_6ccf94c5)
  const buildDomeBudFinialGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const baseRing = new THREE.CylinderGeometry(0.32, 0.42, 0.14, 14);
    baseRing.translate(0, 0.07, 0);
    parts.push(baseRing);
    const orb = new THREE.SphereGeometry(0.21, 14, 10);
    orb.translate(0, 0.28, 0);
    parts.push(orb);
    const tip = new THREE.ConeGeometry(0.11, 0.34, 10);
    tip.translate(0, 0.55, 0);
    parts.push(tip);
    return mergeStaticGeos(parts);
  };

  const domeCount = NABAWI_27_DOMES_COORDS.length; // 27
  const domeOuterInst = new THREE.InstancedMesh(
    track(buildPolarSlidingDomeGeo(4.24, 2.55, 36, 14)),
    dome27OuterMat,
    domeCount
  );
  const domeInnerInst = new THREE.InstancedMesh(
    track(buildPolarSlidingDomeGeo(4.12, 2.46, 32, 12)),
    dome27InnerMat,
    domeCount
  );
  const domeBaseFriezeInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(4.11, 4.11, 0.46, 36, 1, true)),
    dome27BaseFriezeMat,
    domeCount
  );
  const domeCarriageFriezeInst = new THREE.InstancedMesh(
    track(buildHollowSquareFrameGeo(4.82, 4.26, 0.46)),
    dome27CorniceMat,
    domeCount
  );
  const domeCarriageTrimInst = new THREE.InstancedMesh(
    track(buildDomeCarriageTrimGeo()),
    whiteMasonryMat,
    domeCount
  );
  const domeFinialInst = new THREE.InstancedMesh(
    track(buildDomeBudFinialGeo()),
    goldMat,
    domeCount
  );

  // Continuous parallel cream-stone carrier rail plinths + steel track caps across the 3 courtyards
  const railParts: THREE.BufferGeometry[] = [];
  const stoneRailPlinthParts: THREE.BufferGeometry[] = [];
  const railMinZ = -45.2;
  const railMaxZ = 15.2;
  const railSpanLen = railMaxZ - railMinZ;
  const railMidZ = (railMinZ + railMaxZ) * 0.5;
  const railTopY = D.roofHeight + 0.45;
  const railCenterY = D.roofHeight + 0.36;

  courtyardCenters.forEach(([cx, cz]) => {
    const cyNorthRim = cz - 15.0;
    const cySouthRim = cz + 15.0;
    const northRoofLen = cyNorthRim - railMinZ;
    const southRoofLen = railMaxZ - cySouthRim;

    for (const ix of [-1, 0, 1]) {
      const colX = cx + ix * 10;
      for (const side of [-4.48, 4.48]) {
        const railX = colX + side;

        // Elevated cream limestone rail carrier beams on the roof terrace segments (+0.235m above roof top D.roofHeight + 0.175)
        if (northRoofLen > 0.2) {
          const nPlinth = new THREE.BoxGeometry(0.62, 0.28, northRoofLen);
          nPlinth.translate(railX, D.roofHeight + 0.27, railMinZ + northRoofLen * 0.5);
          stoneRailPlinthParts.push(nPlinth);
        }
        if (southRoofLen > 0.2) {
          const sPlinth = new THREE.BoxGeometry(0.62, 0.28, southRoofLen);
          sPlinth.translate(railX, D.roofHeight + 0.27, cySouthRim + southRoofLen * 0.5);
          stoneRailPlinthParts.push(sPlinth);
        }

        // Continuous main steel carrier rail beam (+0.04m above limestone rail plinth top)
        const railBeam = new THREE.BoxGeometry(0.24, 0.16, railSpanLen);
        railBeam.translate(railX, railCenterY + 0.01, railMidZ);
        railParts.push(railBeam);

        // End buffer stops at both ends of each track (+0.04m proud of railBeam)
        for (const endZ of [railMinZ + 0.12, railMaxZ - 0.12]) {
          const stop = new THREE.BoxGeometry(0.42, 0.30, 0.30);
          stop.translate(railX, D.roofHeight + 0.46, endZ);
          railParts.push(stop);
        }
      }
    }
  });
  const domeStoneRailsMesh = new THREE.Mesh(
    track(mergeStaticGeos(stoneRailPlinthParts)),
    whiteMasonryMat
  );
  const domeRailsMesh = new THREE.Mesh(track(mergeStaticGeos(railParts)), domeRailMat);
  root.add(domeStoneRailsMesh, domeRailsMesh);

  let domesOpenFactor = 0.0;
  let domesTargetOpen = 0.0;
  let domesLastApplied = -1.0;

  const applySlidingDomesPosition = (openFactor: number) => {
    const t = THREE.MathUtils.clamp(openFactor, 0, 1);
    for (let idx = 0; idx < NABAWI_27_DOMES_COORDS.length; idx++) {
      const dm = NABAWI_27_DOMES_COORDS[idx];
      const localIdx = idx % 9;
      const iz = (localIdx % 3) - 1;

      let shiftZ = 0;
      if (dm.courtyardIdx === 1) {
        // Center-North courtyard (z = -30, -20, -10) -> parks at -40 (North) and 0, +10 (South)
        if (iz === -1) shiftZ = -10.0 * t;
        else shiftZ = 20.0 * t;
      } else {
        // West & East courtyards (z = -20, -10, 0) -> parks at -40, -30 (North) and +10 (South)
        if (iz === 1) shiftZ = 10.0 * t;
        else shiftZ = -20.0 * t;
      }

      const px = dm.x;
      const pz = dm.z + shiftZ;

      _dummy.position.set(px, railTopY, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      domeCarriageTrimInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 0.34, pz);
      _dummy.updateMatrix();
      domeCarriageFriezeInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 0.85, pz);
      _dummy.updateMatrix();
      domeBaseFriezeInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 1.04, pz);
      _dummy.updateMatrix();
      domeOuterInst.setMatrixAt(idx, _dummy.matrix);
      domeInnerInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 3.56, pz);
      _dummy.updateMatrix();
      domeFinialInst.setMatrixAt(idx, _dummy.matrix);
    }
    domeOuterInst.instanceMatrix.needsUpdate = true;
    domeInnerInst.instanceMatrix.needsUpdate = true;
    domeBaseFriezeInst.instanceMatrix.needsUpdate = true;
    domeCarriageFriezeInst.instanceMatrix.needsUpdate = true;
    domeCarriageTrimInst.instanceMatrix.needsUpdate = true;
    domeFinialInst.instanceMatrix.needsUpdate = true;
  };

  applySlidingDomesPosition(domesOpenFactor);
  domesLastApplied = domesOpenFactor;

  [
    domeOuterInst,
    domeInnerInst,
    domeBaseFriezeInst,
    domeCarriageFriezeInst,
    domeCarriageTrimInst,
    domeFinialInst,
  ].forEach((im) => {
    im.frustumCulled = false;
    im.computeBoundingSphere();
    root.add(im);
  });

  // Sleek Low-Profile Carved Walnut Mushaf Bookcases (1.10m high x 0.70m wide) with orderly emerald-green Mushafs along SE chamfered column faces
  const mushafCoords = saudiColCoords.filter((_, i) => i % 4 === 0);
  if (mushafCoords.length > 0) {
    const shelfYs = [0.08, 0.49];
    const topShelfY = 0.90;
    const bayCentersX = [-0.155, 0.155];

    const buildMushafCabinetGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      // Molded base plinth (0.70m wide)
      const basePlinth = new THREE.BoxGeometry(0.70, 0.06, 0.28);
      basePlinth.translate(0, 0.03, 0);
      parts.push(basePlinth);

      // Recessed carved walnut back panel
      const back = new THREE.BoxGeometry(0.64, 0.86, 0.028);
      back.translate(0, 0.49, -0.115);
      parts.push(back);

      // Carved side stiles & front fluted pilasters
      for (const sx of [-0.31, 0.31]) {
        const stile = new THREE.BoxGeometry(0.048, 0.88, 0.25);
        stile.translate(sx, 0.50, 0);
        parts.push(stile);

        const pilaster = new THREE.BoxGeometry(0.032, 0.88, 0.024);
        pilaster.translate(sx, 0.50, 0.125);
        parts.push(pilaster);
      }

      // 3 horizontal shelves (2 neat book tiers + top cap)
      for (const sy of [...shelfYs, topShelfY]) {
        const shelf = new THREE.BoxGeometry(0.60, 0.032, 0.245);
        shelf.translate(0, sy, 0);
        parts.push(shelf);
      }

      // Center vertical divider splitting each shelf into 2 orderly compartments
      for (const bayBaseY of [0.285, 0.695]) {
        const divider = new THREE.BoxGeometry(0.028, 0.38, 0.22);
        divider.translate(0, bayBaseY, 0.006);
        parts.push(divider);
      }

      // Stepped Islamic carved crown pediment (total cabinet height = 1.10m, overall width = 0.70m)
      const lowerCornice = new THREE.BoxGeometry(0.68, 0.045, 0.275);
      lowerCornice.translate(0, 0.935, 0);
      parts.push(lowerCornice);

      const upperCornice = new THREE.BoxGeometry(0.70, 0.04, 0.29);
      upperCornice.translate(0, 0.978, 0);
      parts.push(upperCornice);

      const crest = new THREE.BoxGeometry(0.38, 0.082, 0.058);
      crest.translate(0, 1.039, 0.08);
      parts.push(crest);

      const crestApex = new THREE.BoxGeometry(0.18, 0.02, 0.05);
      crestApex.translate(0, 1.09, 0.08);
      parts.push(crestApex);

      return mergeStaticGeos(parts);
    };

    const buildMushafBrassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sy of [...shelfYs, topShelfY]) {
        const trim = new THREE.BoxGeometry(0.59, 0.012, 0.010);
        trim.translate(0, sy, 0.124);
        parts.push(trim);
      }
      const plaque = new THREE.BoxGeometry(0.28, 0.048, 0.014);
      plaque.translate(0, 1.038, 0.112);
      parts.push(plaque);

      const baseBand = new THREE.BoxGeometry(0.66, 0.012, 0.010);
      baseBand.translate(0, 0.04, 0.142);
      parts.push(baseBand);

      return mergeStaticGeos(parts);
    };

    const buildMushafBooksParts = (): { covers: THREE.BufferGeometry; pages: THREE.BufferGeometry } => {
      const coverParts: THREE.BufferGeometry[] = [];
      const pageParts: THREE.BufferGeometry[] = [];
      const slotOrder = [0, 1, 4, 5, 0, 2, 3, 1];

      shelfYs.forEach((sy, sIdx) => {
        const shelfTopY = sy + 0.016;
        bayCentersX.forEach((bayCx, bIdx) => {
          const booksInBay = 4;
          for (let k = 0; k < booksInBay; k++) {
            const globalIdx = sIdx * 8 + bIdx * booksInBay + k;
            const hash = Math.abs(Math.sin(globalIdx * 12.9898 + 4.1414) * 43758.5453) % 1;
            const hash2 = Math.abs(Math.sin(globalIdx * 78.233 + 1.732) * 29431.117) % 1;

            const bw = 0.050 + hash * 0.005;
            const bh = 0.258 + hash2 * 0.022;
            const bd = 0.178 + hash * 0.014;

            const xOffset = (k - (booksInBay - 1) * 0.5) * 0.062;
            const bx = bayCx + xOffset;
            const bz = 0.014;

            const slot = slotOrder[globalIdx % slotOrder.length];
            const uMin = slot / 6 + 0.008;
            const uMax = (slot + 1) / 6 - 0.008;

            const coverGeo = new THREE.BoxGeometry(bw, bh, bd);
            const uv = coverGeo.attributes.uv;
            for (let i = 0; i < uv.count; i++) {
              uv.setX(i, uMin + uv.getX(i) * (uMax - uMin));
            }
            uv.needsUpdate = true;

            coverGeo.translate(0, bh * 0.5, 0);
            coverGeo.translate(bx, shelfTopY, bz);
            coverParts.push(coverGeo);

            const pageGeo = new THREE.BoxGeometry(bw * 0.78, bh * 0.96, bd * 0.90);
            pageGeo.translate(0, bh * 0.5 + 0.006, -0.006);
            pageGeo.translate(bx, shelfTopY, bz);
            pageParts.push(pageGeo);
          }
        });
      });

      return {
        covers: mergeStaticGeos(coverParts),
        pages: mergeStaticGeos(pageParts),
      };
    };

    const mushafBooksParts = buildMushafBooksParts();
    const mushafFrameInst = new THREE.InstancedMesh(
      track(buildMushafCabinetGeo()),
      mushafWoodMat,
      mushafCoords.length
    );
    const mushafBrassInst = new THREE.InstancedMesh(
      track(buildMushafBrassGeo()),
      goldMat,
      mushafCoords.length
    );
    const mushafBookInst = new THREE.InstancedMesh(
      track(mushafBooksParts.covers),
      mushafBooksMat,
      mushafCoords.length
    );
    const mushafPagesInst = new THREE.InstancedMesh(
      track(mushafBooksParts.pages),
      mushafPagesMat,
      mushafCoords.length
    );

    // Seat cleanly flush against the South-East 45° chamfered plinth face
    mushafCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx + 0.86, D.floorY, cz + 0.86);
      _dummy.rotation.set(0, Math.PI / 4, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mushafFrameInst.setMatrixAt(idx, _dummy.matrix);
      mushafBrassInst.setMatrixAt(idx, _dummy.matrix);
      mushafBookInst.setMatrixAt(idx, _dummy.matrix);
      mushafPagesInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: cx + 0.86, z: cz + 0.86, r: 0.42 });
    });

    [mushafFrameInst, mushafBrassInst, mushafBookInst, mushafPagesInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(mushafFrameInst);
  }

  // Chilled Zamzam Containers distributed evenly along prayer corridors (`InstancedMesh`, kept clear of Rawdah/Hujrah front)
  const zamzamStations: Array<[number, number]> = [];
  for (let zx = -60; zx <= 60; zx += 20) {
    for (let zz = -45; zz <= 5; zz += 25) {
      if (!isInsideNabawiFootprint(zx + 3.2, zz, -3.5)) continue;
      if (isInInternalCourtyard(zx, zz, -1)) continue;
      zamzamStations.push([zx + 3.2, zz]);
    }
  }
  const zamzamRackInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(2.1, 0.55, 0.65)),
    chromeMat,
    zamzamStations.length
  );
  const zamzamDrumInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.3 })),
    zamzamStations.length * 3
  );
  zamzamStations.forEach(([zx, zz], idx) => {
    _dummy.position.set(zx, D.floorY + 0.28, zz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    zamzamRackInst.setMatrixAt(idx, _dummy.matrix);

    for (let k = -1; k <= 1; k++) {
      _dummy.position.set(zx + k * 0.62, D.floorY + 0.92, zz);
      _dummy.updateMatrix();
      zamzamDrumInst.setMatrixAt(idx * 3 + (k + 1), _dummy.matrix);
    }

    wallAabbs.push({
      minX: zx - 1.2,
      maxX: zx + 1.2,
      minZ: zz - 0.5,
      maxZ: zz + 0.5,
    });
  });
  zamzamRackInst.instanceMatrix.needsUpdate = true;
  zamzamDrumInst.instanceMatrix.needsUpdate = true;
  zamzamRackInst.computeBoundingSphere();
  zamzamDrumInst.computeBoundingSphere();
  root.add(zamzamRackInst, zamzamDrumInst);

  // =========================================================================
  // STAGE 4: SACRED INTERIOR LANDMARKS
  // (AL-HUJRAH AL-NABAWIYYAH, AL-MUWAJAHAH 3 APERTURES, RAWDAH, MINBAR, MIHRAB, PILLARS)
  // =========================================================================
  // 1. Al-Hujrah al-Nabawiyyah (المقصورة الشريفة) at [36, 0.3, 44]
  const hX = D.hujrahCenterX;
  const hZ = D.hujrahCenterZ;
  const hW = D.hujrahHalfW * 2;
  const hD = D.hujrahHalfD * 2;
  const hH = D.hujrahHeight;

  const hujrahGroup = new THREE.Group();
  hujrahGroup.position.set(hX, D.floorY, hZ);

  // Inner veiled dark-emerald patterned silk curtain chamber behind grillework
  const hujrahCurtainTex = track(createHujrahCurtainTexture(maxAniso));
  const hujrahCurtainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hujrahCurtainTex,
      roughness: 0.64,
      metalness: 0.08,
      emissive: 0x052412,
      emissiveIntensity: 0.14,
    })
  );
  const innerKiswahCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW - 1.6, hH - 0.8, hD - 1.6)),
    hujrahCurtainMat
  );
  innerKiswahCore.position.y = (hH - 0.8) * 0.5;
  hujrahGroup.add(innerKiswahCore);

  // Outer brass & green lattice grille walls (West, North, East)
  const grilleTex = track(createHujrahGrilleTexture());
  const grilleMat = track(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.34,
      metalness: 0.52,
      emissive: 0x082214,
      emissiveIntensity: 0.16,
    })
  );

  const northGrille = new THREE.Mesh(track(new THREE.BoxGeometry(hW, hH, 0.45)), grilleMat);
  northGrille.position.set(0, hH * 0.5, -D.hujrahHalfD);
  const westGrille = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, hH, hD)), grilleMat);
  westGrille.position.set(-D.hujrahHalfW, hH * 0.5, 0);
  const eastGrille = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, hH, hD)), grilleMat);
  eastGrille.position.set(D.hujrahHalfW, hH * 0.5, 0);

  // South Wall: Al-Muwajahah al-Sharifah with 3 Gilded Circular Apertures (facing South +Z)
  const muwajahahTex = track(createMuwajahahPanelTexture());
  const muwajahahMat = track(
    new THREE.MeshStandardMaterial({
      map: muwajahahTex,
      roughness: 0.32,
      metalness: 0.48,
      emissive: 0x0b2b18,
      emissiveIntensity: 0.2,
    })
  );
  const southMuwajahah = new THREE.Mesh(track(new THREE.BoxGeometry(hW, hH, 0.48)), muwajahahMat);
  southMuwajahah.position.set(0, hH * 0.5, D.hujrahHalfD);

  // Sculpted 3D Golden Aperture Rings backed by ornate dark emerald patterned curtain & delicate brass filigree
  const apertureSpecs = [
    { localX: -3.7, r: 0.92 }, // Prophet Muhammad ﷺ (West / Left)
    { localX: 0.3, r: 0.72 },  // Abu Bakr al-Siddiq RA (Center)
    { localX: 4.0, r: 0.72 },  // Umar ibn al-Khattab RA (East / Right)
  ];
  apertureSpecs.forEach((ap) => {
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(ap.r, 0.14, 12, 28)),
      nightGoldGlowMat
    );
    ring.position.set(ap.localX, 3.2, D.hujrahHalfD + 0.26);
    hujrahGroup.add(ring);

    const curtainBacking = new THREE.Mesh(
      track(new THREE.CircleGeometry(ap.r - 0.08, 28)),
      hujrahCurtainMat
    );
    curtainBacking.position.set(ap.localX, 3.2, D.hujrahHalfD + 0.25);
    hujrahGroup.add(curtainBacking);

    // Delicate 3D gilded-brass grille bars across the aperture opening
    for (const rotZ of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.022, 0.022, (ap.r - 0.08) * 1.95, 8)),
        goldMat
      );
      bar.rotation.z = rotZ;
      bar.position.set(ap.localX, 3.2, D.hujrahHalfD + 0.28);
      hujrahGroup.add(bar);
    }
    const innerRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(ap.r * 0.54, 0.028, 8, 24)),
      goldMat
    );
    innerRing.position.set(ap.localX, 3.2, D.hujrahHalfD + 0.28);
    hujrahGroup.add(innerRing);
  });

  // Ornate Golden Cornice & Corner Columns on Hujrah
  const corniceTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW + 0.6, 0.75, hD + 0.6)),
    goldMat
  );
  corniceTop.position.set(0, hH + 0.25, 0);

  [-D.hujrahHalfW, D.hujrahHalfW].forEach((cx) => {
    [-D.hujrahHalfD, D.hujrahHalfD].forEach((cz) => {
      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.42, 0.48, hH + 0.5, 12)),
        goldMat
      );
      post.position.set(cx, hH * 0.5, cz);
      hujrahGroup.add(post);
    });
  });

  const collisionProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));

  const hujrahCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW + 0.56, hH + 0.9, hD + 0.56)),
    collisionProxyMat
  );
  hujrahCollisionProxy.position.set(0, (hH + 0.9) * 0.5, 0);
  hujrahGroup.add(hujrahCollisionProxy);

  hujrahGroup.add(northGrille, westGrille, eastGrille, southMuwajahah, corniceTop);
  root.add(hujrahGroup);
  occluderMeshes.push(hujrahCollisionProxy, southMuwajahah, westGrille, eastGrille, northGrille, innerKiswahCore, corniceTop);
  wallAabbs.push({
    minX: hX - D.hujrahHalfW - 0.35,
    maxX: hX + D.hujrahHalfW + 0.35,
    minZ: hZ - D.hujrahHalfD - 0.35,
    maxZ: hZ + D.hujrahHalfD + 0.35,
  });

  // Shared Carved White Marble Relief & Mosaic Niche Materials
  const mihrabMosaicTex = track(createMihrabMarbleMosaicTexture(maxAniso));
  const mihrabMosaicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mihrabMosaicTex,
      roughness: 0.26,
      metalness: 0.24,
      emissive: 0x2b1d07,
      emissiveIntensity: 0.10,
      side: THREE.DoubleSide,
    })
  );
  const minbarMarbleTex = track(createMinbarMarblePanelTexture(maxAniso));
  const minbarMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minbarMarbleTex,
      roughness: 0.26,
      metalness: 0.08,
    })
  );

  // 2. Al-Mihrab al-Nabawi (المحراب النبوي) centered flush in the Southern Qiblah Wall at [19.6, D.floorY, 59.75]
  const mihrabGroup = new THREE.Group();
  mihrabGroup.position.set(19.6, D.floorY, 59.75);
  // Outer carved white & veined marble surround anchored cleanly to inner Qiblah wall (world z = 60.36 -> local z = +0.61)
  const mihrabFrameLeft = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 6.4, 1.22)),
    interiorMarbleMat
  );
  mihrabFrameLeft.position.set(-1.56, 3.2, 0.0);
  const mihrabFrameRight = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 6.4, 1.22)),
    interiorMarbleMat
  );
  mihrabFrameRight.position.set(1.56, 3.2, 0.0);
  const mihrabUpperPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.06, 1.95, 1.24)),
    minbarMarbleMat
  );
  mihrabUpperPanel.position.set(0, 5.72, 0.0);
  const mihrabCrownCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.32, 0.34, 1.38)),
    goldMat
  );
  mihrabCrownCornice.position.set(0, 6.78, -0.02);
  // Solid marble backing strictly behind the 1.04m deep concave niche (local z = -0.58 .. +0.46)
  const mihrabBackSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 4.8, 0.22)),
    interiorMarbleMat
  );
  mihrabBackSlab.position.set(0, 2.4, 0.50);
  // Deep concave marble-and-gold mosaic prayer niche opening North (-Z) toward Rawdah
  const mihrabConcaveNiche = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.04, 1.04, 4.25, 24, 1, true, -Math.PI * 0.5, Math.PI)),
    mihrabMosaicMat
  );
  mihrabConcaveNiche.position.set(0, 2.18, -0.56);
  // Sculpted mosaic half-dome hood
  const mihrabHood = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.04, 24, 14, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.5)),
    mihrabMosaicMat
  );
  mihrabHood.position.set(0, 4.30, -0.56);
  // Flanking inlaid marble & gold colonnettes framing niche mouth
  for (const sx of [-1.08, 1.08]) {
    const colBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.32, 14)), goldMat);
    colBase.position.set(sx, 0.16, -0.58);
    const colShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.20, 3.85, 16)), mihrabMosaicMat);
    colShaft.position.set(sx, 2.24, -0.58);
    const colCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.27, 0.19, 0.36, 14)), goldMat);
    colCap.position.set(sx, 4.30, -0.58);
    mihrabGroup.add(colBase, colShaft, colCap);
  }
  // Ornate front gilded arch molding & calligraphic medallion above hood
  const mihrabFrontArch = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.10, 0.13, 10, 24, Math.PI)),
    goldMat
  );
  mihrabFrontArch.position.set(0, 4.30, -0.60);
  const mihrabCrestDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.46, 0.10, 20)),
    nightGoldGlowMat
  );
  mihrabCrestDisc.rotation.x = Math.PI / 2;
  mihrabCrestDisc.position.set(0, 5.95, -0.62);
  const mihrabCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.32, 7.0, 1.38)),
    collisionProxyMat
  );
  mihrabCollisionProxy.position.set(0, 3.5, 0.0);
  mihrabGroup.add(
    mihrabFrameLeft,
    mihrabFrameRight,
    mihrabUpperPanel,
    mihrabCrownCornice,
    mihrabBackSlab,
    mihrabConcaveNiche,
    mihrabHood,
    mihrabFrontArch,
    mihrabCrestDisc,
    mihrabCollisionProxy
  );
  root.add(mihrabGroup);
  occluderMeshes.push(mihrabCollisionProxy, mihrabFrameLeft, mihrabFrameRight, mihrabUpperPanel, mihrabBackSlab);
  wallAabbs.push({ minX: 17.4, maxX: 21.8, minZ: 59.0, maxZ: 60.5 });

  // 3. Al-Minbar al-Sharif (المنبر الشريف) flush against Southern Qiblah Wall directly right of Al-Mihrab al-Nabawi [16.0, D.floorY, 58.70]
  const minbarGroup = new THREE.Group();
  minbarGroup.position.set(16.0, D.floorY, 58.70);
  // Sculpted white marble base apron & stepped carved marble cheek walls (3.30m deep -> flush with Qiblah wall z=60.36, leaving front prayer row unobstructed)
  const minbarFloorPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.18, 0.20, 3.30)),
    interiorMarbleMat
  );
  minbarFloorPlinth.position.set(0, 0.10, 0);
  const minbarLeftCheek = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.20, 1.48, 3.16)),
    minbarMarbleMat
  );
  minbarLeftCheek.position.set(-0.94, 0.84, 0);
  const minbarRightCheek = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.20, 1.48, 3.16)),
    minbarMarbleMat
  );
  minbarRightCheek.position.set(0.94, 0.84, 0);
  // Tall rear carved marble pulpit side panels under the upper cupola
  const minbarColliderParts: THREE.Mesh[] = [];
  for (const sx of [-0.94, 0.94]) {
    const rearPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.20, 2.95, 1.24)),
      minbarMarbleMat
    );
    rearPanel.position.set(sx, 1.52, 0.96);
    minbarGroup.add(rearPanel);
    minbarColliderParts.push(rearPanel);
  }
  // Rear carved marble wall flush with Qiblah inner wall (world z = 58.70 + 1.54 + 0.12 = 60.36)
  const minbarBackWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.92, 3.15, 0.24)),
    minbarMarbleMat
  );
  minbarBackWall.position.set(0, 1.62, 1.54);
  // Top pulpit platform slab
  const minbarTopDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.00, 0.24, 1.22)),
    interiorMarbleMat
  );
  minbarTopDeck.position.set(0, 2.94, 0.96);
  // Ascending sculpted white marble staircase (8 steps leading up toward Qiblah platform)
  for (let s = 0; s < 8; s++) {
    const stepH = 0.32;
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.66, stepH, 0.28)),
      interiorMarbleMat
    );
    step.position.set(0, 0.24 + s * stepH, -1.24 + s * 0.22);
    minbarGroup.add(step);
    minbarColliderParts.push(step);
    const riser = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.68, 0.036, 0.036)),
      goldMat
    );
    riser.position.set(0, 0.38 + s * stepH, -1.38 + s * 0.22);
    minbarGroup.add(riser);
  }
  // Ornate Front Entrance Portal facing North (-Z): twin marble columns + carved wood & gilded double doors
  for (const sx of [-0.86, 0.86]) {
    const pCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.15, 3.35, 14)), interiorMarbleMat);
    pCol.position.set(sx, 1.78, -1.56);
    const pCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.20, 0.14, 0.30, 12)), goldMat);
    pCap.position.set(sx, 3.54, -1.56);
    minbarGroup.add(pCol, pCap);
    minbarColliderParts.push(pCol);
  }
  // Pointed gilded portal pediment & frieze above Minbar entrance
  const minbarPortalHeader = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.08, 0.52, 0.30)),
    minbarMarbleMat
  );
  minbarPortalHeader.position.set(0, 3.88, -1.54);
  const minbarPortalCrown = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.06, 0.66, 4)),
    goldMat
  );
  minbarPortalCrown.rotation.y = Math.PI / 4;
  minbarPortalCrown.position.set(0, 4.46, -1.54);
  // Carved dark wood & gilded relief entrance door leaves
  const minbarDoorsGroup: THREE.Mesh[] = [];
  for (const side of [-0.36, 0.36]) {
    const leaf = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 2.60, 0.09)),
      darkWoodMat
    );
    leaf.position.set(side, 1.48, -1.54);
    const trim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.50, 2.24, 0.11)),
      goldMat
    );
    trim.position.set(side, 1.48, -1.54);
    const innerPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 2.10, 0.12)),
      darkWoodMat
    );
    innerPanel.position.set(side, 1.48, -1.54);
    minbarGroup.add(leaf, trim, innerPanel);
    minbarDoorsGroup.push(leaf);
  }
  // Angled carved marble & gold stair balustrades flanking both sides
  for (const sx of [-0.94, 0.94]) {
    const handrail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 0.16, 2.48)),
      goldMat
    );
    handrail.position.set(sx, 2.28, -0.35);
    handrail.rotation.x = -0.82;
    minbarGroup.add(handrail);
  }
  // Four slender white marble columns supporting upper Ottoman cupola canopy
  for (const sx of [-0.80, 0.80]) {
    for (const sz of [0.44, 1.48]) {
      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.095, 0.105, 2.24, 12)),
        interiorMarbleMat
      );
      post.position.set(sx, 4.14, sz);
      const pCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.105, 0.22, 12)), goldMat);
      pCap.position.set(sx, 5.26, sz);
      minbarGroup.add(post, pCap);
      minbarColliderParts.push(post);
    }
  }
  // Ornate gilded entablature & sculpted white-and-gold conical Ottoman cupola + crescent finial
  const minbarCanopyCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.00, 0.32, 1.32)),
    minbarMarbleMat
  );
  minbarCanopyCornice.position.set(0, 5.44, 0.96);
  const minbarGoldTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.12, 0.12, 1.44)),
    goldMat
  );
  minbarGoldTrim.position.set(0, 5.64, 0.96);
  const minbarCupola = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.04, 2.20, 16)),
    minbarMarbleMat
  );
  minbarCupola.position.set(0, 6.78, 0.96);
  const minbarCupolaCap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.32, 0.62, 12)),
    goldMat
  );
  minbarCupolaCap.position.set(0, 7.90, 0.96);
  const minbarCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.20, 0.04, 8, 18, Math.PI * 1.45)),
    nightGoldGlowMat
  );
  minbarCrescent.rotation.z = Math.PI * 0.35;
  minbarCrescent.position.set(0, 8.42, 0.96);
  const minbarCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.22, 8.6, 3.36)),
    collisionProxyMat
  );
  minbarCollisionProxy.position.set(0, 4.3, 0);
  minbarGroup.add(
    minbarFloorPlinth,
    minbarLeftCheek,
    minbarRightCheek,
    minbarBackWall,
    minbarTopDeck,
    minbarPortalHeader,
    minbarPortalCrown,
    minbarCanopyCornice,
    minbarGoldTrim,
    minbarCupola,
    minbarCupolaCap,
    minbarCrescent,
    minbarCollisionProxy
  );
  root.add(minbarGroup);
  occluderMeshes.push(
    minbarCollisionProxy,
    minbarFloorPlinth,
    minbarLeftCheek,
    minbarRightCheek,
    minbarBackWall,
    minbarTopDeck,
    minbarPortalHeader,
    minbarCanopyCornice,
    minbarCupola,
    ...minbarDoorsGroup,
    ...minbarColliderParts
  );
  wallAabbs.push({ minX: 14.88, maxX: 17.12, minZ: 57.0, maxZ: 60.45 });

  // 4. Dikkat al-Aghawat / Al-Mukabbariyah (المكبرية) in Northern Rawdah [22.2, D.floorY, 39.2]
  const dikkahGroup = new THREE.Group();
  dikkahGroup.position.set(22.2, D.floorY, 39.2);
  // Carved white marble platform slab + ornamental carved relief apron + gilded cornice trim
  const dikkahDeck = new THREE.Mesh(track(new THREE.BoxGeometry(3.45, 0.26, 3.45)), interiorMarbleMat);
  dikkahDeck.position.y = 1.62;
  const dikkahApron = new THREE.Mesh(track(new THREE.BoxGeometry(3.56, 0.32, 3.56)), minbarMarbleMat);
  dikkahApron.position.y = 1.38;
  const dikkahGoldBelt = new THREE.Mesh(track(new THREE.BoxGeometry(3.62, 0.08, 3.62)), goldMat);
  dikkahGoldBelt.position.y = 1.74;
  dikkahGroup.add(dikkahDeck, dikkahApron, dikkahGoldBelt);
  // 4 Octagonal sculpted white marble legs with gilded collars & capitals
  [-1.38, 1.38].forEach((px) => {
    [-1.38, 1.38].forEach((pz) => {
      const legGeo = new THREE.CylinderGeometry(0.18, 0.21, 1.32, 8);
      legGeo.rotateY(Math.PI / 8);
      const leg = new THREE.Mesh(track(legGeo), interiorMarbleMat);
      leg.position.set(px, 0.66, pz);
      const baseRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.28, 0.14, 12)), goldMat);
      baseRing.position.set(px, 0.07, pz);
      const topCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.20, 0.20, 12)), goldMat);
      topCap.position.set(px, 1.24, pz);
      dikkahGroup.add(leg, baseRing, topCap);
    });
  });
  // Elegant open gilded-brass railing balustrade (درابزين نحاسي مذهب) around top edge (stair opening on North -Z)
  const addDikkahRailSpan = (x1: number, z1: number, x2: number, z2: number) => {
    const spanLen = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const railGroup = new THREE.Group();
    railGroup.position.set((x1 + x2) * 0.5, 1.78, (z1 + z2) * 0.5);
    railGroup.rotation.y = angle;
    const topBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, spanLen, 10)), goldMat);
    topBar.rotation.x = Math.PI / 2;
    topBar.position.y = 0.88;
    const midBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, spanLen, 10)), goldMat);
    midBar.rotation.x = Math.PI / 2;
    midBar.position.y = 0.44;
    const botBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, spanLen, 10)), goldMat);
    botBar.rotation.x = Math.PI / 2;
    botBar.position.y = 0.06;
    railGroup.add(topBar, midBar, botBar);
    const balCount = Math.max(3, Math.round(spanLen / 0.34));
    for (let b = 0; b <= balCount; b++) {
      const bz = -spanLen * 0.5 + (b / balCount) * spanLen;
      const bal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.032, 0.88, 8)), goldMat);
      bal.position.set(0, 0.44, bz);
      railGroup.add(bal);
    }
    dikkahGroup.add(railGroup);
  };
  addDikkahRailSpan(-1.58, -1.58, -1.58, 1.58); // West railing
  addDikkahRailSpan(1.58, -1.58, 1.58, 1.58);   // East railing
  addDikkahRailSpan(-1.58, 1.58, 1.58, 1.58);   // South railing
  addDikkahRailSpan(-1.58, -1.58, -0.58, -1.58); // North-West half rail flanking stairs
  addDikkahRailSpan(0.58, -1.58, 1.58, -1.58);   // North-East half rail flanking stairs
  // Corner gilded brass post finials
  for (const [cx, cz] of [
    [-1.58, -1.58],
    [1.58, -1.58],
    [-1.58, 1.58],
    [1.58, 1.58],
    [-0.58, -1.58],
    [0.58, -1.58],
  ]) {
    const newel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.055, 0.96, 10)), goldMat);
    newel.position.set(cx, 2.26, cz);
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 10, 10)), nightGoldGlowMat);
    finial.position.set(cx, 2.78, cz);
    dikkahGroup.add(newel, finial);
  }
  // White marble North access steps
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 0.32, 0.34)), interiorMarbleMat);
    step.position.set(0, 0.16 + s * 0.32, -2.55 + s * 0.26);
    dikkahGroup.add(step);
  }
  const dikkahCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.62, 2.9, 4.45)),
    collisionProxyMat
  );
  dikkahCollisionProxy.position.set(0, 1.45, -0.45);
  dikkahGroup.add(dikkahCollisionProxy);
  root.add(dikkahGroup);
  occluderMeshes.push(dikkahCollisionProxy, dikkahDeck, dikkahApron);
  wallAabbs.push({ minX: 20.38, maxX: 24.02, minZ: 36.5, maxZ: 41.0 });

  // 5. Historical Named & Companion Pillars of Al-Rawdah al-Sharifah (أساطين الروضة التاريخية الموحدة بالرخام الأبيض المذهب)
  const rawdahFloorPlinthGeo = track(buildHistoricOctPlinthGeo(0.84, 0.68, 0.26));
  const rawdahDadoBodyGeo = new THREE.CylinderGeometry(0.64, 0.67, 2.46, 8);
  rawdahDadoBodyGeo.rotateY(Math.PI / 8);
  track(rawdahDadoBodyGeo);
  const rawdahDadoCorniceGeo = track(new THREE.CylinderGeometry(0.71, 0.67, 0.14, 16));
  const rawdahShaftGeo = track(new THREE.CylinderGeometry(0.45, 0.48, 2.58, 20));
  const rawdahNeckCollarGeo = track(new THREE.CylinderGeometry(0.51, 0.49, 0.46, 20));
  const rawdahCorinthianCapGeo = track(buildGoldCapitalGeo(0.62, 0.94));
  const rawdahVoluteGeo = track(new THREE.TorusGeometry(0.11, 0.036, 6, 12));
  const rawdahMarbleAbacusGeo = track(new THREE.BoxGeometry(1.32, 0.15, 1.32));
  const rawdahMedallionDiskGeo = track(new THREE.CircleGeometry(0.39, 28));
  const rawdahMedallionWreathGeo = track(new THREE.TorusGeometry(0.40, 0.042, 8, 28));
  const rawdahGoldCrownBlockGeo = track(new THREE.BoxGeometry(1.36, 0.46, 1.36));

  const mountRawdahWhiteGoldPillar = (px: number, pz: number, labelAr: string) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, D.floorY, pz);

    // 1. Stepped White & Gold Floor Base (0..0.26m)
    const pFloorBase = new THREE.Mesh(rawdahFloorPlinthGeo, interiorMarbleMat);

    // 2. 8-Paneled White & Gold Dado Cladding (0.26..2.72m)
    const pDado = new THREE.Mesh(rawdahDadoBodyGeo, rawdahDadoMat);
    pDado.position.y = 1.49;
    const pDadoCornice = new THREE.Mesh(rawdahDadoCorniceGeo, goldMat);
    pDadoCornice.position.y = 2.75;

    // 3. Crisp White & Gold Veined Marble Upper Shaft (2.82..5.40m)
    const pShaft = new THREE.Mesh(rawdahShaftGeo, rawdahShaftMat);
    pShaft.position.y = 4.08;

    // 4. Prominent Emerald-Green & Gold Wreath Calligraphic Medallions on 4 sides (+Z, -Z, -X, +X)
    const medalTex = track(createRawdahMedallionTexture(labelAr, maxAniso));
    const medalMat = track(
      new THREE.MeshStandardMaterial({
        map: medalTex,
        roughness: 0.28,
        metalness: 0.34,
      })
    );
    for (const [mx, mz, ry] of [
      [0, 0.49, 0],
      [0, -0.49, Math.PI],
      [-0.49, 0, -Math.PI / 2],
      [0.49, 0, Math.PI / 2],
    ]) {
      const mDisc = new THREE.Mesh(rawdahMedallionDiskGeo, medalMat);
      mDisc.position.set(mx, 3.36, mz);
      mDisc.rotation.y = ry;
      pGroup.add(mDisc);

      const mWreath = new THREE.Mesh(rawdahMedallionWreathGeo, goldMat);
      mWreath.position.set(mx * 0.98, 3.36, mz * 0.98);
      mWreath.rotation.y = ry;
      pGroup.add(mWreath);
    }

    // 5. Emerald-Green & Gold Calligraphic Collar Band beneath Capital (5.26..5.72m)
    const pCollar = new THREE.Mesh(rawdahNeckCollarGeo, rawdahNeckCollarMat);
    pCollar.position.y = 5.49;

    // 6. Sculpted Gilded Corinthian Acanthus Capital + 4 Corner Volutes + White Marble Abacus (5.72..6.76m)
    const pCap = new THREE.Mesh(rawdahCorinthianCapGeo, rawdahCapMat);
    pCap.position.y = 5.66;
    for (const sx of [-0.50, 0.50]) {
      for (const sz of [-0.50, 0.50]) {
        const volute = new THREE.Mesh(rawdahVoluteGeo, goldMat);
        volute.position.set(sx, 6.46, sz);
        volute.rotation.y = Math.atan2(sx, sz);
        pGroup.add(volute);
      }
    }
    const pAbacus = new THREE.Mesh(rawdahMarbleAbacusGeo, interiorMarbleMat);
    pAbacus.position.y = 6.72;

    // 7. Carved Sandstone Impost & Gilded Cornice Crown supporting Pointed Rawdah Arches
    const pImpost = new THREE.Mesh(sharedGreyImpostGeo, oldHaramImpostMat);
    pImpost.position.y = 6.80;
    const pCrownSpring = new THREE.Mesh(rawdahGoldCrownBlockGeo, oldHaramImpostMat);
    pCrownSpring.position.y = 7.80;
    const pCrownTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.44, 0.10, 1.44)), goldMat);
    pCrownTrim.position.y = 7.58;

    pGroup.add(pFloorBase, pDado, pDadoCornice, pShaft, pCollar, pCap, pAbacus, pImpost, pCrownSpring, pCrownTrim);
    root.add(pGroup);
    occluderMeshes.push(pFloorBase, pDado, pDadoCornice, pShaft, pCollar, pCap, pAbacus, pImpost, pCrownSpring);
    circleCols.push({ x: px, z: pz, r: 0.74 });
  };

  RAWDAH_PILLARS.forEach((rp) => {
    mountRawdahWhiteGoldPillar(rp.x, rp.z, rp.nameAr);
  });
  rawdahCompanionCols.forEach((rc) => {
    mountRawdahWhiteGoldPillar(rc.x, rc.z, rc.labelAr);
  });

  // 5b. Pointed Ornate Islamic Architectural Arches & Floral Ottoman Spandrels connecting Rawdah Pillars to Ceiling
  const rawdahOrnateArchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahOrnateArchTexture(maxAniso)),
      roughness: 0.36,
      metalness: 0.24,
      emissive: 0x2b1b06,
      emissiveIntensity: 0.08,
    })
  );
  const rawdahOrnateSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahOrnateSpandrelTexture(maxAniso)),
      roughness: 0.44,
      metalness: 0.08,
    })
  );

  const buildCustomSpanPointedArch = (x1: number, z1: number, x2: number, z2: number) => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 2.2) return;
    const archSpringY = D.floorY + 7.56;
    const topY = Math.max(2.4, D.roofHeight - 0.50 - archSpringY);
    const halfSpan = Math.max(0.95, dist * 0.5 - 0.48);
    const archThick = 0.54;
    const archRise = Math.min(topY - archThick - 0.14, Math.max(1.55, halfSpan * 0.66));
    const hdA = 0.42;
    const hdS = 0.32;

    const evalRightBezier = (t: number): [number, number, number, number] => {
      const p0x = 0, p0y = archRise;
      const p1x = 0.46 * halfSpan, p1y = 0.88 * archRise;
      const p2x = 1.0 * halfSpan, p2y = 0.56 * archRise;
      const p3x = halfSpan, p3y = 0;

      const mt = 1 - t;
      const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
      const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;

      const dx = 3 * mt * mt * (p1x - p0x) + 6 * mt * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
      const dy = 3 * mt * mt * (p1y - p0y) + 6 * mt * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
      const len = Math.hypot(dx, dy) || 1;
      return [x, y, -dy / len, dx / len];
    };

    const halfSegs = 12;
    const inPts: Array<[number, number]> = [];
    const outPts: Array<[number, number]> = [];
    for (let i = halfSegs; i >= 1; i--) {
      const [rx, ry, rnx, rny] = evalRightBezier(i / halfSegs);
      inPts.push([-rx, ry]);
      outPts.push([-rx - rnx * archThick, ry + rny * archThick]);
    }
    inPts.push([0, archRise]);
    outPts.push([0, Math.min(topY - 0.04, archRise + archThick * 1.06)]);
    for (let i = 1; i <= halfSegs; i++) {
      const [rx, ry, rnx, rny] = evalRightBezier(i / halfSegs);
      inPts.push([rx, ry]);
      outPts.push([rx + rnx * archThick, ry + rny * archThick]);
    }

    const pushQuad = (
      arrPos: number[],
      arrUv: number[],
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      u0: number,
      v0: number,
      u1: number,
      v1: number
    ) => {
      arrPos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      arrUv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };

    const aPos: number[] = [];
    const aUv: number[] = [];
    const sPos: number[] = [];
    const sUv: number[] = [];
    for (let i = 0; i < inPts.length - 1; i++) {
      const [ix0, iy0] = inPts[i];
      const [ox0, oy0] = outPts[i];
      const [ix1, iy1] = inPts[i + 1];
      const [ox1, oy1] = outPts[i + 1];
      const u0 = i * 0.45;
      const u1 = (i + 1) * 0.45;
      pushQuad(aPos, aUv, [ix0, iy0, hdA], [ix1, iy1, hdA], [ox1, oy1, hdA], [ox0, oy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix1, iy1, -hdA], [ix0, iy0, -hdA], [ox0, oy0, -hdA], [ox1, oy1, -hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix0, iy0, -hdA], [ix1, iy1, -hdA], [ix1, iy1, hdA], [ix0, iy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ox0, oy0, hdA], [ox1, oy1, hdA], [ox1, oy1, -hdA], [ox0, oy0, -hdA], u0, 0, u1, 1);

      const sy0 = Math.min(topY, oy0);
      const sy1 = Math.min(topY, oy1);
      const su0 = (ox0 + halfSpan) / (halfSpan * 2);
      const su1 = (ox1 + halfSpan) / (halfSpan * 2);
      pushQuad(sPos, sUv, [ox0, sy0, hdS], [ox1, sy1, hdS], [ox1, topY, hdS], [ox0, topY, hdS], su0, sy0 / topY, su1, 1);
      pushQuad(sPos, sUv, [ox1, sy1, -hdS], [ox0, sy0, -hdS], [ox0, topY, -hdS], [ox1, topY, -hdS], su1, sy1 / topY, su0, 1);
    }

    const archGeo = track(new THREE.BufferGeometry());
    archGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    archGeo.setAttribute('uv', new THREE.Float32BufferAttribute(aUv, 2));
    archGeo.computeVertexNormals();

    const spGeo = track(new THREE.BufferGeometry());
    spGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    spGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    spGeo.computeVertexNormals();

    const archGroup = new THREE.Group();
    archGroup.position.set((x1 + x2) * 0.5, archSpringY, (z1 + z2) * 0.5);
    archGroup.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
    archGroup.add(
      new THREE.Mesh(archGeo, rawdahOrnateArchMat),
      new THREE.Mesh(spGeo, rawdahOrnateSpandrelMat)
    );
    root.add(archGroup);
  };

  const rawdahArchPairs: Array<[number, number, number, number]> = [
    // East Rawdah arcade line bordering Al-Hujrah al-Nabawiyyah
    [25.0, 25.0, 24.8, 36.2],
    [24.8, 36.2, 24.8, 40.0],
    [24.8, 40.0, 24.8, 46.0],
    [24.8, 46.0, 24.8, 50.6],
    [24.8, 50.6, 24.8, 60.2],
    // Central Rawdah longitudinal & transversal bays bridging pillars to Qiblah & adjacent arcades
    [19.0, 46.0, 24.8, 46.0],
    [19.0, 46.0, 20.0, 52.0],
    [20.0, 52.0, 24.8, 50.6],
    [20.0, 52.0, 20.0, 60.2],
    [19.0, 46.0, 5.0, 45.0],
    [20.0, 52.0, 5.0, 55.0],
    [24.8, 36.2, 15.0, 25.0],
  ];
  rawdahArchPairs.forEach(([ax1, az1, ax2, az2]) => buildCustomSpanPointedArch(ax1, az1, ax2, az2));

  // =========================================================================
  // COLLISION, RAYCASTING & TIME-OF-DAY LIGHTING CONTROLS
  // =========================================================================
  const _ray = new THREE.Raycaster();
  const _rayHits: THREE.Intersection[] = [];

  const raycastStructure = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist = 0.1,
    farDist = 500,
    outPoint?: THREE.Vector3
  ): number => {
    _ray.set(origin, dir);
    _ray.near = nearDist;
    _ray.far = farDist;
    _rayHits.length = 0;
    _ray.intersectObjects(occluderMeshes, false, _rayHits);
    if (_rayHits.length > 0) {
      const hitDist = _rayHits[0].distance;
      if (outPoint) {
        outPoint.copy(origin).addScaledVector(dir, hitDist);
      }
      return hitDist;
    }
    return Infinity;
  };

  const _visDir = new THREE.Vector3();
  const isWorldPointVisible = (
    camPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin = 1.2
  ): boolean => {
    _visDir.subVectors(targetPoint, camPos);
    const dist = _visDir.length();
    if (dist <= clearanceMargin + 0.5) return true;
    _visDir.divideScalar(dist);
    const hitDist = raycastStructure(camPos, _visDir, 0.25, dist - clearanceMargin);
    return hitDist === Infinity;
  };

  const _walkOut = new THREE.Vector3();
  const resolveWalkCollision = (
    x: number,
    z: number,
    bodyRadius = 0.65,
    out = _walkOut
  ): THREE.Vector3 => {
    let rx = THREE.MathUtils.clamp(x, -D.plazaHalfW - 14, 332);
    let rz = THREE.MathUtils.clamp(z, D.fenceNorthZ - 14, D.fenceSouthZ + 14);

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < wallAabbs.length; i++) {
        const b = wallAabbs[i];
        if (
          rx + bodyRadius <= b.minX ||
          rx - bodyRadius >= b.maxX ||
          rz + bodyRadius <= b.minZ ||
          rz - bodyRadius >= b.maxZ
        ) {
          continue;
        }
        const cx = THREE.MathUtils.clamp(rx, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(rz, b.minZ, b.maxZ);
        const dx = rx - cx;
        const dz = rz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          if (d < bodyRadius) {
            const push = (bodyRadius - d) / d;
            rx += dx * push;
            rz += dz * push;
          }
        } else {
          const pL = rx - b.minX;
          const pR = b.maxX - rx;
          const pT = rz - b.minZ;
          const pB = b.maxZ - rz;
          const m = Math.min(pL, pR, pT, pB);
          if (m === pL) rx = b.minX - bodyRadius;
          else if (m === pR) rx = b.maxX + bodyRadius;
          else if (m === pT) rz = b.minZ - bodyRadius;
          else rz = b.maxZ + bodyRadius;
        }
      }

      for (let i = 0; i < circleCols.length; i++) {
        const c = circleCols[i];
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minD = c.r + bodyRadius;
        if (Math.abs(dx) >= minD || Math.abs(dz) >= minD) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          if (d > 1e-4) {
            const s = minD / d;
            rx = c.x + dx * s;
            rz = c.z + dz * s;
          } else {
            rz = c.z + minD;
          }
        }
      }
    }

    const insideMosque = isInsideNabawiFootprint(rx, rz, 0);
    const onPlaza =
      Math.abs(rx) <= D.plazaHalfW &&
      rz >= -D.plazaHalfD + D.plazaCenterZ &&
      rz <= D.plazaHalfD + D.plazaCenterZ;
    const insideBaqi = rx >= baqiMinX && rx <= baqiMaxX && rz >= baqiMinZ && rz <= baqiMaxZ;
    const onBaqiAvenue = rx > D.plazaHalfW && rx < baqiMinX && rz >= -18.0 && rz <= D.fenceSouthZ + 1.5;
    out.set(rx, insideMosque ? D.floorY : onPlaza ? 0.09 : insideBaqi ? 0.03 : onBaqiAvenue ? -0.02 : -0.07, rz);
    return out;
  };

  const envCompensatedMats: Array<{
    mat: THREE.MeshStandardMaterial;
    baseMetalness: number;
    baseRoughness: number;
    baseEmissiveHex: number;
    noEnvEmissiveHex?: number;
  }> = [
    { mat: creamMarbleMat, baseMetalness: 0.04, baseRoughness: 0.36, baseEmissiveHex: 0x000000 },
    { mat: darkGraniteMat, baseMetalness: 0.08, baseRoughness: 0.45, baseEmissiveHex: 0x000000 },
    { mat: warmStoneMat, baseMetalness: 0.05, baseRoughness: 0.55, baseEmissiveHex: 0x000000 },
    { mat: roofPavingMat, baseMetalness: 0.04, baseRoughness: 0.44, baseEmissiveHex: 0x000000 },
    { mat: goldMat, baseMetalness: 0.88, baseRoughness: 0.24, baseEmissiveHex: 0x4a3408 },
    { mat: nightGoldGlowMat, baseMetalness: 0.82, baseRoughness: 0.22, baseEmissiveHex: 0xffc645 },
    { mat: bronzeMat, baseMetalness: 0.78, baseRoughness: 0.35, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x261a08 },
    { mat: chromeMat, baseMetalness: 0.85, baseRoughness: 0.25, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x2d3748 },
    { mat: whiteSteelMat, baseMetalness: 0.42, baseRoughness: 0.32, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x1e242b },
    { mat: greenDomeMat, baseMetalness: 0.14, baseRoughness: 0.42, baseEmissiveHex: 0x05200e },
    { mat: greenDomeRibbedMat, baseMetalness: 0.12, baseRoughness: 0.44, baseEmissiveHex: 0x07240d },
    { mat: greenDomeDrumMat, baseMetalness: 0.08, baseRoughness: 0.48, baseEmissiveHex: 0x051c0a },
    { mat: greenDomeWhiteBaseMat, baseMetalness: 0.03, baseRoughness: 0.50, baseEmissiveHex: 0x000000 },
    { mat: whiteMasonryMat, baseMetalness: 0.03, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: ribbedMetallicDomeMat, baseMetalness: 0.42, baseRoughness: 0.34, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x22262b },
    { mat: metallicDomeDrumMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: grilleMat, baseMetalness: 0.52, baseRoughness: 0.34, baseEmissiveHex: 0x082214 },
    { mat: muwajahahMat, baseMetalness: 0.48, baseRoughness: 0.32, baseEmissiveHex: 0x0b2b18 },
    { mat: dome27InnerMat, baseMetalness: 0.22, baseRoughness: 0.36, baseEmissiveHex: 0x1a1207 },
    { mat: dome27BaseFriezeMat, baseMetalness: 0.24, baseRoughness: 0.38, baseEmissiveHex: 0x1a1207 },
    { mat: dome27OuterMat, baseMetalness: 0.08, baseRoughness: 0.36, baseEmissiveHex: 0x16120c },
    { mat: dome27CorniceMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: courtyardRimMat, baseMetalness: 0.06, baseRoughness: 0.45, baseEmissiveHex: 0xffb84d },
    { mat: domeRailMat, baseMetalness: 0.55, baseRoughness: 0.38, baseEmissiveHex: 0x000000 },
    { mat: ceilingUnderMat, baseMetalness: 0.06, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: interiorMarbleMat, baseMetalness: 0.04, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: interiorGoldCapMat, baseMetalness: 0.84, baseRoughness: 0.26, baseEmissiveHex: 0x3b2a06 },
    { mat: interiorGreyImpostMat, baseMetalness: 0.05, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: interiorAblaqMat, baseMetalness: 0.04, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: interiorSpandrelMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: interiorCupolaMat, baseMetalness: 0.28, baseRoughness: 0.34, baseEmissiveHex: 0x3b1f09 },
    { mat: darkAcVentMat, baseMetalness: 0.34, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: acBezelMat, baseMetalness: 0.68, baseRoughness: 0.32, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x241d11 },
    { mat: mushafWoodMat, baseMetalness: 0.06, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: mushafBooksMat, baseMetalness: 0.18, baseRoughness: 0.42, baseEmissiveHex: 0x000000 },
    { mat: mushafPagesMat, baseMetalness: 0.02, baseRoughness: 0.84, baseEmissiveHex: 0x000000 },
    { mat: rawdahDadoMat, baseMetalness: 0.14, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: rawdahShaftMat, baseMetalness: 0.05, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: rawdahNeckCollarMat, baseMetalness: 0.28, baseRoughness: 0.34, baseEmissiveHex: 0x000000 },
    { mat: rawdahCapMat, baseMetalness: 0.84, baseRoughness: 0.26, baseEmissiveHex: 0x3b2a06 },
    { mat: terracottaRimMat, baseMetalness: 0.12, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: oldHaramRedShaftMat, baseMetalness: 0.06, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: oldHaramStoneShaftMat, baseMetalness: 0.04, baseRoughness: 0.56, baseEmissiveHex: 0x000000 },
    { mat: oldHaramImpostMat, baseMetalness: 0.05, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: oldHaramAblaqMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: courtyardFloralShaftMat, baseMetalness: 0.08, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: courtyardAblaqMat, baseMetalness: 0.05, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: courtyardSpandrelMat, baseMetalness: 0.04, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: courtyardLatticeMat, baseMetalness: 0.04, baseRoughness: 0.58, baseEmissiveHex: 0x000000 },
    { mat: hujrahCurtainMat, baseMetalness: 0.08, baseRoughness: 0.64, baseEmissiveHex: 0x052412 },
    { mat: mihrabMosaicMat, baseMetalness: 0.24, baseRoughness: 0.26, baseEmissiveHex: 0x2b1d07 },
    { mat: minbarMarbleMat, baseMetalness: 0.08, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: rawdahOrnateArchMat, baseMetalness: 0.24, baseRoughness: 0.36, baseEmissiveHex: 0x2b1b06 },
    { mat: rawdahOrnateSpandrelMat, baseMetalness: 0.08, baseRoughness: 0.44, baseEmissiveHex: 0x000000 },
    ...qiblahWallMats.map((qMat) => ({
      mat: qMat,
      baseMetalness: 0.08,
      baseRoughness: 0.38,
      baseEmissiveHex: 0xffe0a0,
    })),
    ...interiorWallPanelMats.map((wMat) => ({
      mat: wMat,
      baseMetalness: 0.05,
      baseRoughness: 0.48,
      baseEmissiveHex: 0xffd282,
    })),
    { mat: ptfeCanopyTopMat, baseMetalness: 0.02, baseRoughness: 0.54, baseEmissiveHex: 0x3b352c },
    { mat: ptfeCanopyUnderMat, baseMetalness: 0.02, baseRoughness: 0.56, baseEmissiveHex: 0x26353a },
    { mat: ptfePeakTopMat, baseMetalness: 0.02, baseRoughness: 0.54, baseEmissiveHex: 0x3b352c },
    { mat: ptfePeakUnderMat, baseMetalness: 0.02, baseRoughness: 0.56, baseEmissiveHex: 0x26353a },
    { mat: umbPlinthMat, baseMetalness: 0.05, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: umbGraniteMat, baseMetalness: 0.06, baseRoughness: 0.22, baseEmissiveHex: 0x000000 },
    { mat: umbCapitalMat, baseMetalness: 0.58, baseRoughness: 0.30, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x261a08 },
    { mat: umbGreyCollarMat, baseMetalness: 0.22, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: umbChampagneArmMat, baseMetalness: 0.30, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: umbFanMat, baseMetalness: 0.14, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: umbFanInnerMat, baseMetalness: 0.78, baseRoughness: 0.26, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x2c2008 },
    { mat: umbClosedSleeveMat, baseMetalness: 0.12, baseRoughness: 0.30, baseEmissiveHex: 0x000000 },
    { mat: umbClosedCapMat, baseMetalness: 0.22, baseRoughness: 0.30, baseEmissiveHex: 0x000000 },
    { mat: minaretStoneMat, baseMetalness: 0.04, baseRoughness: 0.56, baseEmissiveHex: 0x000000 },
    { mat: minaretStoneWarmMat, baseMetalness: 0.04, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretLatticeMat, baseMetalness: 0.04, baseRoughness: 0.55, baseEmissiveHex: 0x000000 },
    { mat: minaretExpChevronMat, baseMetalness: 0.05, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretMamlukChevronMat, baseMetalness: 0.04, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretArchLanternMat, baseMetalness: 0.05, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: minaretIronRailMat, baseMetalness: 0.55, baseRoughness: 0.42, baseEmissiveHex: 0x000000 },
    { mat: minaretBrickAccentMat, baseMetalness: 0.04, baseRoughness: 0.62, baseEmissiveHex: 0x000000 },
    { mat: plazaAtlasMat, baseMetalness: 0.18, baseRoughness: 0.36, baseEmissiveHex: 0x0a2e18 },
    { mat: escSignMat, baseMetalness: 0.14, baseRoughness: 0.34, baseEmissiveHex: 0x0b3a22 },
    { mat: escStepMat, baseMetalness: 0.62, baseRoughness: 0.38, baseEmissiveHex: 0x000000 },
    { mat: baqiWallStoneMat, baseMetalness: 0.04, baseRoughness: 0.44, baseEmissiveHex: 0x000000 },
    { mat: baqiWallPlinthMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: baqiWallGrilleMat, baseMetalness: 0.46, baseRoughness: 0.38, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x061f10 },
    { mat: baqiCanopyMat, baseMetalness: 0.04, baseRoughness: 0.48, baseEmissiveHex: 0x2e2a23 },
    { mat: baqiSignMat, baseMetalness: 0.16, baseRoughness: 0.34, baseEmissiveHex: 0x0b3a22 },
    { mat: plazaIronPoleMat, baseMetalness: 0.76, baseRoughness: 0.34, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x161c24 },
    { mat: portalPishtaqMat, baseMetalness: 0.04, baseRoughness: 0.44, baseEmissiveHex: 0x000000 },
    { mat: nabawiDoorLeafMat, baseMetalness: 0.36, baseRoughness: 0.34, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x1c1206 },
    { mat: nabawiGateLunetteMat, baseMetalness: 0.32, baseRoughness: 0.32, baseEmissiveHex: 0x9b5a18 },
    { mat: accessibleRampMat, baseMetalness: 0.08, baseRoughness: 0.42, baseEmissiveHex: 0x000000 },
    { mat: womenCrestMat, baseMetalness: 0.16, baseRoughness: 0.36, baseEmissiveHex: 0x052414 },
    { mat: fenceGraniteMat, baseMetalness: 0.08, baseRoughness: 0.45, baseEmissiveHex: 0x000000 },
    { mat: fenceCurbMat, baseMetalness: 0.04, baseRoughness: 0.36, baseEmissiveHex: 0x000000 },
    { mat: coolerStandGreyMat, baseMetalness: 0.52, baseRoughness: 0.40, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x1e2228 },
    { mat: coolerDarkTrimMat, baseMetalness: 0.35, baseRoughness: 0.38, baseEmissiveHex: 0x000000 },
  ];

  const applyLighting = (preset: LightingPreset, scene: THREE.Scene, hasEnvMap = true) => {
    const noEnv = !hasEnvMap;

    for (let i = 0; i < envCompensatedMats.length; i++) {
      const entry = envCompensatedMats[i];
      if (noEnv) {
        // Without PMREM RoomEnvironment, high metalness reflects black(0); soften to diffuse reflectance so colors stay light & crisp
        entry.mat.metalness = Math.min(0.14, entry.baseMetalness * 0.2);
        entry.mat.roughness = Math.max(entry.baseRoughness, 0.45);
        if (entry.noEnvEmissiveHex !== undefined) {
          entry.mat.emissive.setHex(entry.noEnvEmissiveHex);
          entry.mat.emissiveIntensity = 0.22;
        }
      } else {
        entry.mat.metalness = entry.baseMetalness;
        entry.mat.roughness = entry.baseRoughness;
        entry.mat.emissive.setHex(entry.baseEmissiveHex);
        if (entry.noEnvEmissiveHex !== undefined) {
          entry.mat.emissiveIntensity = 0;
        }
      }
    }

    if (preset === 'day') {
      sunLight.position.set(135, 145, -90);
      sunLight.color.setHex(0xfff7e6);
      sunLight.intensity = noEnv ? 2.05 : 1.9;
      hemiLight.color.setHex(0xf8fbff);
      hemiLight.groundColor.setHex(noEnv ? 0xd8c8b4 : 0xa89278);
      hemiLight.intensity = noEnv ? 1.55 : 0.98;
      ambientLight.color.setHex(0xfffaf0);
      ambientLight.intensity = noEnv ? 0.85 : 0.22;
      fillLight.color.setHex(0xdbeafe);
      fillLight.intensity = noEnv ? 0.72 : 0.45;
      rawdahGlowLight.intensity = noEnv ? 1.85 : 1.3;
      hujrahGlowLight.intensity = noEnv ? 1.45 : 0.9;

      goldMat.emissiveIntensity = noEnv ? 0.32 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.28 : 0.12;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.24 : 0.16;
      interiorWallPanelMats.forEach((m) => { m.emissiveIntensity = noEnv ? 0.10 : 0.06; });
      nightGoldGlowMat.emissiveIntensity = noEnv ? 0.72 : 0.52;
      greenDomeMat.emissiveIntensity = noEnv ? 0.20 : 0.10;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.22 : 0.12;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.16 : 0.08;
      courtyardRimMat.emissiveIntensity = 0.25;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.10 : 0.04;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.16 : 0.10;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.18 : 0.12;
      lampGlowMat.emissiveIntensity = 0.55;
      umbLanternGlassMat.emissiveIntensity = 0.12;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.14 : 0.05;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.16 : 0.07;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.14 : 0.05;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.16 : 0.07;
      escSignMat.emissiveIntensity = noEnv ? 0.28 : 0.16;
      baqiSignMat.emissiveIntensity = noEnv ? 0.30 : 0.18;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.12 : 0.04;

      skyDome.setPreset('day', sunLight.position);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.day, 0.0014);
    } else if (preset === 'sunset') {
      sunLight.position.set(-160, 28, -65);
      sunLight.color.setHex(0xffa95c);
      sunLight.intensity = noEnv ? 1.62 : 1.45;
      hemiLight.color.setHex(0xffd4b2);
      hemiLight.groundColor.setHex(noEnv ? 0x7a6558 : 0x473832);
      hemiLight.intensity = noEnv ? 1.22 : 0.78;
      ambientLight.color.setHex(0xffe7d1);
      ambientLight.intensity = noEnv ? 0.62 : 0.18;
      fillLight.color.setHex(0x88a2d6);
      fillLight.intensity = noEnv ? 0.56 : 0.36;
      rawdahGlowLight.intensity = noEnv ? 2.8 : 2.4;
      hujrahGlowLight.intensity = noEnv ? 2.4 : 2.0;

      goldMat.emissiveIntensity = noEnv ? 0.36 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.32 : 0.16;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.38 : 0.28;
      interiorWallPanelMats.forEach((m) => { m.emissiveIntensity = noEnv ? 0.22 : 0.14; });
      nightGoldGlowMat.emissiveIntensity = noEnv ? 1.05 : 0.85;
      greenDomeMat.emissiveIntensity = noEnv ? 0.32 : 0.22;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.34 : 0.24;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.24 : 0.16;
      courtyardRimMat.emissiveIntensity = 0.95;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.26 : 0.18;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.34 : 0.26;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.36 : 0.28;
      lampGlowMat.emissiveIntensity = 1.25;
      umbLanternGlassMat.emissiveIntensity = 1.05;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.22 : 0.14;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.26 : 0.18;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.22 : 0.14;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.26 : 0.18;
      escSignMat.emissiveIntensity = noEnv ? 0.65 : 0.55;
      baqiSignMat.emissiveIntensity = noEnv ? 0.68 : 0.58;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.20 : 0.12;

      skyDome.setPreset('sunset', sunLight.position);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.sunset, 0.0017);
    } else {
      sunLight.position.set(-90, 125, -155);
      sunLight.color.setHex(0x9fc2ff);
      sunLight.intensity = noEnv ? 0.74 : 0.58;
      hemiLight.color.setHex(noEnv ? 0x5c7ab5 : 0x3a5386);
      hemiLight.groundColor.setHex(noEnv ? 0x4a3d33 : 0x28211b);
      hemiLight.intensity = noEnv ? 1.12 : 0.72;
      ambientLight.color.setHex(0xbfd4f8);
      ambientLight.intensity = noEnv ? 0.48 : 0.16;
      fillLight.color.setHex(0x6d89bd);
      fillLight.intensity = noEnv ? 0.44 : 0.28;
      rawdahGlowLight.intensity = noEnv ? 3.5 : 3.2;
      hujrahGlowLight.intensity = noEnv ? 2.9 : 2.6;

      goldMat.emissiveIntensity = noEnv ? 0.34 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.34 : 0.20;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.46 : 0.34;
      interiorWallPanelMats.forEach((m) => { m.emissiveIntensity = noEnv ? 0.28 : 0.20; });
      nightGoldGlowMat.emissiveIntensity = noEnv ? 1.75 : 1.65;
      greenDomeMat.emissiveIntensity = noEnv ? 0.48 : 0.38;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.52 : 0.42;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.38 : 0.30;
      courtyardRimMat.emissiveIntensity = 1.25;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.32 : 0.22;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.46 : 0.38;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.48 : 0.40;
      lampGlowMat.emissiveIntensity = 2.1;
      umbLanternGlassMat.emissiveIntensity = 1.65;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.28 : 0.22;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.36 : 0.28;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.28 : 0.22;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.36 : 0.28;
      escSignMat.emissiveIntensity = noEnv ? 0.95 : 0.85;
      baqiSignMat.emissiveIntensity = noEnv ? 1.0 : 0.90;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.24 : 0.16;

      skyDome.setPreset('night', sunLight.position);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.night, 0.0016);
    }
  };

  const crowdSystem = createNabawiCrowdSystem({
    root,
    maxAniso,
    wallAabbs,
    circleCols,
    umbrellaCoords: NABAWI_UMBRELLA_COORDS,
    fountainCoords,
    extZamzamSpots,
    interiorColCoords: columnCoords,
    courtyardCenters,
  });

  root.updateMatrixWorld(true);

  return {
    root,
    sunLight,
    gateHitboxes,
    applyLighting,
    setUmbrellasTargetOpen: (open: boolean, instant = false) => {
      umbTargetOpen = open ? 1.0 : 0.0;
      if (instant) {
        umbLinearProgress = umbTargetOpen;
        umbOpenFactor = umbTargetOpen;
        applyUmbrellaArticulation(umbOpenFactor);
        umbLastApplied = umbOpenFactor;
      }
    },
    getUmbrellaOpenFactor: () => umbLinearProgress,
    setSlidingDomesTargetOpen: (open: boolean) => {
      domesTargetOpen = open ? 1.0 : 0.0;
    },
    getSlidingDomesOpenFactor: () => domesOpenFactor,
    setHighlightGate: (gate: NabawiGateInfo | null) => {
      if (!gate) {
        gateHighlightRing.visible = false;
        return;
      }
      gateHighlightRing.visible = true;
      gateHighlightRing.position.set(gate.position[0], 0.34, gate.position[2]);
    },
    raycastStructure,
    resolveWalkCollision,
    isWorldPointVisible,
    update: (
      elapsed: number,
      delta: number,
      cameraPos?: THREE.Vector3,
      camera?: THREE.Camera
    ) => {
      skyDome.update(elapsed, cameraPos);

      // Smooth, majestic constant-rate hydraulic unfolding/closing (~11s) matching real Madinah videos
      if (Math.abs(umbLinearProgress - umbTargetOpen) > 0.0002) {
        const step = Math.max(0.0005, delta * 0.092);
        if (umbLinearProgress < umbTargetOpen) {
          umbLinearProgress = Math.min(umbTargetOpen, umbLinearProgress + step);
        } else {
          umbLinearProgress = Math.max(umbTargetOpen, umbLinearProgress - step);
        }
        umbOpenFactor = THREE.MathUtils.smoothstep(umbLinearProgress, 0, 1);
      }
      if (Math.abs(umbOpenFactor - umbLastApplied) > 0.0004) {
        applyUmbrellaArticulation(umbOpenFactor);
        umbLastApplied = umbOpenFactor;
      }

      // Smooth motorized sliding of the 27 courtyard domes
      if (Math.abs(domesOpenFactor - domesTargetOpen) > 0.0004) {
        domesOpenFactor = THREE.MathUtils.damp(domesOpenFactor, domesTargetOpen, 2.4, delta);
        if (Math.abs(domesOpenFactor - domesTargetOpen) < 0.001) {
          domesOpenFactor = domesTargetOpen;
        }
      }
      if (Math.abs(domesOpenFactor - domesLastApplied) > 0.0005) {
        applySlidingDomesPosition(domesOpenFactor);
        domesLastApplied = domesOpenFactor;
      }

      crowdSystem.update(elapsed, delta, cameraPos, camera);
    },
    dispose: () => {
      crowdSystem.dispose();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {}
      });
    },
  };
}
