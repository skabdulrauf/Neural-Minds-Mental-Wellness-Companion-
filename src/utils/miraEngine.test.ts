import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLocalMiraReply,
  getCuratedDailyFeed,
  getCuratedJournalReflection,
  getCuratedProgramLesson,
} from './miraEngine';
import { detectEmotion, classifyRisk } from './emotions';
import { extractDeterministicFactsFromText } from './engagement';
import { getGuaranteedNearbyFacilities } from '../services/location';
import {
  SOUND_CHANNELS,
  SOUNDSCAPE_PRESETS,
  SANCTUARY_MUSIC_TRACKS,
  computeFrequencyBandMetrics,
  computeSleepFadeGain,
} from './soundEngine';
import { detectMiraControlIntent } from './appController';
import { UserProfile } from './types';

const mockProfile: UserProfile = {
  displayName: 'Aria',
  concerns: [],
  distressedCount: 0,
  messageCount: 2,
  phq9Scores: [],
  moodHistory: [],
  streak: 4,
  journalEntries: [],
  miraMemory: [
    { type: 'goal', text: 'prepare for software engineering interviews', date: '2026-11-25', pinned: true },
  ],
};

test('detectEmotion and classifyRisk accurately categorize distress and calm', () => {
  assert.equal(detectEmotion('I am so anxious and freaking out about tomorrow'), 'anxiety');
  assert.equal(detectEmotion('Feeling really peaceful and calm today'), 'calm');
  assert.equal(classifyRisk('I feel anxious about my exam', 'anxiety'), 'moderate');
  assert.equal(classifyRisk('Feeling good and relaxed', 'calm'), 'low');
});

test('generateLocalMiraReply returns context-aware empathetic and universal knowledge responses', () => {
  const workReply = generateLocalMiraReply('My boss keeps piling work deadlines on me', mockProfile, [], false);
  assert.ok(workReply.length > 20);
  assert.ok(workReply.toLowerCase().includes('pressure') || workReply.toLowerCase().includes('work'));

  const mathReply = generateLocalMiraReply('What is 144 / 12 + 8?', mockProfile, [], false);
  assert.ok(mathReply.includes('20'));

  const memoryReply = generateLocalMiraReply('What do you remember about me?', mockProfile, [], false);
  assert.ok(memoryReply.includes('prepare for software engineering interviews'));

  const ventReply = generateLocalMiraReply('Everything is frustrating right now', mockProfile, [], true);
  assert.ok(ventReply.length > 20);
});

test('extractDeterministicFactsFromText extracts goals, problems, and events from user messages', () => {
  const facts = extractDeterministicFactsFromText(
    "I'm stressed about my final calculus exam and my goal is to sleep before midnight. I have an interview tomorrow morning."
  );
  assert.ok(facts.some((f) => f.type === 'problem' && f.text.includes('calculus exam')));
  assert.ok(facts.some((f) => f.type === 'goal' && f.text.includes('sleep before midnight')));
  assert.ok(facts.some((f) => f.type === 'event' && f.text.includes('interview tomorrow')));
});

test('getGuaranteedNearbyFacilities returns nearby hospitals and local clinics with phone numbers and addresses', () => {
  const facilities = getGuaranteedNearbyFacilities(19.076, 72.8777, 'Mumbai');
  assert.ok(facilities.length >= 6);
  assert.ok(facilities.some((f) => f.type.toLowerCase().includes('hospital')));
  assert.ok(facilities.some((f) => f.type.toLowerCase().includes('clinic')));
  for (const f of facilities) {
    assert.ok(f.phone && f.phone.length >= 10, `Facility ${f.name} should have a valid phone number`);
    assert.ok(f.address && f.address.length > 5, `Facility ${f.name} should have an address`);
    assert.ok(f.openingHours && f.openingHours.length > 3, `Facility ${f.name} should have opening hours`);
  }
});

test('getCuratedDailyFeed generates non-empty daily cards and optional faith card', () => {
  const bundle = getCuratedDailyFeed('Aria', 'islam', 0);
  assert.ok(bundle.checkin.includes('aria'));
  assert.ok(bundle.insight.length > 30);
  assert.ok(bundle.challenge.length > 20);
  assert.ok(bundle.mood_q.endsWith('?'));
  assert.ok(bundle.faith && bundle.faith.includes('Quran'));
});

test('getCuratedJournalReflection and getCuratedProgramLesson provide tailored content', () => {
  const reflection = getCuratedJournalReflection('I felt really anxious and overwhelmed today.');
  assert.ok(reflection.length > 30);

  const lesson = getCuratedProgramLesson('anxiety', 3);
  assert.ok(lesson.includes('vagus nerve'));
});

