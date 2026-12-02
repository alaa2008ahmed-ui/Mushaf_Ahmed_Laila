import * as THREE from 'three';
import { HaramGateInfo } from '../../data/worshipAndHistory/masjidHaram3DData';

export type MinaretTier = 'colossal' | 'classic' | 'small';

export interface HaramArchMaterials {
  stoneMat: THREE.Material;
  whiteMarbleMat: THREE.Material;
  warmGraniteMat: THREE.Material;
  darkMarbleMat: THREE.Material;
  goldMat: THREE.Material;
  emissiveGoldMat: THREE.Material;
  bronzeMat: THREE.Material;
  mashrabiyaMat: THREE.Material;
  domeMat: THREE.Material;
  lampGlowMat: THREE.Material;
  roofMatStandard: THREE.Material;
  roofMatAccent: THREE.Material;
}

export interface HaramArchContext {
  mats: HaramArchMaterials;
  track: <T extends { dispose: () => void }>(item: T) => T;
  isSoftwareGl: boolean;
  geoCache?: Map<string, THREE.BufferGeometry>;
}

/**
 * Builds an authentic multi-tier Makkah Masjid al-Haram minaret matching the real
 * architectural hierarchy:
 * - 'colossal': 135m-class 3rd Expansion (King Abdullah) 3-balcony minarets (~69m scene height)
 * - 'classic': 89m-class Saudi Grand Portal 2-balcony minarets (~46m scene height)
 * - 'small': Smaller secondary portal & corner minarets/turrets (~27m scene height)
 */
