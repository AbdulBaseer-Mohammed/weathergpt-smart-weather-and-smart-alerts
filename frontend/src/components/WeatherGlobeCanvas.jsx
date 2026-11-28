import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

const SCENE_PALETTES = {
  sunny: {
    core: '#21865B',
    highlight: '#40A875',
    glow: '#75C8EA',
    hill1: '#40A875',
    hill2: '#21865B',
    sun: '#FDE047',
    cloud: '#FFFFFF',
    fog: '#E8F7FE',
    fogNear: 9,
    fogFar: 20,
    ambient: 1.0,
    dirColor: '#fffbeb',
    dirIntensity: 1.45,
  },
  summer: {
    core: '#2D8A56',
    highlight: '#F59E0B',
    glow: '#FCD34D',
    hill1: '#A3B14B',
    hill2: '#B8893A',
    sun: '#F59E0B',
    cloud: '#FFFBEB',
    fog: '#FEF3C7',
    fogNear: 7.5,
    fogFar: 18,
    ambient: 1.1,
    dirColor: '#fde68a',
    dirIntensity: 1.65,
  },
  rainy: {
    core: '#226B68',
    highlight: '#75C8EA',
    glow: '#75C8EA',
    hill1: '#2D6A62',
    hill2: '#1F4F4D',
    sun: '#CBD5E1',
    cloud: '#94A3B8',
    fog: '#DCE9F1',
    fogNear: 6.5,
    fogFar: 16,
    ambient: 0.78,
    dirColor: '#bae6fd',
    dirIntensity: 0.95,
  },
  winter: {
    core: '#2A7B88',
    highlight: '#A5F3FC',
    glow: '#BAE6FD',
    hill1: '#86B8B1',
    hill2: '#648F94',
    sun: '#E0F2FE',
    cloud: '#F1F5F9',
    fog: '#E2F1FA',
    fogNear: 4.8,
    fogFar: 13.5,
    ambient: 0.88,
    dirColor: '#e0f2fe',
    dirIntensity: 0.9,
  },
  cloudy: {
    core: '#2A7D62',
    highlight: '#75C8EA',
    glow: '#CBD5E1',
    hill1: '#4A9C78',
    hill2: '#32785A',
    sun: '#F8FAFC',
    cloud: '#E2E8F0',
    fog: '#EDF3F6',
    fogNear: 7,
    fogFar: 17,
    ambient: 0.9,
    dirColor: '#f1f5f9',
    dirIntensity: 1.05,
  },
  storm: {
    core: '#1F3F48',
    highlight: '#38BDF8',
    glow: '#60A5FA',
    hill1: '#264549',
    hill2: '#1B3138',
    sun: '#64748B',
    cloud: '#475569',
    fog: '#CBD5E1',
    fogNear: 5.2,
    fogFar: 14,
    ambient: 0.62,
    dirColor: '#93c5fd',
    dirIntensity: 0.8,
  },
  night: {
    core: '#1c2d4a',
    highlight: '#4c6ef5',
    glow: '#818cf8',
    hill1: '#1E3A34',
    hill2: '#152A2C',
    sun: '#E0E7FF',
    cloud: '#94A3B8',
    fog: '#172038',
    fogNear: 7,
    fogFar: 18,
    ambient: 0.55,
    dirColor: '#a5b4fc',
    dirIntensity: 0.7,
  },
};

