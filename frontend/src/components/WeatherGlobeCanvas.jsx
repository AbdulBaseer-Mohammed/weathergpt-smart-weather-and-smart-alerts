import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

function DigitalEarthGlobe({ environment = 'sunny', animated = true, pointerRef, isMobile = false }) {
  const earthGroup = useRef();
  const wireRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();

  const isNight = environment === 'night';
  const isRainy = environment === 'rainy';
  const isStorm = environment === 'storm';

  const coreColor = isNight ? '#1c2d4a' : isStorm ? '#254a46' : isRainy ? '#226b68' : '#21865B';
  const landHighlight = isNight ? '#4c6ef5' : isRainy ? '#75C8EA' : '#40A875';
  const glowColor = isNight ? '#818cf8' : isStorm ? '#75C8EA' : '#75C8EA';

  useFrame((state, delta) => {
    if (!earthGroup.current) return;
    if (animated) {
      earthGroup.current.rotation.y += delta * 0.14;
      if (wireRef.current) wireRef.current.rotation.y -= delta * 0.05;
      if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.12;
      if (ring2Ref.current) ring2Ref.current.rotation.z -= delta * 0.09;
    }

    // Smooth mouse/touch parallax from passive window listener
    const px = pointerRef?.current?.x ?? state.pointer.x;
    const py = pointerRef?.current?.y ?? state.pointer.y;
    earthGroup.current.rotation.x = THREE.MathUtils.lerp(earthGroup.current.rotation.x, py * 0.18 + 0.15, 0.05);
    earthGroup.current.position.x = THREE.MathUtils.lerp(earthGroup.current.position.x, px * 0.18, 0.04);
  });

  const segs = isMobile ? 24 : 36;
  const networkNodes = useMemo(
    () => [
      [1.38, 0.45, 0.4],
      [-1.32, 0.62, 0.55],
      [0.45, -1.28, 0.68],
      [-0.75, -0.95, 0.9],
      [0.95, 0.92, -0.75],
      [-1.05, -0.35, -0.98],
    ],
    []
  );

  return (
    <group ref={earthGroup} scale={isMobile ? 0.88 : 1.08}>
      {/* Core Digital Earth Sphere */}
      <mesh>
        <sphereGeometry args={[1.35, segs, segs]} />
        <meshStandardMaterial
          color={coreColor}
          roughness={isRainy ? 0.35 : 0.6}
          metalness={0.18}
          emissive={landHighlight}
          emissiveIntensity={isNight ? 0.22 : 0.16}
        />
      </mesh>

      {/* Holographic Lat/Long Digital Network Grid */}
      <mesh ref={wireRef} scale={1.03}>
        <sphereGeometry args={[1.35, 18, 14]} />
        <meshBasicMaterial color={landHighlight} wireframe transparent opacity={0.28} />
      </mesh>

      {/* Atmospheric Planetary Glow Halo */}
      <mesh scale={1.16}>
        <sphereGeometry args={[1.35, 24, 24]} />
        <meshBasicMaterial
          color={glowColor}
          transparent
          opacity={isNight ? 0.22 : 0.18}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Animated Wind Stream Orbital Rings */}
      <mesh ref={ring1Ref} rotation={[Math.PI / 2.5, 0.3, 0]}>
        <torusGeometry args={[1.76, 0.012, 8, 64]} />
        <meshBasicMaterial color="#75C8EA" transparent opacity={0.5} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[-Math.PI / 3.2, -0.45, 0.2]}>
        <torusGeometry args={[1.95, 0.01, 8, 64]} />
        <meshBasicMaterial color="#40A875" transparent opacity={0.42} />
      </mesh>

      {/* AI Satellite Data Nodes */}
      {networkNodes.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial
            color="#E9F7EF"
            emissive={idx % 2 === 0 ? '#75C8EA' : '#40A875'}
            emissiveIntensity={0.85}
          />
        </mesh>
      ))}
    </group>
  );
}

