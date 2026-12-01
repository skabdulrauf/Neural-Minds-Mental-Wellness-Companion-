import { AppView, JournalDraft, MiraAppAction } from './types';
import {
  SOUND_CHANNELS,
  SOUNDSCAPE_PRESETS,
  SANCTUARY_MUSIC_TRACKS,
  getSharedSanctuaryAudioEngine,
} from './soundEngine';
import { ALL_APP_VIEWS, findAppGuideMatch } from './appGuide';

const PENDING_ACTION_KEY = 'nm_pending_mira_action';
const PENDING_VIEW_ACTIONS_KEY = 'nm_pending_mira_view_actions';

export interface MiraToolCallInput {
  name: string;
  args: Record<string, any>;
}

export interface ValidatedToolExecutionResult {
  actions: MiraAppAction[];
  journalDraft?: JournalDraft;
  moodLog?: { mood: number; emotion: string };
  errors: string[];
  summaryLine: string;
}

export interface MiraControlDetectionResult {
  matched: boolean;
  replyText?: string;
  choices?: MiraAppAction[];
  autoExecute?: MiraAppAction;
  autoExecuteList?: MiraAppAction[];
  journalDraft?: JournalDraft;
}

const VIEW_LABELS: Record<AppView, { label: string; emoji: string }> = {
  feed: { label: 'Community Circle', emoji: '☀️' },
  chat: { label: 'Talk to Mira', emoji: '💬' },
  dashboard: { label: 'My Journey & Mood Dashboard', emoji: '📊' },
  breathing: { label: 'Breathing Exercises', emoji: '🌬️' },
  grounding: { label: '5-4-3-2-1 Sensory Grounding', emoji: '🌿' },
  journal: { label: 'Daily Journal', emoji: '📔' },
  professionals: { label: 'Care & Helplines', emoji: '🏥' },
  sounds: { label: 'Sounds & Sleep Sanctuary', emoji: '🎵' },
  stories: { label: 'Sleep Stories', emoji: '🌙' },
  toolkit: { label: 'CBT Toolkit', emoji: '🧰' },
  faith: { label: 'Spiritual Wisdom', emoji: '🕊️' },
  news: { label: 'Uplifting News', emoji: '📰' },
  coaching: { label: 'Life Coaching', emoji: '🧭' },
  programs: { label: 'Guided Programs', emoji: '🗓️' },
  badges: { label: 'Milestones & Badges', emoji: '🏆' },
  letters: { label: 'Future Letters', emoji: '✉️' },
  firstaid: { label: 'Emotional First Aid Kit', emoji: '🩹' },
  story: { label: 'My Life Story', emoji: '📖' },
  relationships: { label: 'Relationship Support', emoji: '💞' },
  student: { label: 'Student Space', emoji: '🎓' },
  garden: { label: 'Gratitude Garden', emoji: '🌻' },
  moments: { label: 'Mindful Moments', emoji: '✨' },
  family: { label: 'Family Care Hub', emoji: '🏡' },
};

const BREATHING_PATTERNS: Record<number, { label: string; subtitle: string; emoji: string }> = {
  0: {
    label: '4-7-8 Calming Breath',
    subtitle: 'Inhale 4s • Hold 7s • Exhale 8s (Vagus Nerve Reset)',
    emoji: '🌬️',
  },
  1: {
    label: '4-4-4-4 Box Breathing',
    subtitle: 'Tactical focus & cortisol stabilization',
    emoji: '🔲',
  },
  2: {
    label: '2-1-6 Physiological Sigh',
    subtitle: 'Double inhale & extended exhale for rapid calm',
    emoji: '⚡',
  },
  3: {
    label: '5-5 Coherent Resonance Breath',
    subtitle: 'Heart-rate variability (HRV) synchronization',
    emoji: '💚',
  },
};

const VALID_STORY_THEMES: Record<string, { id: string; name: string; emoji: string; subtitle: string }> = {
  forest: { id: 'forest', name: 'Enchanted Forest', emoji: '🌲', subtitle: 'Glowing moss & ancient fireflies' },
  ocean: { id: 'ocean', name: 'Moonlit Ocean', emoji: '🌊', subtitle: 'Calm bioluminescent tide' },
  mountain: { id: 'mountain', name: 'Mountain Cabin', emoji: '🏔️', subtitle: 'Snowfall & crackling fireplace' },
  cabin: { id: 'mountain', name: 'Mountain Cabin', emoji: '🏔️', subtitle: 'Snowfall & crackling fireplace' },
  garden: { id: 'garden', name: 'Secret Garden', emoji: '🌸', subtitle: 'Lavender, jasmine & stone fountain' },
  train: { id: 'train', name: 'Night Train', emoji: '🚂', subtitle: 'Rhythmic sleeper car through rain' },
  clouds: { id: 'clouds', name: 'Cloud Journey', emoji: '☁️', subtitle: 'Weightless twilight drift' },
  stargazing: { id: 'clouds', name: 'Cloud Journey', emoji: '☁️', subtitle: 'Weightless twilight drift' },
};

// Immediately start requested audio on the shared Web Audio engine so multi-step commands
// (e.g., "start box breathing and play rain") play audio even while on the breathing screen.
function startAudioOnSharedEngine(action: MiraAppAction) {
  if (typeof window === 'undefined') return;
  try {
    const engine = getSharedSanctuaryAudioEngine();
    if (action.type === 'play_music' && action.payload?.trackId) {
      const track = SANCTUARY_MUSIC_TRACKS.find((t) => t.id === action.payload?.trackId);
      if (track) {
        engine.startMusicTrack(track, 0.75);
      }
    } else if (action.type === 'play_sound' && action.payload?.channelId) {
      const def = SOUND_CHANNELS.find((c) => c.id === action.payload?.channelId);
      if (def) {
        engine.startChannel(def, 0.65);
      }
    } else if (action.type === 'play_preset' && action.payload?.presetId) {
      const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === action.payload?.presetId);
      if (preset) {
        engine.stopAllChannels();
        for (const [chId, vol] of Object.entries(preset.mix)) {
          const def = SOUND_CHANNELS.find((c) => c.id === chId);
          if (def) {
            engine.startChannel(def, vol);
          }
        }
      }
    }
  } catch {
    // Ignore audio context autoplay errors in non-interactive test environments
  }
}

export function dispatchMiraAction(action: MiraAppAction): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    localStorage.setItem(PENDING_ACTION_KEY, JSON.stringify({ action, ts: now }));

    const rawMap = localStorage.getItem(PENDING_VIEW_ACTIONS_KEY);
    const viewMap = rawMap ? JSON.parse(rawMap) : {};
    viewMap[action.targetView] = { action, ts: now };
    localStorage.setItem(PENDING_VIEW_ACTIONS_KEY, JSON.stringify(viewMap));
  } catch {}

  if (action.type === 'play_music' || action.type === 'play_sound' || action.type === 'play_preset') {
    startAudioOnSharedEngine(action);
  }

  window.dispatchEvent(new CustomEvent('nm-mira-action', { detail: action }));
}

