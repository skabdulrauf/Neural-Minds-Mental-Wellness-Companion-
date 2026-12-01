import type { AppView } from './types.ts';

export interface AppGuideEntry {
  id: string;
  view?: AppView;
  actionType?: 'navigate' | 'open_settings' | 'open_export';
  name: string;
  nameHi: string;
  menuLocation: string;
  whatItDoes: string;
  howToUse: string;
  keywords: string[];
}

export const ALL_APP_VIEWS: AppView[] = [
  'feed',
  'chat',
  'dashboard',
  'breathing',
  'grounding',
  'journal',
  'professionals',
  'sounds',
  'stories',
  'toolkit',
  'faith',
  'news',
  'coaching',
  'programs',
  'badges',
  'letters',
  'firstaid',
  'story',
  'relationships',
  'student',
  'garden',
  'moments',
  'family',
];

export const APP_GUIDE_ENTRIES: AppGuideEntry[] = [
  {
    id: 'feed',
    view: 'feed',
    actionType: 'navigate',
    name: 'Community Circle (Peer Feed)',
    nameHi: 'समुदाय (Community Circle)',
    menuLocation: 'Sidebar → Today → Community',
    whatItDoes: 'An anonymous, moderated peer-support feed where members share personal wins, struggles, gratitude, and advice, and can send supportive "Warmth" hugs or gentle replies.',
    howToUse: 'Open Community from the Today menu, filter posts by tag (Win, Struggle, Gratitude, Advice), tap the heart button to send Warmth, or write an anonymous post using the composer at the top.',
    keywords: ['community', 'feed', 'peer support', 'anonymous post', 'warmth', 'community circle'],
  },
  {
    id: 'chat',
    view: 'chat',
    actionType: 'navigate',
    name: 'Talk to Mira (AI Companion & Assistant)',
    nameHi: 'मीरा से बात करें (Talk to Mira)',
    menuLocation: 'Sidebar → Today → Talk to Mira',
    whatItDoes: 'Your private space to talk with Mira. Supports emotional support, Vent Mode (listen-only), Memory Vault, voice input/output, app control, and—when Full Assistant mode is enabled in Settings—math, general Q&A, journal drafting, and image scanning.',
    howToUse: 'Type or speak a message in the chat bar. Toggle "Vent Mode" in the chat header if you only want Mira to listen, open "Memory" to view or remove facts Mira remembers, or switch between Companion and Full Assistant in Settings.',
    keywords: ['mira', 'chat', 'talk to mira', 'chatbot', 'assistant', 'vent mode'],
  },
  {
    id: 'dashboard',
    view: 'dashboard',
    actionType: 'navigate',
    name: 'My Journey (Mood & Progress Dashboard)',
    nameHi: 'मेरी यात्रा (My Journey)',
    menuLocation: 'Sidebar → Today → My Journey',
    whatItDoes: 'Tracks your daily mood check-ins (1–5 scale with emotions), current wellness streak, mood trends chart, emotional weather insights, and recent journal/activity highlights.',
    howToUse: 'Go to Today → My Journey, select your current mood rating (1 to 5) and emotion tag to log a check-in, and view your weekly mood graph and streak stats.',
    keywords: ['my journey', 'dashboard', 'mood tracker', 'mood chart', 'progress', 'streak', 'log mood'],
  },
  {
    id: 'moments',
    view: 'moments',
    actionType: 'navigate',
    name: 'Mindful Moments',
    nameHi: 'माइंडफुल मोमेंट्स (Mindful Moments)',
    menuLocation: 'Sidebar → Today → Mindful Moments',
    whatItDoes: 'Bite-sized 60-second mindfulness micro-practices and sensory pauses designed to reset your nervous system during a busy day.',
    howToUse: 'Open Today → Mindful Moments, pick a 1-minute card (like a posture check, micro-breath, or sensory pause), and follow the guided prompt.',
    keywords: ['mindful moments', 'moments', 'micro mindfulness', '1 minute pause', 'quick pause'],
  },
  {
    id: 'sounds',
    view: 'sounds',
    actionType: 'navigate',
    name: 'Sounds & Sleep Sanctuary',
    nameHi: 'ध्वनि और नींद (Sounds & Sleep)',
    menuLocation: 'Sidebar → Calm & Sleep → Sounds & Sleep',
    whatItDoes: 'A procedural Web Audio sanctuary with real-time frequency visualizer, curated ambient music tracks (Singing Bowls, Borealis Sleep, Vedic Raaga, Lo-Fi, Healing Piano), multi-channel nature mixer (Rain, Ocean, Forest, Fireplace, Binaural waves), sleep timer with gradual fade-out, and an embedded Sleep Stories tab.',
    howToUse: 'Open Calm & Sleep → Sounds & Sleep. Choose a full music track under Sanctuary Music, mix individual nature sounds in the Sound Mixer, pick a One-Tap Soundscape Preset, or set a Sleep Timer (5m to 60m) in the header to automatically fade out audio.',
    keywords: ['sounds', 'sleep', 'ambient sounds', 'music', 'rain', 'white noise', 'binaural', 'sleep timer', 'sound mixer', 'sanctuary'],
  },
  {
    id: 'stories',
    view: 'stories',
    actionType: 'navigate',
    name: 'Sleep Stories',
    nameHi: 'नींद की कहानियाँ (Sleep Stories)',
    menuLocation: 'Sidebar → Calm & Sleep → Sounds & Sleep (Sleep Stories tab)',
    whatItDoes: 'Soothing, narrated bedtime stories paired with procedural background soundscapes—including Whispering Pine Forest, Midnight Ocean Voyage, Cozy Mountain Cabin, Japanese Rain Garden, The Night Train, and Stargazing on Cloud Nine.',
    howToUse: 'Ask Mira to open a sleep story or open Sounds & Sleep → Sleep Stories tab, select a story card, press Play Narration to hear voice narration with ambient audio, or read along at your own pace.',
    keywords: ['sleep stories', 'stories', 'bedtime story', 'narration', 'forest story', 'ocean story', 'night train', 'mountain cabin'],
  },
  {
    id: 'breathing',
    view: 'breathing',
    actionType: 'navigate',
    name: 'Breathing Exercises',
    nameHi: 'श्वास अभ्यास (Breathing)',
    menuLocation: 'Sidebar → Calm & Sleep → Breathing',
    whatItDoes: 'An interactive SVG-based visual breathing guide that expands and contracts in real time with four clinically backed patterns: 4-7-8 Relaxing Breath, Box Breathing (4-4-4-4), Physiological Sigh (2-1-6), and Coherent Resonance Breathing (5-5).',
    howToUse: 'Go to Calm & Sleep → Breathing, select one of the 4 breathing techniques at the top, choose an optional background sound (Rain, Tibetan Bowl, Forest, or Silent), and tap Begin Session.',
    keywords: ['breathing', 'breathe', '4-7-8', 'box breathing', 'physiological sigh', 'coherent breathing', 'breathwork'],
  },
  {
    id: 'grounding',
    view: 'grounding',
    actionType: 'navigate',
    name: '5-4-3-2-1 Sensory Grounding',
    nameHi: 'ग्राउंडिंग (5-4-3-2-1 Grounding)',
    menuLocation: 'Sidebar → Calm & Sleep → Grounding',
    whatItDoes: 'A step-by-step interactive 5-4-3-2-1 sensory grounding exercise for panic, anxiety, or dissociation—guiding you through 5 things you see, 4 you can touch, 3 you hear, 2 you smell, and 1 you taste.',
    howToUse: 'Open Calm & Sleep → Grounding, type or tap through each sensory prompt from 5 down to 1, and complete the grounding reflection at the end.',
    keywords: ['grounding', '5-4-3-2-1', '54321', 'sensory grounding', 'anxiety grounding', 'panic exercise'],
  },
  {
    id: 'firstaid',
    view: 'firstaid',
    actionType: 'navigate',
    name: 'Emotional First Aid Kit',
    nameHi: 'इमोशनल फर्स्ट एड (Emotional First Aid)',
    menuLocation: 'Sidebar → Calm & Sleep → Emotional First Aid',
    whatItDoes: 'Immediate, structured relief protocols for acute emotional states—such as Panic Attack, Overwhelming Burnout, Sudden Heartbreak/Rejection, Acute Loneliness, or Racing Thoughts.',
    howToUse: 'Go to Calm & Sleep → Emotional First Aid, select what you are feeling right now, and follow the 3-step guided stabilization protocol.',
    keywords: ['first aid', 'emotional first aid', 'first aid kit', 'panic help', 'acute overwhelm'],
  },
  {
    id: 'faith',
    view: 'faith',
    actionType: 'navigate',
    name: 'Spiritual Wisdom & Faith',
    nameHi: 'आध्यात्मिक ज्ञान (Spiritual Wisdom)',
    menuLocation: 'Sidebar → Calm & Sleep → Spiritual Wisdom',
    whatItDoes: 'Universal contemplative verses, teachings, and reflections drawn from diverse traditions (Bhagavad Gita, Buddhism, Stoicism, Sufism, Bible, Upanishads) matched to your emotional state.',
    howToUse: 'Open Calm & Sleep → Spiritual Wisdom, pick a tradition or emotional theme (Peace, Impermanence, Courage, Letting Go), and read or save the verse and practical reflection.',
    keywords: ['spiritual wisdom', 'faith', 'spirituality', 'bhagavad gita', 'stoicism', 'buddhism', 'verses'],
  },
  {
    id: 'journal',
    view: 'journal',
    actionType: 'navigate',
    name: 'Daily Journal',
    nameHi: 'दैनिक डायरी (Daily Journal)',
    menuLocation: 'Sidebar → Reflect & Grow → Daily Journal',
    whatItDoes: 'A private journaling space with thoughtful guided prompts, free-writing editor, search across past reflections, and automatic syncing with your wellness streak. In Full Assistant mode, Mira can also draft journal entries for you to review and save here.',
    howToUse: 'Open Reflect & Grow → Daily Journal, pick a guided prompt (or write freely), type your reflection, and click Save Entry. You can review or delete past entries below.',
    keywords: ['journal', 'daily journal', 'diary', 'write entry', 'reflections', 'journaling'],
  },
  {
    id: 'garden',
    view: 'garden',
    actionType: 'navigate',
    name: 'Gratitude Garden',
    nameHi: 'कृतज्ञता उद्यान (Gratitude Garden)',
    menuLocation: 'Sidebar → Reflect & Grow → Gratitude Garden',
    whatItDoes: 'A visual garden where every gratitude note you write plants a seed that grows into blooming flowers and trees (Lotus, Sunflower, Cherry Blossom, Banyan) as you nurture daily appreciation.',
    howToUse: 'Open Reflect & Grow → Gratitude Garden, write something you are grateful for today, pick a plant type, and tap Plant Seed to add it to your living garden.',
    keywords: ['gratitude garden', 'garden', 'gratitude', 'plant seed', 'thankful'],
  },
  {
    id: 'story',
    view: 'story',
    actionType: 'navigate',
    name: 'My Life Story',
    nameHi: 'मेरी जीवन कहानी (My Life Story)',
    menuLocation: 'Sidebar → Reflect & Grow → My Life Story',
    whatItDoes: 'A narrative therapy timeline where you document chapters of your life—turning points, challenges overcome, proudest moments, and core values—to see your personal growth arc.',
    howToUse: 'Open Reflect & Grow → My Life Story, add a new chapter with a title, life era/year, theme (Resilience, Growth, Turning Point), and your story text.',
    keywords: ['my life story', 'life story', 'narrative therapy', 'chapters', 'biography', 'timeline'],
  },
  {
    id: 'letters',
    view: 'letters',
    actionType: 'navigate',
    name: 'Future Letters (Time Capsule)',
    nameHi: 'भविष्य के पत्र (Future Letters)',
    menuLocation: 'Sidebar → Reflect & Grow → Future Letters',
    whatItDoes: 'Allows you to write encouraging time-capsule letters to your future self and lock them until a chosen unlock date (e.g., 1 month, 6 months, 1 year, or custom date).',
    howToUse: 'Go to Reflect & Grow → Future Letters, write a message of hope or goals to your future self, pick an unlock date, and seal the letter. Sealed letters remain locked until their unlock date arrives.',
    keywords: ['future letters', 'letters', 'time capsule', 'letter to future self', 'sealed letter'],
  },
  {
    id: 'toolkit',
    view: 'toolkit',
    actionType: 'navigate',
    name: 'CBT Toolkit (Wellness Toolkit)',
    nameHi: 'सीबीटी टूलकिट (CBT Toolkit)',
    menuLocation: 'Sidebar → Reflect & Grow → CBT Toolkit',
    whatItDoes: 'Interactive Cognitive Behavioral Therapy (CBT) worksheets—including a Thought Record / Cognitive Reframing tool to challenge negative automatic thoughts and identify cognitive distortions.',
    howToUse: 'Open Reflect & Grow → CBT Toolkit, enter the situation, your automatic negative thought, the cognitive distortion involved, and craft a balanced, evidence-based reframe.',
    keywords: ['cbt toolkit', 'toolkit', 'wellness toolkit', 'thought record', 'cognitive reframing', 'cbt'],
  },
  {
    id: 'programs',
    view: 'programs',
    actionType: 'navigate',
    name: 'Guided Programs',
    nameHi: 'निर्देशित कार्यक्रम (Guided Programs)',
    menuLocation: 'Sidebar → Reflect & Grow → Guided Programs',
    whatItDoes: 'Multi-day structured self-paced wellness courses (such as 7-Day Anxiety Reset, Better Sleep Hygiene, Building Self-Compassion, and Digital Detox) with daily lessons and exercises.',
    howToUse: 'Go to Reflect & Grow → Guided Programs, enroll in a program, and check off each day’s short lesson and reflection practice.',
    keywords: ['guided programs', 'programs', 'courses', '7 day program', 'self-paced'],
  },
  {
    id: 'coaching',
    view: 'coaching',
    actionType: 'navigate',
    name: 'Life Coaching & Goal Builder',
    nameHi: 'लाइफ कोचिंग (Life Coaching)',
    menuLocation: 'Sidebar → Reflect & Grow → Life Coaching',
    whatItDoes: 'Structured personal growth frameworks including Wheel of Life balance assessment, SMART goal setting, habit builders, and values clarification.',
    howToUse: 'Open Reflect & Grow → Life Coaching, rate your life areas or create a goal with concrete milestones and track your completion.',
    keywords: ['life coaching', 'coaching', 'goals', 'wheel of life', 'habit builder'],
  },
  {
    id: 'badges',
    view: 'badges',
    actionType: 'navigate',
    name: 'Milestones & Badges',
    nameHi: 'माइलस्टोन्स और बैज (Milestones)',
    menuLocation: 'Sidebar → Reflect & Grow → Milestones',
    whatItDoes: 'Celebrates your consistency and self-care milestones—showing unlocked and upcoming badges for journaling, breathing sessions, streaks, and community warmth.',
    howToUse: 'Open Reflect & Grow → Milestones to inspect your earned badges, current streak progress, and how to unlock the next milestone.',
    keywords: ['milestones', 'badges', 'achievements', 'awards', 'trophies'],
  },
  {
    id: 'news',
    view: 'news',
    actionType: 'navigate',
    name: 'Uplifting News',
    nameHi: 'सकारात्मक खबरें (Uplifting News)',
    menuLocation: 'Sidebar → Reflect & Grow → Uplifting News',
    whatItDoes: 'A doomscrolling antidote featuring curated positive news stories from science, environment, kindness, health breakthroughs, and community resilience.',
    howToUse: 'Open Reflect & Grow → Uplifting News and filter by category to read verified, hopeful stories.',
    keywords: ['uplifting news', 'news', 'positive news', 'good news'],
  },
  {
    id: 'professionals',
    view: 'professionals',
    actionType: 'navigate',
    name: 'Care & Helplines (Nearby Hospitals, Clinics & 24/7 Support)',
    nameHi: 'देखभाल और हेल्पलाइन (Care & Helplines)',
    menuLocation: 'Sidebar → Support & Care → Care & Helplines',
    whatItDoes: 'Provides verified 24/7 Indian mental health helplines (Tele-MANAS 14416, Kiran, Vandrevala Foundation, iCall, AASRA) with one-tap calling, plus a live interactive Google Map & Directory of nearby hospitals, local clinics, and mental health centers with phone numbers, addresses, and directions.',
    howToUse: 'Open Support & Care → Care & Helplines (or click SOS / Find Care). Filter by All, Hospitals, Local Clinics, or Mental Health, search your city or use GPS "Near Me", and tap Call or Directions.',
    keywords: ['care', 'helplines', 'professionals', 'hospitals', 'clinics', 'therapist', 'doctor', 'map', 'nearby hospitals', 'tele-manas'],
  },
  {
    id: 'relationships',
    view: 'relationships',
    actionType: 'navigate',
    name: 'Relationship Support',
    nameHi: 'रिश्तों में सहयोग (Relationships)',
    menuLocation: 'Sidebar → Support & Care → Relationships',
    whatItDoes: 'Tools for healthy communication, Non-Violent Communication ("I feel..." scripts), boundary setting, conflict de-escalation guides, and attachment style reflections.',
    howToUse: 'Open Support & Care → Relationships, choose a scenario (Setting a Boundary, Resolving Conflict, Expressing a Need), and use the interactive script builder.',
    keywords: ['relationships', 'relationship support', 'boundaries', 'conflict resolution', 'communication scripts'],
  },
  {
    id: 'family',
    view: 'family',
    actionType: 'navigate',
    name: 'Family Care Hub',
    nameHi: 'परिवार देखभाल (Family Care)',
    menuLocation: 'Sidebar → Support & Care → Family Care',
    whatItDoes: 'Resources for supporting family members, caregiver burnout prevention, intergenerational communication tips, and shared family wellness check-in ideas.',
    howToUse: 'Open Support & Care → Family Care to explore caregiver guides, conversation starters for parents/elders, and family harmony practices.',
    keywords: ['family care', 'family', 'caregiver', 'parents', 'family support'],
  },
  {
    id: 'student',
    view: 'student',
    actionType: 'navigate',
    name: 'Student Space',
    nameHi: 'छात्र स्पेस (Student Space)',
    menuLocation: 'Sidebar → Support & Care → Student Space',
    whatItDoes: 'A dedicated hub for students featuring a Pomodoro Focus Timer, exam anxiety relief protocols, study break reminders, academic stress reframing, and peer study tips.',
    howToUse: 'Open Support & Care → Student Space, start a 25-minute Pomodoro focus session, or use the Exam Calm checklist before a test.',
    keywords: ['student space', 'student', 'student mode', 'exam stress', 'pomodoro', 'study timer'],
  },
  {
    id: 'settings',
    actionType: 'open_settings',
    name: 'Settings (Language, Personality, Mira’s Abilities & Data Reset)',
    nameHi: 'सेटिंग्स (Settings)',
    menuLocation: 'Bottom of Left Sidebar → Settings (Gear icon)',
    whatItDoes: 'Lets you switch app language (English / Hindi), choose Mira’s Personality (Casual Friend vs Supportive Guide), choose Mira’s Abilities (Companion vs Full Assistant), and—if you ever choose to manually reset—contains the Reset All Data button.',
    howToUse: 'Click the Settings button at the bottom of the sidebar (or ask Mira to open Settings). Select your preferred mode; changes apply immediately.',
    keywords: ['settings', 'preferences', 'language', 'hindi', 'english', 'personality', 'abilities', 'full assistant', 'companion mode', 'reset data', 'delete data', 'clear data'],
  },
  {
    id: 'export',
    actionType: 'open_export',
    name: 'Export My Journey (Export Chat & Wellness Report)',
    nameHi: 'डेटा एक्सपोर्ट (Export Data)',
    menuLocation: 'Bottom of Left Sidebar → Export (Download icon)',
    whatItDoes: 'Allows you to download or print a clean summary of your mood history, journal entries, and chat history with Mira for personal backup or to share with your therapist.',
    howToUse: 'Click the Export button at the bottom of the left sidebar (or ask Mira to open the Export screen), then click the Export / Download button inside the dialog.',
    keywords: ['export', 'export chat', 'download chat', 'download data', 'backup', 'print report', 'share with therapist'],
  },
  {
    id: 'memory_vault',
    view: 'chat',
    actionType: 'navigate',
    name: 'Mira’s Memory Vault',
    nameHi: 'मीरा की मेमोरी वॉल्ट (Memory Vault)',
    menuLocation: 'Talk to Mira → Header → Memory button (Brain icon)',
    whatItDoes: 'Shows key personal facts Mira has remembered from your conversations (such as goals, preferences, or stressors) so you have full transparency and can delete any individual memory or clear the vault.',
    howToUse: 'In the Talk to Mira screen, click the "Memory" button in the top-right header to inspect or remove saved memories.',
    keywords: ['memory vault', 'memory', 'what do you remember', 'forget', 'saved facts'],
  },
];

export function getAppGuidePromptContext(): string {
  return APP_GUIDE_ENTRIES.map(
    (e) =>
      `- **${e.name}** (${e.view ? `view: "${e.view}"` : `action: "${e.actionType}"`} | Location: ${e.menuLocation}): ${e.whatItDoes} How to use: ${e.howToUse}`
  ).join('\n');
}

export function findAppGuideMatch(query: string): AppGuideEntry | null {
  const lower = query.toLowerCase().trim();

  // Check if user is asking a question about a feature ("what is...", "how do I...", "where is...", "tell me about...", "explain...")
  const isHelpQuestion =
    /\b(?:what is|what's|whats|what are|how do i|how can i|how to|where is|where can i find|tell me about|explain|does this app have|is there a)\b/i.test(
      lower
    );

  if (!isHelpQuestion) return null;

  // Score each entry by keyword match length
  let bestEntry: AppGuideEntry | null = null;
  let bestScore = 0;

  for (const entry of APP_GUIDE_ENTRIES) {
    for (const kw of entry.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        const score = kw.length;
        if (score > bestScore) {
          bestScore = score;
          bestEntry = entry;
        }
      }
    }
  }

  return bestEntry;
}