function OrbitingCloud({ position, scale = 0.65, color = '#FFFFFF', animated = true }) {
  const ref = useRef();
  useFrame((state) => {
    if (!animated || !ref.current) return;
    ref.current.position.x = position[0] + Math.sin(state.clock.elapsedTime * 0.45 + position[1]) * 0.24;
  });

  return (
    <Float speed={animated ? 1.2 : 0} floatIntensity={animated ? 0.25 : 0}>
      <group ref={ref} position={position} scale={scale}>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.52, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.65} transparent opacity={0.9} />
        </mesh>
        <mesh position={[-0.45, -0.1, 0.05]}>
          <sphereGeometry args={[0.38, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.65} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0.46, -0.08, -0.04]}>
          <sphereGeometry args={[0.4, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.65} transparent opacity={0.9} />
        </mesh>
      </group>
    </Float>
  );
}

function WeatherRainParticles({ count = 28, animated = true }) {
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 8) - 3.5) * 0.72 + (idx % 2) * 0.2,
        y: (idx % 6) * 0.7 - 1.5,
        z: ((idx % 4) - 1.5) * 0.6 + 0.8,
        speed: 2.3 + (idx % 3) * 0.5,
      })),
    [count]
  );
  const refs = useRef([]);

  useFrame((_, delta) => {
    if (!animated) return;
    refs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.position.y -= delta * drops[idx].speed;
      if (mesh.position.y < -2.1) mesh.position.y = 2.0;
    });
  });

  return (
    <group>
      {drops.map((d, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          position={[d.x, d.y, d.z]}
        >
          <capsuleGeometry args={[0.02, 0.14, 4, 6]} />
          <meshStandardMaterial color="#75C8EA" emissive="#38bdf8" emissiveIntensity={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function FuturisticSceneRig({ environment, animated, interactive, pointerRef, isMobile }) {
  const isNight = environment === 'night';
  const isRainy = environment === 'rainy' || environment === 'storm';
  const isStorm = environment === 'storm';
  const isCloudy = environment === 'cloudy';
  const cloudColor = isStorm ? '#94a3b8' : isNight ? '#c7d2fe' : '#FFFFFF';

  return (
    <>
      <ambientLight intensity={isNight ? 0.55 : 0.95} />
      <directionalLight
        position={[4, 4, 5]}
        intensity={isNight ? 0.7 : 1.35}
        color={isNight ? '#a5b4fc' : isStorm ? '#bae6fd' : '#fffbeb'}
      />
      <pointLight position={[-4, -2, 3]} intensity={0.75} color="#21865B" />
      <pointLight position={[3, 3, -2]} intensity={0.65} color="#75C8EA" />

      <DigitalEarthGlobe
        environment={environment}
        animated={animated}
        pointerRef={pointerRef}
        isMobile={isMobile}
      />

      {/* Floating 3D Clouds */}
      <OrbitingCloud position={[-1.9, 1.05, 0.85]} scale={isCloudy ? 0.85 : 0.62} color={cloudColor} animated={animated} />
      <OrbitingCloud position={[1.85, -0.75, 0.95]} scale={isCloudy ? 0.78 : 0.55} color={cloudColor} animated={animated} />
      {(isCloudy || isStorm || isRainy) && (
        <OrbitingCloud position={[0.25, 1.35, 0.7]} scale={0.68} color={cloudColor} animated={animated} />
      )}

      {/* Subtle Sunny / AI Mint Data Particles */}
      <Sparkles
        count={isMobile ? 16 : 32}
        scale={5.2}
        size={isNight ? 2.6 : 2.2}
        speed={animated ? 0.3 : 0}
        color={isNight ? '#e0e7ff' : '#40A875'}
      />

      {/* Rain / Storm Atmospheric Particles */}
      {isRainy && <WeatherRainParticles count={isMobile ? 16 : 28} animated={animated} />}

      {/* Storm Subtle Lightning Glow */}
      {isStorm && (
        <mesh position={[-0.95, 0.35, 1.45]} rotation={[0, 0, -0.25]}>
          <coneGeometry args={[0.07, 0.5, 6]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.6} />
        </mesh>
      )}

      {/* Night Moon */}
      {isNight && (
        <mesh position={[-1.95, 1.25, -0.6]}>
          <sphereGeometry args={[0.32, 18, 18]} />
          <meshStandardMaterial color="#e0e7ff" emissive="#a5b4fc" emissiveIntensity={0.55} />
        </mesh>
      )}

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
        animated={animated}
        interactive={interactive}
        pointerRef={pointerRef}
        isMobile={isMobile}
      />
    </Canvas>
  );
}