export function dispatchMiraActions(actions: MiraAppAction[]): void {
  if (!actions || actions.length === 0) return;
  // If batch includes both start_breathing and play_sound, attach channelId to start_breathing too
  // and execute audio first, followed by the screen navigation so the user lands on the primary exercise screen with audio playing.
  const soundAction = actions.find(
    (a) => a.type === 'play_sound' || a.type === 'play_music' || a.type === 'play_preset'
  );
  const nonSoundNavAction = actions.find(
    (a) => a.targetView !== 'sounds' && a.type !== 'play_sound' && a.type !== 'play_music' && a.type !== 'play_preset'
  );

  if (soundAction && nonSoundNavAction) {
    if (nonSoundNavAction.type === 'start_breathing' && soundAction.payload?.channelId) {
      nonSoundNavAction.payload = {
        ...nonSoundNavAction.payload,
        channelId: soundAction.payload.channelId,
      };
    }
    // Start the audio on shared engine and store pending state for 'sounds', then navigate to the non-sound targetView
    startAudioOnSharedEngine(soundAction);
    try {
      const now = Date.now();
      const rawMap = localStorage.getItem(PENDING_VIEW_ACTIONS_KEY);
      const viewMap = rawMap ? JSON.parse(rawMap) : {};
      viewMap[soundAction.targetView] = { action: soundAction, ts: now };
      viewMap[nonSoundNavAction.targetView] = { action: nonSoundNavAction, ts: now };
      localStorage.setItem(PENDING_VIEW_ACTIONS_KEY, JSON.stringify(viewMap));
      localStorage.setItem(PENDING_ACTION_KEY, JSON.stringify({ action: nonSoundNavAction, ts: now }));
    } catch {}

    for (const act of actions) {
      if (act !== nonSoundNavAction) {
        if (act.type === 'play_music' || act.type === 'play_sound' || act.type === 'play_preset') {
          startAudioOnSharedEngine(act);
        } else {
          window.dispatchEvent(new CustomEvent('nm-mira-action', { detail: act }));
        }
      }
    }
    window.dispatchEvent(new CustomEvent('nm-mira-action', { detail: nonSoundNavAction }));
    return;
  }

  for (const act of actions) {
    dispatchMiraAction(act);
  }
}

export function consumePendingMiraAction(expectedView?: string): MiraAppAction | null {
  if (typeof window === 'undefined') return null;
  try {
    if (expectedView) {
      const rawMap = localStorage.getItem(PENDING_VIEW_ACTIONS_KEY);
      if (rawMap) {
        const viewMap = JSON.parse(rawMap);
        const entry = viewMap[expectedView];
        if (entry?.action && Date.now() - entry.ts <= 30000) {
          delete viewMap[expectedView];
          localStorage.setItem(PENDING_VIEW_ACTIONS_KEY, JSON.stringify(viewMap));
          const singleRaw = localStorage.getItem(PENDING_ACTION_KEY);
          if (singleRaw) {
            const singleParsed = JSON.parse(singleRaw);
            if (singleParsed?.action?.targetView === expectedView) {
              localStorage.removeItem(PENDING_ACTION_KEY);
            }
          }
          return entry.action;
        }
      }
    }

    const raw = localStorage.getItem(PENDING_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { action: MiraAppAction; ts: number };
    if (!parsed?.action || Date.now() - parsed.ts > 30000) {
      localStorage.removeItem(PENDING_ACTION_KEY);
      return null;
    }
    if (expectedView && parsed.action.targetView !== expectedView) {
      return null;
    }
    localStorage.removeItem(PENDING_ACTION_KEY);
    return parsed.action;
  } catch {
    return null;
  }
}

// Normalize common audio ID aliases while rejecting genuinely unknown IDs
function resolveAudioItem(
  kind: string,
  rawId: string
):
  | { resolvedKind: 'music'; item: (typeof SANCTUARY_MUSIC_TRACKS)[number] }
  | { resolvedKind: 'sound'; item: (typeof SOUND_CHANNELS)[number] }
  | { resolvedKind: 'preset'; item: (typeof SOUNDSCAPE_PRESETS)[number] }
  | null {
  const id = (rawId || '').toLowerCase().trim();

  const musicAliases: Record<string, string> = {
    deep_delta_symphony: 'aurora_sleep',
    borealis: 'aurora_sleep',
    sleep_music: 'aurora_sleep',
    raaga_yaman: 'vedic_raaga',
    raaga: 'vedic_raaga',
    clair_de_lune: 'nocturne_rain',
    piano: 'nocturne_rain',
    '528hz': 'solfeggio_528',
    '528': 'solfeggio_528',
    lofi: 'kyoto_lofi',
    'lo-fi': 'kyoto_lofi',
    harp: 'forest_harp',
    sakina: 'islamic_peace',
  };

  const soundAliases: Record<string, string> = {
    rain: 'rain_heavy',
    heavy_rain: 'rain_heavy',
    monsoon_rain: 'rain_heavy',
    thunder: 'thunder_distant',
    ocean: 'ocean_waves',
    waves: 'ocean_waves',
    stream: 'mountain_stream',
    creek: 'mountain_stream',
    forest: 'forest_wind',
    wind: 'forest_wind',
    crickets: 'night_crickets',
    fire: 'campfire',
    fireplace: 'campfire',
    cafe: 'cozy_cafe',
    coffeehouse: 'cozy_cafe',
    bowl: 'tibetan_bowl',
    singing_bowl: 'tibetan_bowl',
    brown: 'brown_noise',
    white_noise: 'brown_noise',
    alpha: 'alpha_binaural',
    delta: 'delta_sleep',
  };

  const presetAliases: Record<string, string> = {
    storm: 'midnight_storm',
    thunder_cabin: 'midnight_storm',
    coast: 'coastal_slumber',
    temple: 'kyoto_temple',
    study: 'rainy_study',
    cocoon: 'deep_cocoon',
  };

  if (kind === 'music') {
    const targetId = musicAliases[id] || id;
    const track = SANCTUARY_MUSIC_TRACKS.find((t) => t.id === targetId);
    if (track) return { resolvedKind: 'music', item: track };
  } else if (kind === 'sound') {
    const targetId = soundAliases[id] || id;
    const ch = SOUND_CHANNELS.find((c) => c.id === targetId);
    if (ch) return { resolvedKind: 'sound', item: ch };
  } else if (kind === 'preset') {
    const targetId = presetAliases[id] || id;
    const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === targetId);
    if (preset) return { resolvedKind: 'preset', item: preset };
  }

  // Fallback search across all 3 collections in case the model passed kind='music' for a sound channel or vice versa
  const fallbackTrack = SANCTUARY_MUSIC_TRACKS.find((t) => t.id === (musicAliases[id] || id));
  if (fallbackTrack) return { resolvedKind: 'music', item: fallbackTrack };

  const fallbackChannel = SOUND_CHANNELS.find((c) => c.id === (soundAliases[id] || id));
  if (fallbackChannel) return { resolvedKind: 'sound', item: fallbackChannel };

  const fallbackPreset = SOUNDSCAPE_PRESETS.find((p) => p.id === (presetAliases[id] || id));
  if (fallbackPreset) return { resolvedKind: 'preset', item: fallbackPreset };

  return null;
}

