import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Cloud, Sparkles } from '@react-three/drei';
import { useWeather } from '../context/WeatherContext';

class OverlayErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

function RainStreaks({ count = 36, speedMult = 1.0 }) {
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 12) - 5.5) * 0.82,
        y: (idx % 6) * 0.9 - 2.0,
        z: ((idx % 3) - 1) * 0.4,
        speed: (3.2 + (idx % 4) * 0.65) * speedMult,
      })),
    [count, speedMult]
  );
  const refs = useRef([]);

  useFrame((_, delta) => {
    refs.current.forEach((m, idx) => {
      if (!m || !drops[idx]) return;
      m.position.y -= delta * drops[idx].speed;
      m.position.x -= delta * drops[idx].speed * 0.14;
      if (m.position.y < -2.6) {
        m.position.y = 2.6;
        m.position.x = drops[idx].x;
      }
    });
  });

  return (
    <group rotation={[0, 0, -0.14]}>
      {drops.map((d, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[d.x, d.y, d.z]}
        >
          <capsuleGeometry args={[0.014, 0.22, 4, 6]} />
          <meshBasicMaterial color="#BAE6FD" transparent opacity={0.65} />
        </mesh>
      ))}
    </group>
  );
}

function SnowCrystals({ count = 24 }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        x: ((idx % 10) - 4.5) * 0.9,
        y: (idx % 6) * 0.85 - 2.0,
        z: ((idx % 3) - 1) * 0.4,
        speed: 0.45 + (idx % 3) * 0.16,
      })),
    [count]
  );
  const refs = useRef([]);

  useFrame((state, delta) => {
    refs.current.forEach((m, idx) => {
      if (!m || !flakes[idx]) return;
      m.position.y -= delta * flakes[idx].speed;
      m.position.x = flakes[idx].x + Math.sin(state.clock.elapsedTime + idx) * 0.15;
      if (m.position.y < -2.5) m.position.y = 2.5;
    });
  });

  return (
    <group>
      {flakes.map((f, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[f.x, f.y, f.z]}
        >
          <sphereGeometry args={[0.032, 6, 6]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function OverlayWeatherScene({ scene, visualState }) {
  const isRain = scene === 'rainy' || scene === 'storm';
  const isStorm = scene === 'storm';
  const isCloudy = scene === 'cloudy' || isRain || scene === 'winter';
  const isSummer = scene === 'summer';
  const isWinter = scene === 'winter';
  const lightRef = useRef();

  useFrame((state) => {
    if (!lightRef.current || !isStorm) return;
    const cycle = state.clock.elapsedTime % 5.0;
    lightRef.current.intensity = cycle > 4.78 && cycle < 4.94 ? 3.0 : 0.6;
  });

  return (
    <>
      <ambientLight ref={lightRef} intensity={isStorm ? 0.65 : 1.05} />
      {isWinter && <fog attach="fog" args={['#E2F1FA', 2.5, 9]} />}

      {isCloudy && (
        <group position={[0, 1.55, -1.2]}>
          <Cloud opacity={isStorm ? 0.42 : 0.28} speed={isStorm ? 0.55 : 0.25} width={8} depth={1.2} segments={10} color={isStorm ? '#475569' : '#FFFFFF'} />
        </group>
      )}

      {isRain && (
        <RainStreaks
          count={visualState?.rainIntensity === 'heavy' ? 46 : 28}
          speedMult={isStorm ? 1.45 : visualState?.rainIntensity === 'heavy' ? 1.3 : 0.95}
        />
      )}

      {isWinter && visualState?.hasSnow && <SnowCrystals count={24} />}

      {(scene === 'sunny' || isSummer) && (
        <Sparkles
          count={isSummer ? 26 : 16}
          scale={[8, 4, 2]}
          size={isSummer ? 2.8 : 2.1}
          speed={isSummer ? 0.55 : 0.25}
          color={isSummer ? '#FDE047' : '#FFFFFF'}
          opacity={0.55}
        />
      )}
    </>
  );
}

export function CityWeatherOverlay3D({ visualState }) {
  const { animationsEnabled, lightweightMode } = useWeather() || {};
  const scene = visualState?.scene || 'sunny';
  const [webgl, setWebgl] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const c = document.createElement('canvas');
      setWebgl(Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))));
    } catch {
      setWebgl(false);
    }
    if (window.matchMedia) {
      setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }, []);

  if (!webgl || lightweightMode || !animationsEnabled || reducedMotion) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
      <OverlayErrorBoundary>
        <Suspense fallback={null}>
          <Canvas
            dpr={[1, 1.25]}
            camera={{ position: [0, 0, 5], fov: 45 }}
            gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
          >
            <OverlayWeatherScene scene={scene} visualState={visualState} />
          </Canvas>
        </Suspense>
      </OverlayErrorBoundary>
    </div>
  );
}
