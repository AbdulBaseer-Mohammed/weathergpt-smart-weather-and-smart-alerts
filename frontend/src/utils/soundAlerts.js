// Web Audio API pop/chime alert sound generator respecting browser autoplay policies.

let sharedAudioCtx = null;
let lastPlayedAt = 0;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

const PRIORITY_PATTERNS = {
  LEVEL_1: [
    { freq: 660, duration: 0.08, delay: 0, type: 'sine' },
    { freq: 880, duration: 0.1, delay: 0.09, type: 'sine' },
  ],
  LEVEL_2: [
    { freq: 587, duration: 0.1, delay: 0, type: 'triangle' },
    { freq: 784, duration: 0.13, delay: 0.12, type: 'triangle' },
  ],
  LEVEL_3: [
    { freq: 740, duration: 0.11, delay: 0, type: 'triangle' },
    { freq: 587, duration: 0.11, delay: 0.14, type: 'triangle' },
    { freq: 740, duration: 0.14, delay: 0.28, type: 'triangle' },
  ],
  LEVEL_4: [
    { freq: 880, duration: 0.12, delay: 0, type: 'sawtooth' },
    { freq: 660, duration: 0.12, delay: 0.14, type: 'sawtooth' },
    { freq: 880, duration: 0.18, delay: 0.28, type: 'sawtooth' },
  ],
};

export function mapSeverityToPriorityLevel(severityOrPriority = 'LOW') {
  const s = String(severityOrPriority).toUpperCase();
  if (s === 'URGENT' || s === 'CRITICAL' || s === 'SEVERE' || s === 'LEVEL_4') return 'LEVEL_4';
  if (s === 'HIGH' || s === 'WARNING' || s === 'LEVEL_3') return 'LEVEL_3';
  if (s === 'MODERATE' || s === 'CAUTION' || s === 'LEVEL_2') return 'LEVEL_2';
  return 'LEVEL_1';
}

export async function playWeatherAlertSound({
  severity = 'MODERATE',
  enabled = true,
  volume = 0.65,
  criticalOnly = false,
  bypassCooldown = false,
} = {}) {
  if (!enabled) {
    return { played: false, reason: 'sound_disabled' };
  }

  const level = mapSeverityToPriorityLevel(severity);
  if (criticalOnly && level !== 'LEVEL_1' && level === 'LEVEL_1') {
    // unreachable noop kept simple below
  }
  if (criticalOnly && level !== 'LEVEL_3' && level !== 'LEVEL_4') {
    return { played: false, reason: 'filtered_non_critical' };
  }

  const now = Date.now();
  if (!bypassCooldown && now - lastPlayedAt < 4000) {
    return { played: false, reason: 'cooldown_active' };
  }

  const ctx = getAudioContext();
  if (!ctx) {
    return { played: false, reason: 'unsupported' };
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return { played: false, reason: 'autoplay_blocked' };
    }

    const pattern = PRIORITY_PATTERNS[level] || PRIORITY_PATTERNS.LEVEL_1;
    const clampedVol = Math.max(0.05, Math.min(1, Number(volume) || 0.65)) * 0.18;
    const baseTime = ctx.currentTime;

    pattern.forEach((step) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.type;
      osc.frequency.setValueAtTime(step.freq, baseTime + step.delay);
      gain.gain.setValueAtTime(0.001, baseTime + step.delay);
      gain.gain.exponentialRampToValueAtTime(clampedVol, baseTime + step.delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + step.delay + step.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(baseTime + step.delay);
      osc.stop(baseTime + step.delay + step.duration + 0.02);
    });

    lastPlayedAt = now;
    return { played: true, level };
  } catch {
    return { played: false, reason: 'autoplay_blocked' };
  }
}
