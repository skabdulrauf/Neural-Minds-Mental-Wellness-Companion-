import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Timer,
  X,
  Sparkles,
  Music,
  Waves,
  Moon,
  Sliders,
  Radio,
  Disc3,
  BarChart2,
  Activity,
  CircleDot,
} from 'lucide-react';
import {
  SOUND_CHANNELS,
  SOUNDSCAPE_PRESETS,
  SANCTUARY_MUSIC_TRACKS,
  SanctuaryAudioEngine,
  getSharedSanctuaryAudioEngine,
  SoundChannelDef,
  SanctuaryMusicTrack,
  computeFrequencyBandMetrics,
  computeSleepFadeGain,
  FrequencyBandMetrics,
} from '../utils/soundEngine';
import { consumePendingMiraAction } from '../utils/appController';
import { MiraAppAction } from '../utils/types';
import SleepStories from './SleepStories';

const TIMER_OPTIONS = [
  { label: '15s Fade Preview', seconds: 15, badge: 'Test Fade' },
  { label: '5 Minutes', seconds: 5 * 60 },
  { label: '10 Minutes', seconds: 10 * 60 },
  { label: '15 Minutes', seconds: 15 * 60 },
  { label: '30 Minutes', seconds: 30 * 60 },
  { label: '45 Minutes', seconds: 45 * 60 },
  { label: '60 Minutes', seconds: 60 * 60 },
  { label: '∞ Continuous Play', seconds: 0 },
];

const FADE_WINDOW_OPTIONS = [
  { label: '10s Fade', seconds: 10 },
  { label: '30s Fade', seconds: 30 },
  { label: '60s Fade', seconds: 60 },
];

type VisualizerMode = 'spectrum' | 'waveform' | 'radial';

