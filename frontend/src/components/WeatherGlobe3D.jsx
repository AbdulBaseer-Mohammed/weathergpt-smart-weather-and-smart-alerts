import React, { Component, Suspense, useEffect, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';

const LazyGlobeCanvas = React.lazy(() => import('./WeatherGlobeCanvas'));

class GlobeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function detectWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function StaticGlobeFallback({ environment }) {
  const isNight = environment === 'night';
  return (
    <div
      className={`w-full h-full flex items-center justify-center rounded-3xl ${
        isNight
          ? 'bg-gradient-to-br from-[#1c2642] via-[#24325c] to-[#1a223a]'
          : 'bg-gradient-to-br from-[#E9F7EF] via-[#F5FAF6] to-[#EAF5FC]'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <div className="w-40 h-40 rounded-full bg-gradient-to-tr from-[#21865B]/25 via-[#40A875]/20 to-[#75C8EA]/35 blur-xl absolute" />
        <div className="w-28 h-28 rounded-full bg-white/85 border border-[#DCE9DF] flex items-center justify-center shadow-sm">
          <Globe2 className="w-14 h-14 text-[#21865B]" />
        </div>
      </div>
    </div>
  );
}

export function WeatherGlobe3D({
  environment: envProp,
  visualState: visualProp,
  interactive = false,
  className = 'w-full h-full',
}) {
  const { activeEnvironment, visualWeatherState, animationsEnabled, lightweightMode } = useWeather() || {};
  const environment = envProp || activeEnvironment || 'sunny';
  const visualState = visualProp || visualWeatherState;

  const [webgl, setWebgl] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setWebgl(detectWebGL());
    if (typeof window !== 'undefined') {
      setIsMobile(window.innerWidth < 768);
      const onResize = () => setIsMobile(window.innerWidth < 768);
      window.addEventListener('resize', onResize, { passive: true });
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        setReducedMotion(mq.matches);
        const onMotion = (e) => setReducedMotion(e.matches);
        mq.addEventListener?.('change', onMotion);
        return () => {
          window.removeEventListener('resize', onResize);
          mq.removeEventListener?.('change', onMotion);
        };
      }
      return () => window.removeEventListener('resize', onResize);
    }
  }, []);

  const fallback = <StaticGlobeFallback environment={environment} />;
  const animated = (animationsEnabled ?? true) && !reducedMotion;

  if (!webgl || lightweightMode) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <div className={className} aria-label="Interactive 3D AI Weather Globe">
      <GlobeErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <LazyGlobeCanvas
            environment={environment}
            visualState={visualState}
            animated={animated}
            interactive={interactive}
            isMobile={isMobile}
          />
        </Suspense>
      </GlobeErrorBoundary>
    </div>
  );
}