/**
 * Validates server-side Gemini function calls and converts them into executable MiraAppActions,
 * journal drafts, mood logs, or friendly validation errors.
 */
export function validateAndBuildClientActions(toolCalls: MiraToolCallInput[]): ValidatedToolExecutionResult {
  const actions: MiraAppAction[] = [];
  const errors: string[] = [];
  const summaryParts: string[] = [];
  let journalDraft: JournalDraft | undefined;
  let moodLog: { mood: number; emotion: string } | undefined;

  for (const call of toolCalls) {
    const name = call.name;
    const args = call.args || {};

    if (name === 'navigate') {
      const view = String(args.view || '').toLowerCase().trim() as AppView;
      if (!ALL_APP_VIEWS.includes(view)) {
        errors.push(
          `I couldn't find a screen called "${args.view}". Available screens include Gratitude Garden, Daily Journal, Sounds & Sleep, Breathing, Care & Helplines, and Future Letters.`
        );
        continue;
      }
      const meta = VIEW_LABELS[view] || { label: view, emoji: '✨' };
      actions.push({
        id: `tool_nav_${view}_${Date.now()}`,
        type: 'navigate',
        label: `Opened ${meta.label}`,
        emoji: meta.emoji,
        targetView: view,
      });
      summaryParts.push(`opened ${meta.label}`);
    } else if (name === 'play_audio') {
      const kind = String(args.kind || '').toLowerCase().trim();
      const rawId = String(args.id || '').trim();
      if (!['music', 'sound', 'preset'].includes(kind)) {
        errors.push(`Unknown audio category "${args.kind}". Please choose a music track, nature sound, or preset.`);
        continue;
      }
      const resolved = resolveAudioItem(kind, rawId);
      if (!resolved) {
        errors.push(
          `I couldn't find an audio track or sound with ID "${rawId}". Try asking for Monsoon Rain, Clair de Lune, Borealis Sleep Symphony, Vedic Raaga, or 528Hz Healing.`
        );
        continue;
      }
      if (resolved.resolvedKind === 'music') {
        const track = resolved.item;
        actions.push({
          id: `tool_music_${track.id}`,
          type: 'play_music',
          label: `Playing ${track.title.trim()}`,
          subtitle: `${track.frequencyBadge} • ${track.keySignature}`,
          emoji: track.emoji,
          targetView: 'sounds',
          payload: { trackId: track.id, autoStart: true },
        });
        summaryParts.push(`started playing "${track.title.trim()}"`);
      } else if (resolved.resolvedKind === 'sound') {
        const ch = resolved.item;
        actions.push({
          id: `tool_sound_${ch.id}`,
          type: 'play_sound',
          label: `Playing ${ch.name}`,
          subtitle: ch.subtitle,
          emoji: ch.emoji,
          targetView: 'sounds',
          payload: { channelId: ch.id, autoStart: true },
        });
        summaryParts.push(`started playing ${ch.name}`);
      } else {
        const preset = resolved.item;
        actions.push({
          id: `tool_preset_${preset.id}`,
          type: 'play_preset',
          label: `Playing ${preset.name}`,
          subtitle: preset.tagline,
          emoji: preset.emoji,
          targetView: 'sounds',
          payload: { presetId: preset.id, autoStart: true },
        });
        summaryParts.push(`blended the "${preset.name}" soundscape`);
      }
    } else if (name === 'start_breathing') {
      const idx = Number(args.patternIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
        errors.push(
          `I couldn't find breathing pattern #${args.patternIndex}. Valid patterns are 4-7-8 Breathing (0), Box Breathing (1), Physiological Sigh (2), and Coherent Breathing (3).`
        );
        continue;
      }
      const meta = BREATHING_PATTERNS[idx];
      actions.push({
        id: `tool_breathe_${idx}`,
        type: 'start_breathing',
        label: `Started ${meta.label}`,
        subtitle: meta.subtitle,
        emoji: meta.emoji,
        targetView: 'breathing',
        payload: { breathingPatternIdx: idx, autoStart: true },
      });
      summaryParts.push(`started ${meta.label}`);
    } else if (name === 'open_sleep_story') {
      const rawTheme = String(args.themeId || '').toLowerCase().trim();
      const theme = VALID_STORY_THEMES[rawTheme];
      if (!theme) {
        errors.push(
          `I couldn't find a sleep story called "${args.themeId}". Available stories are Enchanted Forest, Moonlit Ocean, Mountain Cabin, Secret Garden, Night Train, and Cloud Journey.`
        );
        continue;
      }
      actions.push({
        id: `tool_story_${theme.id}`,
        type: 'open_story',
        label: `Opened ${theme.name} Sleep Story`,
        subtitle: theme.subtitle,
        emoji: theme.emoji,
        targetView: 'sounds',
        payload: { storyThemeId: theme.id, autoStart: true },
      });
      summaryParts.push(`opened the "${theme.name}" sleep story`);
    } else if (name === 'find_care') {
      const filter = String(args.filter || 'all').toLowerCase().trim();
      if (!['all', 'hospital', 'clinic', 'mental_health'].includes(filter)) {
        errors.push(
          `Unknown care filter "${args.filter}". You can filter by all, hospital, clinic, or mental_health.`
        );
        continue;
      }
      const filterLabels: Record<string, string> = {
        all: 'All Care & Helplines',
        hospital: 'Nearby Hospitals',
        clinic: 'Local Clinics',
        mental_health: 'Mental Health Support',
      };
      actions.push({
        id: `tool_care_${filter}`,
        type: 'navigate',
        label: `Opened ${filterLabels[filter]}`,
        subtitle: 'Interactive Google Map + verified phone numbers & directions',
        emoji: '🏥',
        targetView: 'professionals',
        payload: { careFilter: filter as 'all' | 'hospital' | 'clinic' | 'mental_health' },
      });
      summaryParts.push(`opened Care & Helplines (${filterLabels[filter]})`);
    } else if (name === 'open_settings') {
      actions.push({
        id: `tool_settings_${Date.now()}`,
        type: 'open_settings',
        label: 'Opened Settings',
        subtitle: 'Language, Mira’s Personality & Mira’s Abilities',
        emoji: '⚙️',
        targetView: 'chat',
      });
      summaryParts.push('opened Settings');
    } else if (name === 'log_mood') {
      const moodNum = Math.round(Number(args.mood));
      const emotion = String(args.emotion || 'calm').trim();
      if (isNaN(moodNum) || moodNum < 1 || moodNum > 5) {
        errors.push('Mood rating must be a number from 1 (low) to 5 (great).');
        continue;
      }
      moodLog = { mood: moodNum, emotion };
      actions.push({
        id: `tool_mood_${Date.now()}`,
        type: 'log_mood',
        label: `Logged Mood (${moodNum}/5 • ${emotion})`,
        emoji: '💛',
        targetView: 'chat',
        payload: { mood: moodNum, emotion },
      });
      summaryParts.push(`logged your mood (${moodNum}/5 — ${emotion})`);
    } else if (name === 'draft_journal_entry') {
      const title = String(args.title || 'Daily Reflection').trim();
      const content = String(args.content || '').trim();
      if (content) {
        journalDraft = { title, content };
        summaryParts.push(`drafted a journal entry titled "${title}" for you to review`);
      }
    } else {
      errors.push(`Unknown action "${name}" requested.`);
    }
  }

  const summaryLine =
    summaryParts.length > 0
      ? `Done — I ${summaryParts.join(' and ')}.`
      : errors.length > 0
        ? errors.join(' ')
        : '';

  return {
    actions,
    journalDraft,
    moodLog,
    errors,
    summaryLine,
  };
}