function DigitalEarthGlobe({ environment = 'sunny', animated = true, pointerRef, isMobile = false, windSpeedKmh = 12 }) {
  const earthGroup = useRef();
  const coreMatRef = useRef();
  const wireMatRef = useRef();
  const wireRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();

  const palette = SCENE_PALETTES[environment] || SCENE_PALETTES.sunny;
  const targetCore = useMemo(() => new THREE.Color(palette.core), [palette.core]);
  const targetHighlight = useMemo(() => new THREE.Color(palette.highlight), [palette.highlight]);
  const windFactor = Math.min(2.8, Math.max(0.8, windSpeedKmh / 18));

  useFrame((state, delta) => {
    if (!earthGroup.current) return;
    if (coreMatRef.current) coreMatRef.current.color.lerp(targetCore, 0.04);
    if (wireMatRef.current) wireMatRef.current.color.lerp(targetHighlight, 0.04);

    if (animated) {
      earthGroup.current.rotation.y += delta * 0.13;
      if (wireRef.current) wireRef.current.rotation.y -= delta * 0.045;
      if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.11 * windFactor;
      if (ring2Ref.current) ring2Ref.current.rotation.z -= delta * 0.08 * windFactor;
    }

    const px = pointerRef?.current?.x ?? state.pointer.x;
    const py = pointerRef?.current?.y ?? state.pointer.y;
    earthGroup.current.rotation.x = THREE.MathUtils.lerp(earthGroup.current.rotation.x, py * 0.16 + 0.14, 0.05);
    earthGroup.current.position.x = THREE.MathUtils.lerp(earthGroup.current.position.x, px * 0.16, 0.04);
  });

  const segs = isMobile ? 22 : 34;
  const networkNodes = useMemo(
    () => [
      [1.38, 0.45, 0.4],
      [-1.32, 0.62, 0.55],
      [0.45, -1.28, 0.68],
      [-0.75, -0.95, 0.9],
      [0.95, 0.92, -0.75],
    ],
    []
  );

  return (
    <group ref={earthGroup} scale={isMobile ? 0.84 : 1.02} position={[0, 0.18, 0]}>
      <mesh>
        <sphereGeometry args={[1.3, segs, segs]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color={palette.core}
          roughness={environment === 'rainy' || environment === 'storm' ? 0.3 : 0.58}
          metalness={0.18}
          emissive={palette.highlight}
          emissiveIntensity={environment === 'night' ? 0.22 : 0.15}
        />
      </mesh>

      <mesh ref={wireRef} scale={1.03}>
        <sphereGeometry args={[1.3, 16, 12]} />
        <meshBasicMaterial ref={wireMatRef} color={palette.highlight} wireframe transparent opacity={0.26} />
      </mesh>

      <mesh scale={1.16}>
        <sphereGeometry args={[1.3, 22, 22]} />
        <meshBasicMaterial
          color={palette.glow}
          transparent
          opacity={environment === 'night' ? 0.22 : 0.18}
          side={THREE.BackSide}
        />
      </mesh>

      <mesh ref={ring1Ref} rotation={[Math.PI / 2.5, 0.3, 0]}>
        <torusGeometry args={[1.7, 0.012, 8, 56]} />
        <meshBasicMaterial color="#75C8EA" transparent opacity={0.48} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[-Math.PI / 3.2, -0.45, 0.2]}>
        <torusGeometry args={[1.88, 0.01, 8, 56]} />
        <meshBasicMaterial color={palette.highlight} transparent opacity={0.4} />
      </mesh>

      {networkNodes.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshStandardMaterial
            color="#E9F7EF"
            emissive={idx % 2 === 0 ? '#75C8EA' : palette.highlight}
            emissiveIntensity={0.85}
          />
        </mesh>
      ))}
    </group>
  );
}

function TerrainLandscape({ environment = 'sunny' }) {
  const palette = SCENE_PALETTES[environment] || SCENE_PALETTES.sunny;
  const hill1Ref = useRef();
  const hill2Ref = useRef();
  const c1 = useMemo(() => new THREE.Color(palette.hill1), [palette.hill1]);
  const c2 = useMemo(() => new THREE.Color(palette.hill2), [palette.hill2]);
  const isWet = environment === 'rainy' || environment === 'storm';

  useFrame(() => {
    if (hill1Ref.current) hill1Ref.current.color.lerp(c1, 0.05);
    if (hill2Ref.current) hill2Ref.current.color.lerp(c2, 0.05);
  });

  return (
    <group position={[0, -2.05, -0.8]}>
      <mesh position={[-1.4, -0.25, -0.2]} scale={[2.4, 0.72, 1.1]}>
        <sphereGeometry args={[1.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          ref={hill1Ref}
          color={palette.hill1}
          roughness={isWet ? 0.22 : 0.78}
          metalness={isWet ? 0.25 : 0.04}
          transparent
          opacity={0.72}
        />
      </mesh>
      <mesh position={[1.45, -0.32, -0.4]} scale={[2.5, 0.65, 1.0]}>
        <sphereGeometry args={[1.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          ref={hill2Ref}
          color={palette.hill2}
          roughness={isWet ? 0.25 : 0.82}
          metalness={isWet ? 0.22 : 0.04}
          transparent
          opacity={0.68}
        />
      </mesh>
    </group>
  );
}

function OrbitingCloud({ position, scale = 0.65, color = '#FFFFFF', animated = true, driftSpeed = 0.45 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!animated || !ref.current) return;
    ref.current.position.x = position[0] + Math.sin(state.clock.elapsedTime * driftSpeed + position[1]) * 0.28;
  });

  return (
    <Float speed={animated ? 1.1 : 0} floatIntensity={animated ? 0.22 : 0}>
      <group ref={ref} position={position} scale={scale}>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.52, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.7} transparent opacity={0.92} />
        </mesh>
        <mesh position={[-0.45, -0.1, 0.05]}>
          <sphereGeometry args={[0.38, 12, 12]} />
          <meshStandardMaterial color={color} roughness={0.7} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0.46, -0.08, -0.04]}>
          <sphereGeometry args={[0.4, 12, 12]} />
          <meshStandardMaterial color={color} roughness={0.7} transparent opacity={0.9} />
        </mesh>
      </group>
    </Float>
  );
}