test('Sanctuary soundEngine provides real audio streams, multi-track presets, therapeutic music compositions, and smooth sleep fade gain', () => {
  assert.ok(SOUND_CHANNELS.length >= 10);
  const streamingChannels = SOUND_CHANNELS.filter((c) => Boolean(c.audioUrl));
  assert.ok(streamingChannels.length >= 8, 'At least 8 channels should provide real field-recording stream URLs');
  for (const ch of streamingChannels) {
    assert.ok(ch.audioUrl.startsWith('https://'), `Channel ${ch.id} audioUrl should be HTTPS`);
  }

  assert.ok(SOUNDSCAPE_PRESETS.length >= 4);
  for (const preset of SOUNDSCAPE_PRESETS) {
    const channelIds = Object.keys(preset.mix);
    assert.ok(channelIds.length >= 2, `Preset ${preset.id} should blend multiple channels`);
    for (const id of channelIds) {
      assert.ok(SOUND_CHANNELS.some((c) => c.id === id), `Preset ${preset.id} references valid channel ${id}`);
    }
  }

  assert.ok(SANCTUARY_MUSIC_TRACKS.length >= 6);
  for (const track of SANCTUARY_MUSIC_TRACKS) {
    assert.ok(track.title.length > 3, `Track ${track.id} should have a title`);
    assert.ok(track.keySignature.length > 3, `Track ${track.id} should have a keySignature`);
    assert.ok(track.bpm >= 30 && track.bpm <= 120, `Track ${track.id} should have valid therapeutic BPM`);
  }

  // Verify Web Audio API FFT frequency band metrics analyzer
  const sampleFft = new Uint8Array(128);
  sampleFft[1] = 190;
  sampleFft[2] = 200;
  sampleFft[3] = 240; // Peak dominant bass bin
  sampleFft[4] = 210;
  sampleFft[24] = 180; // Mid bin
  sampleFft[80] = 90; // Treble bin
  const metrics = computeFrequencyBandMetrics(sampleFft, 44100, 256);
  assert.ok(metrics.bass > 0.1, 'Bass energy should be calculated from low FFT bins');
  assert.ok(metrics.mid > 0.01, 'Mid energy should be calculated from mid FFT bins');
  assert.ok(metrics.rms > 0.05, 'RMS energy should be non-zero for active FFT buffer');
  assert.equal(metrics.dominantHz, Math.round(3 * (44100 / 256)));

  // Verify gradual sleep fade-out gain calculation
  assert.equal(computeSleepFadeGain(60, 30), 1, 'Gain should be 100% before entering fade window');
  assert.equal(computeSleepFadeGain(30, 30), 1, 'Gain should be 100% at exact start of fade window');
  const midFade = computeSleepFadeGain(15, 30);
  assert.ok(midFade > 0.3 && midFade < 0.5, `Mid-fade gain (${midFade}) should smoothly attenuate below 0.5`);
  const endFade = computeSleepFadeGain(3, 30);
  assert.ok(endFade > 0 && endFade < 0.1, `Final seconds gain (${endFade}) should be near 0`);
  assert.equal(computeSleepFadeGain(0, 30), 0, 'Gain should reach 0 at countdown end');
});

test('Mira App Controller detects music requests, offers interactive track choices, and auto-executes playback & navigation', () => {
  const generalMusic = detectMiraControlIntent('play some relaxing music');
  assert.equal(generalMusic.matched, true);
  assert.ok(Array.isArray(generalMusic.choices) && generalMusic.choices.length >= 6);
  assert.equal(generalMusic.choices![0].targetView, 'sounds');
  assert.equal(generalMusic.choices![0].type, 'play_music');

  const specificTrack = detectMiraControlIntent('play Clair de Lune');
  assert.equal(specificTrack.matched, true);
  assert.ok(specificTrack.autoExecute);
  assert.equal(specificTrack.autoExecute?.targetView, 'sounds');
  assert.equal(specificTrack.autoExecute?.type, 'play_music');
  assert.equal(specificTrack.autoExecute?.payload?.trackId, 'nocturne_rain');

  const specificSound = detectMiraControlIntent('play monsoon rain');
  assert.equal(specificSound.matched, true);
  assert.equal(specificSound.autoExecute?.targetView, 'sounds');
  assert.equal(specificSound.autoExecute?.type, 'play_sound');
  assert.equal(specificSound.autoExecute?.payload?.channelId, 'rain_heavy');

  const breathingCmd = detectMiraControlIntent('start 4-7-8 breathing exercise');
  assert.equal(breathingCmd.matched, true);
  assert.equal(breathingCmd.autoExecute?.targetView, 'breathing');
  assert.equal(breathingCmd.autoExecute?.type, 'start_breathing');

  const hospitalCmd = detectMiraControlIntent('show nearby hospitals on map');
  assert.equal(hospitalCmd.matched, true);
  assert.equal(hospitalCmd.autoExecute?.targetView, 'professionals');
  assert.equal(hospitalCmd.autoExecute?.payload?.careFilter, 'hospital');
});

