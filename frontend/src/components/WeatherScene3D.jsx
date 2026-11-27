import React, { Component, Suspense, useEffect, useState } from 'react';
import { BellRing, Calendar, Cloud, CloudLightning, CloudRain, MapPin, Mic, Moon, Sun, Tractor } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';

const LazyCanvas = React.lazy(() => import('./WeatherScene3DCanvas'));

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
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

function StaticWeatherIllustration({ environment, variant }) {
  const variantMap = {
    sun: { icon: Sun, bg: 'from-[#E9F7EF] to-[#EAF5FC]', iconColor: 'text-amber-500', label: 'Sunny Companion' },
    location: { icon: MapPin, bg: 'from-[#E9F7EF] to-[#EAF5FC]', iconColor: 'text-[#21865B]', label: 'Local Weather' },
    microphone: { icon: Mic, bg: 'from-[#E9F7EF] to-[#EAF5FC]', iconColor: 'text-[#21865B]', label: 'Voice Assistant' },
    calendar: { icon: Calendar, bg: 'from-[#EAF5FC] to-[#E9F7EF]', iconColor: 'text-[#21865B]', label: 'Activity Calendar' },
    alert: { icon: BellRing, bg: 'from-amber-50 to-[#EAF5FC]', iconColor: 'text-amber-600', label: 'Weather Alerts' },
    farm: { icon: Tractor, bg: 'from-[#E9F7EF] to-[#EAF5FC]', iconColor: 'text-[#21865B]', label: 'Farmer Landscape' },
  };

  if (variant && variantMap[variant]) {
    const v = variantMap[variant];
    const VIcon = v.icon;
    return (
      <div className={`w-full h-full rounded-3xl bg-gradient-to-br ${v.bg} flex flex-col items-center justify-center p-6 border border-[#DCE9DF]`}>
        <div className="p-5 rounded-full bg-white shadow-sm">
          <VIcon className={`w-14 h-14 ${v.iconColor}`} />
        </div>
        <span className="mt-3 text-xs font-bold text-[#183A30]">{v.label}</span>
      </div>
    );
  }

  const map = {
    sunny: { icon: Sun, bg: 'from-[#E9F7EF] to-[#EAF5FC]', iconColor: 'text-amber-500' },
    'fresh-green': { icon: Sun, bg: 'from-[#E9F7EF] to-white', iconColor: 'text-[#21865B]' },
    'clear-sky': { icon: Sun, bg: 'from-[#EAF5FC] to-white', iconColor: 'text-sky-600' },
    rainy: { icon: CloudRain, bg: 'from-[#EAF5FC] to-[#dceefa]', iconColor: 'text-[#21865B]' },
    cloudy: { icon: Cloud, bg: 'from-[#F5FAF6] to-[#EAF5FC]', iconColor: 'text-[#53675D]' },
    storm: { icon: CloudLightning, bg: 'from-slate-200 to-[#EAF5FC]', iconColor: 'text-amber-600' },
    night: { icon: Moon, bg: 'from-[#1e2647] to-[#2c3461]', iconColor: 'text-indigo-200' },
  };
  const cfg = map[environment] || map.sunny;
  const Icon = cfg.icon;

  return (
    <div
      className={`w-full h-full rounded-3xl bg-gradient-to-br ${cfg.bg} flex flex-col items-center justify-center p-6 border border-[#DCE9DF]`}
    >
      <div className="p-5 rounded-full bg-white/90 shadow-sm">
        <Icon className={`w-14 h-14 ${cfg.iconColor}`} />
      </div>
      <span className={`mt-3 text-xs font-bold capitalize ${environment === 'night' ? 'text-white' : 'text-[#183A30]'}`}>
        {environment.replace('-', ' ')} landscape
      </span>
    </div>
  );
}

export function WeatherScene3D({
  environment: envProp,
  variant = 'landscape',
  className = 'h-64 w-full',
}) {
  const { activeEnvironment, animationsEnabled, lightweightMode } = useWeather() || {};
  const environment = envProp || activeEnvironment || 'sunny';
  const [webglSupported, setWebglSupported] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setWebglSupported(detectWebGL());
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      const handler = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', handler);
      return () => mq.removeEventListener?.('change', handler);
    }
  }, []);

  const fallback = <StaticWeatherIllustration environment={environment} variant={variant} />;
  const animated = (animationsEnabled ?? true) && !reducedMotion;

  if (!webglSupported || lightweightMode) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <div
      className={`${className} rounded-3xl overflow-hidden relative bg-gradient-to-b from-[#EAF5FC] to-[#E9F7EF] dark:from-[#152B38] dark:to-[#132622]`}
      aria-label="3D Weather Landscape"
    >
      <WebGLErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <LazyCanvas environment={environment} animated={animated} variant={variant} />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}
