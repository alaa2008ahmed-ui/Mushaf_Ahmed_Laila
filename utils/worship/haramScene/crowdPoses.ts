import * as THREE from 'three';
import { evaluateSalahCycle } from '../haramCharacters3D';
import type { CarpetWorshipperSeed, WalkingCrowdSeed } from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';

export function initCrowdPoses(ctx: HaramSceneContext): void {
  const { dummy: _dummy } = ctx;
  const { isInsideHaramInterior } = ctx.terrain;
  const {
    crowdHeadInst,
    crowdFaceScleraInst,
    crowdFaceInst,
    crowdFaceLipsInst,
    crowdBeardInst,
    crowdTorsoInst,
    crowdShirtTorsoInst,
    crowdSuitJacketInst,
    crowdIzarInst,
    crowdThobeInst,
    crowdTrouserPelvisInst,
    crowdTrouserLegLInst,
    crowdTrouserLegRInst,
    crowdAbayaInst,
    crowdHijabInst,
    crowdKhimarInst,
    crowdNiqabInst,
    crowdHairInst,
    crowdShortHairInst,
    crowdTaqiyahInst,
    crowdShemaghInst,
    crowdAgalInst,
    crowdSashInst,
    crowdArmLInst,
    crowdArmRInst,
    crowdShortSleeveLInst,
    crowdShortSleeveRInst,
    crowdHandLInst,
    crowdHandRInst,
    crowdLegLInst,
    crowdLegRInst,
    crowdSandalLInst,
    crowdSandalRInst,
    crowdSneakerLInst,
    crowdSneakerRInst,
    crowdDressShoeLInst,
    crowdDressShoeRInst,
    crowdFemaleFlatLInst,
    crowdFemaleFlatRInst,
    crowdContactShadowInst,
    crowdCaneInst,
    crowdCupInst,
  } = ctx.crowd.walkInsts;

  const {
    seatHeadInst,
    seatFaceScleraInst,
    seatFaceInst,
    seatFaceLipsInst,
    seatBeardInst,
    seatTorsoInst,
    seatShirtTorsoInst,
    seatSuitJacketInst,
    seatIzarInst,
    seatThobeInst,
    seatTrouserPelvisInst,
    seatTrouserLegLInst,
    seatTrouserLegRInst,
    seatAbayaInst,
    seatLowerInst,
    seatHijabInst,
    seatKhimarInst,
    seatNiqabInst,
    seatHairInst,
    seatTaqiyahInst,
    seatShemaghInst,
    seatAgalInst,
    seatArmLInst,
    seatArmRInst,
    seatShortSleeveLInst,
    seatShortSleeveRInst,
    seatHandLInst,
    seatHandRInst,
    seatLegLInst,
    seatLegRInst,
    seatContactShadowInst,
    seatMushafCoverInst,
    seatMushafPagesInst,
    seatRehalInst,
  } = ctx.crowd.seatInsts;

  const _pose = {
    hasCustomPose: false,
    leanX: 0,
    headRx: 0,
    headRy: 0,
    armLRx: 0,
    armLRy: 0,
    armLRz: 0.07,
    armRRx: 0,
    armRRy: 0,
    armRRz: -0.07,
    showCup: false,
  };
  ctx.crowd.poseState = _pose;

  const writeWalkerParts = (
    idx: number,
    seed: WalkingCrowdSeed,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    swing: number,
    bob: number,
    harwalahLean: boolean,
    groundSlopeZ = 0
  ) => {
    const scH = seed.heightScale;
    const scW = seed.widthScale;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const leanX = _pose.hasCustomPose
      ? _pose.leanX
      : seed.isElderly
        ? 0.14
        : harwalahLean
          ? 0.09
          : 0.02;
    const leanZ = leanX * 0.35;

    const place = (
      inst: THREE.InstancedMesh,
      lx: number,
      ly: number,
      lz: number,
      rx: number,
      ryOffset: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
        _dummy.position.set(wx, -100, wz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        inst.setMatrixAt(idx, _dummy.matrix);
        return;
      }
      _dummy.position.set(
        wx + (lx * cosY + lz * sinY) * scW,
        wy + ly * scH + bob * scH,
        wz + (-lx * sinY + lz * cosY) * scW
      );
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(rx, yaw + ryOffset, rz);
      _dummy.scale.set(sx * scW, sy * scH, sz * scW);
      _dummy.updateMatrix();
      inst.setMatrixAt(idx, _dummy.matrix);
    };

    const legSwing = seed.isFemale ? swing * 0.14 : swing;
    const armSwing = seed.isFemale ? swing * 0.35 : swing * 0.72;

    const headZ = leanZ * 1.45 + (seed.isFemale ? 0.010 : 0);
    const hRx = _pose.hasCustomPose ? _pose.headRx + leanX * 0.3 : leanX * 0.4;
    const hRy = _pose.hasCustomPose ? _pose.headRy : 0;
    const hs = seed.isChild ? 1.18 : 1;
    place(crowdHeadInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
    place(crowdFaceScleraInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
    place(crowdFaceInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
    place(crowdFaceLipsInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);

    _dummy.position.set(wx, wy + 0.012 + Math.abs(groundSlopeZ) * 0.08, wz);
    _dummy.rotation.order = 'XYZ';
    _dummy.rotation.set(-Math.atan(groundSlopeZ), yaw, 0);
    _dummy.scale.set(scW * (1 + bob * 1.2), 1, scW * (1 + bob * 1.2));
    _dummy.updateMatrix();
    crowdContactShadowInst.setMatrixAt(idx, _dummy.matrix);

    const usesShirtTorso = !seed.isFemale && seed.maleOutfit === 'shirt_trousers';
    const usesSuitJacket = !seed.isFemale && seed.maleOutfit === 'formal_suit';
    const usesTrousers =
      !seed.isFemale &&
      !seed.isIhram &&
      (seed.maleOutfit === 'shirt_trousers' ||
        seed.maleOutfit === 'tshirt_jeans' ||
        seed.maleOutfit === 'formal_suit' ||
        seed.maleOutfit === 'tracksuit');

    if (seed.isFemale) {
      place(crowdTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesShirtTorso) {
      place(crowdTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesSuitJacket) {
      place(crowdTorsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
    } else {
      place(crowdTorsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }

    const isInside = seed.arena !== 'plaza_walk' || isInsideHaramInterior(wx, wz);

    if (seed.isFemale) {
      place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isInside) {
        // Modest cloth-covered lower legs connecting inside closed abaya straight into femaleFlat shoes
        place(crowdTrouserLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(crowdTrouserLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else {
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      place(crowdSashInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdAgalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdAbayaInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      place(crowdHijabInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(crowdKhimarInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
      const showNiqab =
        (seed.femaleStyle === 'abaya_niqab' || seed.femaleStyle === 'female_ihram_niqab') &&
        !seed.isChild
          ? hs
          : 0;
      place(crowdNiqabInst, 0, 1.56, headZ, hRx, hRy, 0, showNiqab, showNiqab, showNiqab);
    } else {
      place(crowdAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdHijabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdKhimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdNiqabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      if (seed.isIhram) {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesTrousers) {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdTrouserLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
        place(crowdTrouserLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
      } else {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      const showIdtiba =
        seed.isIhram &&
        (seed.arena === 'mataf' || seed.arena === 'mataf_inner' || seed.arena === 'kaaba_static');
      if (showIdtiba) {
        place(crowdSashInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      } else {
        place(crowdSashInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      if (seed.maleHeadgear === 'shemagh') {
        place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShemaghInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdAgalInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      } else {
        place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdAgalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!seed.isIhram || seed.archetype === 'youth_m' || seed.isChild) {
          place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          place(crowdShortHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        } else {
          place(crowdHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
          place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        if (seed.hasTaqiyah) {
          place(crowdTaqiyahInst, 0, 1.565, headZ, hRx, hRy, 0, hs, hs, hs);
        } else {
          place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      const showBeard = seed.archetype === 'man' || seed.archetype === 'elderly_m';
      if (showBeard) {
        place(crowdBeardInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      } else {
        place(crowdBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    }

    const ss = !seed.isFemale && seed.shortSleeves ? 1 : 0;
    const wArmX = seed.isFemale ? 0.164 : 0.192;
    const wArmY = seed.isFemale ? 1.348 : 1.375;
    if (_pose.hasCustomPose) {
      place(crowdArmLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
      place(crowdArmRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
      place(crowdShortSleeveLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, ss, ss, ss);
      place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, ss, ss, ss);
      place(crowdHandLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
      place(crowdHandRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
      place(crowdCaneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (_pose.showCup) {
        const rx = _pose.armRRx;
        const ry = _pose.armRRy;
        const yHandArm = -0.45 * Math.cos(rx) - 0.055 * Math.sin(rx);
        const zHandArm = -0.45 * Math.sin(rx) + 0.055 * Math.cos(rx);
        const lxCup = -wArmX + zHandArm * Math.sin(ry);
        const lyCup = wArmY + yHandArm + 0.02;
        const lzCup = leanZ + zHandArm * Math.cos(ry);
        place(crowdCupInst, lxCup, lyCup, lzCup, 0.08, 0, 0, 1, 1, 1);
      } else {
        place(crowdCupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    } else {
      place(crowdArmLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      place(crowdShortSleeveLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, ss, ss, ss);
      place(crowdHandLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      if (seed.isElderly) {
        place(crowdArmRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, 1, 1, 1);
        place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, ss, ss, ss);
        place(crowdHandRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, 1, 1, 1);
        place(crowdCaneInst, -0.23, 0.43, 0.19 + armSwing * 0.08, 0.08, 0, 0, 1, 1, 1);
      } else {
        place(crowdArmRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, 1, 1, 1);
        place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, ss, ss, ss);
        place(crowdHandRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, 1, 1, 1);
        place(crowdCaneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      place(crowdCupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }

    if (seed.isFemale) {
      if (isInside) {
        // Slim barefoot ankles/legs connecting solidly from inside closed abaya underside to feet
        place(crowdLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(crowdLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else {
        place(crowdLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    } else if (!isInside && usesTrousers) {
      place(crowdLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else {
      place(crowdLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1.0, 1);
      place(crowdLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1.0, 1);
    }

    const sandalS = !isInside && seed.outdoorFootwear === 'sandal' ? 1 : 0;
    const sneakerS = !isInside && seed.outdoorFootwear === 'sneaker' ? 1 : 0;
    const dressS = !isInside && seed.outdoorFootwear === 'dress_shoe' ? 1 : 0;
    const flatS = !isInside && seed.outdoorFootwear === 'female_flat' ? 0.92 : 0;
    place(crowdSandalLInst, 0.092, 0.80, 0, legSwing, 0, 0, sandalS, sandalS, sandalS);
    place(crowdSandalRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sandalS, sandalS, sandalS);
    place(crowdSneakerLInst, 0.092, 0.80, 0, legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
    place(crowdSneakerRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
    place(crowdDressShoeLInst, 0.092, 0.80, 0, legSwing, 0, 0, dressS, dressS, dressS);
    place(crowdDressShoeRInst, -0.092, 0.80, 0, -legSwing, 0, 0, dressS, dressS, dressS);
    place(crowdFemaleFlatLInst, 0.072, 0.80, 0, legSwing, 0, 0, flatS, flatS, flatS);
    place(crowdFemaleFlatRInst, -0.072, 0.80, 0, -legSwing, 0, 0, flatS, flatS, flatS);
  };

  const writeSeatedWorshipper = (
    idx: number,
    s: CarpetWorshipperSeed,
    simTime: number
  ) => {
    const isSecondFloor = s.y > 5;
    const hideSecondFloor = isSecondFloor && ctx.roof.currentCutawayMode >= 2;
    const scH = s.heightScale;
    const scW = s.widthScale;
    const cosY = Math.cos(s.yaw);
    const sinY = Math.sin(s.yaw);
    const wx = hideSecondFloor ? -9999 : s.x;
    const wy = hideSecondFloor ? -100 : s.y;
    const wz = hideSecondFloor ? -9999 : s.z;

    const placeSeat = (
      inst: THREE.InstancedMesh,
      lx: number,
      ly: number,
      lz: number,
      rx: number,
      ryOffset: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
        _dummy.position.set(wx, -100, wz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        inst.setMatrixAt(idx, _dummy.matrix);
        return;
      }
      _dummy.position.set(
        wx + (lx * cosY + lz * sinY) * scW,
        wy + ly * scH,
        wz + (-lx * sinY + lz * cosY) * scW
      );
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(rx, s.yaw + ryOffset, rz);
      _dummy.scale.set(sx * scW, sy * scH, sz * scW);
      _dummy.updateMatrix();
      inst.setMatrixAt(idx, _dummy.matrix);
    };

    const usesShemagh = !s.isFemale && s.maleHeadgear === 'shemagh';
    const showHair = !s.isFemale && !usesShemagh ? 1 : 0;
    const showTaqiyah = !s.isFemale && s.hasTaqiyah ? 1 : 0;
    const showShemagh = usesShemagh ? 1 : 0;
    const showBeard = !s.isFemale ? 1 : 0;
    const showHijab = s.isFemale ? 1 : 0;
    const showNiqab =
      s.isFemale && (s.femaleStyle === 'abaya_niqab' || s.femaleStyle === 'female_ihram_niqab')
        ? 1
        : 0;
    const sArmX = s.isFemale ? 0.164 : 0.192;
    const sArmSitX = s.isFemale ? 0.164 : 0.190;
    const usesShirtTorso = !s.isFemale && s.maleOutfit === 'shirt_trousers';
    const usesSuitJacket = !s.isFemale && s.maleOutfit === 'formal_suit';
    const usesTrousers =
      !s.isFemale &&
      !s.isIhram &&
      (s.maleOutfit === 'shirt_trousers' ||
        s.maleOutfit === 'tshirt_jeans' ||
        s.maleOutfit === 'formal_suit' ||
        s.maleOutfit === 'tracksuit');
    const ss = !s.isFemale && s.shortSleeves ? 1 : 0;

    const placeSeatTorso = (ly: number, lz: number, rx: number, rz: number, hideFemaleTorso = false) => {
      if (s.isFemale && hideFemaleTorso) {
        placeSeat(seatTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesShirtTorso) {
        placeSeat(seatTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatShirtTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesSuitJacket) {
        placeSeat(seatTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatSuitJacketInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      } else {
        placeSeat(seatTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    };

    const placeSeatHeadExtras = (hy: number, hz: number, hrx: number, hry: number, hrz: number) => {
      placeSeat(seatHairInst, 0, hy, hz, hrx, hry, hrz, showHair, showHair, showHair);
      placeSeat(seatTaqiyahInst, 0, hy + 0.004, hz, hrx, hry, hrz, showTaqiyah, showTaqiyah, showTaqiyah);
      placeSeat(seatShemaghInst, 0, hy, hz, hrx, hry, hrz, showShemagh, showShemagh, showShemagh);
      placeSeat(seatAgalInst, 0, hy, hz, hrx, hry, hrz, showShemagh, showShemagh, showShemagh);
      placeSeat(seatBeardInst, 0, hy, hz, hrx, hry, hrz, showBeard, showBeard, showBeard);
      placeSeat(seatHijabInst, 0, hy, hz, hrx, hry, hrz, showHijab, showHijab, showHijab);
      placeSeat(seatNiqabInst, 0, hy, hz, hrx, hry, hrz, showNiqab, showNiqab, showNiqab);
    };

    placeSeat(seatContactShadowInst, 0, 0.010, 0, 0, 0, 0, 1.05, 1, 1.05);

    if (s.kind === 'sleep') {
      placeSeat(seatMushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatMushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatRehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const sleepBreath = Math.sin(simTime * 1.1 + s.phase * 12) * 0.008;
      const flatRx = -Math.PI / 2;

      if (s.isFemale) {
        placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatAbayaInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
      } else if (s.isIhram) {
        placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatIzarInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesTrousers) {
        placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserPelvisInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        placeSeat(seatTrouserLegLInst, 0.095, 0.11, -0.08, flatRx + 0.04, 0, 0.06, 1, 0.98, 1);
        placeSeat(seatTrouserLegRInst, -0.095, 0.11, -0.08, flatRx + 0.04, 0, -0.06, 1, 0.98, 1);
      } else {
        placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatThobeInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      placeSeatTorso(0.145 + sleepBreath, -0.44, flatRx, 0, true);
      placeSeat(seatLegLInst, 0.095, 0.11, -0.08, flatRx + 0.04, 0, 0.06, 1, 0.98, 1);
      placeSeat(seatLegRInst, -0.095, 0.11, -0.08, flatRx + 0.04, 0, -0.06, 1, 0.98, 1);

      const headRoll = s.sleepSide * 0.28;
      placeSeat(seatHeadInst, 0, 0.125, -0.84, flatRx + 0.08, 0, headRoll, 1, 1, 1);
      placeSeat(seatFaceScleraInst, 0, 0.125, -0.84, flatRx + 0.08, 0, headRoll, 1, 1, 1);
      placeSeat(seatFaceInst, 0, 0.125, -0.84, flatRx + 0.08, 0, headRoll, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, 0.125, -0.84, flatRx + 0.08, 0, headRoll, 1, 1, 1);
      placeSeatHeadExtras(0.125, -0.84, flatRx + 0.08, 0, headRoll);
      placeSeat(seatKhimarInst, 0, 0.14, -0.60, flatRx, 0, 0, showHijab, showHijab, showHijab);

      placeSeat(seatArmRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, 1, 1, 1);
      placeSeat(seatShortSleeveRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, ss, ss, ss);
      placeSeat(seatHandRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, 1, 1, 1);
      placeSeat(seatArmLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, 1, 1, 1);
      placeSeat(seatShortSleeveLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, ss, ss, ss);
      placeSeat(seatHandLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, 1, 1, 1);
      return;
    }

    if (s.kind === 'sit') {
      placeSeat(seatMushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatMushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatRehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLowerInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const t = simTime * 1.15 + s.phase * Math.PI * 2;
      const swayRx = (s.sitVariant === 1 ? -0.02 : 0.05) + Math.sin(t) * 0.028;
      const swayRz = Math.sin(t * 0.55) * 0.022;
      const torsoY = 0.52;
      const torsoZ = Math.sin(swayRx) * 0.10;
      placeSeatTorso(torsoY, torsoZ, swayRx, swayRz);

      const headY = 0.90;
      const headZ = torsoZ + 0.03 + (s.isFemale ? 0.008 : 0);
      const headRx = s.sitVariant === 1 ? -0.10 + Math.sin(t) * 0.03 : 0.09 + Math.sin(t * 0.8) * 0.04;
      const headRy = Math.sin(t * 0.42) * 0.16;
      placeSeat(seatHeadInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceScleraInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeatHeadExtras(headY, headZ, headRx, headRy, swayRz * 0.5);
      placeSeat(seatKhimarInst, 0, torsoY + 0.175, torsoZ + 0.015, swayRx * 0.6, 0, swayRz * 0.4, showHijab, showHijab, showHijab);

      if (s.sitVariant === 1) {
        const duaWave = Math.sin(t * 1.4) * 0.06;
        placeSeat(seatArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, 1, 1, 1);
        placeSeat(seatShortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, ss, ss, ss);
        placeSeat(seatHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, 1, 1, 1);
        placeSeat(seatArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, 1, 1, 1);
        placeSeat(seatShortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, ss, ss, ss);
        placeSeat(seatHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, 1, 1, 1);
      } else if (s.sitVariant === 2) {
        const tasbeeh = Math.sin(t * 2.4) * 0.09;
        placeSeat(seatArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, 1, 1, 1);
        placeSeat(seatShortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, ss, ss, ss);
        placeSeat(seatHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, 1, 1, 1);
        placeSeat(seatArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, 1, 1, 1);
        placeSeat(seatShortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, ss, ss, ss);
        placeSeat(seatHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, 1, 1, 1);
      } else {
        placeSeat(seatArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, 1, 1, 1);
        placeSeat(seatShortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, ss, ss, ss);
        placeSeat(seatHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, 1, 1, 1);
        placeSeat(seatArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, 1, 1, 1);
        placeSeat(seatShortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, ss, ss, ss);
        placeSeat(seatHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, 1, 1, 1);
      }
      return;
    }

    if (s.kind === 'quran') {
      const t = simTime * 1.45 + s.phase * Math.PI * 2;
      const swayRx = 0.14 + Math.sin(t) * 0.045;
      const swayRz = Math.sin(t * 0.65) * 0.03;
      const headRx = 0.38 + Math.sin(t * 1.15) * 0.06;
      const headRy = Math.sin(t * 0.55) * 0.11;
      const pageTurnPulse = Math.pow(Math.max(0, Math.sin(simTime * 0.38 + s.phase * 9)), 12);

      placeSeat(seatLowerInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const torsoY = 0.52;
      const torsoZ = Math.sin(swayRx) * 0.12;
      placeSeatTorso(torsoY, torsoZ, swayRx, swayRz);

      const headY = 0.90;
      const headZ = torsoZ + 0.09 + (s.isFemale ? 0.008 : 0);
      placeSeat(seatHeadInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceScleraInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, headY, headZ, headRx, headRy, swayRz * 0.5, 1, 1, 1);
      placeSeatHeadExtras(headY, headZ, headRx, headRy, swayRz * 0.5);
      placeSeat(seatKhimarInst, 0, torsoY + 0.175, torsoZ + 0.035, swayRx * 0.6, 0, swayRz * 0.4, showHijab, showHijab, showHijab);

      const armPitch = s.hasRehal ? -0.82 : -1.04;
      placeSeat(seatArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, 1, 1, 1);
      placeSeat(seatShortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, ss, ss, ss);
      placeSeat(seatHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, 1, 1, 1);
      placeSeat(
        seatArmRInst,
        -sArmSitX,
        torsoY + 0.19,
        torsoZ + 0.03,
        armPitch - pageTurnPulse * 0.32,
        0.26 + pageTurnPulse * 0.25,
        -0.10,
        1,
        1,
        1
      );
      placeSeat(
        seatShortSleeveRInst,
        -sArmSitX,
        torsoY + 0.19,
        torsoZ + 0.03,
        armPitch - pageTurnPulse * 0.32,
        0.26 + pageTurnPulse * 0.25,
        -0.10,
        ss,
        ss,
        ss
      );
      placeSeat(
        seatHandRInst,
        -sArmSitX,
        torsoY + 0.19,
        torsoZ + 0.03,
        armPitch - pageTurnPulse * 0.32,
        0.26 + pageTurnPulse * 0.25,
        -0.10,
        1,
        1,
        1
      );

      const mushafY = s.hasRehal ? 0.22 : 0.52 + Math.sin(t) * 0.015;
      const mushafZ = s.hasRehal ? 0.42 : 0.36;
      const mushafRx = s.hasRehal ? 0.42 : 0.56;
      placeSeat(seatMushafCoverInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
      placeSeat(seatMushafPagesInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
      placeSeat(seatRehalInst, 0, 0, mushafZ, 0, 0, 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0);
      return;
    }

    placeSeat(seatMushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    placeSeat(seatMushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    placeSeat(seatRehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

    const cyc = ((simTime + s.phase * 26) % 26) / 26;
    const breathe = Math.sin(simTime * 2.2 + s.phase * 10) * 0.015;
    const {
      takbirRaise,
      qiyamFold,
      rukuAmt,
      kneelAmt,
      sujoodAmt,
      tasleemYaw,
    } = evaluateSalahCycle(cyc);

    const standActive = kneelAmt < 0.45;

    if (standActive) {
      placeSeat(seatLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      const hipBackZ = -0.12 * rukuAmt;
      const legRx = -0.20 * rukuAmt;
      if (s.isFemale) {
        if (rukuAmt < 0.35) {
          placeSeat(seatLegLInst, 0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
          placeSeat(seatLegRInst, -0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
        } else {
          placeSeat(seatLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(seatAbayaInst, 0, 0, hipBackZ, rukuAmt * 0.16, 0, 0, 1, 1 - rukuAmt * 0.36, 1 - rukuAmt * 0.42);
      } else {
        placeSeat(seatLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
        placeSeat(seatLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
        placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (s.isIhram) {
          placeSeat(seatIzarInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
          placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        } else if (usesTrousers) {
          placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserPelvisInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
          placeSeat(seatTrouserLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          placeSeat(seatTrouserLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
        } else {
          placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatThobeInst, 0, 0, hipBackZ, legRx * 0.45, 0, 0, 1, 1, 1 - rukuAmt * 0.14);
          placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      const bend = rukuAmt * 1.38 + 0.03 * qiyamFold + breathe * 0.6;
      const waistY = 0.92 - 0.05 * rukuAmt;
      const torsoY = waistY + 0.24 * Math.cos(bend);
      const torsoZ = hipBackZ + 0.24 * Math.sin(bend);
      placeSeatTorso(torsoY, torsoZ, bend, 0, true);

      const headY = waistY + 0.64 * Math.cos(bend);
      const headZ = hipBackZ + 0.64 * Math.sin(bend) + (s.isFemale ? 0.008 : 0);
      const headRx = bend * 0.66 + 0.09 * qiyamFold;
      placeSeat(seatHeadInst, 0, headY, headZ, headRx, 0, 0, 1, 1, 1);
      placeSeat(seatFaceScleraInst, 0, headY, headZ, headRx, 0, 0, 1, 1, 1);
      placeSeat(seatFaceInst, 0, headY, headZ, headRx, 0, 0, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, headY, headZ, headRx, 0, 0, 1, 1, 1);
      placeSeatHeadExtras(headY, headZ, headRx, 0, 0);
      placeSeat(seatKhimarInst, 0, torsoY + 0.175, torsoZ + 0.01, bend * 0.65, 0, 0, showHijab, showHijab, showHijab);

      const shY = waistY + 0.44 * Math.cos(bend);
      const shZ = hipBackZ + 0.44 * Math.sin(bend);
      const armSy = THREE.MathUtils.lerp(1.0, 0.72, qiyamFold);
      const armRx = -2.20 * takbirRaise - 0.62 * qiyamFold + 0.66 * rukuAmt;
      const neutralWeight = Math.max(0, 1 - takbirRaise - qiyamFold - rukuAmt);
      const armRzL = 0.06 * neutralWeight + 0.16 * takbirRaise - 0.60 * qiyamFold - 0.18 * rukuAmt;
      const armRzR = -0.06 * neutralWeight - 0.16 * takbirRaise + 0.60 * qiyamFold + 0.18 * rukuAmt;
      placeSeat(seatArmLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      placeSeat(seatShortSleeveLInst, sArmX, shY, shZ, armRx, 0, armRzL, ss, ss * armSy, ss);
      placeSeat(seatHandLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      placeSeat(seatArmRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
      placeSeat(seatShortSleeveRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, ss, ss * armSy, ss);
      placeSeat(seatHandRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
    } else {
      placeSeat(seatIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const hipZ = THREE.MathUtils.lerp(0, -0.22, sujoodAmt);
      placeSeat(seatLowerInst, 0, 0, hipZ, 0, 0, 0, 1, 1, 1);

      const bend = THREE.MathUtils.lerp(0.05 + breathe, 1.42 + breathe * 0.4, sujoodAmt);
      const torsoY = 0.28 + 0.24 * Math.cos(bend);
      const torsoZ = hipZ + 0.24 * Math.sin(bend);
      placeSeatTorso(torsoY, torsoZ, bend, 0);

      const headY = THREE.MathUtils.lerp(0.89 + breathe, 0.17, sujoodAmt);
      const headZ = THREE.MathUtils.lerp(0.02, 0.44, sujoodAmt) + (s.isFemale ? 0.008 : 0);
      const headRx = THREE.MathUtils.lerp(0.14, 0.96, sujoodAmt);
      placeSeat(seatHeadInst, 0, headY, headZ, headRx, tasleemYaw, 0, 1, 1, 1);
      placeSeat(seatFaceScleraInst, 0, headY, headZ, headRx, tasleemYaw, 0, 1, 1, 1);
      placeSeat(seatFaceInst, 0, headY, headZ, headRx, tasleemYaw, 0, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, headY, headZ, headRx, tasleemYaw, 0, 1, 1, 1);
      placeSeatHeadExtras(headY, headZ, headRx, tasleemYaw, 0);
      placeSeat(seatKhimarInst, 0, torsoY + 0.165, torsoZ + 0.02, bend * 0.6, tasleemYaw * 0.4, 0, showHijab, showHijab, showHijab);

      const shY = 0.28 + 0.43 * Math.cos(bend);
      const shZ = hipZ + 0.43 * Math.sin(bend);
      const armRx = THREE.MathUtils.lerp(-0.68, -1.32, sujoodAmt);
      placeSeat(seatArmLInst, sArmSitX, shY, shZ, armRx, -0.06, 0.06, 1, 1, 1);
      placeSeat(seatShortSleeveLInst, sArmSitX, shY, shZ, armRx, -0.06, 0.06, ss, ss, ss);
      placeSeat(seatHandLInst, sArmSitX, shY, shZ, armRx, -0.06, 0.06, 1, 1, 1);
      placeSeat(seatArmRInst, -sArmSitX, shY, shZ, armRx, 0.06, -0.06, 1, 1, 1);
      placeSeat(seatShortSleeveRInst, -sArmSitX, shY, shZ, armRx, 0.06, -0.06, ss, ss, ss);
      placeSeat(seatHandRInst, -sArmSitX, shY, shZ, armRx, 0.06, -0.06, 1, 1, 1);
    }
  };

  ctx.crowd.writeWalkerParts = writeWalkerParts;
  ctx.crowd.writeSeatedWorshipper = writeSeatedWorshipper;
}