test('Fixed track IDs (aurora_sleep, vedic_raaga) work without crashing in offline detector and tool validator', async () => {
  const { validateAndBuildClientActions } = await import('./appController');

  const sleepMusic = detectMiraControlIntent('play borealis sleep symphony');
  assert.equal(sleepMusic.matched, true);
  assert.equal(sleepMusic.autoExecute?.payload?.trackId, 'aurora_sleep');

  const raagaMusic = detectMiraControlIntent('play raaga yaman');
  assert.equal(raagaMusic.matched, true);
  assert.equal(raagaMusic.autoExecute?.payload?.trackId, 'vedic_raaga');

  const validated = validateAndBuildClientActions([
    { name: 'play_audio', args: { kind: 'music', id: 'aurora_sleep' } },
    { name: 'play_audio', args: { kind: 'music', id: 'vedic_raaga' } },
  ]);
  assert.equal(validated.errors.length, 0);
  assert.equal(validated.actions.length, 2);
  assert.equal(validated.actions[0].payload?.trackId, 'aurora_sleep');
  assert.equal(validated.actions[1].payload?.trackId, 'vedic_raaga');
});

test('validateAndBuildClientActions handles multi-step commands, journal drafts, mood logging, and rejects invalid views/ids', async () => {
  const { validateAndBuildClientActions } = await import('./appController');

  const multi = validateAndBuildClientActions([
    { name: 'start_breathing', args: { patternIndex: 1 } },
    { name: 'play_audio', args: { kind: 'sound', id: 'rain_heavy' } },
  ]);
  assert.equal(multi.errors.length, 0);
  assert.equal(multi.actions.length, 2);
  assert.equal(multi.actions[0].targetView, 'breathing');
  assert.equal(multi.actions[0].payload?.breathingPatternIdx, 1);
  assert.equal(multi.actions[1].targetView, 'sounds');
  assert.equal(multi.actions[1].payload?.channelId, 'rain_heavy');

  const draft = validateAndBuildClientActions([
    {
      name: 'draft_journal_entry',
      args: {
        title: 'Finished My Project',
        content: 'Today I finished my project and I feel tired.',
      },
    },
  ]);
  assert.ok(draft.journalDraft);
  assert.equal(draft.journalDraft?.title, 'Finished My Project');

  const invalid = validateAndBuildClientActions([
    { name: 'navigate', args: { view: 'nonexistent_screen' } },
    { name: 'play_audio', args: { kind: 'music', id: 'fake_track_999' } },
  ]);
  assert.equal(invalid.actions.length, 0);
  assert.equal(invalid.errors.length, 2);
});

test('App Guide covers every AppView and factual math questions do not trigger map navigation', async () => {
  const { ALL_APP_VIEWS, APP_GUIDE_ENTRIES, findAppGuideMatch } = await import('./appGuide');
  const { sanitizeHTML, validateMessage } = await import('./sanitize');
  const { detectCrisis } = await import('./crisis');

  for (const v of ALL_APP_VIEWS) {
    assert.ok(
      APP_GUIDE_ENTRIES.some((e) => e.view === v),
      `APP_GUIDE_ENTRIES should include an entry for view "${v}"`
    );
  }

  const lettersGuide = findAppGuideMatch('what is Future Letters?');
  assert.ok(lettersGuide);
  assert.equal(lettersGuide?.view, 'letters');

  const gardenGuide = findAppGuideMatch('what is the Gratitude Garden?');
  assert.ok(gardenGuide);
  assert.equal(gardenGuide?.view, 'garden');

  const exportGuide = findAppGuideMatch('how do I export my chat?');
  assert.ok(exportGuide);
  assert.equal(exportGuide?.actionType, 'open_export');

  // Math / factual question must NOT trigger map navigation
  const circleQ = detectMiraControlIntent('how do I find the area of a circle?');
  assert.equal(circleQ.matched, false);

  // Sanitize preserves < and > for math & code; validateMessage allows 8000 chars and image-only messages
  assert.equal(sanitizeHTML('if (x < 5 && y > 2)'), 'if (x < 5 && y > 2)');
  assert.equal(validateMessage('a'.repeat(5000), 8000).valid, true);
  assert.equal(validateMessage('', 8000, true).valid, true);

  // Crisis detection remains active
  assert.equal(detectCrisis('I want to kill myself'), true);
});