export function getMusicChoiceActions(): MiraAppAction[] {
  return SANCTUARY_MUSIC_TRACKS.map((track) => ({
    id: `play_music_${track.id}`,
    type: 'play_music',
    label: track.title.trim(),
    subtitle: `${track.frequencyBadge} • ${track.keySignature}`,
    emoji: track.emoji,
    targetView: 'sounds',
    payload: {
      trackId: track.id,
      autoStart: true,
    },
  }));
}

export function getSoundscapeChoiceActions(): MiraAppAction[] {
  const presetActions: MiraAppAction[] = SOUNDSCAPE_PRESETS.map((p) => ({
    id: `play_preset_${p.id}`,
    type: 'play_preset',
    label: `${p.name} (Mix)`,
    subtitle: p.tagline,
    emoji: p.emoji,
    targetView: 'sounds',
    payload: {
      presetId: p.id,
      autoStart: true,
    },
  }));

  const channelActions: MiraAppAction[] = SOUND_CHANNELS.slice(0, 6).map((ch) => ({
    id: `play_sound_${ch.id}`,
    type: 'play_sound',
    label: ch.name,
    subtitle: ch.subtitle,
    emoji: ch.emoji,
    targetView: 'sounds',
    payload: {
      channelId: ch.id,
      autoStart: true,
    },
  }));

  return [...presetActions, ...channelActions];
}

export function getSleepStoryChoiceActions(): MiraAppAction[] {
  const stories = [
    { id: 'forest', name: 'Enchanted Forest', emoji: '🌲', subtitle: 'Glowing moss & ancient fireflies' },
    { id: 'ocean', name: 'Moonlit Ocean', emoji: '🌊', subtitle: 'Calm bioluminescent tide' },
    { id: 'mountain', name: 'Mountain Cabin', emoji: '🏔️', subtitle: 'Snowfall & crackling fireplace' },
    { id: 'garden', name: 'Secret Garden', emoji: '🌸', subtitle: 'Lavender, jasmine & stone fountain' },
    { id: 'train', name: 'Night Train', emoji: '🚂', subtitle: 'Rhythmic sleeper car through rain' },
    { id: 'clouds', name: 'Cloud Journey', emoji: '☁️', subtitle: 'Weightless twilight drift' },
  ];
  return stories.map((s) => ({
    id: `story_${s.id}`,
    type: 'open_story',
    label: `${s.name} Story`,
    subtitle: s.subtitle,
    emoji: s.emoji,
    targetView: 'sounds',
    payload: {
      storyThemeId: s.id,
      autoStart: true,
    },
  }));
}

export function getBreathingChoiceActions(): MiraAppAction[] {
  return [
    {
      id: 'breathe_478',
      type: 'start_breathing',
      label: '4-7-8 Calming Breath',
      subtitle: 'Inhale 4s • Hold 7s • Exhale 8s (Vagus Nerve Reset)',
      emoji: '🌬️',
      targetView: 'breathing',
      payload: { breathingPatternIdx: 0, autoStart: true },
    },
    {
      id: 'breathe_box',
      type: 'start_breathing',
      label: '4-4-4-4 Box Breathing',
      subtitle: 'Tactical focus & cortisol stabilization',
      emoji: '🔲',
      targetView: 'breathing',
      payload: { breathingPatternIdx: 1, autoStart: true },
    },
    {
      id: 'breathe_energize',
      type: 'start_breathing',
      label: '2-1-6 Physiological Sigh',
      subtitle: 'Rapid stress relief & lung reinflation',
      emoji: '⚡',
      targetView: 'breathing',
      payload: { breathingPatternIdx: 2, autoStart: true },
    },
    {
      id: 'open_grounding',
      type: 'navigate',
      label: '5-4-3-2-1 Sensory Grounding',
      subtitle: 'Anchor your 5 senses in the present room',
      emoji: '🌿',
      targetView: 'grounding',
      payload: { autoStart: true },
    },
  ];
}

export function getFullAppControlActions(): MiraAppAction[] {
  return [
    {
      id: 'nav_music_clair',
      type: 'play_music',
      label: 'Play Clair de Lune (432Hz Piano)',
      subtitle: 'Open Sounds & Sleep Studio + auto-play piano nocturne',
      emoji: '🎹',
      targetView: 'sounds',
      payload: { trackId: 'nocturne_rain', autoStart: true },
    },
    {
      id: 'nav_music_528',
      type: 'play_music',
      label: 'Play 528Hz Vagus Nerve Healing',
      subtitle: 'Open Sounds & Sleep Studio + auto-play 528Hz harmonic choir',
      emoji: '✨',
      targetView: 'sounds',
      payload: { trackId: 'solfeggio_528', autoStart: true },
    },
    {
      id: 'nav_preset_thunder',
      type: 'play_preset',
      label: 'Play Midnight Thunder Cabin Mix',
      subtitle: 'Auto-mix monsoon rain + distant thunder + crackling hearth',
      emoji: '⛈️',
      targetView: 'sounds',
      payload: { presetId: 'midnight_storm', autoStart: true },
    },
    {
      id: 'nav_breathe_478',
      type: 'start_breathing',
      label: 'Start 4-7-8 Breathing Guide',
      subtitle: 'Open interactive SVG lotus breathing timer',
      emoji: '🌬️',
      targetView: 'breathing',
      payload: { breathingPatternIdx: 0, autoStart: true },
    },
    {
      id: 'nav_care_map',
      type: 'navigate',
      label: 'Nearby Hospitals, Clinics & Helplines',
      subtitle: 'Open live Google Maps care directory & phone numbers',
      emoji: '🏥',
      targetView: 'professionals',
    },
    {
      id: 'nav_journal',
      type: 'navigate',
      label: 'Open Mindful Journal',
      subtitle: 'Write a private entry with Mira reflections',
      emoji: '📔',
      targetView: 'journal',
    },
    {
      id: 'nav_firstaid',
      type: 'navigate',
      label: 'CBT & Emotional First Aid Kit',
      subtitle: 'Thought reframer & panic relief steps',
      emoji: '🩹',
      targetView: 'firstaid',
    },
    {
      id: 'nav_dashboard',
      type: 'navigate',
      label: 'Your Journey & Mood Analytics',
      subtitle: 'View your streak, mood trends & PHQ-9 check-in',
      emoji: '📊',
      targetView: 'dashboard',
    },
  ];
}

