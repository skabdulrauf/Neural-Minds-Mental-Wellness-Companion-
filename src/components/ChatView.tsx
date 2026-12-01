import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Loader2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Brain,
  Pin,
  Trash2,
  Plus,
  X,
  Cloud,
  Sparkles,
  Copy,
  Check,
  RotateCcw,
  Square,
  Camera,
  ImagePlus,
  BookOpen,
  Edit3,
  AlertCircle,
} from 'lucide-react';
import {
  ChatMessage,
  UserProfile,
  LocationData,
  MiraFactCategory,
  MiraAbilityMode,
  MiraAppAction,
  JournalDraft,
} from '../utils/types';
import { sanitizeHTML, validateMessage } from '../utils/sanitize';
import { detectEmotion, classifyRisk, getEmotionEmoji, inferAge, inferGender } from '../utils/emotions';
import {
  detectCrisis,
  isDistressedEmotion,
  getCrisisInlineText,
  shouldShowPostCrisisCheckin,
  markPostCrisisCheckinSent,
} from '../utils/crisis';
import { streamMiraChat, isStaticHostMode } from '../services/groq';
import {
  extractAndStoreFacts,
  loadMiraMemory,
  saveMiraMemory,
  addManualMiraFact,
  removeMiraFact,
  togglePinMiraFact,
  MiraFact,
} from '../utils/engagement';
import { logCrisisEvent } from '../services/firebase';
import {
  detectMiraControlIntent,
  dispatchMiraAction,
  dispatchMiraActions,
  validateAndBuildClientActions,
  getMusicChoiceActions,
  getFullAppControlActions,
} from '../utils/appController';
import { findAppGuideMatch } from '../utils/appGuide';
import { prepareImageForChat, PreparedImagePayload } from '../utils/imagePrep';
import MiraMarkdown from './MiraMarkdown';
import CrisisModal from './CrisisModal';
import PHQ9Modal from './PHQ9Modal';

interface ChatViewProps {
  messages: ChatMessage[];
  setMessages: (msgs: ChatMessage[]) => void;
  profile: UserProfile;
  setProfile: (p: UserProfile) => void;
  location: LocationData | null;
  uid: string | null;
  lang?: string;
  miraAbility?: MiraAbilityMode;
  onOpenSettings?: () => void;
}

function JournalDraftCard({
  draft,
  onSave,
  onDiscard,
  onOpenJournal,
}: {
  draft: JournalDraft;
  onSave: (title: string, content: string) => void;
  onDiscard: () => void;
  onOpenJournal: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(draft.title);
  const [content, setContent] = useState(draft.content);

  if (draft.discarded) {
    return (
      <div className="mt-3 px-3 py-2 rounded-xl bg-sand-50 border border-sand-200 text-xs text-sand-500 italic">
        Journal draft discarded.
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-forest-200 bg-warm-50/90 p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-forest-600" />
          <span className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Journal Entry Draft
          </span>
        </div>
        {draft.saved && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest-700 bg-forest-100 px-2.5 py-0.5 rounded-full">
            <Check className="w-3 h-3" /> Saved to Journal
          </span>
        )}
      </div>

      {editing && !draft.saved ? (
        <div className="space-y-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Journal title / prompt"
            className="w-full px-3 py-2 rounded-xl bg-white border border-sand-200 text-sm font-semibold text-forest-900"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={5}
            className="w-full px-3 py-2 rounded-xl bg-white border border-sand-200 text-sm text-forest-900 leading-relaxed resize-y"
          />
        </div>
      ) : (
        <div className="space-y-1.5">
          <h4 className="font-serif text-base font-semibold text-forest-900">{title}</h4>
          <p className="text-sm text-forest-800 leading-relaxed whitespace-pre-wrap">{content}</p>
        </div>
      )}

      {draft.saved ? (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenJournal}
            className="px-3.5 py-1.5 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-xs font-semibold transition-all"
          >
            Open in Journal
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              onSave(title.trim() || 'Daily Reflection', content.trim());
            }}
            disabled={!content.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-xs font-semibold transition-all disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> Save
          </button>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-sand-100 text-forest-800 border border-sand-200 text-xs font-semibold transition-all"
          >
            <Edit3 className="w-3.5 h-3.5" /> {editing ? 'Done Editing' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-clay-50 text-clay-600 border border-sand-200 hover:border-clay-200 text-xs font-semibold transition-all"
          >
            <X className="w-3.5 h-3.5" /> Discard
          </button>
        </div>
      )}
    </div>
  );
}

