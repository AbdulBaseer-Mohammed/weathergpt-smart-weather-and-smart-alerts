import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

function GreenLandscape({ environment = 'sunny' }) {
  const isWet = environment === 'rainy' || environment === 'storm';
  const isNight = environment === 'night';
  const hillPrimary = isNight ? '#1c4536' : '#40A875';
  const hillSecondary = isNight ? '#15362a' : '#21865B';
  const roughness = isWet ? 0.28 : 0.78;

  return (
    <group position={[0, -1.25, -0.4]}>
      {/* Rolling green hills */}
      <mesh position={[-1.4, -0.55, -0.3]} scale={[2.4, 0.9, 1.5]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial color={hillPrimary} roughness={roughness} metalness={isWet ? 0.18 : 0.02} />
      </mesh>
      <mesh position={[1.35, -0.65, -0.6]} scale={[2.6, 0.85, 1.5]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial color={hillSecondary} roughness={roughness} metalness={isWet ? 0.18 : 0.02} />
      </mesh>
      <mesh position={[0, -0.82, 0.45]} scale={[3.4, 0.65, 1.6]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial color={hillPrimary} roughness={roughness} />
      </mesh>

      {/* Small Farm Patch (Crop Rows + Farmhouse) */}
      <group position={[-0.75, 0.05, 0.45]}>
        {[-0.24, -0.08, 0.08, 0.24].map((zOff, idx) => (
          <mesh key={idx} position={[0, -0.14, zOff]}>
            <boxGeometry args={[0.95, 0.08, 0.08]} />
            <meshStandardMaterial color={isNight ? '#285e47' : '#2f9e69'} roughness={0.85} />
          </mesh>
        ))}
        {/* Tiny Barn / Farmhouse */}
        <group position={[-0.65, 0.02, -0.1]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.34, 0.24, 0.28]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.18, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.28, 0.2, 4]} />
            <meshStandardMaterial color="#21865B" roughness={0.5} />
          </mesh>
        </group>
      </group>

      {/* Friendly Trees */}
      {[
        [1.15, 0.05, 0.3],
        [1.55, -0.02, 0.1],
        [-1.65, 0.04, 0.05],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]} scale={idx === 1 ? 0.8 : 1}>
          <mesh position={[0, -0.08, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.24, 8]} />
            <meshStandardMaterial color="#6b4f35" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <coneGeometry args={[0.18, 0.36, 12]} />
            <meshStandardMaterial color={hillSecondary} roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CloudCluster({ position, scale = 1, color = '#FFFFFF', opacity = 0.96, animated = true }) {
  const group = useRef();
  useFrame((state) => {
    if (!animated || !group.current) return;
    group.current.position.x = position[0] + Math.sin(state.clock.elapsedTime * 0.38 + position[1]) * 0.22;
  });

  return (
    <Float speed={animated ? 1.3 : 0} rotationIntensity={0.04} floatIntensity={animated ? 0.28 : 0}>
      <group ref={group} position={position} scale={scale}>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.65, 18, 18]} />
          <meshStandardMaterial color={color} roughness={0.6} transparent opacity={opacity} />
        </mesh>
        <mesh position={[-0.54, -0.12, 0.06]}>
          <sphereGeometry args={[0.46, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.6} transparent opacity={opacity} />
        </mesh>
        <mesh position={[0.56, -0.1, -0.04]}>
          <sphereGeometry args={[0.48, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.6} transparent opacity={opacity} />
        </mesh>
      </group>
    </Float>
  );
}

function SunOrMoon({ environment, animated, centered = false }) {
  const orbRef = useRef();
  const isNight = environment === 'night';
  const isStorm = environment === 'storm';
  const pos = centered ? [0, 0.15, 0] : [1.35, 0.92, -0.9];

  useFrame((_, delta) => {
    if (animated && orbRef.current) {
      orbRef.current.rotation.y += delta * 0.25;
    }
  });

  if (isStorm && !centered) {
    return (
      <mesh ref={orbRef} position={pos}>
        <sphereGeometry args={[0.55, 20, 20]} />
        <meshStandardMaterial color="#94a3b8" emissive="#64748b" emissiveIntensity={0.3} roughness={0.7} />
      </mesh>
    );
  }

  return (
    <Float speed={animated ? 1.2 : 0} floatIntensity={animated ? 0.2 : 0}>
      <group position={pos}>
        <mesh ref={orbRef}>
          <sphereGeometry args={[centered ? 0.95 : 0.68, 24, 24]} />
          <meshStandardMaterial
            color={isNight ? '#e0e7ff' : '#fbbf24'}
            emissive={isNight ? '#818cf8' : '#f59e0b'}
            emissiveIntensity={isNight ? 0.45 : 0.65}
            roughness={0.3}
          />
        </mesh>
        <mesh scale={1.25}>
          <sphereGeometry args={[centered ? 0.95 : 0.68, 18, 18]} />
          <meshBasicMaterial
            color={isNight ? '#a5b4fc' : '#fde68a'}
            transparent
            opacity={0.22}
            side={THREE.BackSide}
          />
        </mesh>
      </group>
    </Float>
  );
}

function RainDrops({ count = 24, animated = true }) {
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 7) - 3) * 0.65 + (idx % 2) * 0.18,
        y: (idx % 5) * 0.65 - 1.2,
        z: ((idx % 4) - 1.5) * 0.45,
        speed: 2.1 + (idx % 3) * 0.45,
      })),
    [count]
  );

  const refs = useRef([]);
  useFrame((_, delta) => {
    if (!animated) return;
    refs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.position.y -= delta * drops[idx].speed;
      if (mesh.position.y < -1.45) {
        mesh.position.y = 1.1;
      }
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
          <capsuleGeometry args={[0.025, 0.15, 4, 8]} />
          <meshStandardMaterial color="#75C8EA" emissive="#38bdf8" emissiveIntensity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function OnboardingProp({ variant, animated }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (animated && ref.current) {
      ref.current.rotation.y += delta * 0.55;
    }
  });

  if (variant === 'sun') {
    return <SunOrMoon environment="sunny" animated={animated} centered />;
  }

  if (variant === 'location') {
    return (
      <Float speed={animated ? 1.5 : 0}>
        <group ref={ref}>
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.55, 22, 22]} />
            <meshStandardMaterial color="#21865B" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.35, 0.48]}>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.42, 0.9, 18]} />
            <meshStandardMaterial color="#21865B" roughness={0.35} />
          </mesh>
        </group>
      </Float>
    );
  }

  if (variant === 'microphone') {
    return (
      <Float speed={animated ? 1.5 : 0}>
        <group ref={ref}>
          <mesh position={[0, 0.35, 0]}>
            <capsuleGeometry args={[0.32, 0.52, 8, 16]} />
            <meshStandardMaterial color="#21865B" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.55, 12]} />
            <meshStandardMaterial color="#183A30" />
          </mesh>
          <mesh position={[0, -0.65, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.08, 20]} />
            <meshStandardMaterial color="#75C8EA" />
          </mesh>
        </group>
      </Float>
    );
  }

  if (variant === 'calendar') {
    return (
      <Float speed={animated ? 1.4 : 0}>
        <group ref={ref}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[1.35, 1.15, 0.2]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.42, 0.02]}>
            <boxGeometry args={[1.36, 0.32, 0.22]} />
            <meshStandardMaterial color="#21865B" roughness={0.35} />
          </mesh>
          <mesh position={[-0.35, -0.1, 0.14]}>
            <boxGeometry args={[0.28, 0.28, 0.05]} />
            <meshStandardMaterial color="#75C8EA" />
          </mesh>
          <mesh position={[0.25, -0.1, 0.14]}>
            <boxGeometry args={[0.28, 0.28, 0.05]} />
            <meshStandardMaterial color="#40A875" />
          </mesh>
        </group>
      </Float>
    );
  }

  // alert
  return (
    <Float speed={animated ? 1.5 : 0}>
      <group ref={ref}>
        <mesh position={[0, 0.1, 0]}>
          <coneGeometry args={[0.62, 0.95, 20]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.45, 0]}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial color="#183A30" />
        </mesh>
      </group>
    </Float>
  );
}