export default function AmbientSounds() {
  const engineRef = useRef<SanctuaryAudioEngine | null>(null);
  if (!engineRef.current && typeof window !== 'undefined') {
    engineRef.current = getSharedSanctuaryAudioEngine();
  }

  const [activeTab, setActiveTab] = useState<'soundscapes' | 'music' | 'stories'>('soundscapes');
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('spectrum');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'water' | 'nature' | 'hearth' | 'brainwave'>('all');
  const [activeChannels, setActiveChannels] = useState<Record<string, boolean>>(() =>
    engineRef.current ? engineRef.current.getActiveChannelMap() : {}
  );
  const [volumes, setVolumes] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('nm_sound_volumes');
      const parsed = saved ? JSON.parse(saved) : {};
      return engineRef.current ? { ...parsed, ...engineRef.current.getActiveChannelVolumes() } : parsed;
    } catch {
      return {};
    }
  });
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Music Studio State
  const [activeTrack, setActiveTrack] = useState<SanctuaryMusicTrack | null>(() => {
    const activeId = engineRef.current?.getActiveMusicId();
    return activeId ? SANCTUARY_MUSIC_TRACKS.find((t) => t.id === activeId) || null : null;
  });
  const [musicVolume, setMusicVolume] = useState(0.75);
  const [musicCategory, setMusicCategory] = useState<'all' | 'piano' | 'lofi' | 'healing' | 'sleep' | 'devotional'>('all');
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [requestedStoryThemeId, setRequestedStoryThemeId] = useState<string | null>(null);

  // Sleep Timer & Gradual Audio Fade-Out State
  const [showTimer, setShowTimer] = useState(false);
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [fadeWindowSeconds, setFadeWindowSeconds] = useState(30);
  const [sleepFadeMultiplier, setSleepFadeMultiplier] = useState(1);
  const [customMinutesInput, setCustomMinutesInput] = useState('25');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeWindowRef = useRef(fadeWindowSeconds);
  fadeWindowRef.current = fadeWindowSeconds;

  // Real-time Canvas Acoustic Visualizer & Web Audio API Frequency Telemetry
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const peakHoldRef = useRef<number[]>(new Array(48).fill(0.12));
  const [liveMetrics, setLiveMetrics] = useState<FrequencyBandMetrics>({
    bass: 0,
    mid: 0,
    treble: 0,
    rms: 0,
    dominantHz: 0,
  });

  const activeChannelCount = Object.keys(activeChannels).filter((k) => activeChannels[k]).length;
  const isAnythingPlaying = activeChannelCount > 0 || activeTrack !== null;
  const effectiveFadeWindow = timerTotalSeconds > 0 ? Math.min(fadeWindowSeconds, timerTotalSeconds) : fadeWindowSeconds;
  const isCurrentlyFadingOut = timeLeft > 0 && timeLeft <= effectiveFadeWindow;

  useEffect(() => {
    localStorage.setItem('nm_sound_volumes', JSON.stringify(volumes));
  }, [volumes]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Real-Time Web Audio API Canvas Visualizer Loop (Spectrum Bars, Harmonic Waveform, Radial Bloom)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(128);
    const timeData = new Uint8Array(128);
    let phase = 0;
    let frameCounter = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const engine = engineRef.current;
      const currentFadeGain = engine?.getSleepFadeMultiplier() ?? 1;
      const hasLiveFreq = Boolean(engine?.getAnalyserData(freqData)) && isAnythingPlaying;
      const hasLiveTime = Boolean(engine?.getTimeDomainData(timeData)) && isAnythingPlaying;
      phase += 0.04;
      frameCounter++;

      // Calculate live frequency band metrics from Web Audio API AnalyserNode
      const rawMetrics = hasLiveFreq
        ? computeFrequencyBandMetrics(freqData, engine?.getSampleRate() || 44100, 256)
        : isAnythingPlaying
          ? {
              bass: (0.42 + Math.sin(phase) * 0.14) * currentFadeGain,
              mid: (0.35 + Math.cos(phase * 0.8) * 0.12) * currentFadeGain,
              treble: (0.25 + Math.sin(phase * 1.3) * 0.1) * currentFadeGain,
              rms: (0.36 + Math.sin(phase * 0.6) * 0.1) * currentFadeGain,
              dominantHz: 432,
            }
          : { bass: 0, mid: 0, treble: 0, rms: 0, dominantHz: 0 };

      const metrics = rawMetrics;

      if (frameCounter % 6 === 0) {
        setLiveMetrics(metrics);
      }

      // Subtle background reference grid lines in warm sand
      ctx.strokeStyle = 'rgba(193, 175, 147, 0.22)';
      ctx.lineWidth = 1;
      for (const ratio of [0.25, 0.5, 0.75]) {
        const gy = Math.round(h * ratio) + 0.5;
        ctx.beginPath();
        ctx.moveTo(8, gy);
        ctx.lineTo(w - 8, gy);
        ctx.stroke();
      }

      if (visualizerMode === 'spectrum') {
        const barCount = 48;
        const gap = 3.5;
        const usableW = w - 16;
        const barWidth = Math.max(3, (usableW - gap * (barCount - 1)) / barCount);
        const peaks = peakHoldRef.current;

        for (let i = 0; i < barCount; i++) {
          let normalized = 0.1;
          if (hasLiveFreq) {
            // Map logarithmic-like frequency bin distribution so bass, mids, and highs fill the stage
            const binIdx = Math.min(freqData.length - 1, Math.floor(Math.pow(i / barCount, 1.35) * 86) + 1);
            const rawVal = freqData[binIdx] / 255;
            const organicMotion = (Math.sin(phase + i * 0.24) * 0.06 + 0.08) * currentFadeGain;
            normalized = Math.max(0.08, Math.min(0.96, rawVal * 0.88 + organicMotion));
          } else if (isAnythingPlaying) {
            normalized =
              (0.24 +
                Math.sin(phase + i * 0.32) * 0.16 +
                Math.cos(phase * 0.75 - i * 0.18) * 0.12) *
              Math.max(0.12, currentFadeGain);
          } else {
            normalized = 0.1 + Math.sin(phase * 0.35 + i * 0.22) * 0.03;
          }

          if (normalized >= peaks[i]) {
            peaks[i] = normalized;
          } else {
            peaks[i] = Math.max(normalized, peaks[i] - 0.008);
          }

          const maxBarH = h - 14;
          const barHeight = Math.max(5, normalized * maxBarH);
          const x = 8 + i * (barWidth + gap);
          const y = h - 6 - barHeight;

          const grad = ctx.createLinearGradient(0, y, 0, h - 6);
          if (isAnythingPlaying) {
            if (i < barCount * 0.28) {
              // Bass: deep forest green
              grad.addColorStop(0, '#3d8768'); // forest-500
              grad.addColorStop(1, '#204538'); // forest-800
            } else if (i < barCount * 0.68) {
              // Mid: vibrant sage-forest
              grad.addColorStop(0, '#5ea384'); // forest-400
              grad.addColorStop(1, '#2d6c53'); // forest-600
            } else {
              // Harmonics: warm amber-sage blend
              grad.addColorStop(0, '#8dc2a8'); // forest-300
              grad.addColorStop(1, '#3d8768'); // forest-500
            }
          } else {
            grad.addColorStop(0, 'rgba(193, 175, 147, 0.55)');
            grad.addColorStop(1, 'rgba(212, 201, 179, 0.32)');
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 3);
          ctx.fill();

          // Draw floating peak-hold cap when active
          if (isAnythingPlaying) {
            const peakY = Math.max(4, h - 6 - peaks[i] * maxBarH - 3);
            ctx.fillStyle = '#255644'; // forest-700
            ctx.beginPath();
            ctx.roundRect(x, peakY, barWidth, 2, 1);
            ctx.fill();
          }
        }
      } else if (visualizerMode === 'waveform') {
        const points = 64;
        const stepX = (w - 16) / (points - 1);
        const midY = h / 2;

        // Layer 1: Soft frequency-driven harmonic envelope fill
        ctx.beginPath();
        ctx.moveTo(8, midY);
        for (let i = 0; i < points; i++) {
          const x = 8 + i * stepX;
          let amp = 0.05;
          if (hasLiveFreq) {
            const fVal = freqData[i % 64] / 255;
            amp = fVal * 0.42 + Math.sin(phase + i * 0.2) * 0.08 * currentFadeGain;
          } else if (isAnythingPlaying) {
            amp = Math.sin(phase + i * 0.22) * 0.26 * currentFadeGain;
          }
          const y = midY - amp * (h * 0.78);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w - 8, midY);
        ctx.closePath();
        ctx.fillStyle = isAnythingPlaying
          ? 'rgba(61, 135, 104, 0.16)'
          : 'rgba(193, 175, 147, 0.12)';
        ctx.fill();

        // Layer 2: Real-time Web Audio API Time-Domain Oscilloscope wave
        ctx.beginPath();
        for (let i = 0; i < points; i++) {
          const x = 8 + i * stepX;
          let sampleOffset = 0;
          if (hasLiveTime) {
            const rawTime = (timeData[i * 2] - 128) / 128;
            const fBoost = (freqData[i % 48] / 255) * 0.25;
            sampleOffset = (rawTime * 1.4 + Math.sin(phase * 1.4 + i * 0.25) * fBoost) * currentFadeGain;
          } else if (isAnythingPlaying) {
            sampleOffset =
              (Math.sin(phase * 1.5 + i * 0.26) * 0.35 +
                Math.cos(phase * 0.9 - i * 0.15) * 0.18) *
              currentFadeGain;
          } else {
            sampleOffset = Math.sin(phase * 0.5 + i * 0.2) * 0.06;
          }

          const y = Math.max(6, Math.min(h - 6, midY + sampleOffset * (h * 0.42)));
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = isAnythingPlaying ? '#2d6c53' : 'rgba(179, 155, 122, 0.65)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      } else {
        // 'radial' — Concentric Acoustic Ripple & Frequency Petals
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.22;
        const bassPulse = isAnythingPlaying ? metrics.bass * 12 : 1;

        // Outer harmonic ripples
        for (let ring = 3; ring >= 1; ring--) {
          const r = baseR + ring * 7 + bassPulse * (ring * 0.45);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = isAnythingPlaying
            ? `rgba(45, 108, 83, ${0.14 + (4 - ring) * 0.08})`
            : 'rgba(193, 175, 147, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // 32 Radial Frequency Spokes around the center orb
        const spokes = 32;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 + phase * 0.15;
          let mag = 0.15;
          if (hasLiveFreq) {
            mag = ((freqData[(i * 2) % 64] / 255) * 0.9 + 0.12) * currentFadeGain;
          } else if (isAnythingPlaying) {
            mag = (0.35 + Math.sin(phase + i * 0.4) * 0.22) * currentFadeGain;
          }
          const innerR = baseR * 0.85;
          const outerR = innerR + mag * (h * 0.28);

          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
          ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
          ctx.strokeStyle = isAnythingPlaying ? '#3d8768' : 'rgba(193, 175, 147, 0.45)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Center Resonant Core
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.72 + bassPulse * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = isAnythingPlaying ? '#2d6c53' : 'rgba(193, 175, 147, 0.4)';
        ctx.fill();
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isAnythingPlaying, visualizerMode]);

  const cancelSleepTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTimeLeft(0);
    setTimerTotalSeconds(0);
    setSleepFadeMultiplier(1);
    engineRef.current?.setSleepFadeMultiplier(1);
  }, []);

  const stopEverything = useCallback(() => {
    engineRef.current?.stopAllChannels();
    engineRef.current?.stopMusicTrack();
    engineRef.current?.setSleepFadeMultiplier(1);
    setActiveChannels({});
    setActiveTrack(null);
    setActivePresetId(null);
    setYoutubeVideoId(null);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTimeLeft(0);
    setTimerTotalSeconds(0);
    setSleepFadeMultiplier(1);
  }, []);

  const startSleepTimerSeconds = useCallback(
    (totalSeconds: number, overrideFadeWindow?: number) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      if (totalSeconds <= 0) {
        setTimerTotalSeconds(0);
        setTimeLeft(0);
        setSleepFadeMultiplier(1);
        engineRef.current?.setSleepFadeMultiplier(1);
        return;
      }

      const activeFadeWin = Math.min(overrideFadeWindow ?? fadeWindowRef.current, totalSeconds);
      setTimerTotalSeconds(totalSeconds);
      setTimeLeft(totalSeconds);

      const initialMult = computeSleepFadeGain(totalSeconds, activeFadeWin);
      setSleepFadeMultiplier(initialMult);
      engineRef.current?.setSleepFadeMultiplier(initialMult);

      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          const next = prev - 1;
          const windowForTick = Math.min(overrideFadeWindow ?? fadeWindowRef.current, totalSeconds);
          if (next <= 0) {
            engineRef.current?.setSleepFadeMultiplier(0);
            setSleepFadeMultiplier(0);
            setTimeout(() => stopEverything(), 80);
            return 0;
          }
          const mult = computeSleepFadeGain(next, windowForTick);
          setSleepFadeMultiplier(mult);
          engineRef.current?.setSleepFadeMultiplier(mult);
          return next;
        });
      }, 1000);
    },
    [stopEverything]
  );

  const extendSleepTimer = (extraSeconds: number) => {
    if (timeLeft <= 0) {
      startSleepTimerSeconds(extraSeconds);
      return;
    }
    const updatedLeft = timeLeft + extraSeconds;
    const updatedTotal = Math.max(timerTotalSeconds, updatedLeft);
    setTimerTotalSeconds(updatedTotal);
    setTimeLeft(updatedLeft);
    const mult = computeSleepFadeGain(updatedLeft, Math.min(fadeWindowSeconds, updatedTotal));
    setSleepFadeMultiplier(mult);
    engineRef.current?.setSleepFadeMultiplier(mult);
  };

  const toggleChannel = (def: SoundChannelDef) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (activeChannels[def.id]) {
      engine.stopChannel(def.id);
      setActiveChannels((prev) => {
        const next = { ...prev };
        delete next[def.id];
        return next;
      });
      setActivePresetId(null);
    } else {
      const vol = volumes[def.id] ?? 0.65;
      engine.startChannel(def, vol);
      setActiveChannels((prev) => ({ ...prev, [def.id]: true }));
    }
  };

  const handleChannelVolume = (id: string, val: number) => {
    setVolumes((prev) => ({ ...prev, [id]: val }));
    const def = SOUND_CHANNELS.find((c) => c.id === id);
    if (!def || !engineRef.current) return;
    if (activeChannels[id]) {
      engineRef.current.startChannel(def, val);
    }
  };

  const applyPreset = (presetId: string, mix: Record<string, number>) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (activePresetId === presetId) {
      engine.stopAllChannels();
      setActiveChannels({});
      setActivePresetId(null);
      return;
    }

    engine.stopAllChannels();
    const nextActive: Record<string, boolean> = {};
    const nextVolumes = { ...volumes };

    for (const [chId, vol] of Object.entries(mix)) {
      const def = SOUND_CHANNELS.find((c) => c.id === chId);
      if (!def) continue;
      nextVolumes[chId] = vol;
      engine.startChannel(def, vol);
      nextActive[chId] = true;
    }

    setVolumes(nextVolumes);
    setActiveChannels(nextActive);
    setActivePresetId(presetId);
  };

  const toggleMusicTrack = (track: SanctuaryMusicTrack) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (activeTrack?.id === track.id) {
      engine.stopMusicTrack();
      setActiveTrack(null);
    } else {
      engine.startMusicTrack(track, musicVolume);
      setActiveTrack(track);
    }
  };

  // Execute commands dispatched by Mira Chatbot (e.g. "play Clair de Lune", "play 528Hz", "play rain", "open forest sleep story")
  const executeMiraStudioCommand = useCallback(
    (action: MiraAppAction) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (action.type === 'play_music' && action.payload?.trackId) {
        const track = SANCTUARY_MUSIC_TRACKS.find((t) => t.id === action.payload?.trackId);
        if (track) {
          setActiveTab('music');
          setMusicCategory('all');
          engine.startMusicTrack(track, musicVolume);
          setActiveTrack(track);
        }
      } else if (action.type === 'play_preset' && action.payload?.presetId) {
        const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === action.payload?.presetId);
        if (preset) {
          setActiveTab('soundscapes');
          setCategoryFilter('all');
          engine.stopAllChannels();
          const nextActive: Record<string, boolean> = {};
          const nextVolumes: Record<string, number> = {};
          for (const [chId, vol] of Object.entries(preset.mix)) {
            const def = SOUND_CHANNELS.find((c) => c.id === chId);
            if (!def) continue;
            nextVolumes[chId] = vol;
            engine.startChannel(def, vol);
            nextActive[chId] = true;
          }
          setVolumes((prev) => ({ ...prev, ...nextVolumes }));
          setActiveChannels(nextActive);
          setActivePresetId(preset.id);
        }
      } else if (action.type === 'play_sound' && action.payload?.channelId) {
        const def = SOUND_CHANNELS.find((c) => c.id === action.payload?.channelId);
        if (def) {
          setActiveTab('soundscapes');
          setCategoryFilter('all');
          const vol = volumes[def.id] ?? 0.65;
          engine.startChannel(def, vol);
          setActiveChannels((prev) => ({ ...prev, [def.id]: true }));
        }
      } else if (action.type === 'open_story') {
        setActiveTab('stories');
        if (action.payload?.storyThemeId) {
          setRequestedStoryThemeId(action.payload.storyThemeId);
        }
      }
    },
    [musicVolume, volumes]
  );

  useEffect(() => {
    const pending = consumePendingMiraAction('sounds');
    if (pending) {
      executeMiraStudioCommand(pending);
    }

    const onMiraEvent = (e: Event) => {
      const custom = e as CustomEvent<MiraAppAction>;
      if (custom.detail && custom.detail.targetView === 'sounds') {
        consumePendingMiraAction('sounds');
        executeMiraStudioCommand(custom.detail);
      }
    };
    window.addEventListener('nm-mira-action', onMiraEvent);
    return () => window.removeEventListener('nm-mira-action', onMiraEvent);
  }, [executeMiraStudioCommand]);

  const handleMasterVolume = (val: number) => {
    setMasterVolume(val);
    engineRef.current?.setMasterVolume(val);
  };

  const handleMusicVolumeChange = (val: number) => {
    setMusicVolume(val);
    engineRef.current?.setMusicVolume(val);
  };

  const formatCountdown = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const visibleChannels = SOUND_CHANNELS.filter(
    (c) => categoryFilter === 'all' || c.category === categoryFilter
  );

  const visibleTracks = SANCTUARY_MUSIC_TRACKS.filter(
    (t) => musicCategory === 'all' || t.category === musicCategory
  );

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-warm-50 to-sand-50/40 text-forest-950">
      <div className="p-4 md:p-6 pb-28 md:pb-10 max-w-5xl mx-auto space-y-5">
        {/* ─── STUDIO HERO CONSOLE & REAL-TIME WEB AUDIO API VISUALIZER ─── */}
        <div className="rounded-3xl bg-white border border-sand-200/90 p-5 md:p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-forest-700 bg-forest-50 border border-forest-200/80 px-3 py-1 rounded-full mb-2">
                <Radio className="w-3.5 h-3.5 text-forest-600 animate-pulse" /> Sanctuary Acoustic &amp; Sleep Studio
              </div>
              <h2 className="font-serif text-2xl md:text-3xl text-forest-900">
                Real Nature Recordings, Polyphonic Music &amp; Sleep Sanctuary
              </h2>
              <p className="text-xs md:text-sm text-sand-600 mt-0.5">
                Layer real rain, ocean &amp; forest field recordings with live 432Hz/528Hz harmonic music and narrated bedtime stories.
              </p>
            </div>

            {/* Sleep Timer & Stop All Console */}
            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
              <div className="relative">
                <button
                  type="button"
                  data-testid="sleep-timer-trigger"
                  onClick={() => setShowTimer(!showTimer)}
                  className={`flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl border transition-all ${
                    isCurrentlyFadingOut
                      ? 'bg-forest-600 text-white border-forest-700 shadow-xs'
                      : timeLeft > 0
                        ? 'bg-warm-100 text-warm-900 border-warm-300 shadow-2xs'
                        : 'bg-sand-50 hover:bg-sand-100 text-forest-800 border-sand-200'
                  }`}
                >
                  <Timer className={`w-4 h-4 ${isCurrentlyFadingOut ? 'text-white animate-spin' : 'text-forest-600'}`} />
                  <span>
                    {isCurrentlyFadingOut
                      ? `Fading Out (${formatCountdown(timeLeft)} • ${Math.round(sleepFadeMultiplier * 100)}%)`
                      : timeLeft > 0
                        ? `Sleep Timer: ${formatCountdown(timeLeft)}`
                        : 'Sleep Timer'}
                  </span>
                </button>

                <AnimatePresence>
                  {showTimer && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      data-testid="sleep-timer-popover"
                      className="absolute top-12 right-0 bg-white rounded-2xl shadow-xl border border-sand-200 p-3.5 z-30 w-72 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-sand-100 pb-2">
                        <div>
                          <p className="text-xs font-bold text-forest-900">Sleep Timer &amp; Gentle Fade-Out</p>
                          <p className="text-[11px] text-sand-500">
                            Gradually attenuates master &amp; stream volume to 0% before stopping
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowTimer(false)}
                          className="p-1 rounded-lg text-sand-400 hover:text-forest-800 hover:bg-sand-100"
                          aria-label="Close sleep timer menu"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Preset Countdown Options */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {TIMER_OPTIONS.map((opt) => {
                          const isSelected = timerTotalSeconds === opt.seconds && (opt.seconds > 0 ? timeLeft > 0 : timeLeft === 0);
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                startSleepTimerSeconds(opt.seconds);
                                setShowTimer(false);
                              }}
                              className={`text-left px-2.5 py-2 text-xs rounded-xl border transition-all flex items-center justify-between ${
                                isSelected
                                  ? 'bg-forest-600 text-white border-forest-600 font-semibold shadow-2xs'
                                  : 'bg-sand-50/70 text-forest-800 border-sand-200/80 hover:bg-forest-50 hover:border-forest-300'
                              }`}
                            >
                              <span className="truncate">{opt.label}</span>
                              {opt.badge && (
                                <span
                                  className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase ${
                                    isSelected ? 'bg-white/20 text-white' : 'bg-forest-100 text-forest-700'
                                  }`}
                                >
                                  {opt.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Minutes Input */}
                      <div className="pt-1 border-t border-sand-100">
                        <label className="block text-[11px] font-semibold text-sand-600 mb-1.5">
                          Custom Countdown (Minutes)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max="480"
                            value={customMinutesInput}
                            onChange={(e) => setCustomMinutesInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-sand-200 bg-sand-50/60 text-forest-900 focus:outline-none focus:border-forest-500"
                            aria-label="Custom sleep timer minutes"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const mins = Math.max(1, Math.min(480, parseInt(customMinutesInput, 10) || 20));
                              startSleepTimerSeconds(mins * 60);
                              setShowTimer(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            Start
                          </button>
                        </div>
                      </div>

                      {/* Gradual Fade-Out Duration Selector */}
                      <div className="pt-1 border-t border-sand-100">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-semibold text-sand-600">Fade-Out Window</span>
                          <span className="text-[10px] text-forest-700 font-medium">Smooth logarithmic curve</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {FADE_WINDOW_OPTIONS.map((fw) => (
                            <button
                              key={fw.seconds}
                              type="button"
                              onClick={() => setFadeWindowSeconds(fw.seconds)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all ${
                                fadeWindowSeconds === fw.seconds
                                  ? 'bg-forest-100 text-forest-800 border-forest-400'
                                  : 'bg-white text-sand-600 border-sand-200 hover:bg-sand-50'
                              }`}
                            >
                              {fw.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Instant Gentle Fade Out Button */}
                      <div className="pt-1 border-t border-sand-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            startSleepTimerSeconds(10, 10);
                            setShowTimer(false);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-warm-100 hover:bg-warm-200 text-warm-900 border border-warm-300 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                        >
                          <Moon className="w-3.5 h-3.5 text-forest-700" />
                          <span>Gentle Fade Out Now (10s)</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isAnythingPlaying && (
                <button
                  type="button"
                  onClick={stopEverything}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-clay-50 hover:bg-clay-100 text-clay-700 border border-clay-200 transition-all"
                >
                  <X className="w-4 h-4" />
                  <span>Stop All</span>
                </button>
              )}
            </div>
          </div>

          {/* ─── ACTIVE SLEEP TIMER & GRADUAL AUDIO FADE-OUT LIVE STATUS BANNER ─── */}
          <AnimatePresence>
            {timeLeft > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                data-testid="sleep-timer-active-banner"
                className="mb-4 rounded-2xl bg-gradient-to-r from-forest-50/90 via-warm-50 to-sand-50 border border-forest-200/90 p-3.5 shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isCurrentlyFadingOut
                          ? 'bg-forest-600 text-white'
                          : 'bg-white text-forest-700 border border-forest-200'
                      }`}
                    >
                      <Moon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-forest-900">
                          {isCurrentlyFadingOut
                            ? 'Gradually Fading Out Audio...'
                            : 'Sleep Timer Countdown Active'}
                        </span>
                        <span className="text-[11px] font-mono font-semibold bg-white text-forest-800 px-2 py-0.5 rounded-md border border-sand-200">
                          {formatCountdown(timeLeft)} remaining
                        </span>
                        <span
                          data-testid="sleep-fade-gain-badge"
                          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                            isCurrentlyFadingOut
                              ? 'bg-forest-600 text-white'
                              : 'bg-forest-100/80 text-forest-800'
                          }`}
                        >
                          Audio Gain: {Math.round(sleepFadeMultiplier * 100)}%
                        </span>
                      </div>
                      <p className="text-[11px] text-sand-600 mt-0.5">
                        {isCurrentlyFadingOut
                          ? `Smooth equal-power volume attenuation in progress (${Math.round(sleepFadeMultiplier * 100)}% of master level) — playback will stop at 0:00.`
                          : `Audio will begin a smooth ${effectiveFadeWindow}s gradual fade-out during the final ${effectiveFadeWindow} seconds.`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => extendSleepTimer(5 * 60)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-sand-100 text-forest-800 border border-sand-200 text-[11px] font-semibold transition-colors"
                    >
                      +5m
                    </button>
                    {!isCurrentlyFadingOut && (
                      <button
                        type="button"
                        onClick={() => startSleepTimerSeconds(10, 10)}
                        className="px-2.5 py-1.5 rounded-xl bg-warm-100 hover:bg-warm-200 text-warm-900 border border-warm-300 text-[11px] font-semibold transition-colors"
                      >
                        Fade Out Now (10s)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={cancelSleepTimer}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-clay-50 text-clay-700 border border-sand-200 hover:border-clay-200 text-[11px] font-semibold transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                {/* Dual Progress Bar: Overall Countdown + Gradual Audio Gain Envelope */}
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-sand-600 mb-1">
                      <span>Timer Progress</span>
                      <span>
                        {timerTotalSeconds > 0
                          ? `${Math.round(((timerTotalSeconds - timeLeft) / timerTotalSeconds) * 100)}% elapsed`
                          : '0%'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-sand-200/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-forest-500 transition-all duration-500 rounded-full"
                        style={{
                          width: `${
                            timerTotalSeconds > 0
                              ? Math.min(100, Math.max(2, (timeLeft / timerTotalSeconds) * 100))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-sand-600 mb-1">
                      <span>Gradual Fade-Out Envelope</span>
                      <span>{Math.round(sleepFadeMultiplier * 100)}% volume</span>
                    </div>
                    <div className="h-1.5 w-full bg-sand-200/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-forest-600 transition-all duration-500 rounded-full"
                        style={{ width: `${Math.round(sleepFadeMultiplier * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ─── REAL-TIME WEB AUDIO API CANVAS VISUALIZER STAGE ─── */}
          <div className="bg-sand-50/90 rounded-2xl border border-sand-200/80 p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Active Stream Status */}
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                    isAnythingPlaying
                      ? 'bg-forest-600 text-white shadow-sm'
                      : 'bg-sand-200/70 text-sand-600'
                  }`}
                >
                  {isAnythingPlaying ? <Disc3 className="w-5 h-5 animate-spin" /> : <Waves className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-forest-900 truncate">
                    {activeTrack
                      ? `Playing: ${activeTrack.title}`
                      : activeChannelCount > 0
                        ? `${activeChannelCount} Real Soundscape Layer${activeChannelCount > 1 ? 's' : ''} Active`
                        : 'Ready — Select a soundscape, preset, or music composition'}
                  </p>
                  <p className="text-[11px] text-sand-500 truncate">
                    {activeTrack && activeChannelCount > 0
                      ? `Layered with ${activeChannelCount} ambient nature recording(s)`
                      : activeTrack
                        ? `${activeTrack.artist} • ${activeTrack.frequencyBadge}`
                        : 'Real-time Web Audio API FFT spectrum & waveform analyzer'}
                  </p>
                </div>
              </div>

              {/* Visualizer Mode Switcher & Master Gain */}
              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                {/* 3 Visualizer Modes */}
                <div
                  className="inline-flex items-center bg-white rounded-xl p-1 border border-sand-200"
                  role="group"
                  aria-label="Audio visualizer mode"
                >
                  <button
                    type="button"
                    onClick={() => setVisualizerMode('spectrum')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                      visualizerMode === 'spectrum'
                        ? 'bg-forest-600 text-white shadow-2xs'
                        : 'text-sand-600 hover:text-forest-800'
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    <span>Spectrum</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualizerMode('waveform')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                      visualizerMode === 'waveform'
                        ? 'bg-forest-600 text-white shadow-2xs'
                        : 'text-sand-600 hover:text-forest-800'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>Waveform</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualizerMode('radial')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                      visualizerMode === 'radial'
                        ? 'bg-forest-600 text-white shadow-2xs'
                        : 'text-sand-600 hover:text-forest-800'
                    }`}
                  >
                    <CircleDot className="w-3.5 h-3.5" />
                    <span>Radial</span>
                  </button>
                </div>

                {/* Master Volume Slider */}
                <div className="flex items-center gap-2 w-40 flex-shrink-0 bg-white px-3 py-1.5 rounded-xl border border-sand-200">
                  <VolumeX className="w-3.5 h-3.5 text-sand-500 flex-shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={masterVolume}
                    onChange={(e) => handleMasterVolume(parseFloat(e.target.value))}
                    className="flex-1 h-1.5 accent-forest-600 cursor-pointer"
                    aria-label="Master studio volume"
                  />
                  <Volume2 className="w-3.5 h-3.5 text-forest-600 flex-shrink-0" />
                </div>
              </div>
            </div>

            {/* HTML5 Canvas Frequency & Waveform Stage */}
            <div className="bg-white/90 rounded-xl border border-sand-200/80 px-2 py-1.5 shadow-2xs">
              <canvas
                ref={canvasRef}
                width={640}
                height={76}
                data-testid="soundscape-visualizer-canvas"
                aria-label="Real-time Web Audio API soundscape frequency visualizer"
                className="w-full h-[76px] block"
              />
            </div>

            {/* Live Frequency Band Telemetry Pills (Bass / Mid / Harmonic / Dominant Hz) */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sand-600 px-1">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-forest-700" />
                  <span>Low / Bass:</span>
                  <strong className="text-forest-900 font-mono">{Math.round(liveMetrics.bass * 100)}%</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-forest-500" />
                  <span>Mid Texture:</span>
                  <strong className="text-forest-900 font-mono">{Math.round(liveMetrics.mid * 100)}%</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-forest-300" />
                  <span>Harmonics:</span>
                  <strong className="text-forest-900 font-mono">{Math.round(liveMetrics.treble * 100)}%</strong>
                </span>
              </div>
              <div className="font-mono text-[11px] text-forest-700">
                {isAnythingPlaying && liveMetrics.dominantHz > 0
                  ? `Peak Resonance: ~${liveMetrics.dominantHz} Hz • Web Audio FFT Live`
                  : 'Web Audio API AnalyserNode (256-pt FFT)'}
              </div>
            </div>
          </div>

          {/* 3-Pillar Studio Mode Switcher */}
          <div className="grid grid-cols-3 gap-2 mt-4 bg-sand-100/80 p-1.5 rounded-2xl border border-sand-200/80">
            <button
              type="button"
              onClick={() => setActiveTab('soundscapes')}
              className={`py-2.5 px-3 rounded-xl text-xs md:text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'soundscapes'
                  ? 'bg-forest-600 text-white shadow-xs'
                  : 'text-sand-700 hover:bg-white/70 hover:text-forest-900'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Real Soundscapes ({activeChannelCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('music')}
              className={`py-2.5 px-3 rounded-xl text-xs md:text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'music'
                  ? 'bg-forest-600 text-white shadow-xs'
                  : 'text-sand-700 hover:bg-white/70 hover:text-forest-900'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Sanctuary Music {activeTrack ? '• Live' : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stories')}
              className={`py-2.5 px-3 rounded-xl text-xs md:text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'stories'
                  ? 'bg-forest-600 text-white shadow-xs'
                  : 'text-sand-700 hover:bg-white/70 hover:text-forest-900'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Sleep Stories</span>
            </button>
          </div>
        </div>

        {/* ─── TAB 1: REAL FIELD RECORDINGS & BINAURAL SOUNDSCAPE MIXER ─── */}
        {activeTab === 'soundscapes' && (
          <div className="space-y-5">
            {/* 1-Click Curated Atmosphere Presets */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest-700">
                  <Sparkles className="w-3.5 h-3.5 text-forest-600" />
                  <span>1-Click Curated Atmosphere Mixes</span>
                </div>
                <span className="text-[11px] text-sand-500">Tap any scene to auto-mix multiple real channels</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {SOUNDSCAPE_PRESETS.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id, preset.mix)}
                      className={`text-left p-3.5 rounded-2xl border transition-all active:scale-[0.98] ${
                        isSelected
                          ? 'bg-forest-50 border-forest-500 shadow-sm'
                          : 'bg-white hover:bg-sand-50/70 border-sand-200 hover:border-forest-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-2xl">{preset.emoji}</span>
                        {isSelected && (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-forest-600 text-white px-2 py-0.5 rounded-full">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-forest-900 leading-snug">{preset.name}</p>
                      <p className="text-[11px] text-sand-500 mt-0.5 line-clamp-2">{preset.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {[
                { id: 'all', label: 'All 12 Channels' },
                { id: 'water', label: '🌧️ Rain, Ocean & Streams' },
                { id: 'nature', label: '🌲 Forest & Night Meadow' },
                { id: 'hearth', label: '🔥 Hearth & Cozy Spaces' },
                { id: 'brainwave', label: '🎧 Singing Bowls & Binaural Waves' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id as any)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-all ${
                    categoryFilter === cat.id
                      ? 'bg-forest-600 text-white border-forest-600 font-semibold shadow-2xs'
                      : 'bg-white text-sand-700 border-sand-200 hover:bg-sand-100 hover:text-forest-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* 12 Multi-Track Sound Channels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleChannels.map((ch) => {
                const isPlaying = Boolean(activeChannels[ch.id]);
                const vol = volumes[ch.id] ?? 0.65;

                return (
                  <motion.div
                    key={ch.id}
                    layout
                    className={`rounded-2xl border p-4 transition-all ${
                      isPlaying
                        ? 'bg-gradient-to-br from-forest-50 via-white to-warm-50 border-forest-400 shadow-sm'
                        : 'bg-white hover:border-forest-200 border-sand-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleChannel(ch)}
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all ${
                          isPlaying
                            ? 'bg-forest-600 text-white shadow-sm'
                            : 'bg-sand-100 hover:bg-forest-100 text-forest-800'
                        }`}
                        aria-label={isPlaying ? `Mute ${ch.name}` : `Play ${ch.name}`}
                      >
                        {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-forest-700 bg-forest-50 border border-forest-200/70 px-2 py-0.5 rounded-md">
                            {ch.badge}
                          </span>
                          <span className="text-lg">{ch.emoji}</span>
                        </div>
                        <h3 className="font-semibold text-forest-900 text-sm truncate mt-1">{ch.name}</h3>
                        <p className="text-[11px] text-sand-500 line-clamp-2 mt-0.5">{ch.subtitle}</p>
                      </div>
                    </div>

                    {/* Individual Channel Fader */}
                    <div className="mt-3.5 pt-2.5 border-t border-sand-100 flex items-center gap-2.5">
                      <VolumeX className="w-3.5 h-3.5 text-sand-400 flex-shrink-0" />
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.02"
                        value={vol}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          handleChannelVolume(ch.id, v);
                          if (!isPlaying && v > 0.05) {
                            toggleChannel(ch);
                          }
                        }}
                        className="flex-1 h-1.5 accent-forest-600 cursor-pointer"
                        aria-label={`${ch.name} volume`}
                      />
                      <span className="text-[11px] font-mono text-sand-600 w-9 text-right">
                        {Math.round(vol * 100)}%
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── TAB 2: SANCTUARY POLYPHONIC MUSIC & THERAPEUTIC COMPOSITIONS ─── */}
        {activeTab === 'music' && (
          <div className="space-y-5">
            {/* Active Music Player Deck */}
            {activeTrack && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl bg-gradient-to-r from-forest-50 via-warm-50 to-forest-50/70 border border-forest-300 p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-forest-200 flex items-center justify-center text-3xl shadow-2xs">
                    {activeTrack.emoji}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-forest-600 text-white px-2.5 py-0.5 rounded-full">
                        Now Composing &amp; Streaming
                      </span>
                      <span className="text-xs font-medium text-forest-700">{activeTrack.frequencyBadge}</span>
                    </div>
                    <h3 className="font-serif text-xl text-forest-900 mt-1">{activeTrack.title}</h3>
                    <p className="text-xs text-sand-600">
                      {activeTrack.artist} • {activeTrack.keySignature} • {activeTrack.bpm} BPM
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-sand-200">
                    <Volume2 className="w-4 h-4 text-forest-600" />
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.02"
                      value={musicVolume}
                      onChange={(e) => handleMusicVolumeChange(parseFloat(e.target.value))}
                      className="w-24 h-1.5 accent-forest-600 cursor-pointer"
                      aria-label="Music volume"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleMusicTrack(activeTrack)}
                    className="px-4 py-2.5 rounded-xl bg-forest-600 hover:bg-forest-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-all"
                  >
                    <Pause className="w-4 h-4" /> Pause
                  </button>
                </div>
              </motion.div>
            )}

            {/* Category filter */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'All Compositions' },
                { id: 'piano', label: '🎹 Felt Piano & Acoustic Harp' },
                { id: 'healing', label: '✨ 528Hz Solfeggio Healing' },
                { id: 'lofi', label: '🍵 Late-Night Lo-Fi Study' },
                { id: 'sleep', label: '🌌 Deep Sleep Orchestral' },
                { id: 'devotional', label: '🕉️ Spiritual & Raaga' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setMusicCategory(c.id as any)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-all ${
                    musicCategory === c.id
                      ? 'bg-forest-600 text-white border-forest-600 font-semibold shadow-2xs'
                      : 'bg-white text-sand-700 border-sand-200 hover:bg-sand-100 hover:text-forest-800'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Music Track Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleTracks.map((track) => {
                const isPlaying = activeTrack?.id === track.id;
                return (
                  <div
                    key={track.id}
                    className={`rounded-2xl border p-5 transition-all flex flex-col justify-between ${
                      isPlaying
                        ? 'bg-gradient-to-br from-forest-50 via-white to-warm-50 border-forest-400 shadow-sm'
                        : 'bg-white hover:border-forest-200 border-sand-200 shadow-2xs'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{track.emoji}</span>
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-forest-700 bg-forest-50 border border-forest-200 px-2 py-0.5 rounded-md">
                              {track.frequencyBadge}
                            </span>
                            <h3 className="font-serif text-lg text-forest-900 mt-1 leading-snug">{track.title}</h3>
                            <p className="text-xs text-sand-500">{track.artist}</p>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-sand-700 leading-relaxed mt-2">{track.description}</p>
                      <p className="text-[11px] text-forest-700 font-mono mt-2">
                        {track.keySignature} • {track.bpm} BPM
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-sand-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleMusicTrack(track)}
                        className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                          isPlaying
                            ? 'bg-forest-600 text-white shadow-xs'
                            : 'bg-forest-50 hover:bg-forest-100 text-forest-800 border border-forest-200/70'
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Playing Live Instrumental</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Play Instrumental Stream</span>
                          </>
                        )}
                      </button>

                      {track.youtubeId && (
                        <button
                          type="button"
                          onClick={() => setYoutubeVideoId(youtubeVideoId === track.youtubeId ? null : track.youtubeId!)}
                          className="py-2.5 px-3 rounded-xl text-xs font-medium bg-sand-50 hover:bg-sand-100 text-sand-700 border border-sand-200"
                        >
                          {youtubeVideoId === track.youtubeId ? 'Hide Video' : 'YouTube Stream'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional YouTube Devotional/Long-form Embed */}
            {youtubeVideoId && (
              <div className="rounded-2xl overflow-hidden border border-sand-200 bg-white shadow-xs">
                <div className="aspect-video w-full">
                  <iframe
                    src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&rel=0`}
                    title="Sanctuary YouTube Stream"
                    className="w-full h-full"
                    allow="autoplay; encrypted-media"
                    allowFullScreen
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 3: NARRATED SLEEP STORIES (Embedded Directly in the Studio) ─── */}
        {activeTab === 'stories' && (
          <div className="bg-white text-forest-900 rounded-3xl overflow-hidden border border-sand-200 shadow-xs">
            <SleepStories embedded initialThemeId={requestedStoryThemeId} />
          </div>
        )}
      </div>
    </div>
  );
}