// ─── OFFLINE FALLBACK INTENT & COMMAND DETECTOR FOR MIRA ───
export function detectMiraControlIntent(userMessage: string): MiraControlDetectionResult {
  const m = userMessage.toLowerCase().trim();

  // 0. Check if this is an informational question ("what is Future Letters?", "how do I find the area of a circle?", "solve ...")
  const isWellnessNumberPattern = /\b(?:4-7-8|4-4-4-4|5-4-3-2-1|2-1-6|2-1-4|7-day|breathing|grounding)\b/i.test(m);
  const isFactualOrMathQuestion =
    !isWellnessNumberPattern &&
    (/\b(?:how do i find the|area of a|perimeter of|volume of|solve|calculate|compute|derivative|integral|equation|formula for|what is the capital|who is|why does|explain how)\b/i.test(
      m
    ) ||
      /[0-9]\s*[+*/=^]\s*[0-9x]/i.test(m) ||
      /[x]\s*[-+*/=^]\s*[0-9x]/i.test(m));

  if (isFactualOrMathQuestion) {
    return { matched: false };
  }

  // Check if user is asking an App Help question ("what is Future Letters?", "what is the Gratitude Garden?", "how do I export my chat?")
  const guideMatch = findAppGuideMatch(m);
  if (guideMatch) {
    const openAction: MiraAppAction | undefined =
      guideMatch.actionType === 'open_settings'
        ? {
            id: 'help_open_settings',
            type: 'open_settings',
            label: `Open ${guideMatch.name}`,
            subtitle: guideMatch.menuLocation,
            emoji: '⚙️',
            targetView: 'chat',
          }
        : guideMatch.actionType === 'open_export'
          ? {
              id: 'help_open_export',
              type: 'open_export',
              label: `Open ${guideMatch.name}`,
              subtitle: guideMatch.menuLocation,
              emoji: '📥',
              targetView: 'chat',
            }
          : guideMatch.view
            ? {
                id: `help_open_${guideMatch.view}`,
                type: 'navigate',
                label: `Open ${guideMatch.name}`,
                subtitle: guideMatch.menuLocation,
                emoji: VIEW_LABELS[guideMatch.view]?.emoji || '✨',
                targetView: guideMatch.view,
              }
            : undefined;

    return {
      matched: true,
      replyText: `**${guideMatch.name}** (${guideMatch.menuLocation})\n\n${guideMatch.whatItDoes}\n\n**How to use it:** ${guideMatch.howToUse}`,
      choices: openAction ? [openAction] : undefined,
    };
  }

  // Safety rule: Mira never deletes data, clears chat, resets the app, signs out, sends or exports directly.
  // She opens the right screen and lets the user tap the button.
  if (/\b(?:export my chat|export chat|export data|download my data|download chat)\b/i.test(m)) {
    const action: MiraAppAction = {
      id: 'open_export_modal',
      type: 'open_export',
      label: 'Open Export My Journey',
      subtitle: 'Bottom of Left Sidebar → Export',
      emoji: '📥',
      targetView: 'chat',
    };
    return {
      matched: true,
      replyText:
        "I don't export or send your data automatically for your privacy, but I've opened the Export dialog for you — just tap the Export button inside to download your report.",
      autoExecute: action,
    };
  }

  if (/\b(?:delete my data|reset the app|reset all data|clear my data)\b/i.test(m)) {
    const action: MiraAppAction = {
      id: 'open_settings_modal',
      type: 'open_settings',
      label: 'Open Settings',
      subtitle: 'Settings → Reset All Data',
      emoji: '⚙️',
      targetView: 'chat',
    };
    return {
      matched: true,
      replyText:
        "For your safety, I never delete or reset your data myself. I've opened Settings for you — if you'd like to reset your data, you can tap the Reset All Data button at the bottom.",
      autoExecute: action,
    };
  }

  // Multi-step compound check (e.g. "start box breathing and play rain")
  const wantsBreathing =
    /\b(?:4-7-8|box breathing|4-4-4-4|physiological sigh|2-1-6|coherent breathing|breathing exercise|start breathing|open breathing)\b/i.test(
      m
    );
  const wantsPlayAudio =
    /\b(?:play|put on|turn on|listen to)\b[\w\s,]{0,25}\b(?:rain|thunder|ocean|waves|stream|forest|crickets|campfire|fire|cafe|bowl|brown noise|clair de lune|piano|528|lofi|lo-fi|borealis|sleep music|harp|sakina|raaga)\b/i.test(
      m
    );

  if (wantsBreathing && wantsPlayAudio) {
    const patternIdx = /\b(?:box breathing|4-4-4-4)\b/i.test(m)
      ? 1
      : /\b(?:physiological sigh|2-1-6|2-1-4)\b/i.test(m)
        ? 2
        : /\b(?:coherent)\b/i.test(m)
          ? 3
          : 0;
    const audioId = /\bthunder\b/i.test(m)
      ? 'thunder_distant'
      : /\bocean|waves\b/i.test(m)
        ? 'ocean_waves'
        : /\bforest\b/i.test(m)
          ? 'forest_wind'
          : /\bbowl\b/i.test(m)
            ? 'tibetan_bowl'
            : 'rain_heavy';

    const validated = validateAndBuildClientActions([
      { name: 'start_breathing', args: { patternIndex: patternIdx } },
      { name: 'play_audio', args: { kind: 'sound', id: audioId } },
    ]);

    return {
      matched: true,
      replyText: validated.summaryLine,
      autoExecute: validated.actions[0],
      autoExecuteList: validated.actions,
    };
  }

  // 1. Check for specific named Music Tracks first
  const isPlayVerb = /\b(?:play|put on|start|listen to|turn on|stream|launch|open)\b/i.test(m);

  if (
    isPlayVerb ||
    /\b(?:music|song|track|sound|rain|thunder|ocean|waves|campfire|piano|lofi|lo-fi|528|432|harp|raaga|sakina|binaural|brown noise)\b/i.test(
      m
    )
  ) {
    const specificMusicChecks: { keywords: RegExp; trackId: string }[] = [
      { keywords: /\b(?:clair de lune|emerald minor|piano|nocturne)\b/i, trackId: 'nocturne_rain' },
      {
        keywords: /\b(?:528\s*hz|528|aurelia|solfeggio|vagus nerve healing|healing music|healing pad)\b/i,
        trackId: 'solfeggio_528',
      },
      { keywords: /\b(?:kyoto|tea room|lofi|lo-fi|chillhop|study music|study beats|rhodes)\b/i, trackId: 'kyoto_lofi' },
      { keywords: /\b(?:borealis|slow-wave|sleep symphony|orchestra|sleep music)\b/i, trackId: 'aurora_sleep' },
      { keywords: /\b(?:moss|morning dew|harp|celtic harp|flute)\b/i, trackId: 'forest_harp' },
      { keywords: /\b(?:sakina|nasheed|spiritual reflection|hijaz|devotional)\b/i, trackId: 'islamic_peace' },
      { keywords: /\b(?:raaga|yaman|tanpura|sitar|bansuri|om sadhana|indian classical)\b/i, trackId: 'vedic_raaga' },
    ];

    for (const check of specificMusicChecks) {
      if (check.keywords.test(m) && (isPlayVerb || m.split(/\s+/).length <= 7)) {
        const track = SANCTUARY_MUSIC_TRACKS.find((t) => t.id === check.trackId)!;
        const action: MiraAppAction = {
          id: `auto_music_${track.id}`,
          type: 'play_music',
          label: `Playing ${track.title.trim()}`,
          subtitle: `${track.frequencyBadge} • ${track.keySignature}`,
          emoji: track.emoji,
          targetView: 'sounds',
          payload: { trackId: track.id, autoStart: true },
        };
        return {
          matched: true,
          replyText: `Done — I opened Sounds & Sleep and started playing "${track.title.trim()}" (${track.frequencyBadge}).`,
          autoExecute: action,
          choices: getMusicChoiceActions(),
        };
      }
    }

    // 2. Check for specific named 1-Click Soundscape Presets
    const specificPresetChecks: { keywords: RegExp; presetId: string }[] = [
      { keywords: /\b(?:midnight thunder|thunder cabin|storm cabin)\b/i, presetId: 'midnight_storm' },
      { keywords: /\b(?:pacific moonlit|moonlit shore|coastal slumber)\b/i, presetId: 'coastal_slumber' },
      { keywords: /\b(?:kyoto zen|zen monastery|zen temple)\b/i, presetId: 'kyoto_temple' },
      { keywords: /\b(?:rainy coffeehouse|coffeehouse focus|rainy study)\b/i, presetId: 'rainy_study' },
      { keywords: /\b(?:velvet sensory|sensory cocoon|deep cocoon)\b/i, presetId: 'deep_cocoon' },
    ];

    for (const check of specificPresetChecks) {
      if (check.keywords.test(m)) {
        const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === check.presetId)!;
        const action: MiraAppAction = {
          id: `auto_preset_${preset.id}`,
          type: 'play_preset',
          label: `Playing ${preset.name}`,
          subtitle: preset.tagline,
          emoji: preset.emoji,
          targetView: 'sounds',
          payload: { presetId: preset.id, autoStart: true },
        };
        return {
          matched: true,
          replyText: `Done — I opened Sounds & Sleep and blended the "${preset.name}" soundscape (${preset.tagline}).`,
          autoExecute: action,
          choices: getSoundscapeChoiceActions(),
        };
      }
    }

    // 3. Check for specific named Nature / Binaural Sound Channels
    const specificChannelChecks: { keywords: RegExp; channelId: string }[] = [
      { keywords: /\b(?:monsoon rain|heavy rain|rain sound|rain on leaves|\brain\b)\b/i, channelId: 'rain_heavy' },
      { keywords: /\b(?:rolling thunder|distant thunder|\bthunder\b|thunderstorm)\b/i, channelId: 'thunder_distant' },
      { keywords: /\b(?:ocean waves|pacific ocean|ocean sound|beach waves|\bocean\b|\bwaves\b)\b/i, channelId: 'ocean_waves' },
      { keywords: /\b(?:mountain creek|mountain stream|babbling brook|\bstream\b|\bcreek\b)\b/i, channelId: 'mountain_stream' },
      { keywords: /\b(?:pine forest|forest wind|wind through trees|\bforest\b)\b/i, channelId: 'forest_wind' },
      { keywords: /\b(?:crickets|night crickets|starlit meadow)\b/i, channelId: 'night_crickets' },
      { keywords: /\b(?:campfire|cedar hearth|fireplace|crackling fire|\bfire\b)\b/i, channelId: 'campfire' },
      { keywords: /\b(?:coffeehouse|coffee shop|cozy cafe|\bcafe\b)\b/i, channelId: 'cozy_cafe' },
      { keywords: /\b(?:tibetan bowl|singing bowl|432hz bowl|meditation bell)\b/i, channelId: 'tibetan_bowl' },
      { keywords: /\b(?:brown noise|deep noise|white noise)\b/i, channelId: 'brown_noise' },
      { keywords: /\b(?:alpha wave|10hz|alpha binaural|focus binaural)\b/i, channelId: 'alpha_binaural' },
      { keywords: /\b(?:delta wave|2\.5hz|delta sleep|delta binaural)\b/i, channelId: 'delta_sleep' },
    ];

    for (const check of specificChannelChecks) {
      if (
        check.keywords.test(m) &&
        (isPlayVerb || /\b(?:sound|sounds|audio|noise|ambience)\b/i.test(m) || m.split(/\s+/).length <= 5)
      ) {
        const ch = SOUND_CHANNELS.find((c) => c.id === check.channelId)!;
        const action: MiraAppAction = {
          id: `auto_sound_${ch.id}`,
          type: 'play_sound',
          label: `Playing ${ch.name}`,
          subtitle: ch.subtitle,
          emoji: ch.emoji,
          targetView: 'sounds',
          payload: { channelId: ch.id, autoStart: true },
        };
        return {
          matched: true,
          replyText: `Done — I opened Sounds & Sleep and started playing "${ch.name}" (${ch.subtitle}).`,
          autoExecute: action,
          choices: getSoundscapeChoiceActions(),
        };
      }
    }
  }

  // 4. General "Play Music" / "Show Music Options" request
  if (
    /\b(?:play|put on|listen to|start|open|choose|pick|turn on|give me|recommend)\b[\w\s,]{0,25}\b(?:music|song|songs|track|tracks|tune|tunes|melody|composition|compositions)\b/i.test(
      m
    ) ||
    /\b(?:music options|what music|relaxing music|calming music|sleep music|healing music)\b/i.test(m)
  ) {
    return {
      matched: true,
      replyText:
        "I'd love to put on some music for you! Tap any composition below and I'll open the Sounds & Sleep Sanctuary and start playing it right away:",
      choices: getMusicChoiceActions(),
    };
  }

  // 5. General "Play Sounds / Ambient Sounds / Nature Sounds / Soundscapes"
  if (
    /\b(?:play|put on|listen to|start|open|choose|pick|turn on)\b[\w\s,]{0,25}\b(?:sound|sounds|soundscape|soundscapes|ambience|ambient|nature audio)\b/i.test(
      m
    ) ||
    /\b(?:nature sounds|ambient sounds|soundscapes|open sounds|open sound mixer|relaxing sounds|sleep sounds)\b/i.test(
      m
    )
  ) {
    return {
      matched: true,
      replyText:
        "Here are our curated 1-click atmosphere mixes and nature sound channels. Tap any soundscape below and I'll open the Sounds & Sleep Sanctuary and play it immediately:",
      choices: getSoundscapeChoiceActions(),
    };
  }

  // 6. Sleep Stories ("tell me a sleep story", "open sleep stories", "bedtime story")
  if (/\b(?:sleep story|sleep stories|bedtime story|bedtime stories|read me a story|narrate a story)\b/i.test(m)) {
    const specificStoryChecks: { keywords: RegExp; id: string; name: string; emoji: string }[] = [
      { keywords: /\bforest\b/i, id: 'forest', name: 'Enchanted Forest', emoji: '🌲' },
      { keywords: /\bocean\b/i, id: 'ocean', name: 'Moonlit Ocean', emoji: '🌊' },
      { keywords: /\b(?:cabin|mountain)\b/i, id: 'mountain', name: 'Mountain Cabin', emoji: '🏔️' },
      { keywords: /\b(?:star|desert|cloud)\b/i, id: 'clouds', name: 'Cloud Journey', emoji: '☁️' },
      { keywords: /\bgarden\b/i, id: 'garden', name: 'Secret Garden', emoji: '🌸' },
      { keywords: /\btrain\b/i, id: 'train', name: 'Night Train', emoji: '🚂' },
    ];
    for (const st of specificStoryChecks) {
      if (st.keywords.test(m)) {
        const action: MiraAppAction = {
          id: `auto_story_${st.id}`,
          type: 'open_story',
          label: `Opening ${st.name} Sleep Story`,
          emoji: st.emoji,
          targetView: 'sounds',
          payload: { storyThemeId: st.id, autoStart: true },
        };
        return {
          matched: true,
          replyText: `Done — I opened the "${st.name}" sleep story for you.`,
          autoExecute: action,
          choices: getSleepStoryChoiceActions(),
        };
      }
    }
    return {
      matched: true,
      replyText:
        "Which sanctuary world would you like to drift into tonight? Tap any sleep story below and I'll open it for you:",
      choices: getSleepStoryChoiceActions(),
    };
  }

  // 7. Breathing & Grounding Exercises
  if (
    /\b(?:4-7-8|box breathing|breathing exercise|start breathing|open breathing|help me breathe|breathe with me|grounding exercise|5-4-3-2-1|sensory grounding)\b/i.test(
      m
    )
  ) {
    if (/\b(?:grounding|5-4-3-2-1|5 senses)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'auto_grounding',
        type: 'navigate',
        label: '5-4-3-2-1 Sensory Grounding',
        emoji: '🌿',
        targetView: 'grounding',
      };
      return {
        matched: true,
        replyText: 'Done — I opened the 5-4-3-2-1 Sensory Grounding exercise for you.',
        autoExecute: action,
        choices: getBreathingChoiceActions(),
      };
    }

    if (/\b(?:box breathing|4-4-4-4)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'auto_breathe_box',
        type: 'start_breathing',
        label: '4-4-4-4 Box Breathing',
        emoji: '🔲',
        targetView: 'breathing',
        payload: { breathingPatternIdx: 1, autoStart: true },
      };
      return {
        matched: true,
        replyText: 'Done — I opened the Breathing Guide and started 4-4-4-4 Box Breathing.',
        autoExecute: action,
        choices: getBreathingChoiceActions(),
      };
    }

    if (/\b(?:2-1-4|2-1-6|physiological sigh|energizing breath)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'auto_breathe_energize',
        type: 'start_breathing',
        label: '2-1-6 Physiological Sigh',
        emoji: '⚡',
        targetView: 'breathing',
        payload: { breathingPatternIdx: 2, autoStart: true },
      };
      return {
        matched: true,
        replyText: 'Done — I opened the Breathing Guide and started the Physiological Sigh exercise.',
        autoExecute: action,
        choices: getBreathingChoiceActions(),
      };
    }

    if (/\b(?:4-7-8|start breathing|open breathing)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'auto_breathe_478',
        type: 'start_breathing',
        label: '4-7-8 Calming Breath',
        emoji: '🌬️',
        targetView: 'breathing',
        payload: { breathingPatternIdx: 0, autoStart: true },
      };
      return {
        matched: true,
        replyText: 'Done — I opened the Breathing Guide and started the 4-7-8 Calming Breath timer.',
        autoExecute: action,
        choices: getBreathingChoiceActions(),
      };
    }

    return {
      matched: true,
      replyText:
        "Let's slow your nervous system down together. Pick a breathing or grounding exercise below and I'll start the interactive guide for you:",
      choices: getBreathingChoiceActions(),
    };
  }

  // 8. Universal App Navigation Commands ("open...", "go to...", "take me to...", "show me...", "navigate to...")
  // Note: Exclude questions starting with "how do I find", "what is", "where is" so ordinary questions aren't mistaken for commands
  const isQuestion = /^(?:what|how|why|when|who|which|can you explain|tell me what)\b/i.test(m);
  const isNavCommand =
    !isQuestion && /\b(?:open|go to|take me to|show me|show|launch|navigate to|switch to|bring me to|find)\b/i.test(m);

  if (isNavCommand) {
    // Settings
    if (/\b(?:settings|preferences)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_settings',
        type: 'open_settings',
        label: 'Opened Settings',
        emoji: '⚙️',
        targetView: 'chat',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Settings for you.',
        autoExecute: action,
      };
    }

    // Care, Hospitals, Clinics, Google Maps & Helplines
    if (
      /\b(?:hospital|hospitals|clinic|clinics|helpline|helplines|google map|nearby care|doctor|psychiatrist|find support|care & helplines|professionals)\b/i.test(
        m
      )
    ) {
      const filter = /\bhospital/i.test(m)
        ? 'hospital'
        : /\bclinic/i.test(m)
          ? 'clinic'
          : /\bmental/i.test(m)
            ? 'mental_health'
            : 'all';
      const action: MiraAppAction = {
        id: `nav_care_${filter}`,
        type: 'navigate',
        label: 'Care, Hospitals, Clinics & Helplines',
        subtitle: 'Interactive Google Map + verified phone numbers & directions',
        emoji: '🏥',
        targetView: 'professionals',
        payload: { careFilter: filter },
      };
      return {
        matched: true,
        replyText:
          'Done — I opened Care & Helplines with the live map of nearby hospitals, local clinics, and 24/7 helplines.',
        autoExecute: action,
      };
    }

    // Journal
    if (/\b(?:journal|diary)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_journal',
        type: 'navigate',
        label: 'Open Daily Journal',
        emoji: '📔',
        targetView: 'journal',
      };
      return {
        matched: true,
        replyText: 'Done — I opened your Daily Journal.',
        autoExecute: action,
      };
    }

    // Gratitude Garden
    if (/\b(?:gratitude garden|\bgarden\b|plant a seed)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_garden',
        type: 'navigate',
        label: 'Open Gratitude Garden',
        emoji: '🌻',
        targetView: 'garden',
      };
      return {
        matched: true,
        replyText: 'Done — I opened your Gratitude Garden.',
        autoExecute: action,
      };
    }

    // Future Letters
    if (/\b(?:future letter|future letters|letter to my future|time capsule)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_letters',
        type: 'navigate',
        label: 'Open Future Letters',
        emoji: '✉️',
        targetView: 'letters',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Future Letters so you can write a time-capsule note to your future self.',
        autoExecute: action,
      };
    }

    // My Life Story
    if (/\b(?:my life story|life story)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_story',
        type: 'navigate',
        label: 'Open My Life Story',
        emoji: '📖',
        targetView: 'story',
      };
      return {
        matched: true,
        replyText: 'Done — I opened My Life Story.',
        autoExecute: action,
      };
    }

    // Mindful Moments
    if (/\b(?:mindful moments|\bmoments\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_moments',
        type: 'navigate',
        label: 'Open Mindful Moments',
        emoji: '✨',
        targetView: 'moments',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Mindful Moments.',
        autoExecute: action,
      };
    }

    // Uplifting News
    if (/\b(?:uplifting news|\bnews\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_news',
        type: 'navigate',
        label: 'Open Uplifting News',
        emoji: '📰',
        targetView: 'news',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Uplifting News.',
        autoExecute: action,
      };
    }

    // Dashboard / My Journey / Analytics
    if (/\b(?:dashboard|your journey|my journey|mood chart|analytics|streak|stats|progress)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_dashboard',
        type: 'navigate',
        label: 'Open My Journey & Analytics',
        emoji: '📊',
        targetView: 'dashboard',
      };
      return {
        matched: true,
        replyText: 'Done — I opened your My Journey & Mood Analytics dashboard.',
        autoExecute: action,
      };
    }

    // First Aid Kit
    if (/\b(?:first aid|emotional first aid)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_firstaid',
        type: 'navigate',
        label: 'Open Emotional First Aid Kit',
        emoji: '🩹',
        targetView: 'firstaid',
      };
      return {
        matched: true,
        replyText: 'Done — I opened the Emotional First Aid Kit.',
        autoExecute: action,
      };
    }

    // Guided Programs
    if (/\b(?:7-day|7 day|program|programs)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_programs',
        type: 'navigate',
        label: 'Open Guided Programs',
        emoji: '🗓️',
        targetView: 'programs',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Guided Programs.',
        autoExecute: action,
      };
    }

    // CBT Toolkit / Wellness Toolkit
    if (/\b(?:wellness studio|wellness toolkit|cbt toolkit|toolkit|thought record|cognitive refram)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_toolkit',
        type: 'navigate',
        label: 'Open CBT Toolkit',
        emoji: '🧰',
        targetView: 'toolkit',
      };
      return {
        matched: true,
        replyText: 'Done — I opened the CBT Toolkit.',
        autoExecute: action,
      };
    }

    // Student Space
    if (/\b(?:student mode|student sanctuary|student space|\bstudent\b|pomodoro|study timer)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_student',
        type: 'navigate',
        label: 'Open Student Space',
        emoji: '🎓',
        targetView: 'student',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Student Space.',
        autoExecute: action,
      };
    }

    // Relationship Support
    if (/\b(?:relationship support|relationships|relationship tool|communication coach)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_relationships',
        type: 'navigate',
        label: 'Open Relationship Support',
        emoji: '💞',
        targetView: 'relationships',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Relationship Support.',
        autoExecute: action,
      };
    }

    // Family Care
    if (/\b(?:family mode|family support|family care|\bfamily\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_family',
        type: 'navigate',
        label: 'Open Family Care Hub',
        emoji: '🏡',
        targetView: 'family',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Family Care.',
        autoExecute: action,
      };
    }

    // Spiritual Wisdom / Faith
    if (/\b(?:faith section|spiritual comfort|spiritual wisdom|scripture|\bfaith\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_faith',
        type: 'navigate',
        label: 'Open Spiritual Wisdom',
        emoji: '🕊️',
        targetView: 'faith',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Spiritual Wisdom.',
        autoExecute: action,
      };
    }

    // Badges / Milestones
    if (/\b(?:badges|milestones|achievements|trophies)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_badges',
        type: 'navigate',
        label: 'Open Milestones & Badges',
        emoji: '🏆',
        targetView: 'badges',
      };
      return {
        matched: true,
        replyText: 'Done — I opened your Milestones & Badges.',
        autoExecute: action,
      };
    }

    // Life Coaching
    if (/\b(?:life coaching|\bcoaching\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_coaching',
        type: 'navigate',
        label: 'Open Life Coaching',
        emoji: '🧭',
        targetView: 'coaching',
      };
      return {
        matched: true,
        replyText: 'Done — I opened Life Coaching.',
        autoExecute: action,
      };
    }

    // Community Feed
    if (/\b(?:today feed|daily feed|community|peer feed|\bhome\b)\b/i.test(m)) {
      const action: MiraAppAction = {
        id: 'nav_feed',
        type: 'navigate',
        label: 'Open Community Circle',
        emoji: '☀️',
        targetView: 'feed',
      };
      return {
        matched: true,
        replyText: 'Done — I opened the Community Circle feed.',
        autoExecute: action,
      };
    }
  }

  // 9. App Control / Help Menu
  if (
    /\b(?:what can you control|control the app|navigate the app|app commands|show all features|what can you open|help me navigate)\b/i.test(
      m
    )
  ) {
    return {
      matched: true,
      replyText:
        'I can control and navigate anywhere in NeuralMinds for you! Ask me to open any screen, play music or rain soundscapes, start a breathing exercise, log your mood, or find nearby hospitals — or tap any quick command below:',
      choices: getFullAppControlActions(),
    };
  }

  return { matched: false };
}