export function createMakkahMinaretBuilder(ctx: HaramArchContext) {
  const { mats, track, isSoftwareGl } = ctx;
  const {
    stoneMat,
    whiteMarbleMat,
    warmGraniteMat,
    goldMat,
    emissiveGoldMat,
    mashrabiyaMat,
    domeMat,
    lampGlowMat,
  } = mats;

  // Shared canonical unit geometries (scaled per tier so draw/memory overhead stays low)
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitOct = track(new THREE.CylinderGeometry(1, 1, 1, 8));
  const unitDodec = track(new THREE.CylinderGeometry(1, 1, 1, 12));
  const unitCol = track(new THREE.CylinderGeometry(0.11, 0.13, 1, 8));
  const unitCorbel = track(new THREE.CylinderGeometry(1.38, 0.92, 1, 12));
  const unitBalcDeck = track(new THREE.CylinderGeometry(1.42, 1.38, 1, 12));
  const unitBalcRail = track(new THREE.CylinderGeometry(1.42, 1.42, 1, 12, 1, true));
  const unitCollar = track(new THREE.TorusGeometry(1, 0.14, 6, 16));
  const unitSpire = track(new THREE.CylinderGeometry(0.06, 0.13, 1, 8));
  const unitOrb = track(new THREE.SphereGeometry(0.24, 10, 8));
  const unitCrescent = track(new THREE.TorusGeometry(0.55, 0.12, 8, 16, Math.PI * 1.45));
  const unitCupola = track(
    new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)
  );
  const unitArchCrown = track(new THREE.TorusGeometry(0.45, 0.08, 6, 12, Math.PI));

  // Build reusable 16-ribbed Makkah helmet cupola profile
  const buildCupolaRibs = (parent: THREE.Group, baseY: number, radius: number, ribCount: number) => {
    const cupola = new THREE.Mesh(unitCupola, domeMat);
    cupola.scale.set(radius, radius * 1.32, radius);
    cupola.position.y = baseY;
    parent.add(cupola);

    const collar = new THREE.Mesh(unitCollar, goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(radius * 1.03, radius * 1.03, 0.85);
    collar.position.y = baseY + 0.05;
    parent.add(collar);

    if (!isSoftwareGl) {
      for (let i = 0; i < ribCount; i++) {
        const a = (i / ribCount) * Math.PI * 2;
        const rib = new THREE.Mesh(unitBox, whiteMarbleMat);
        rib.scale.set(radius * 0.09, radius * 1.18, radius * 0.16);
        rib.position.set(
          Math.cos(a) * radius * 0.68,
          baseY + radius * 0.52,
          Math.sin(a) * radius * 0.68
        );
        rib.rotation.y = -a;
        rib.rotation.z = 0.58;
        parent.add(rib);
      }
    }
  };

  // Build open 8-column arched lantern pavilion
  const buildLanternPavilion = (
    parent: THREE.Group,
    baseY: number,
    height: number,
    radius: number
  ) => {
    const drumFloor = new THREE.Mesh(unitOct, whiteMarbleMat);
    drumFloor.scale.set(radius * 1.08, 0.45, radius * 1.08);
    drumFloor.position.y = baseY + 0.22;
    parent.add(drumFloor);

    // Warm glowing lantern core inside the open colonnade
    const glowCore = new THREE.Mesh(unitOct, lampGlowMat);
    glowCore.scale.set(radius * 0.52, height * 0.82, radius * 0.52);
    glowCore.position.y = baseY + height * 0.48;
    parent.add(glowCore);

    const colCount = 8;
    for (let i = 0; i < colCount; i++) {
      const a = (i / colCount) * Math.PI * 2;
      const col = new THREE.Mesh(unitCol, whiteMarbleMat);
      col.scale.set(radius * 1.1, height * 0.88, radius * 1.1);
      col.position.set(Math.cos(a) * radius * 0.88, baseY + height * 0.48, Math.sin(a) * radius * 0.88);
      parent.add(col);
    }

    const topRing = new THREE.Mesh(unitOct, goldMat);
    topRing.scale.set(radius * 1.05, 0.55, radius * 1.05);
    topRing.position.y = baseY + height - 0.15;
    parent.add(topRing);
  };

  // Build cantilevered muqarnas balcony
  const buildBalcony = (parent: THREE.Group, y: number, radius: number, corbelH: number) => {
    const corbel = new THREE.Mesh(unitCorbel, whiteMarbleMat);
    corbel.scale.set(radius * 0.72, corbelH, radius * 0.72);
    corbel.position.y = y - corbelH * 0.5;
    parent.add(corbel);

    const deck = new THREE.Mesh(unitBalcDeck, stoneMat);
    deck.scale.set(radius * 0.74, 0.42, radius * 0.74);
    deck.position.y = y + 0.21;
    parent.add(deck);

    const rail = new THREE.Mesh(unitBalcRail, whiteMarbleMat);
    rail.scale.set(radius * 0.73, 0.92, radius * 0.73);
    rail.position.y = y + 0.85;
    parent.add(rail);

    const goldBand = new THREE.Mesh(unitCollar, goldMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.scale.set(radius * 1.04, radius * 1.04, 0.75);
    goldBand.position.y = y + 1.32;
    parent.add(goldBand);
  };

  // Build finial spire with 3 golden spheres + Makkah crescent
  const buildFinial = (parent: THREE.Group, baseY: number, scale: number) => {
    const spireH = 4.2 * scale;
    const spire = new THREE.Mesh(unitSpire, emissiveGoldMat);
    spire.scale.set(scale, spireH, scale);
    spire.position.y = baseY + spireH * 0.5;
    parent.add(spire);

    [0.24, 0.50, 0.72].forEach((f, idx) => {
      const orb = new THREE.Mesh(unitOrb, emissiveGoldMat);
      const s = scale * (1.18 - idx * 0.24);
      orb.scale.set(s, s * 0.85, s);
      orb.position.y = baseY + spireH * f;
      parent.add(orb);
    });

    const crescent = new THREE.Mesh(unitCrescent, emissiveGoldMat);
    crescent.scale.setScalar(scale * 1.12);
    crescent.position.y = baseY + spireH + 0.35 * scale;
    crescent.rotation.z = Math.PI * 0.78;
    parent.add(crescent);
  };

  return (x: number, z: number, tier: MinaretTier, heightMult = 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    if (tier === 'colossal') {
      // 3rd Saudi Expansion 135m-class Giant Minaret (~69m scene height)
      const baseW = 4.6;
      const baseH = 17.5;
      const plinth = new THREE.Mesh(unitBox, warmGraniteMat);
      plinth.scale.set(baseW + 0.5, 2.4, baseW + 0.5);
      plinth.position.y = 1.2;

      const baseShaft = new THREE.Mesh(unitBox, stoneMat);
      baseShaft.scale.set(baseW, baseH, baseW);
      baseShaft.position.y = baseH / 2;
      baseShaft.castShadow = !isSoftwareGl;

      // Carved recessed pointed-arch mashrabiya niches on all 4 faces of square pier
      const nicheX = new THREE.Mesh(unitBox, mashrabiyaMat);
      nicheX.scale.set(baseW + 0.14, 10.5, 2.1);
      nicheX.position.y = 9.2;
      const nicheZ = new THREE.Mesh(unitBox, mashrabiyaMat);
      nicheZ.scale.set(2.1, 10.5, baseW + 0.14);
      nicheZ.position.y = 9.2;

      const baseCornice = new THREE.Mesh(unitBox, whiteMarbleMat);
      baseCornice.scale.set(baseW + 0.55, 0.85, baseW + 0.55);
      baseCornice.position.y = baseH + 0.4;
      const baseGoldTrim = new THREE.Mesh(unitBox, goldMat);
      baseGoldTrim.scale.set(baseW + 0.62, 0.32, baseW + 0.62);
      baseGoldTrim.position.y = baseH + 0.95;

      g.add(plinth, baseShaft, nicheX, nicheZ, baseCornice, baseGoldTrim);

      // Lower octagonal fluted shaft (18..33.5m)
      const shaft1 = new THREE.Mesh(unitOct, stoneMat);
      shaft1.scale.set(2.15, 15.5, 2.15);
      shaft1.position.y = 25.5;
      shaft1.castShadow = !isSoftwareGl;
      const shaft1Screens = new THREE.Mesh(unitOct, mashrabiyaMat);
      shaft1Screens.scale.set(2.2, 11.2, 2.2);
      shaft1Screens.position.y = 25.5;
      g.add(shaft1, shaft1Screens);

      // 1st Grand Balcony (y = 33.4)
      buildBalcony(g, 33.4, 2.65, 1.55);

      // Middle 12-sided ribbed shaft (34..47m)
      const shaft2 = new THREE.Mesh(unitDodec, stoneMat);
      shaft2.scale.set(1.78, 13.0, 1.78);
      shaft2.position.y = 40.5;
      const shaft2Band = new THREE.Mesh(unitCollar, goldMat);
      shaft2Band.rotation.x = Math.PI / 2;
      shaft2Band.scale.set(1.86, 1.86, 1.0);
      shaft2Band.position.y = 41.0;
      g.add(shaft2, shaft2Band);

      // 2nd Balcony (y = 47.0)
      buildBalcony(g, 47.0, 2.25, 1.35);

      // Upper slender shaft (47.5..55.2m)
      const shaft3 = new THREE.Mesh(unitDodec, whiteMarbleMat);
      shaft3.scale.set(1.42, 7.6, 1.42);
      shaft3.position.y = 51.3;
      g.add(shaft3);

      // 3rd Balcony (y = 55.1)
      buildBalcony(g, 55.1, 1.88, 1.1);

      // Open 8-column lantern pavilion (55.5..61.8m)
      buildLanternPavilion(g, 55.6, 6.2, 1.46);

      // Makkah Ribbed Helmet Cupola + Tall Golden Finial
      buildCupolaRibs(g, 61.9, 1.54, 12);
      buildFinial(g, 63.7, 1.35);

      g.scale.set(1, heightMult, 1);
      return g;
    }

    if (tier === 'classic') {
      // Classic 89m-class Saudi Grand Portal Minaret (~46.5m scene height)
      const baseW = 3.5;
      const baseH = 13.8;
      const plinth = new THREE.Mesh(unitBox, warmGraniteMat);
      plinth.scale.set(baseW + 0.42, 2.0, baseW + 0.42);
      plinth.position.y = 1.0;

      const baseShaft = new THREE.Mesh(unitBox, stoneMat);
      baseShaft.scale.set(baseW, baseH, baseW);
      baseShaft.position.y = baseH / 2;
      baseShaft.castShadow = !isSoftwareGl;

      const nicheX = new THREE.Mesh(unitBox, mashrabiyaMat);
      nicheX.scale.set(baseW + 0.12, 8.0, 1.55);
      nicheX.position.y = 7.4;
      const nicheZ = new THREE.Mesh(unitBox, mashrabiyaMat);
      nicheZ.scale.set(1.55, 8.0, baseW + 0.12);
      nicheZ.position.y = 7.4;

      const baseCornice = new THREE.Mesh(unitBox, whiteMarbleMat);
      baseCornice.scale.set(baseW + 0.44, 0.7, baseW + 0.44);
      baseCornice.position.y = baseH + 0.35;
      const baseGoldTrim = new THREE.Mesh(unitBox, goldMat);
      baseGoldTrim.scale.set(baseW + 0.5, 0.25, baseW + 0.5);
      baseGoldTrim.position.y = baseH + 0.8;
      g.add(plinth, baseShaft, nicheX, nicheZ, baseCornice, baseGoldTrim);

      // Lower octagonal shaft (14..26m)
      const shaft1 = new THREE.Mesh(unitOct, stoneMat);
      shaft1.scale.set(1.68, 12.2, 1.68);
      shaft1.position.y = 20.1;
      shaft1.castShadow = !isSoftwareGl;
      const shaft1Screens = new THREE.Mesh(unitOct, mashrabiyaMat);
      shaft1Screens.scale.set(1.73, 8.2, 1.73);
      shaft1Screens.position.y = 20.2;
      g.add(shaft1, shaft1Screens);

      // 1st Balcony (y = 26.2)
      buildBalcony(g, 26.2, 2.15, 1.3);

      // Upper 12-sided shaft (26.6..36m)
      const shaft2 = new THREE.Mesh(unitDodec, stoneMat);
      shaft2.scale.set(1.32, 9.4, 1.32);
      shaft2.position.y = 31.3;
      const shaft2Band = new THREE.Mesh(unitCollar, goldMat);
      shaft2Band.rotation.x = Math.PI / 2;
      shaft2Band.scale.set(1.38, 1.38, 0.85);
      shaft2Band.position.y = 31.6;
      g.add(shaft2, shaft2Band);

      // 2nd Balcony (y = 36.0)
      buildBalcony(g, 36.0, 1.75, 1.05);

      // Open 8-column lantern pavilion (36.5..41.2m)
      buildLanternPavilion(g, 36.5, 4.7, 1.18);

      // Ribbed Cupola + Golden Finial & Crescent
      buildCupolaRibs(g, 41.2, 1.24, 10);
      buildFinial(g, 42.7, 1.0);

      g.scale.set(1, heightMult, 1);
      return g;
    }

    // 'small': Smaller Exterior Portal & Corner Minarets / Turrets (~27.5m scene height)
    const baseW = 2.4;
    const baseH = 12.4;
    const plinth = new THREE.Mesh(unitBox, warmGraniteMat);
    plinth.scale.set(baseW + 0.3, 1.6, baseW + 0.3);
    plinth.position.y = 0.8;

    const baseShaft = new THREE.Mesh(unitBox, stoneMat);
    baseShaft.scale.set(baseW, baseH, baseW);
    baseShaft.position.y = baseH / 2;

    const archTrim = new THREE.Mesh(unitArchCrown, goldMat);
    archTrim.scale.set(1.1, 1.1, 1.1);
    archTrim.position.set(0, 9.5, baseW * 0.51);

    const baseCornice = new THREE.Mesh(unitBox, whiteMarbleMat);
    baseCornice.scale.set(baseW + 0.32, 0.55, baseW + 0.32);
    baseCornice.position.y = baseH + 0.25;
    g.add(plinth, baseShaft, archTrim, baseCornice);

    // Octagonal middle shaft (12.6..20.2m)
    const shaft = new THREE.Mesh(unitOct, stoneMat);
    shaft.scale.set(1.14, 7.6, 1.14);
    shaft.position.y = 16.4;
    const shaftScreen = new THREE.Mesh(unitOct, mashrabiyaMat);
    shaftScreen.scale.set(1.18, 4.8, 1.18);
    shaftScreen.position.y = 16.4;
    g.add(shaft, shaftScreen);

    // Single ornate balcony (y = 20.2)
    buildBalcony(g, 20.2, 1.48, 0.9);

    // Open lantern pavilion (20.6..24.0m)
    buildLanternPavilion(g, 20.6, 3.4, 0.88);

    // Ribbed cupola + finial
    buildCupolaRibs(g, 24.0, 0.94, 8);
    buildFinial(g, 25.1, 0.72);

    g.scale.set(1, heightMult, 1);
    return g;
  };
}

/**
 * Builds an authentic multi-sided clerestory drum + sculpted ribbed Saudi dome + golden finial.
 */
export function createSaudiRibbedDome(
  ctx: HaramArchContext,
  radius: number,
  drumHeight: number,
  options?: {
    ribCount?: number;
    finialScale?: number;
    sideSegments?: number;
    drumMat?: THREE.Material;
    domeMat?: THREE.Material;
  }
): THREE.Group {
  const { mats, track, isSoftwareGl, geoCache } = ctx;
  const g = new THREE.Group();
  const segs = options?.sideSegments ?? 16;
  const ribCount = options?.ribCount ?? 16;
  const finialScale = options?.finialScale ?? Math.max(0.75, radius / 6.5);

  const drumBodyMat = options?.drumMat ?? mats.stoneMat;
  const domeShellMat = options?.domeMat ?? mats.domeMat;

  const getGeo = (key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry => {
    if (!geoCache) return track(factory());
    let geo = geoCache.get(key);
    if (!geo) {
      geo = track(factory());
      geoCache.set(key, geo);
    }
    return geo;
  };
  const domeKey = `${radius.toFixed(2)}:${drumHeight.toFixed(2)}:${segs}:${finialScale.toFixed(2)}`;

  // Lower stone plinth drum
  const drumBase = new THREE.Mesh(
    getGeo(`dBase:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.04, radius * 1.07, drumHeight * 0.35, segs)),
    mats.whiteMarbleMat
  );
  drumBase.position.y = drumHeight * 0.175;
  g.add(drumBase);

  // Clerestory windowed drum
  const clerestoryDrum = new THREE.Mesh(
    getGeo(`dClerestory:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.0, radius * 1.03, drumHeight * 0.65, segs)),
    drumBodyMat
  );
  clerestoryDrum.position.y = drumHeight * 0.675;
  g.add(clerestoryDrum);

  // Recessed arched mashrabiya clerestory strip
  const windowBand = new THREE.Mesh(
    getGeo(`dWinBand:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, drumHeight * 0.42, segs)),
    mats.mashrabiyaMat
  );
  windowBand.position.y = drumHeight * 0.66;
  g.add(windowBand);

  // Engaged stone pilasters dividing clerestory windows
  const pierGeo = getGeo(
    `dPier:${domeKey}`,
    () => new THREE.BoxGeometry(radius * 0.13, drumHeight * 0.72, radius * 0.12)
  );
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const pier = new THREE.Mesh(pierGeo, mats.stoneMat);
    pier.position.set(
      Math.cos(a) * radius * 0.99,
      drumHeight * 0.66,
      Math.sin(a) * radius * 0.99
    );
    pier.rotation.y = -a + Math.PI / 2;
    g.add(pier);
  }

  // Stepped golden & white marble cornice collar
  const cornice = new THREE.Mesh(
    getGeo(`dCornice:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 0.55, segs)),
    mats.whiteMarbleMat
  );
  cornice.position.y = drumHeight + 0.18;
  const goldFrieze = new THREE.Mesh(
    getGeo(`dGoldFrieze:${domeKey}`, () => new THREE.TorusGeometry(radius * 1.04, 0.16, 6, segs)),
    mats.goldMat
  );
  goldFrieze.rotation.x = Math.PI / 2;
  goldFrieze.position.y = drumHeight + 0.42;
  g.add(cornice, goldFrieze);

  // Sculpted dome shell
  const domeMesh = new THREE.Mesh(
    getGeo(`dShell:${radius.toFixed(2)}`, () => new THREE.SphereGeometry(radius * 0.98, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
    domeShellMat
  );
  domeMesh.scale.set(1, 0.92, 1);
  domeMesh.position.y = drumHeight + 0.38;
  g.add(domeMesh);

  // Meridional architectural ribs crowning the dome
  if (!isSoftwareGl && ribCount > 0) {
    const ribGeo = getGeo(
      `dRib:${radius.toFixed(2)}`,
      () => new THREE.TorusGeometry(radius * 0.985, Math.max(0.08, radius * 0.024), 5, 16, Math.PI)
    );
    for (let i = 0; i < ribCount / 2; i++) {
      const rib = new THREE.Mesh(ribGeo, mats.whiteMarbleMat);
      rib.scale.set(1, 0.92, 1);
      rib.position.y = drumHeight + 0.38;
      rib.rotation.y = (i / (ribCount / 2)) * Math.PI;
      g.add(rib);
    }
  }

  // Lantern apex cap + golden spire + crescent
  const apexCap = new THREE.Mesh(
    getGeo(`dApex:${radius.toFixed(2)}`, () => new THREE.CylinderGeometry(radius * 0.16, radius * 0.24, 0.65, 12)),
    mats.goldMat
  );
  apexCap.position.y = drumHeight + 0.38 + radius * 0.92;
  const spireH = 2.6 * finialScale;
  const spire = new THREE.Mesh(
    getGeo(`dSpire:${finialScale.toFixed(2)}`, () => new THREE.CylinderGeometry(0.08 * finialScale, 0.22 * finialScale, spireH, 8)),
    mats.emissiveGoldMat
  );
  spire.position.y = drumHeight + 0.7 + radius * 0.92 + spireH * 0.5;

  const crescent = new THREE.Mesh(
    getGeo(
      `dCrescent:${finialScale.toFixed(2)}`,
      () => new THREE.TorusGeometry(0.42 * finialScale, 0.09 * finialScale, 8, 14, Math.PI * 1.45)
    ),
    mats.emissiveGoldMat
  );
  crescent.position.y = drumHeight + 0.7 + radius * 0.92 + spireH + 0.28 * finialScale;
  crescent.rotation.z = Math.PI * 0.78;

  g.add(apexCap, spire, crescent);
  return g;
}

/**
 * Builds an authentic Saudi Royal Tri-Arch Portal (used for King Abdulaziz 1,
 * King Fahd 79, and King Abdullah 100 gates) or Classic Saudi Portal.
 */
export function buildRoyalHaramPortal(
  ctx: HaramArchContext,
  gate: HaramGateInfo,
  plaqueMat: THREE.Material
): {
  group: THREE.Group;
  jambOffsets: Array<{ offX: number; halfW: number; halfD: number }>;
} {
  const { mats, track } = ctx;
  const {
    stoneMat,
    whiteMarbleMat,
    warmGraniteMat,
    goldMat,
    bronzeMat,
    mashrabiyaMat,
    lampGlowMat,
  } = mats;

  const gWrap = new THREE.Group();
  const isRoyalTriArch =
    gate.id === 'gate-1' || gate.id === 'gate-79' || gate.id === 'gate-100';

  if (isRoyalTriArch) {
    const isGate100 = gate.id === 'gate-100';
    const scaleH = isGate100 ? 1.15 : 1.0;

    // Central towering portal piers
    const pGeo = track(new THREE.BoxGeometry(2.0, 17.4 * scaleH, 3.0));
    const pL = new THREE.Mesh(pGeo, stoneMat);
    pL.position.set(-4.6, 8.7 * scaleH, 0);
    const pR = new THREE.Mesh(pGeo, stoneMat);
    pR.position.set(4.6, 8.7 * scaleH, 0);

    // Outer flanking side-arch piers (forming the signature 3-arch Saudi Royal Gate)
    const sidePGeo = track(new THREE.BoxGeometry(1.5, 13.8 * scaleH, 2.5));
    const spL = new THREE.Mesh(sidePGeo, stoneMat);
    spL.position.set(-8.6, 6.9 * scaleH, -0.2);
    const spR = new THREE.Mesh(sidePGeo, stoneMat);
    spR.position.set(8.6, 6.9 * scaleH, -0.2);

    // Granite base plinths on all 4 piers
    const plinthGeo = track(new THREE.BoxGeometry(2.15, 2.2, 3.15));
    [-4.6, 4.6].forEach((px) => {
      const pl = new THREE.Mesh(plinthGeo, warmGraniteMat);
      pl.position.set(px, 1.1, 0);
      gWrap.add(pl);
    });
    const sidePlinthGeo = track(new THREE.BoxGeometry(1.65, 2.2, 2.65));
    [-8.6, 8.6].forEach((px) => {
      const pl = new THREE.Mesh(sidePlinthGeo, warmGraniteMat);
      pl.position.set(px, 1.1, -0.2);
      gWrap.add(pl);
    });

    // Engaged twin marble columns & golden capitals flanking main & side arches
    const colGeo = track(new THREE.CylinderGeometry(0.42, 0.48, 12.2 * scaleH, 10));
    const capGeo = track(new THREE.CylinderGeometry(0.68, 0.44, 0.7, 8));
    [-3.55, 3.55].forEach((cx) => {
      const col = new THREE.Mesh(colGeo, whiteMarbleMat);
      col.position.set(cx, 6.1 * scaleH, 1.32);
      const cap = new THREE.Mesh(capGeo, goldMat);
      cap.position.set(cx, 12.4 * scaleH, 1.32);
      gWrap.add(col, cap);
    });

    // Main central golden arch + stepped marble pediment crown
    const mainLintel = new THREE.Mesh(
      track(new THREE.BoxGeometry(12.2, 3.6 * scaleH, 3.2)),
      whiteMarbleMat
    );
    mainLintel.position.set(0, 17.6 * scaleH, 0);
    const crownStep = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.6, 1.5 * scaleH, 2.8)),
      stoneMat
    );
    crownStep.position.set(0, 20.1 * scaleH, 0);
    const crownTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(12.6, 0.6, 3.35)),
      goldMat
    );
    crownTrim.position.set(0, 19.35 * scaleH, 0);
    const crownCrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.8, 0.7 * scaleH, 2.9)),
      goldMat
    );
    crownCrest.position.set(0, 21.15 * scaleH, 0);

    const mainArch = new THREE.Mesh(
      track(new THREE.TorusGeometry(3.55, 0.52, 8, 18, Math.PI)),
      goldMat
    );
    mainArch.position.set(0, 12.0 * scaleH, 1.25);

    const centralClearH = 5.4;
    const centralSpandrelH = 16.0 * scaleH - centralClearH;
    const centralSpandrel = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.4, centralSpandrelH, 2.34)),
      stoneMat
    );
    centralSpandrel.position.set(0, centralClearH + centralSpandrelH / 2, 0);

    const centralDoorTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.46, 0.46, 2.94)),
      goldMat
    );
    centralDoorTrim.position.set(0, centralClearH + 0.2, 0);

    const centralFrieze = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.3, 1.38, 2.68)),
      whiteMarbleMat
    );
    centralFrieze.position.set(0, centralClearH + 1.1, 0);

    const transomH = 15.6 * scaleH - (centralClearH + 1.75);
    const transom = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.1, transomH, 2.48)),
      mashrabiyaMat
    );
    transom.position.set(0, centralClearH + 1.75 + transomH / 2, 0);

    // Side arches + lintels + solid upper spandrels & mashrabiya screens
    const sideClearH = 4.9;
    const sideSpandrelH = 13.2 * scaleH - sideClearH;
    const sideTransomH = 13.0 * scaleH - (sideClearH + 1.25);
    const sideLintelGeo = track(new THREE.BoxGeometry(3.4, 2.4 * scaleH, 2.6));
    const sideArchGeo = track(new THREE.TorusGeometry(1.4, 0.34, 6, 12, Math.PI));
    const sideSpandrelGeo = track(new THREE.BoxGeometry(2.6, sideSpandrelH, 1.88));
    const sideDoorTrimGeo = track(new THREE.BoxGeometry(2.65, 0.36, 2.36));
    const sideFriezeGeo = track(new THREE.BoxGeometry(2.55, 0.96, 2.16));
    const sideTransomGeo = track(new THREE.BoxGeometry(2.45, sideTransomH, 2.02));
    [-6.65, 6.65].forEach((sx) => {
      const sLintel = new THREE.Mesh(sideLintelGeo, whiteMarbleMat);
      sLintel.position.set(sx, 14.2 * scaleH, -0.2);
      const sArch = new THREE.Mesh(sideArchGeo, goldMat);
      sArch.position.set(sx, 9.8 * scaleH, 0.92);
      const sSpandrel = new THREE.Mesh(sideSpandrelGeo, stoneMat);
      sSpandrel.position.set(sx, sideClearH + sideSpandrelH / 2, -0.2);
      const sTrim = new THREE.Mesh(sideDoorTrimGeo, goldMat);
      sTrim.position.set(sx, sideClearH + 0.16, -0.2);
      const sFrieze = new THREE.Mesh(sideFriezeGeo, whiteMarbleMat);
      sFrieze.position.set(sx, sideClearH + 0.81, -0.2);
      const sTransom = new THREE.Mesh(sideTransomGeo, mashrabiyaMat);
      sTransom.position.set(sx, sideClearH + 1.25 + sideTransomH / 2, -0.2);
      gWrap.add(sLintel, sArch, sSpandrel, sTrim, sFrieze, sTransom);
    });

    // Broad stepped white marble threshold apron
    const threshold = new THREE.Mesh(
      track(new THREE.BoxGeometry(19.2, 0.14, 4.4)),
      whiteMarbleMat
    );
    threshold.position.set(0, 0.06, 0);

    // Plaque front & back
    const plaqueGeo = track(new THREE.PlaneGeometry(9.6, 2.6));
    const plaqueFront = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueFront.position.set(0, 17.6 * scaleH, 1.66);
    const plaqueBack = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueBack.position.set(0, 17.6 * scaleH, -1.66);
    plaqueBack.rotation.y = Math.PI;

    // Open bronze double-doors inside central portal (sized cleanly below centralClearH)
    const doorGeo = track(new THREE.BoxGeometry(0.26, 5.35, 2.3));
    const doorL = new THREE.Mesh(doorGeo, bronzeMat);
    doorL.position.set(-3.35, 2.675, -1.2);
    const doorR = new THREE.Mesh(doorGeo, bronzeMat);
    doorR.position.set(3.35, 2.675, -1.2);

    // Wall-mounted entrance lanterns
    const lampGeo = track(new THREE.SphereGeometry(0.42, 8, 8));
    [-4.6, 4.6, -8.6, 8.6].forEach((lx) => {
      const lamp = new THREE.Mesh(lampGeo, lampGlowMat);
      lamp.position.set(lx, 4.9, lx === -8.6 || lx === 8.6 ? 1.25 : 1.68);
      gWrap.add(lamp);
    });

    gWrap.add(
      pL,
      pR,
      spL,
      spR,
      mainLintel,
      crownStep,
      crownTrim,
      crownCrest,
      mainArch,
      centralSpandrel,
      centralDoorTrim,
      centralFrieze,
      transom,
      threshold,
      plaqueFront,
      plaqueBack,
      doorL,
      doorR
    );

    return {
      group: gWrap,
      jambOffsets: [
        { offX: -4.6, halfW: 1.05, halfD: 1.55 },
        { offX: 4.6, halfW: 1.05, halfD: 1.55 },
        { offX: -8.6, halfW: 0.78, halfD: 1.3 },
        { offX: 8.6, halfW: 0.78, halfD: 1.3 },
      ],
    };
  }

  // Standard Major or Minor Gate (cleanly handled back in caller's shared instanced/pooled geos, or fallback)
  return {
    group: gWrap,
    jambOffsets: gate.isMajor
      ? [
          { offX: -4.4, halfW: 0.92, halfD: 1.32 },
          { offX: 4.4, halfW: 0.92, halfD: 1.32 },
        ]
      : [
          { offX: -2.6, halfW: 0.6, halfD: 0.96 },
          { offX: 2.6, halfW: 0.6, halfD: 0.96 },
        ],
  };
}