function SceneRig({ environment, animated, variant }) {
  const rig = useRef();
  useFrame((state) => {
    if (!animated || !rig.current) return;
    rig.current.rotation.y = THREE.MathUtils.lerp(rig.current.rotation.y, state.pointer.x * 0.14, 0.05);
    rig.current.rotation.x = THREE.MathUtils.lerp(rig.current.rotation.x, -state.pointer.y * 0.06, 0.05);
  });

  const isRainy = environment === 'rainy' || environment === 'storm';
  const isNight = environment === 'night';
  const cloudColor = environment === 'storm' ? '#cbd5e1' : isNight ? '#c7d2fe' : '#FFFFFF';

  if (variant && variant !== 'landscape' && variant !== 'farm') {
    return (
      <group ref={rig}>
        <ambientLight intensity={1.0} />
        <directionalLight position={[4, 5, 4]} intensity={1.3} color="#fffbeb" />
        <OnboardingProp variant={variant} animated={animated} />
      </group>
    );
  }

  return (
    <group ref={rig}>
      <ambientLight intensity={isNight ? 0.6 : 1.0} />
      <directionalLight position={[4, 5, 4]} intensity={isNight ? 0.75 : 1.35} color={isNight ? '#c7d2fe' : '#fffbeb'} />
      <pointLight position={[-3, 2, 2]} intensity={0.55} color="#75C8EA" />

      <SunOrMoon environment={environment} animated={animated} />
      <GreenLandscape environment={environment} />

      <CloudCluster position={[-1.15, 0.65, 0.2]} scale={0.78} color={cloudColor} animated={animated} />
      <CloudCluster position={[0.45, 0.48, 0.55]} scale={0.66} color={cloudColor} animated={animated} />

      {environment === 'storm' && (
        <mesh position={[-0.1, 0.15, 0.35]} rotation={[0, 0, -0.25]}>
          <coneGeometry args={[0.08, 0.55, 6]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.5} />
        </mesh>
      )}

      {isRainy && <RainDrops animated={animated} />}
      {isNight && <Sparkles count={24} scale={4.2} size={2.2} speed={animated ? 0.25 : 0} color="#e0e7ff" />}
    </group>
  );
}

export default function WeatherScene3DCanvas({ environment = 'sunny', animated = true, variant = 'landscape' }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.1, 4.4], fov: 42 }}
      frameloop={animated ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
    >
      <SceneRig environment={environment} animated={animated} variant={variant} />
    </Canvas>
  );
}