function WeatherRainParticles({ count = 28, animated = true, intensity = 'moderate', windSpeedKmh = 12 }) {
  const speedMult = intensity === 'heavy' ? 1.45 : intensity === 'light' ? 0.72 : 1.0;
  const tilt = Math.min(0.32, (windSpeedKmh || 10) / 140);

  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 9) - 4) * 0.68 + (idx % 2) * 0.22,
        y: (idx % 7) * 0.65 - 1.6,
        z: ((idx % 4) - 1.5) * 0.55 + 0.85,
        speed: (2.4 + (idx % 3) * 0.55) * speedMult,
      })),
    [count, speedMult]
  );
  const refs = useRef([]);

  useFrame((_, delta) => {
    if (!animated) return;
    refs.current.forEach((mesh, idx) => {
      if (!mesh || !drops[idx]) return;
      mesh.position.y -= delta * drops[idx].speed;
      mesh.position.x -= delta * drops[idx].speed * tilt;
      if (mesh.position.y < -2.1) {
        mesh.position.y = 2.0;
        mesh.position.x = drops[idx].x;
      }
    });
  });

  return (
    <group rotation={[0, 0, -tilt]}>
      {drops.map((d, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          position={[d.x, d.y, d.z]}
        >
          <capsuleGeometry args={[0.018, intensity === 'heavy' ? 0.2 : 0.14, 4, 6]} />
          <meshStandardMaterial color="#75C8EA" emissive="#38bdf8" emissiveIntensity={0.42} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function SnowParticles({ count = 20, animated = true }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 8) - 3.5) * 0.72,
        y: (idx % 6) * 0.75 - 1.5,
        z: ((idx % 4) - 1.5) * 0.6 + 0.8,
        speed: 0.45 + (idx % 3) * 0.15,
      })),
    [count]
  );
  const refs = useRef([]);

  useFrame((state, delta) => {
    if (!animated) return;
    refs.current.forEach((mesh, idx) => {
      if (!mesh || !flakes[idx]) return;
      mesh.position.y -= delta * flakes[idx].speed;
      mesh.position.x = flakes[idx].x + Math.sin(state.clock.elapsedTime + idx) * 0.14;
      if (mesh.position.y < -2.0) mesh.position.y = 2.0;
    });
  });

  return (
    <group>
      {flakes.map((f, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          position={[f.x, f.y, f.z]}
        >
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function StormLightningFlash({ animated = true }) {
  const lightRef = useRef();
  const boltRef = useRef();
  useFrame((state) => {
    if (!animated || !lightRef.current) return;
    const cycle = state.clock.elapsedTime % 4.5;
    const flash = cycle > 4.28 && cycle < 4.44 ? 2.6 : 0;
    lightRef.current.intensity = THREE.MathUtils.lerp(lightRef.current.intensity, flash, 0.4);
    if (boltRef.current) {
      boltRef.current.visible = cycle > 4.28 && cycle < 4.42;
    }
  });

  return (
    <>
      <pointLight ref={lightRef} position={[-1.0, 1.4, 1.8]} color="#e0f2fe" intensity={0} distance={8} />
      <mesh ref={boltRef} visible={false} position={[-0.95, 0.5, 1.35]} rotation={[0, 0, -0.25]}>
        <coneGeometry args={[0.06, 0.7, 5]} />
        <meshBasicMaterial color="#FEF08A" />
      </mesh>
    </>
  );
}

function SunAndHeatHaze({ environment, animated }) {
  const haloRef = useRef();
  const isSummer = environment === 'summer';
  const isWinter = environment === 'winter';
  const isNight = environment === 'night';

  useFrame((state) => {
    if (!animated || !haloRef.current || !isSummer) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 1.6) * 0.08;
    haloRef.current.scale.set(s, s, 1);
  });

  if (isNight) {
    return (
      <mesh position={[-1.95, 1.35, -0.6]}>
        <sphereGeometry args={[0.3, 18, 18]} />
        <meshStandardMaterial color="#e0e7ff" emissive="#a5b4fc" emissiveIntensity={0.55} />
      </mesh>
    );
  }

  if (environment === 'rainy' || environment === 'storm') return null;

  const sunColor = isSummer ? '#F59E0B' : isWinter ? '#E0F2FE' : '#FDE047';
  const sunOpacity = isWinter ? 0.55 : isSummer ? 0.95 : 0.85;

  return (
    <group position={[-2.05, 1.45, -1.1]}>
      <mesh>
        <sphereGeometry args={[isSummer ? 0.36 : 0.28, 20, 20]} />
        <meshBasicMaterial color={sunColor} transparent opacity={sunOpacity} />
      </mesh>
      <mesh ref={haloRef}>
        <sphereGeometry args={[isSummer ? 0.62 : 0.46, 20, 20]} />
        <meshBasicMaterial color={sunColor} transparent opacity={isSummer ? 0.24 : 0.16} />
      </mesh>
    </group>
  );
}

function FuturisticSceneRig({ environment, visualState, animated, interactive, pointerRef, isMobile }) {
  const palette = SCENE_PALETTES[environment] || SCENE_PALETTES.sunny;
  const isRainy = environment === 'rainy' || environment === 'storm';
  const isStorm = environment === 'storm';
  const isCloudy = environment === 'cloudy';
  const isWinter = environment === 'winter';
  const isSummer = environment === 'summer';

  const rainCount = isMobile
    ? visualState?.rainIntensity === 'heavy'
      ? 22
      : 12
    : visualState?.rainIntensity === 'heavy'
    ? 44
    : visualState?.rainIntensity === 'light'
    ? 18
    : 30;

  return (
    <>
      <fog attach="fog" args={[palette.fog, palette.fogNear, palette.fogFar]} />
      <ambientLight intensity={palette.ambient} />
      <directionalLight position={[4, 4, 5]} intensity={palette.dirIntensity} color={palette.dirColor} />
      <pointLight position={[-4, -2, 3]} intensity={0.75} color={isSummer ? '#F59E0B' : '#21865B'} />
      <pointLight position={[3, 3, -2]} intensity={0.65} color="#75C8EA" />

      <DigitalEarthGlobe
        environment={environment}
        animated={animated}
        pointerRef={pointerRef}
        isMobile={isMobile}
        windSpeedKmh={visualState?.windSpeedKmh ?? 12}
      />

      <TerrainLandscape environment={environment} />
      <SunAndHeatHaze environment={environment} animated={animated} />

      {/* Moving 3D Clouds adjusted by real condition */}
      {environment !== 'summer' && (
        <>
          <OrbitingCloud
            position={[-1.85, 1.05, 0.85]}
            scale={isCloudy || isStorm ? 0.86 : 0.6}
            color={palette.cloud}
            animated={animated}
            driftSpeed={isStorm ? 0.85 : 0.42}
          />
          <OrbitingCloud
            position={[1.8, -0.55, 0.95]}
            scale={isCloudy || isRainy ? 0.76 : 0.54}
            color={palette.cloud}
            animated={animated}
            driftSpeed={isStorm ? 0.78 : 0.36}
          />
        </>
      )}
      {(isCloudy || isStorm || isRainy || isWinter) && (
        <OrbitingCloud
          position={[0.25, 1.38, 0.7]}
          scale={isStorm ? 0.82 : 0.68}
          color={palette.cloud}
          animated={animated}
          driftSpeed={isStorm ? 0.9 : 0.4}
        />
      )}

      {/* Atmospheric Particles */}
      <Sparkles
        count={isMobile ? 12 : 28}
        scale={5.2}
        size={environment === 'night' ? 2.6 : isSummer ? 2.5 : 2.0}
        speed={animated ? (isSummer ? 0.45 : 0.28) : 0}
        color={environment === 'night' ? '#e0e7ff' : isSummer ? '#F59E0B' : isWinter ? '#E0F2FE' : '#40A875'}
      />

      {isRainy && (
        <WeatherRainParticles
          count={rainCount}
          animated={animated}
          intensity={visualState?.rainIntensity || (isStorm ? 'heavy' : 'moderate')}
          windSpeedKmh={visualState?.windSpeedKmh ?? 18}
        />
      )}

      {isWinter && visualState?.hasSnow && (
        <SnowParticles count={isMobile ? 12 : 24} animated={animated} />
      )}

      {isStorm && <StormLightningFlash animated={animated} />}

      {interactive && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.55}
        />
      )}
    </>
  );
}

export default function WeatherGlobeCanvas({
  environment = 'sunny',
  visualState = null,
  animated = true,
  interactive = false,
  isMobile = false,
}) {
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === 'undefined' || !animated) return;
    const onMove = (e) => {
      const clientX = e.touches ? e.touches[0]?.clientX : e.clientX;
      const clientY = e.touches ? e.touches[0]?.clientY : e.clientY;
      if (clientX === undefined || clientY === undefined) return;
      pointerRef.current.x = (clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('touchmove', onMove);
    };
  }, [animated]);

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.1, 4.9], fov: 42 }}
      frameloop={animated ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
    >
      <FuturisticSceneRig
        environment={environment}
        visualState={visualState}
        animated={animated}
        interactive={interactive}
        pointerRef={pointerRef}
        isMobile={isMobile}
      />
    </Canvas>
  );
}
