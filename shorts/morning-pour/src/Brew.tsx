// "Morning Pour": a barista picks beans, weighs, grinds, blooms and pours a filter coffee.
// Same post chain as the bridge short: ink -> lens pre -> lens main -> bloom -> NEUTRAL tone map -> grade (MSAA 4).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { Cafe } from "./cafe";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { TOTAL, camAt } from "./story";

export const BREW_FRAMES = TOTAL;
type PostToggles = { ink: boolean; lens: boolean; bloom: boolean; grade: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, bloom: true, grade: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const cafe = useMemo(() => new Cafe(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.6, widthFar: 3.2, distNear: 0.35, distFar: 4, fadeNear: 30, fadeFar: 60, depthLo: 0.006, depthHi: 0.02 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.85),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  useMemo(() => { scene.background = new THREE.Color("#e9d7b8"); }, [scene]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : <></>}
      {on.lens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : <></>}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  const c = camAt(f);
  cam.position.set(...c.pos);
  cam.fov = c.fov; cam.near = 0.02; cam.far = 30; cam.updateProjectionMatrix();
  cam.up.set(Math.sin((c.roll ?? 0) * Math.PI / 180), Math.cos((c.roll ?? 0) * Math.PI / 180), 0);
  cam.lookAt(...c.look);
  cam.updateMatrixWorld();
  cafe.update(f, c.shot, cam);
  noInkFallback(cafe.root);
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.1, new THREE.Vector3(...c.look).sub(cam.position).dot(fwd));
  fx.lens.cInf = c.shot.dof;
  return (<><primitive object={cafe.root} dispose={null} />{post}</>);
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
export const BrewShort: React.FC = () => { const { width, height } = useVideoConfig(); return (
  <AbsoluteFill style={{ background: "#e9d7b8" }}>
    <ThreeCanvas width={width} height={height} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.02, far: 30 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
); };