export default function ChatView({
  messages,
  setMessages,
  profile,
  setProfile,
  location,
  uid,
  lang = 'en',
  miraAbility = 'companion',
  onOpenSettings,
}: ChatViewProps) {
  const isAssistantMode = miraAbility === 'assistant';
  const maxChars = isAssistantMode ? 8000 : 2000;

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamStatus, setStreamStatus] = useState('');
  const [showCrisis, setShowCrisis] = useState(false);
  const [showPHQ9, setShowPHQ9] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<PreparedImagePayload | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [moodLogged, setMoodLogged] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    return localStorage.getItem('neuralminds_mood_date') === today;
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  // Keep last failed image in RAM only (never persisted to storage) for Retry button
  const lastFailedImageRef = useRef<{ mimeType: string; data: string; name: string } | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const sendingRef = useRef(false);
  const mountedRef = useRef(true);
  const autoSendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSendRef = useRef<() => void>(() => {});

  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [ventMode, setVentMode] = useState(() => localStorage.getItem('nm_vent_mode') === 'true');
  const ventMsgCountRef = useRef(0);
  const [showMemoryVault, setShowMemoryVault] = useState(false);
  const [memoryFacts, setMemoryFacts] = useState<MiraFact[]>(() => {
    const local = loadMiraMemory();
    if (local.length === 0 && Array.isArray(profile.miraMemory) && profile.miraMemory.length > 0) {
      return saveMiraMemory(profile.miraMemory);
    }
    return local;
  });
  const [newFactText, setNewFactText] = useState('');
  const [newFactCategory, setNewFactCategory] = useState<MiraFactCategory>('goal');

  // Sync incoming profile.miraMemory from Cloud Firestore if richer than local
  useEffect(() => {
    if (Array.isArray(profile.miraMemory) && profile.miraMemory.length > memoryFacts.length) {
      const merged = saveMiraMemory([...memoryFacts, ...profile.miraMemory]);
      setMemoryFacts(merged);
    }
  }, [profile.miraMemory]);

  const syncMemoryToProfile = useCallback(
    (facts: MiraFact[]) => {
      setMemoryFacts(facts);
      setProfile({
        ...profileRef.current,
        miraMemory: facts,
      });
    },
    [setProfile]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamAbortRef.current?.abort();
      try {
        window.speechSynthesis.cancel();
      } catch {}
    };
  }, []);

  // Chrome keepalive for long TTS
  useEffect(() => {
    if (!speakingMsgId) return;
    const keepAlive = setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);
    return () => clearInterval(keepAlive);
  }, [speakingMsgId]);

  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis.cancel();
    } catch {}
    setSpeakingMsgId(null);
  }, []);

  const speakMessage = useCallback(
    (msgId: string, text: string) => {
      if (!window.speechSynthesis) return;

      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        recognitionRef.current = null;
        setIsListening(false);
      }

      if (speakingMsgId === msgId) {
        stopSpeaking();
        return;
      }

      stopSpeaking();

      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.95;
        utterance.pitch = 1.05;
        utterance.volume = 0.9;

        const voices = speechSynthesis.getVoices();
        const preferred =
          voices.find(
            (v) =>
              v.lang.startsWith('en') &&
              (v.name.toLowerCase().includes('samantha') ||
                v.name.toLowerCase().includes('karen') ||
                v.name.toLowerCase().includes('female') ||
                v.name.toLowerCase().includes('zira') ||
                v.name.toLowerCase().includes('google us english'))
          ) || voices.find((v) => v.lang.startsWith('en'));
        if (preferred) utterance.voice = preferred;

        utterance.onend = () => {
          if (mountedRef.current) setSpeakingMsgId(null);
        };
        utterance.onerror = () => {
          if (mountedRef.current) setSpeakingMsgId(null);
        };

        speechSynthesis.speak(utterance);
        setSpeakingMsgId(msgId);
      }, 50);
    },
    [speakingMsgId, stopSpeaking, isListening]
  );

  const toggleVoice = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }

    if (speakingMsgId) stopSpeaking();

    const recognition = new SpeechRecognition();
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }
      setInput(finalText + interimText);
    };

    recognition.onerror = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      autoSendTimerRef.current = setTimeout(() => {
        if (inputRef.current && inputRef.current.value.trim() && !sendingRef.current) {
          handleSendRef.current();
        }
      }, 1500);
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  }, [isListening, speakingMsgId, stopSpeaking, lang]);

  const hasSpeechAPI =
    typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const logQuickMood = (mood: number, _emoji: string) => {
    const today = new Date().toISOString().split('T')[0];
    const emotionMap: Record<number, string> = { 1: 'hopelessness', 2: 'sadness', 3: 'neutral', 4: 'calm', 5: 'joy' };
    const updated: UserProfile = {
      ...profile,
      moodHistory: [...profile.moodHistory, { date: today, mood, emotion: emotionMap[mood] || 'neutral' }],
    };
    setProfile(updated);
    setMoodLogged(true);
    localStorage.setItem('neuralminds_mood_date', today);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  // Post-crisis check-in
  useEffect(() => {
    const checkPostCrisis = () => {
      if (shouldShowPostCrisisCheckin()) {
        markPostCrisisCheckinSent();
        const checkInMsg: ChatMessage = {
          id: mkId('postcris'),
          role: 'assistant',
          content: "hey checking in — how are you feeling now? you okay?",
          timestamp: Date.now(),
        };
        setMessages([...messagesRef.current, checkInMsg]);
      }
    };
    checkPostCrisis();
    const onFocus = () => checkPostCrisis();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(checkPostCrisis, 120000);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => {
      clearTimeout(timer);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        recognitionRef.current = null;
      }
    };
  }, []);

  const resetTextarea = useCallback(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
  }, []);

  const mkId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    try {
      const prepared = await prepareImageForChat(file);
      setPendingImage(prepared);
    } catch (err: any) {
      setImageError(err?.message || 'Could not process image. Please choose a JPEG, PNG, or WebP file.');
    }
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
  };

  const handleCopyMessage = (msgId: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 1800);
  };

  // Core send routine used by handleSend, Retry, and Regenerate
  const executeMiraTurn = async (opts: {
    userText: string;
    imagePayload: { mimeType: string; data: string; name: string } | null;
    baseHistory: ChatMessage[];
    appendUserMessage: boolean;
  }) => {
    const { userText, imagePayload, baseHistory, appendUserMessage } = opts;
    const sanitized = sanitizeHTML(userText.trim());
    const emotion = detectEmotion(sanitized || 'neutral');
    const risk = classifyRisk(sanitized || '', emotion);

    let workingMessages = baseHistory;
    if (appendUserMessage) {
      const userMsg: ChatMessage = {
        id: mkId('user'),
        role: 'user',
        content: sanitized || 'Please analyze this image.',
        timestamp: Date.now(),
        emotion,
        riskLevel: risk,
        // Never save base64 image data to chat history, localStorage, or Firestore!
        imageAttachmentNote: imagePayload ? `📷 Image attached: ${imagePayload.name}` : undefined,
      };
      workingMessages = [...baseHistory, userMsg];
      setMessages(workingMessages);
    }

    // 1. SAFETY FIRST (both modes, cannot be switched off): run crisis detection BEFORE any model call or tool
    if (sanitized && detectCrisis(sanitized)) {
      if (uid) logCrisisEvent(uid, sanitized);
      const crisisMsg: ChatMessage = {
        id: mkId('crisis'),
        role: 'assistant',
        content: getCrisisInlineText(),
        timestamp: Date.now(),
      };
      setMessages([...workingMessages, crisisMsg]);
      setShowCrisis(true);
      return;
    }

    // Update profile telemetry
    const allUserMessages = workingMessages.filter((m) => m.role === 'user').map((m) => m.content);
    const newAge = inferAge(allUserMessages);
    const newGender = inferGender(allUserMessages);
    const latestProfile = profileRef.current;
    const newDistressCount = isDistressedEmotion(emotion)
      ? latestProfile.distressedCount + 1
      : latestProfile.distressedCount;
    const newMsgCount = latestProfile.messageCount + 1;
    const today = new Date().toISOString().split('T')[0];
    const moodValue =
      emotion === 'joy'
        ? 5
        : emotion === 'calm' || emotion === 'gratitude'
          ? 4
          : emotion === 'neutral'
            ? 3
            : emotion === 'sadness' || emotion === 'loneliness'
              ? 2
              : emotion === 'hopelessness'
                ? 1
                : 3;

    const updatedProfile: UserProfile = {
      ...latestProfile,
      inferredAge: newAge || latestProfile.inferredAge,
      inferredGender: newGender !== 'unknown' ? newGender : latestProfile.inferredGender,
      menstrualAware: newGender === 'female' || latestProfile.menstrualAware,
      distressedCount: newDistressCount,
      messageCount: newMsgCount,
      moodHistory: [...latestProfile.moodHistory, { date: today, mood: moodValue, emotion }],
      lastVisit: Date.now(),
      lastActiveDate: today,
    };
    setProfile(updatedProfile);

    if (newDistressCount >= 5 && latestProfile.phq9Scores.length === 0 && !showPHQ9) {
      setTimeout(() => setShowPHQ9(true), 3000);
    }

    setSending(true);
    sendingRef.current = true;
    setStreamingText('');
    setStreamStatus(imagePayload ? 'Scanning image...' : isAssistantMode ? 'Thinking...' : 'Mira is replying...');

    const abortController = new AbortController();
    streamAbortRef.current = abortController;

    let latestStreamedText = '';

    try {
      if (ventMode) ventMsgCountRef.current++;
      const ventTransition = ventMode && ventMsgCountRef.current === 10;

      // On static GitHub Pages host (no backend server), use offline regex controller first for non-image commands
      if (isStaticHostMode() && !imagePayload) {
        const offlineIntent = detectMiraControlIntent(sanitized);
        if (offlineIntent.matched && offlineIntent.replyText) {
          setSending(false);
          sendingRef.current = false;
          setStreamingText('');
          setStreamStatus('');

          const aiMsg: ChatMessage = {
            id: mkId('ai'),
            role: 'assistant',
            content: offlineIntent.replyText,
            timestamp: Date.now(),
            actions: offlineIntent.choices,
            executedAction: offlineIntent.autoExecute,
            executedActions: offlineIntent.autoExecuteList,
          };
          setMessages([...workingMessages, aiMsg]);

          if (offlineIntent.autoExecuteList && offlineIntent.autoExecuteList.length > 0) {
            setTimeout(() => dispatchMiraActions(offlineIntent.autoExecuteList!), 350);
          } else if (offlineIntent.autoExecute) {
            setTimeout(() => dispatchMiraAction(offlineIntent.autoExecute!), 350);
          }
          return;
        }
      }

      // Primary path: Server-side Gemini function calling + multimodal + SSE streaming
      const result = await streamMiraChat({
        messages: workingMessages,
        userMessage: sanitized,
        profile: updatedProfile,
        emotion,
        lang,
        ventMode: ventTransition ? false : ventMode,
        abilityMode: miraAbility,
        image: imagePayload,
        signal: abortController.signal,
        onStatus: (status) => {
          if (mountedRef.current) setStreamStatus(status);
        },
        onDelta: (_delta, accumulated) => {
          latestStreamedText = accumulated;
          if (mountedRef.current) {
            setStreamStatus('');
            setStreamingText(accumulated);
          }
        },
      });

      if (!mountedRef.current) return;

      // Clear streaming state
      setSending(false);
      sendingRef.current = false;
      setStreamingText('');
      setStreamStatus('');
      streamAbortRef.current = null;
      lastFailedImageRef.current = null;

      // If user clicked Stop mid-stream, keep whatever was streamed so far
      if (result.aborted) {
        if (latestStreamedText.trim()) {
          const partialMsg: ChatMessage = {
            id: mkId('ai'),
            role: 'assistant',
            content: `${latestStreamedText.trim()}\n\n*(Response stopped)*`,
            timestamp: Date.now(),
          };
          setMessages([...workingMessages, partialMsg]);
        }
        return;
      }

      // Check if server detected self-harm content inside an uploaded image
      if (result.crisisDetectedFromImage) {
        if (uid) logCrisisEvent(uid, '[Image contained self-harm/crisis content]');
        const crisisReply = result.reply || getCrisisInlineText();
        const crisisMsg: ChatMessage = {
          id: mkId('crisis'),
          role: 'assistant',
          content: crisisReply,
          timestamp: Date.now(),
        };
        setMessages([...workingMessages, crisisMsg]);
        setShowCrisis(true);
        return;
      }

      // Validate and process Gemini function calls returned by server
      let executedActions: MiraAppAction[] = [];
      let journalDraft: JournalDraft | undefined;
      let suggestedChoices: MiraAppAction[] | undefined;
      let finalContent = result.reply;

      if (!result.usedServer && !imagePayload && sanitized) {
        const offlineIntent = detectMiraControlIntent(sanitized);
        if (offlineIntent.matched && offlineIntent.replyText) {
          finalContent = offlineIntent.replyText;
          suggestedChoices = offlineIntent.choices;
          if (offlineIntent.autoExecuteList && offlineIntent.autoExecuteList.length > 0) {
            executedActions = offlineIntent.autoExecuteList;
          } else if (offlineIntent.autoExecute) {
            executedActions = [offlineIntent.autoExecute];
          }
        }
      }

      if (result.toolCalls && result.toolCalls.length > 0 && !imagePayload) {
        const validated = validateAndBuildClientActions(result.toolCalls);
        executedActions = validated.actions;
        journalDraft = validated.journalDraft;

        if (!finalContent) {
          finalContent = validated.summaryLine;
        } else if (validated.errors.length > 0) {
          finalContent = `${finalContent}\n\n${validated.errors.join(' ')}`;
        }
      }

      // If the user asked an App Help question ("what is Future Letters?", "what is Gratitude Garden?", "how do I export my chat?"),
      // attach a clean "Open it" button so they can jump straight to that screen!
      if (executedActions.length === 0 && !journalDraft && sanitized) {
        const guideMatch = findAppGuideMatch(sanitized);
        if (guideMatch) {
          const openBtn: MiraAppAction | null =
            guideMatch.actionType === 'open_settings'
              ? {
                  id: 'guide_open_settings',
                  type: 'open_settings',
                  label: `Open ${guideMatch.name}`,
                  subtitle: guideMatch.menuLocation,
                  emoji: '⚙️',
                  targetView: 'chat',
                }
              : guideMatch.actionType === 'open_export'
                ? {
                    id: 'guide_open_export',
                    type: 'open_export',
                    label: `Open ${guideMatch.name}`,
                    subtitle: guideMatch.menuLocation,
                    emoji: '📥',
                    targetView: 'chat',
                  }
                : guideMatch.view
                  ? {
                      id: `guide_open_${guideMatch.view}`,
                      type: 'navigate',
                      label: `Open ${guideMatch.name}`,
                      subtitle: guideMatch.menuLocation,
                      emoji: '✨',
                      targetView: guideMatch.view,
                    }
                  : null;
          if (openBtn) {
            suggestedChoices = [openBtn];
          }
        }
      }

      if (ventTransition && executedActions.length === 0) {
        finalContent +=
          '\n\nDo you want me to just keep listening, or are you ready to think about this together?';
      }

      if (!finalContent && journalDraft) {
        finalContent = `Here is a draft for your journal based on what you shared. You can edit it or tap **Save** whenever you're ready:`;
      }

      const aiMsg: ChatMessage = {
        id: mkId('ai'),
        role: 'assistant',
        content: finalContent || "I'm here with you. Could you tell me a little more?",
        timestamp: Date.now(),
        actions: suggestedChoices,
        executedAction: executedActions[0],
        executedActions: executedActions.length > 0 ? executedActions : undefined,
        journalDraft,
      };

      const finalMessages = [...workingMessages, aiMsg];
      setMessages(finalMessages);

      // Execute validated app actions (single or multi-step!)
      if (executedActions.length > 0) {
        setTimeout(() => {
          dispatchMiraActions(executedActions);
        }, 150);
      }

      // Extract deep memory facts asynchronously
      extractAndStoreFacts(finalMessages)
        .then((updatedFacts) => {
          if (mountedRef.current) {
            setMemoryFacts(updatedFacts);
            setProfile({
              ...profileRef.current,
              miraMemory: updatedFacts,
            });
          }
        })
        .catch(() => {});
    } catch (err: any) {
      if (!mountedRef.current) return;
      setSending(false);
      sendingRef.current = false;
      setStreamingText('');
      setStreamStatus('');
      streamAbortRef.current = null;

      // Keep failed image in memory only for immediate Retry
      lastFailedImageRef.current = imagePayload;

      const rawMsg = err?.message && typeof err.message === 'string' ? err.message : '';
      const errorText =
        rawMsg && !/unexpected token|not valid json|json\.parse|<!doctype|<html/i.test(rawMsg)
          ? rawMsg
          : 'Could not reach Mira right now. Please tap Retry to try again.';

      const errMsg: ChatMessage = {
        id: mkId('err'),
        role: 'assistant',
        content: errorText,
        timestamp: Date.now(),
        isError: true,
        retryPayload: {
          text: sanitized,
          // Never store raw image data inside ChatMessage
          image: imagePayload ? { mimeType: imagePayload.mimeType, data: '', name: imagePayload.name } : undefined,
        },
      };
      setMessages([...workingMessages, errMsg]);
    } finally {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleSend = async () => {
    if (autoSendTimerRef.current) {
      clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    if (sendingRef.current) return;

    const trimmed = input.trim();
    const hasImage = Boolean(pendingImage);
    const validation = validateMessage(trimmed, maxChars, hasImage);
    if (!validation.valid) {
      if (validation.error) addAssistantMessage(validation.error);
      return;
    }

    const imageToSend = pendingImage
      ? { mimeType: pendingImage.mimeType, data: pendingImage.data, name: pendingImage.name }
      : null;

    setInput('');
    setPendingImage(null);
    setImageError(null);
    resetTextarea();

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
    }

    await executeMiraTurn({
      userText: trimmed,
      imagePayload: imageToSend,
      baseHistory: messagesRef.current,
      appendUserMessage: true,
    });
  };

  handleSendRef.current = handleSend;

  const handleRetryMessage = async (errorMsg: ChatMessage) => {
    if (sendingRef.current || !errorMsg.retryPayload) return;
    // Remove the error bubble and re-run without duplicating the user message
    const withoutError = messagesRef.current.filter((m) => m.id !== errorMsg.id);
    setMessages(withoutError);
    const retryImg = errorMsg.retryPayload.image ? lastFailedImageRef.current : null;
    await executeMiraTurn({
      userText: errorMsg.retryPayload.text,
      imagePayload: retryImg,
      baseHistory: withoutError,
      appendUserMessage: false,
    });
  };

  const handleRegenerateMessage = async (assistantMsgId: string) => {
    if (sendingRef.current) return;
    const current = messagesRef.current;
    const idx = current.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;

    // Find the preceding user message
    let userIdx = idx - 1;
    while (userIdx >= 0 && current[userIdx].role !== 'user') {
      userIdx--;
    }
    if (userIdx < 0) return;

    const userMsg = current[userIdx];
    const trimmedHistory = current.slice(0, idx);
    setMessages(trimmedHistory);

    await executeMiraTurn({
      userText: userMsg.content,
      imagePayload: null,
      baseHistory: trimmedHistory,
      appendUserMessage: false,
    });
  };

  const handleSaveJournalDraft = (msgId: string, title: string, content: string) => {
    const today = new Date().toISOString().split('T')[0];
    const latest = profileRef.current;
    const entry = {
      date: today,
      content,
      prompt: title,
    };
    const updatedProfile: UserProfile = {
      ...latest,
      journalEntries: [...(latest.journalEntries || []), entry],
      lastActiveDate: today,
    };
    setProfile(updatedProfile);

    const updatedMessages = messagesRef.current.map((m) =>
      m.id === msgId && m.journalDraft
        ? { ...m, journalDraft: { ...m.journalDraft, title, content, saved: true } }
        : m
    );
    setMessages(updatedMessages);
  };

  const handleDiscardJournalDraft = (msgId: string) => {
    const updatedMessages = messagesRef.current.map((m) =>
      m.id === msgId && m.journalDraft
        ? { ...m, journalDraft: { ...m.journalDraft, discarded: true } }
        : m
    );
    setMessages(updatedMessages);
  };

  const addAssistantMessage = (content: string, actions?: MiraAppAction[], executedAction?: MiraAppAction) => {
    const msg: ChatMessage = {
      id: mkId('sys'),
      role: 'assistant',
      content,
      timestamp: Date.now(),
      actions,
      executedAction,
    };
    setMessages([...messagesRef.current, msg]);
  };

  const handleActionOptionClick = (action: MiraAppAction) => {
    dispatchMiraAction(action);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sending && (input.trim() || pendingImage)) handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = Math.min(target.scrollHeight, 140) + 'px';
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const canSend = !sending && (Boolean(input.trim()) || Boolean(pendingImage));

  return (
    <div className="flex flex-col h-full">
      <AnimatePresence>
        {showCrisis && <CrisisModal onClose={() => setShowCrisis(false)} location={location} />}
        {showPHQ9 && (
          <PHQ9Modal
            onClose={() => setShowPHQ9(false)}
            onComplete={(score: number) => {
              const latest = profileRef.current;
              const updated = { ...latest, phq9Scores: [...(latest.phq9Scores || []), score] };
              setProfile(updated);
              setShowPHQ9(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Speaking header bar */}
      <AnimatePresence>
        {speakingMsgId && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="px-4 md:px-8 py-2 bg-dusk-50 border-b border-dusk-200 flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-0.5 bg-dusk-500 rounded-full animate-bounce"
                    style={{
                      animationDelay: `${i * 120}ms`,
                      animationDuration: '0.6s',
                      height: `${8 + (i % 3) * 4}px`,
                    }}
                  />
                ))}
              </div>
              <span className="text-xs text-dusk-600 font-medium">Mira is speaking...</span>
            </div>
            <button
              onClick={stopSpeaking}
              className="text-xs text-dusk-500 hover:text-dusk-700 font-medium transition-colors"
            >
              Stop
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top toolbar: Vent Mode toggle + Memory Vault + Full Assistant badge */}
      <div
        className={`px-4 md:px-8 pt-2.5 pb-1.5 flex items-center justify-between gap-2 border-b flex-wrap ${
          ventMode ? 'bg-dusk-50 border-dusk-200' : 'bg-white/60 border-sand-100'
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              const next = !ventMode;
              setVentMode(next);
              localStorage.setItem('nm_vent_mode', String(next));
              if (next) ventMsgCountRef.current = 0;
            }}
            className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-all ${
              ventMode
                ? 'bg-dusk-600 text-white shadow-md shadow-dusk-600/30'
                : 'bg-sand-100 text-sand-600 hover:bg-sand-200'
            }`}
          >
            💭 Vent Mode
          </button>

          <button
            type="button"
            onClick={() => setShowMemoryVault(true)}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-forest-50 text-forest-700 hover:bg-forest-100 border border-forest-200/80 transition-all"
            title="Inspect or edit everything Mira remembers about you"
          >
            <Brain className="w-3.5 h-3.5 text-forest-600" />
            <span>Memory Vault ({memoryFacts.length}/100)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addAssistantMessage(
                "I'd love to put on some music for you! Tap any composition below and I'll open the Sounds & Sleep Sanctuary and start playing it right away:",
                getMusicChoiceActions()
              )
            }
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-warm-100 text-forest-800 hover:bg-warm-200 border border-sand-200 transition-all"
            title="Ask Mira to play therapeutic music or ambient soundscapes"
          >
            <span>🎵 Play Music</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addAssistantMessage(
                'I can control and navigate anywhere in NeuralMinds for you! Tap any command below or just ask me in chat:',
                getFullAppControlActions()
              )
            }
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-sand-100 text-forest-800 hover:bg-sand-200 border border-sand-200 transition-all"
            title="Open Mira's full App Controller menu"
          >
            <span>🎛️ App Control</span>
          </button>

          {/* Small badge in chat header when Full Assistant is on */}
          {isAssistantMode && (
            <button
              type="button"
              onClick={onOpenSettings}
              data-testid="full-assistant-badge"
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-forest-600 text-white shadow-xs hover:bg-forest-700 transition-colors"
              title="Full Assistant mode is active — click to manage in Settings"
            >
              <Sparkles className="w-3 h-3" />
              <span>Full Assistant</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {ventMode ? (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[11px] text-dusk-500 italic">
              Mira is just listening — no advice 🤫
            </motion.p>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-sand-400">
              <Cloud className="w-3 h-3 text-forest-500" />
              {uid ? 'Cloud Memory Active' : 'Deep Memory Active'}
            </span>
          )}
        </div>
      </div>

      {/* Mira's Deep Memory Vault Drawer */}
      <AnimatePresence>
        {showMemoryVault && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-forest-950/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowMemoryVault(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-2xl border border-sand-200 max-w-lg w-full max-h-[82vh] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-sand-100 flex items-center justify-between bg-gradient-to-r from-forest-50/70 to-warm-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-forest-600 text-white flex items-center justify-center shadow-sm">
                    <Brain className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg text-forest-900 leading-tight">Mira&apos;s Deep Memory Vault</h3>
                    <p className="text-xs text-sand-500">
                      {memoryFacts.length}/100 long-term personal facts • Synced with Cloud Storage
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMemoryVault(false)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-sand-100 flex items-center justify-center border border-sand-200"
                >
                  <X className="w-4 h-4 text-sand-600" />
                </button>
              </div>

              <div className="p-4 border-b border-sand-100 bg-sand-50/50 space-y-2.5">
                <p className="text-xs font-medium text-forest-800">
                  Teach Mira something important about your life, goals, people, or triggers:
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newFactCategory}
                    onChange={(e) => setNewFactCategory(e.target.value as MiraFactCategory)}
                    className="px-3 py-2 rounded-xl border border-sand-200 bg-white text-xs text-forest-800 font-medium"
                  >
                    <option value="goal">🎯 Goal</option>
                    <option value="problem">🌧️ Stressor / Problem</option>
                    <option value="person">👥 Important Person</option>
                    <option value="trigger">⚡ Trigger</option>
                    <option value="win">🏆 Recent Win</option>
                    <option value="event">📅 Upcoming Event</option>
                    <option value="preference">🌿 Preference / Identity</option>
                  </select>
                  <div className="flex-1 flex gap-2">
                    <input
                      type="text"
                      value={newFactText}
                      onChange={(e) => setNewFactText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newFactText.trim()) {
                          const updated = addManualMiraFact(newFactCategory, newFactText, true);
                          syncMemoryToProfile(updated);
                          setNewFactText('');
                        }
                      }}
                      placeholder="e.g., Preparing for software engineering interviews in May"
                      className="flex-1 px-3 py-2 rounded-xl border border-sand-200 bg-white text-xs text-forest-900 placeholder:text-sand-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFactText.trim()) return;
                        const updated = addManualMiraFact(newFactCategory, newFactText, true);
                        syncMemoryToProfile(updated);
                        setNewFactText('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-xs font-medium flex items-center gap-1 flex-shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {memoryFacts.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <Brain className="w-8 h-8 text-sand-300 mx-auto mb-2" />
                    <p className="text-sm text-forest-800 font-medium">Your Memory Vault is ready</p>
                    <p className="text-xs text-sand-500 mt-1 max-w-xs mx-auto">
                      As you chat with Mira, she automatically remembers key details about your goals, stressors, people, and wins — or you can pin facts above.
                    </p>
                  </div>
                ) : (
                  memoryFacts.map((fact, idx) => {
                    const key = fact.id || `${fact.text}_${idx}`;
                    const badgeLabels: Record<string, string> = {
                      problem: '🌧️ Stressor',
                      person: '👥 Person',
                      goal: '🎯 Goal',
                      event: '📅 Event',
                      mood: '💭 Mood',
                      trigger: '⚡ Trigger',
                      win: '🏆 Win',
                      preference: '🌿 Preference',
                      detail: '📌 Note',
                    };
                    return (
                      <div
                        key={key}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                          fact.pinned
                            ? 'bg-forest-50/70 border-forest-200'
                            : 'bg-white border-sand-200 hover:border-sand-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-sand-100 text-forest-800">
                              {badgeLabels[fact.type] || '📌 Fact'}
                            </span>
                            <span className="text-[10px] text-sand-400">{fact.date}</span>
                            {fact.pinned && <span className="text-[10px] text-forest-600 font-medium">★ Pinned</span>}
                          </div>
                          <p className="text-xs text-forest-900 font-medium break-words">{fact.text}</p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = togglePinMiraFact(fact.id || fact.text);
                              syncMemoryToProfile(updated);
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${
                              fact.pinned ? 'text-forest-600 bg-forest-100' : 'text-sand-400 hover:bg-sand-100'
                            }`}
                            title={fact.pinned ? 'Unpin memory' : 'Pin memory'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = removeMiraFact(fact.id || fact.text);
                              syncMemoryToProfile(updated);
                            }}
                            className="p-1.5 rounded-lg text-sand-400 hover:text-clay-600 hover:bg-clay-50 transition-colors"
                            title="Remove memory"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-5 py-3 border-t border-sand-100 bg-sand-50/70 flex items-center justify-between text-[11px] text-sand-500">
                <span>Mira uses these facts to personalize every conversation</span>
                {memoryFacts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      saveMiraMemory([]);
                      syncMemoryToProfile([]);
                    }}
                    className="text-clay-600 hover:underline font-medium"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Daily mood check-in */}
      {!moodLogged && messages.some((m) => m.role === 'user') && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 md:px-8 pt-3 pb-1"
        >
          <div className="max-w-md mx-auto bg-gradient-to-r from-warm-50 to-forest-50 rounded-xl border border-sand-200 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-sm text-forest-800">how are you today?</p>
            <div className="flex gap-1">
              {[
                { mood: 1, emoji: '😢' },
                { mood: 2, emoji: '😔' },
                { mood: 3, emoji: '😐' },
                { mood: 4, emoji: '🙂' },
                { mood: 5, emoji: '😊' },
              ].map((m) => (
                <button
                  key={m.mood}
                  onClick={() => logQuickMood(m.mood, m.emoji)}
                  className="w-9 h-9 rounded-lg hover:bg-white/70 flex items-center justify-center text-xl transition-all hover:scale-110 active:scale-95"
                >
                  {m.emoji}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-1">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-4 max-w-sm">
              <div className="w-16 h-16 bg-forest-100 rounded-2xl flex items-center justify-center mx-auto animate-breathe">
                <span className="text-2xl">🍃</span>
              </div>
              <p className="text-sand-500 font-handwritten text-xl">Take a breath. This is your space.</p>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const allExecuted =
            msg.executedActions && msg.executedActions.length > 0
              ? msg.executedActions
              : msg.executedAction
                ? [msg.executedAction]
                : [];

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-4`}
            >
              <div className={`max-w-[88%] md:max-w-[76%] ${msg.role === 'user' ? '' : 'flex gap-3'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-forest-100 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm">{msg.isError ? '⚠️' : '🌿'}</span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className={`px-4 py-3 ${
                      msg.role === 'user'
                        ? 'chat-bubble-user'
                        : msg.isError
                          ? 'chat-bubble-ai border-clay-200 bg-clay-50/40'
                          : 'chat-bubble-ai'
                    }`}
                  >
                    {/* Short image attachment note on user messages (no raw base64 saved) */}
                    {msg.imageAttachmentNote && (
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg mb-2 ${
                          msg.role === 'user' ? 'bg-white/15 text-forest-100' : 'bg-sand-100 text-forest-800'
                        }`}
                      >
                        <span>{msg.imageAttachmentNote}</span>
                      </div>
                    )}

                    {msg.role === 'user' ? (
                      <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-white">{msg.content}</p>
                    ) : msg.isError ? (
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-2 text-sm text-clay-800">
                          <AlertCircle className="w-4 h-4 text-clay-600 flex-shrink-0 mt-0.5" />
                          <p className="leading-relaxed">{msg.content}</p>
                        </div>
                        {msg.retryPayload && (
                          <button
                            type="button"
                            onClick={() => handleRetryMessage(msg)}
                            disabled={sending}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-clay-600 hover:bg-clay-700 text-white text-xs font-semibold transition-all disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Retry
                          </button>
                        )}
                      </div>
                    ) : (
                      <MiraMarkdown content={msg.content} />
                    )}

                    {/* Journal Draft Card (Save / Edit / Discard) */}
                    {msg.journalDraft && (
                      <JournalDraftCard
                        draft={msg.journalDraft}
                        onSave={(title, content) => handleSaveJournalDraft(msg.id, title, content)}
                        onDiscard={() => handleDiscardJournalDraft(msg.id)}
                        onOpenJournal={() =>
                          dispatchMiraAction({
                            id: `open_journal_${Date.now()}`,
                            type: 'navigate',
                            label: 'Opened Daily Journal',
                            emoji: '📔',
                            targetView: 'journal',
                          })
                        }
                      />
                    )}

                    {/* Auto-Executed Action Badges (supports single and multi-step actions) */}
                    {allExecuted.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-sand-200/80 space-y-2">
                        {allExecuted.map((act) => (
                          <div
                            key={act.id}
                            className="flex items-center justify-between gap-2 bg-forest-50/90 px-3 py-2 rounded-xl border border-forest-200"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-lg">{act.emoji}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-forest-900 truncate">✓ {act.label}</p>
                                {act.subtitle && (
                                  <p className="text-[10px] text-sand-600 truncate">{act.subtitle}</p>
                                )}
                              </div>
                            </div>
                            {act.type !== 'log_mood' && (
                              <button
                                type="button"
                                onClick={() => handleActionOptionClick(act)}
                                className="px-2.5 py-1 rounded-lg bg-forest-600 hover:bg-forest-700 text-white text-[11px] font-semibold flex-shrink-0 transition-all"
                              >
                                Open
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Interactive Choice / App Help "Open it" Cards */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-sand-200/80 space-y-2">
                        {msg.actions.length === 1 ? (
                          <button
                            type="button"
                            onClick={() => handleActionOptionClick(msg.actions![0])}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-xs font-semibold transition-all shadow-xs"
                          >
                            <span>{msg.actions[0].emoji}</span>
                            <span>Open it — {msg.actions[0].label.replace(/^Open\s+/i, '')}</span>
                          </button>
                        ) : (
                          <>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-forest-700">
                              Tap an option below to open &amp; start automatically:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {msg.actions.map((act) => (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => handleActionOptionClick(act)}
                                  className="text-left p-2.5 rounded-xl bg-warm-50 hover:bg-forest-50 border border-sand-200 hover:border-forest-400 transition-all flex items-start gap-2.5 group active:scale-[0.98]"
                                >
                                  <span className="text-xl flex-shrink-0 mt-0.5">{act.emoji}</span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-forest-900 group-hover:text-forest-700 truncate">
                                      {act.label}
                                    </p>
                                    {act.subtitle && (
                                      <p className="text-[10px] text-sand-600 line-clamp-1 mt-0.5">{act.subtitle}</p>
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Message metadata & action buttons (Copy, Regenerate, Read Aloud) */}
                  <div
                    className={`flex items-center gap-2 mt-1 px-1 ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span className="text-[11px] text-sand-400">{formatTime(msg.timestamp)}</span>
                    {msg.emotion && msg.emotion !== 'neutral' && msg.role === 'user' && (
                      <span className="text-[11px] text-sand-400 flex items-center gap-1">
                        {getEmotionEmoji(msg.emotion)} {msg.emotion}
                      </span>
                    )}
                    {msg.role === 'assistant' && !msg.isError && (
                      <div className="flex items-center gap-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-sand-400 hover:text-forest-600 transition-colors px-1.5 py-0.5 rounded-md hover:bg-sand-100"
                          title="Copy reply"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-forest-600" />
                              <span className="text-forest-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegenerateMessage(msg.id)}
                          disabled={sending}
                          className="inline-flex items-center gap-1 text-[11px] text-sand-400 hover:text-forest-600 transition-colors px-1.5 py-0.5 rounded-md hover:bg-sand-100 disabled:opacity-40"
                          title="Regenerate reply"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Regenerate</span>
                        </button>
                        {typeof window !== 'undefined' && window.speechSynthesis && (
                          <button
                            type="button"
                            onClick={() => speakMessage(msg.id, msg.content)}
                            className="text-sand-400 hover:text-forest-600 transition-colors p-0.5 rounded-md hover:bg-sand-100"
                            title={speakingMsgId === msg.id ? 'Stop speaking' : 'Read aloud'}
                          >
                            {speakingMsgId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Live Real-Time Streaming Bubble + Stop Button */}
        {sending && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start mb-4"
          >
            <div className="flex gap-3 max-w-[88%] md:max-w-[76%]">
              <div className="w-8 h-8 rounded-full bg-forest-100 flex items-center justify-center flex-shrink-0 mt-1">
                <span className="text-sm">🌿</span>
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="chat-bubble-ai px-4 py-3">
                  {streamingText ? (
                    <MiraMarkdown content={streamingText} />
                  ) : (
                    <div className="flex items-center gap-2.5 py-1">
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-2 h-2 bg-forest-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0ms' }}
                        />
                        <div
                          className="w-2 h-2 bg-forest-400 rounded-full animate-bounce"
                          style={{ animationDelay: '150ms' }}
                        />
                        <div
                          className="w-2 h-2 bg-forest-400 rounded-full animate-bounce"
                          style={{ animationDelay: '300ms' }}
                        />
                      </div>
                      {streamStatus && <span className="text-xs text-sand-500 font-medium">{streamStatus}</span>}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white hover:bg-clay-50 border border-sand-200 hover:border-clay-300 text-xs font-medium text-forest-800 hover:text-clay-700 transition-all shadow-xs"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop generating</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-sand-200 bg-white/90 backdrop-blur-xl px-4 md:px-8 py-4 pb-20 md:pb-4">
        <div className="max-w-3xl mx-auto">
          {/* Quick Conversation Starters */}
          {messages.length <= 2 && !sending && (
            <div className="flex flex-wrap gap-2 mb-3">
              {(isAssistantMode
                ? [
                    'Solve x² - 5x + 6 = 0',
                    'Start box breathing and play rain',
                    'Write a journal about my day',
                    'What is Future Letters?',
                    'Take me to my gratitude garden',
                  ]
                : [
                    'Play relaxing music',
                    'Start box breathing and play rain',
                    'Take me to my gratitude garden',
                    'What is Future Letters?',
                    'Show nearby hospitals & helplines on map',
                  ]
              ).map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  onClick={() => setInput(promptText)}
                  className="text-xs bg-sand-50 hover:bg-forest-50 text-forest-800 border border-sand-200 hover:border-forest-300 px-3 py-1.5 rounded-xl transition-all"
                >
                  {promptText}
                </button>
              ))}
            </div>
          )}

          {/* Hidden File & Camera Inputs for Full Assistant Image Scanning */}
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageFileSelected}
            className="hidden"
            data-testid="chat-image-upload-input"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleImageFileSelected}
            className="hidden"
            data-testid="chat-image-camera-input"
          />

          {/* Image Preview Bar (Full Assistant mode) */}
          <AnimatePresence>
            {pendingImage && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="mb-2.5 flex items-center gap-3 p-2.5 rounded-2xl bg-forest-50/80 border border-forest-200"
              >
                <img
                  src={pendingImage.previewUrl}
                  alt="Attached preview"
                  className="w-14 h-14 rounded-xl object-cover border border-sand-200 bg-white flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-forest-900 truncate">{pendingImage.name}</p>
                  <p className="text-[11px] text-sand-500">
                    {pendingImage.width}×{pendingImage.height}px • Ready to scan (not saved to history)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImage(null)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-clay-50 border border-sand-200 flex items-center justify-center text-sand-500 hover:text-clay-600 transition-colors"
                  title="Remove attached image"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {imageError && (
            <p className="text-xs text-clay-600 mb-2 ml-1">{imageError}</p>
          )}

          {/* Listening indicator */}
          <AnimatePresence>
            {isListening && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="flex items-center gap-2 mb-2 ml-1"
              >
                <span className="w-2 h-2 bg-clay-500 rounded-full animate-pulse" />
                <span className="text-xs text-clay-600 font-medium">🎤 Listening...</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-end gap-2 sm:gap-3">
            {/* Image Upload & Camera Buttons (Full Assistant Mode) */}
            {isAssistantMode && (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={sending}
                  className="w-11 h-12 rounded-2xl bg-sand-100 hover:bg-forest-50 text-sand-600 hover:text-forest-700 border border-transparent hover:border-forest-200 flex items-center justify-center transition-all disabled:opacity-50"
                  title="Scan photo with camera"
                  aria-label="Scan photo with camera"
                >
                  <Camera className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  disabled={sending}
                  className="w-11 h-12 rounded-2xl bg-sand-100 hover:bg-forest-50 text-sand-600 hover:text-forest-700 border border-transparent hover:border-forest-200 flex items-center justify-center transition-all disabled:opacity-50"
                  title="Upload image (JPEG, PNG, WebP)"
                  aria-label="Upload image"
                >
                  <ImagePlus className="w-5 h-5" />
                </button>
              </div>
            )}

            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={
                  isAssistantMode
                    ? pendingImage
                      ? 'Ask about this image, or send to describe or solve...'
                      : 'Ask Mira anything — math, writing, images, or app commands...'
                    : "Share what's on your mind..."
                }
                rows={1}
                maxLength={maxChars}
                disabled={sending}
                className="w-full px-4 py-3 bg-white border border-sand-200 rounded-2xl text-forest-900 placeholder:text-sand-400 resize-none transition-all duration-200 text-[15px] leading-relaxed focus:border-forest-400 focus:shadow-[0_0_0_3px_rgba(93,163,132,0.1)] disabled:opacity-60"
                style={{ minHeight: '48px', maxHeight: '140px' }}
              />
              {input.length > maxChars - 400 && (
                <span className="absolute bottom-2 right-3 text-[10px] text-clay-500">
                  {maxChars - input.length}
                </span>
              )}
            </div>

            {/* Mic button */}
            {hasSpeechAPI && (
              <button
                type="button"
                onClick={toggleVoice}
                disabled={sending}
                className={`w-11 sm:w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 flex-shrink-0 ${
                  isListening
                    ? 'bg-clay-500 text-white shadow-lg shadow-clay-500/30 animate-pulse'
                    : 'bg-sand-100 text-sand-500 hover:bg-sand-200 hover:text-forest-600'
                }`}
                title={isListening ? 'Stop listening' : 'Voice input'}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}

            {/* Send / Stop button */}
            {sending ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                className="w-12 h-12 rounded-2xl flex items-center justify-center bg-clay-600 hover:bg-clay-700 text-white shadow-md transition-all flex-shrink-0"
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 flex-shrink-0 ${
                  canSend
                    ? 'bg-forest-600 hover:bg-forest-700 text-white shadow-lg shadow-forest-600/20 hover:shadow-xl active:scale-95'
                    : 'bg-sand-100 text-sand-400 cursor-not-allowed'
                }`}
                aria-label="Send message"
              >
                {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              </button>
            )}
          </div>
          <p className="text-[11px] text-sand-400 mt-2 text-center">
            {isAssistantMode
              ? 'Mira Full Assistant is on — math, Q&A, journal drafting, image scanning & app control. For emergencies, tap SOS.'
              : 'Mira listens without judgment. For emergencies, tap SOS for crisis resources.'}
          </p>
        </div>
      </div>
    </div>
  );
}
