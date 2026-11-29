import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion, useInView, useScroll } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCheck2,
  GitBranch,
  Layers,
  MessageSquare,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react';
import ResourceTree3D from './ResourceTree3D';
import StippledMeadowFooter from './StippledMeadowFooter';
import LandingNavbar from './LandingNavbar';
import {
  ArchitecturalBandDivider,
  AtmosphericGridGradient,
  LineRevealHeadline,
  ParallaxLayer,
  ScrollDepthReveal,
  ScrollIsometricLayer,
  ScrollMinimizeStage,
  ScrollProgressBar,
  SidewaysScrollTrack,
  ZoomStage3D,
} from './MotionPrimitives';
import { simulateTriage } from '../utils/triage';

const WORKBENCH_TABS = [
  {
    id: 'workflow',
    title: 'Triage Workflow',
    subtitle: 'Parse multilingual messages into category, urgency, and people count.',
    meta: 'whatsapp / web / chatbot',
    nodes: [
      { kind: 'Trigger', title: 'inbound-community-need', detail: 'English, Hindi, Hinglish, or Marathi message' },
      { kind: 'Extract', title: 'Gemini + heuristic fallback', detail: 'Type, urgency 1–10, people count (never guessed)' },
      { kind: 'Score', title: 'Priority calculation', detail: 'Severity weight + log10(people affected)' },
      { kind: 'Branch', title: 'Coordinates verified?', detail: 'Auto-offer to nearest volunteer or hold for review' },
    ],
  },
  {
    id: 'whatsapp',
    title: 'WhatsApp Dispatch',
    subtitle: 'Offer tasks sequentially to the highest-ranked free volunteer.',
    meta: 'YES / NO / DONE + photo',
    nodes: [
      { kind: 'Match', title: 'Rank available volunteers', detail: '50% skill · 35% distance (<=50 km) · 15% reliability' },
      { kind: 'Offer', title: 'Send WhatsApp task offer', detail: 'Google Maps link + 15 min acceptance window' },
      { kind: 'Reply', title: 'Handle YES / NO / timeout', detail: 'Decline or timeout passes automatically to next match' },
      { kind: 'Close', title: 'Verify DONE with photo', detail: 'Updates reliability score and resolution medians' },
    ],
  },
  {
    id: 'map',
    title: 'Live Map & Hotspots',
    subtitle: 'Track active needs, volunteer coverage, and 5 km risk cells.',
    meta: '0.05° grid · 10 s sync',
    nodes: [
      { kind: 'Pin', title: 'Verified coordinates', detail: 'Browser GPS or WhatsApp shared pin' },
      { kind: 'Fallback', title: 'Approximate location flag', detail: 'Queued safely for coordinator verification' },
      { kind: 'Cluster', title: '5 km hotspot calculation', detail: 'Open count + total volume + average urgency' },
      { kind: 'Sync', title: '10-second live refresh', detail: 'Volunteer locations restricted to coordinators' },
    ],
  },
  {
    id: 'proof',
    title: 'Proof & Pilot Metrics',
    subtitle: 'Timestamp every milestone and export anonymized pilot CSVs.',
    meta: 'medians / CSV export',
    nodes: [
      { kind: 'Upload', title: 'Magic-byte photo check', detail: 'Accepts JPEG, PNG, WebP up to 5 MB' },
      { kind: 'Verify', title: 'Notes + optional GPS tag', detail: 'Attached permanently to task closure record' },
      { kind: 'Measure', title: 'Step median calculation', detail: 'Reported -> Offered -> Accepted -> Resolved' },
      { kind: 'Export', title: 'Zero-PII CSV download', detail: 'Strips names, phones, and raw text messages' },
    ],
  },
];

const CHANNEL_OPTIONS = [
  { id: 'wa-hi-en', label: 'WhatsApp · Hinglish', channel: 'whatsapp', lang: 'Hinglish' },
  { id: 'web-en', label: 'Web Intake · English', channel: 'web', lang: 'English' },
  { id: 'wa-hi', label: 'WhatsApp · Hindi', channel: 'whatsapp', lang: 'Hindi' },
  { id: 'form-mr', label: 'Field Form · Marathi', channel: 'web', lang: 'Marathi' },
  { id: 'chat-en', label: 'Quick Chat · English', channel: 'chatbot', lang: 'English' },
];

const CATEGORY_PRESETS = {
  water: {
    label: 'Water',
    messages: {
      'wa-hi-en': 'Ward 7 mein 40 log ko peene ka paani chahiye, pipeline toot gaya hai, turant.',
      'web-en': 'Urgent: 30 families need clean drinking water near Ward 7 community tank.',
      'wa-hi': 'यहाँ 12 परिवारों को पीने का पानी चाहिए, पाइपलाइन टूट गई है।',
      'form-mr': 'वॉर्ड ७ मध्ये २५ कुटुंबांना पिण्याचे पाणी हवे आहे, पाईपलाईन फुटली आहे.',
      'chat-en': 'Emergency clean drinking water tankers needed for 60 residents in Ward 7.',
    },
  },
  food: {
    label: 'Food',
    messages: {
      'wa-hi-en': 'Ward 4 railway gate ke paas 50 log ko khana aur ration chahiye, turant.',
      'web-en': 'Urgent: 50 people stranded near Ward 4 need cooked meal packets immediately.',
      'wa-hi': 'स्टेशन के पास 50 लोगों को तुरंत खाना और राशन चाहिए।',
      'form-mr': 'रेल्वे स्थानकाजवळ ५० लोकांना तातडीने जेवण आणि अन्नधान्य हवे आहे.',
      'chat-en': 'Food distribution support requested for 45 elderly residents near Ward 4.',
    },
  },
  medical: {
    label: 'Medical',
    messages: {
      'wa-hi-en': 'Sector 4 clinic ke paas 6 log injured hain, urgent first aid aur dawai chahiye.',
      'web-en': 'Urgent: 4 people injured after wall collapse near Sector 4 clinic, need first aid.',
      'wa-hi': 'सेक्टर 4 क्लिनिक के पास 5 घायल लोगों को तुरंत दवा और प्राथमिक उपचार चाहिए।',
      'form-mr': 'सेक्टर ४ जवळ ४ जखमी लोकांना तातडीने औषधोपचार आणि प्रथमोपचार हवे आहेत.',
      'chat-en': 'Critical medical triage kits needed for 8 people at Sector 4 relief camp.',
    },
  },
  shelter: {
    label: 'Shelter',
    messages: {
      'wa-hi-en': 'Baarish ke baad 15 families ke liye temporary shelter aur blankets chahiye.',
      'web-en': 'Urgent: 15 families displaced by heavy rain need tarpaulins and shelter.',
      'wa-hi': 'बारिश से प्रभावित 15 परिवारों को तुरंत आश्रय और कंबल चाहिए।',
      'form-mr': 'वादळामुळे बेघर झालेल्या १५ कुटुंबांसाठी तात्पुरते छप्पर आणि ब्लँकेट्स हवे आहेत.',
      'chat-en': 'Temporary shelter tents and dry blankets requested for 12 families.',
    },
  },
  rescue: {
    label: 'Rescue',
    messages: {
      'wa-hi-en': 'Ward 9 low-lying lane mein paani bhar gaya hai, 12 people trapped hain, urgent rescue.',
      'web-en': 'Critical: 12 residents trapped by flash flooding near Ward 9 bridge.',
      'wa-hi': 'वार्ड 9 में बाढ़ का पानी भर गया है, 12 लोगों को तुरंत बचाव मदद चाहिए।',
      'form-mr': 'वॉर्ड ९ मधील पुरात १२ नागरिक अडकले आहेत, तातडीचे बचावकार्य हवे आहे.',
      'chat-en': 'Urgent flood rescue boat and evacuation assistance needed for 10 residents.',
    },
  },
};

const ISO_LAYERS = [
  { id: 'trigger', kind: 'Trigger', name: 'inbound_message', detail: 'WhatsApp / Web / Chatbot', diffOld: 'Manual phone tree', diffNew: 'Single webhook queue' },
  { id: 'ai', kind: 'Extract', name: 'multilingual_triage', detail: 'EN · HI · Hinglish · MR', diffOld: 'Free-text notes only', diffNew: 'Schema + <0.5ms fallback' },
  { id: 'score', kind: 'Rank', name: 'priority_formula', detail: 'Severity + log10(scale)', diffOld: 'FIFO guesswork', diffNew: 'Normalized 1–100 score' },
  { id: 'branch', kind: 'Branch', name: 'verified_coordinates', detail: 'GPS pin vs approx queue', diffOld: 'Dispatched blind', diffNew: 'Auto-hold approx pins' },
  { id: 'offer', kind: 'Dispatch', name: 'sequential_whatsapp', detail: '15 min handover timer', diffOld: 'Broadcast spam', diffNew: 'Atomic 1-to-1 offer' },
  { id: 'proof', kind: 'Verify', name: 'photo_closure_audit', detail: 'Image + GPS + reliability', diffOld: 'Unverified verbal close', diffNew: 'Timestamped photo proof' },
];

const LIFECYCLE_STEPS = [
  {
    id: 'branch',
    title: 'Intake without noise',
    desc: 'Messages from WhatsApp, web forms, and field chat normalize cleanly with deterministic fallback.',
    icon: GitBranch,
    highlight: 'diff',
  },
  {
    id: 'match',
    title: 'Match & dispatch',
    desc: 'Skill, 50 km distance, and reliability rank the top free volunteer with zero double-booking.',
    icon: Users,
    highlight: 'status',
  },
  {
    id: 'monitor',
    title: 'Monitor every offer',
    desc: 'Every transition—reported, offered, accepted, expired, resolved—is logged in real time.',
    icon: Activity,
    highlight: 'status',
  },
  {
    id: 'analyze',
    title: 'Analyze response',
    desc: 'Track exact median minutes to offer, accept, and close requests across wards.',
    icon: BarChart3,
    highlight: 'analytics',
  },
  {
    id: 'export',
    title: 'Export anonymized CSV',
    desc: 'Share verifiable two-week pilot results without exposing phone numbers or raw message text.',
    icon: Terminal,
    highlight: 'cli',
  },
];

function EcoAllocLanding({ onEnter }) {
  const [activeTab, setActiveTab] = useState('workflow');
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(1);

  // Live Configurator state inside Section 2
  const [engineMode, setEngineMode] = useState('Gemini 2.5 Flash + Heuristic');
  const [testPrompt, setTestPrompt] = useState('Urgent: 30 families need drinking water near Ward 7');
  const [requireGps, setRequireGps] = useState(true);
  const [hasGps, setHasGps] = useState(true);
  const [autoOffer, setAutoOffer] = useState(true);
  const [liveResult, setLiveResult] = useState(() =>
    simulateTriage('Urgent: 30 families need drinking water near Ward 7', {
      requireGps: true,
      hasGps: true,
      autoOffer: true,
    })
  );

  // Section 3: Channel + Category interactive composer
  const [channelId, setChannelId] = useState('wa-hi-en');
  const [categoryKey, setCategoryKey] = useState('water');
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Section 4: 3D Isometric Stack mode
  const [isoMode, setIsoMode] = useState('improve');
  const [activeIsoLayer, setActiveIsoLayer] = useState('branch');

  // Section 5: Git-style Lifecycle step
  const [lifecycleId, setLifecycleId] = useState('match');

  // Section 6: Reliability Card Arc Carousel active focus
  const [activeArcIdx, setActiveArcIdx] = useState(1);

  // Section 2: Scroll-triggered demo visibility
  const workbenchRef = useRef(null);
  const workbenchInView = useInView(workbenchRef, { once: true, amount: 0.25 });

  // Section 4: Scroll-scrubbed isometric fan stage
  const isoStageRef = useRef(null);
  const { scrollYProgress: isoScrollProgress } = useScroll({
    target: isoStageRef,
    offset: ['start end', 'center center'],
  });

  // Section 5: Scroll-triggered git branch progress reveal
  const lifecycleRef = useRef(null);
  const lifecycleInView = useInView(lifecycleRef, { once: true, amount: 0.25 });

  // Track hero visibility for 3D tree pause/resume offscreen
  const [heroInView, setHeroInView] = useState(true);
  useEffect(() => {
    const el = document.getElementById('top');
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setHeroInView(entries[0].isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keyboard shortcuts (C = Console, W = Workbench, T = Triage Composer)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'c') {
        onEnter();
      } else if (key === 'w') {
        document.getElementById('workbench')?.scrollIntoView({ behavior: 'smooth' });
      } else if (key === 't') {
        document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnter]);

  const currentTab = WORKBENCH_TABS.find((t) => t.id === activeTab) || WORKBENCH_TABS[0];
  const currentChannel = CHANNEL_OPTIONS.find((c) => c.id === channelId) || CHANNEL_OPTIONS[0];
  const composedText = CATEGORY_PRESETS[categoryKey]?.messages[channelId] || CATEGORY_PRESETS.water.messages['wa-hi-en'];

  const composedOutcome = useMemo(
    () => simulateTriage(composedText, { requireGps: true, hasGps: channelId !== 'wa-hi', autoOffer: true }),
    [composedText, channelId]
  );

  const runLiveWorkbenchTest = () => {
    setLiveResult(simulateTriage(testPrompt, { requireGps, hasGps, autoOffer }));
  };

  const handleTreeJump = (tabId) => {
    setActiveTab(tabId);
    setSelectedNodeIdx(0);
    document.getElementById('workbench')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectCategory = (catKey) => {
    setCategoryKey(catKey);
    document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleJumpSection = (sectionId, isoLayerId = null) => {
    if (isoLayerId) {
      setActiveIsoLayer(isoLayerId);
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const copyComposedJson = async () => {
    const payload = JSON.stringify(
      {
        channel: currentChannel.channel,
        language: currentChannel.lang,
        text: composedText,
        latitude: channelId === 'wa-hi' ? null : 19.076,
        longitude: channelId === 'wa-hi' ? null : 72.8777,
        extracted: {
          type: composedOutcome.type,
          severity: composedOutcome.severity,
          people_affected: composedOutcome.people_affected,
          priority_score: composedOutcome.priority_score,
        },
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      setCopiedPayload(false);
    }
  };

  const activeLifecycle = LIFECYCLE_STEPS.find((s) => s.id === lifecycleId) || LIFECYCLE_STEPS[0];

  return (
    <div className="min-h-screen arch-grid-canvas text-[#14171a] relative">
      <ScrollProgressBar />
      <AtmosphericGridGradient />
      <LandingNavbar
        onEnter={onEnter}
        onSelectTab={handleTreeJump}
        onSelectCategory={handleSelectCategory}
        onJumpSection={handleJumpSection}
      />

      <main
        id="top"
        className="relative z-10 mx-2.5 sm:mx-5 lg:mx-8 max-w-[1320px] 2xl:mx-auto border-x border-[#e0e2dd] bg-white/30"
      >
        {/* SECTION 1: Clean Editorial Hero + Living 3D Canopy Tree + Scroll-Minimize */}
        <section className="px-6 sm:px-10 lg:px-12 pt-8 pb-12 lg:pt-12 lg:pb-14">
          <ScrollMinimizeStage>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6">
                <p className="inline-flex items-center gap-2 text-xs font-mono tracking-wide text-[#565e68] mb-5">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2a5c45]" aria-hidden="true" />
                  <span>Community coordination · Living dispatch network</span>
                </p>

                <LineRevealHeadline
                  as="h1"
                  immediate
                  lines={['Turn community needs', 'into verified, fast relief.']}
                  className="font-display font-bold tracking-[-0.04em] leading-[1.04] text-[#14171a]"
                  style={{ fontSize: 'clamp(2.45rem, 3.8vw, 3.5rem)', textWrap: 'balance' }}
                />

                <p className="mt-5 text-base text-[#565e68] leading-[1.65] max-w-[490px]">
                  Needs arrive in English, Hindi, Hinglish, or Marathi. Smart Resource scores urgency, routes tasks to the nearest matched volunteer on WhatsApp, and closes every loop with photo proof.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onEnter}
                    className="btn-accent h-11 px-6 text-sm transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 shadow-xs"
                  >
                    <span>Open Console</span>
                    <ArrowRight size={14} />
                  </button>
                  <a
                    href="#workbench"
                    className="btn-outline h-11 px-5 text-sm transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                  >
                    Explore live triage
                  </a>
                </div>

                <div className="mt-10 pt-6 border-t border-[#e0e2dd] grid grid-cols-3 gap-5 max-w-[490px]">
                  <div>
                    <p className="text-base sm:text-lg font-bold font-display text-[#14171a] tabular-nums whitespace-nowrap">&lt; 0.5 ms</p>
                    <p className="text-xs text-[#7f8791] mt-0.5">Heuristic fallback</p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-bold font-display text-[#2a5c45] tabular-nums whitespace-nowrap">4 Languages</p>
                    <p className="text-xs text-[#7f8791] mt-0.5">EN · HI · Hinglish · MR</p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-bold font-display text-[#14171a] tabular-nums whitespace-nowrap">15 min</p>
                    <p className="text-xs text-[#7f8791] mt-0.5">Auto-offer handover</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative rounded-2xl border border-[#e0e2dd] bg-white/88 backdrop-blur-sm p-3.5 sm:p-5 shadow-[0_24px_60px_-28px_rgba(20,23,26,0.10)]">
                  <ResourceTree3D
                    onSelectWorkbenchTab={handleTreeJump}
                    isInView={heroInView}
                  />
                </div>
              </div>
            </div>
          </ScrollMinimizeStage>

          {/* Clean 6-Module Platform Stack Bar with staggered reveal */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              ['Gemini 2.5 Flash', 'Multilingual triage'],
              ['WhatsApp Cloud', 'Sequential 1-to-1'],
              ['Google Maps Routes', 'Proximity & routes'],
              ['Firebase Firestore', 'Coordinator sync'],
              ['Gemini Live Voice', 'Hands-free voice'],
              ['Zero-PII Export', 'Anonymized CSV'],
            ].map(([name, sub], idx) => (
              <Motion.div
                key={name}
                initial={{ opacity: 0.3, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.08 + idx * 0.045, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-xl border border-[#e0e2dd] bg-white/80 px-3.5 py-2.5 backdrop-blur-xs hover:border-[#b4bdb5] transition-colors"
              >
                <p className="text-xs font-semibold text-[#14171a] truncate">{name}</p>
                <p className="text-[11px] font-mono text-[#7f8791] truncate mt-0.5">{sub}</p>
              </Motion.div>
            ))}
          </div>
        </section>

        <ArchitecturalBandDivider />

        {/* SECTION 2: 3D Card Zoom + Scroll-Triggered Live Workbench */}
        <section id="workbench" ref={workbenchRef} className="px-6 sm:px-10 lg:px-12 py-16">
          <ParallaxLayer offsetY={-14} className="max-w-2xl mx-auto text-center mb-10">
            <LineRevealHeadline
              as="h2"
              lines={['Orchestrate every relief channel', 'in one live surface']}
              className="font-display font-bold tracking-[-0.025em] text-[#14171a]"
              style={{ fontSize: 'clamp(1.85rem, 3vw, 2.5rem)', textWrap: 'balance' }}
            />
            <p className="mt-3 text-base text-[#565e68]">
              Click any step on the canvas and test live multilingual extraction rules directly in the inspector.
            </p>
          </ParallaxLayer>

          {/* 3D Card Zoom stage */}
          <ZoomStage3D>
          <div className="rounded-2xl bg-[#ebeeec] p-3.5 sm:p-6 border border-[#d6dad4] shadow-[0_24px_56px_-22px_rgba(20,23,26,0.10)]">
            <div className="bg-white rounded-xl border border-[#e0e2dd] overflow-hidden">
              <div className="h-12 px-5 border-b border-[#e0e2dd] flex items-center justify-between bg-white">
                <div className="text-xs text-[#565e68] font-medium flex items-center gap-2">
                  <span>Workflows</span>
                  <span className="text-[#7f8791]" aria-hidden="true">/</span>
                  <span className="text-[#14171a] font-semibold">{currentTab.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={runLiveWorkbenchTest} className="btn-outline h-7 px-3 text-[11px]">
                    <Play size={11} />
                    Run a test
                  </button>
                  <button type="button" onClick={onEnter} className="btn-accent h-7 px-3 text-[11px]">
                    Open Console
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Node Flow Canvas */}
                <div className="lg:col-span-7 p-6 sm:p-8 dot-grid-canvas border-b lg:border-b-0 lg:border-r border-[#e0e2dd]">
                  <Motion.div
                    key={activeTab}
                    initial={{ opacity: 0.35, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="max-w-md mx-auto space-y-2.5"
                  >
                    {currentTab.nodes.map((node, idx) => {
                      const active = selectedNodeIdx === idx;
                      return (
                        <React.Fragment key={node.title}>
                          <button
                            type="button"
                            onClick={() => setSelectedNodeIdx(idx)}
                            className={`w-full text-left bg-white rounded-xl border p-4 transition-all duration-150 hover:-translate-y-0.5 ${
                              active
                                ? 'border-[#14171a] ring-3 ring-[#dce6df] shadow-xs'
                                : 'border-[#e0e2dd] hover:border-[#b4bdb5]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] text-[#7f8791] mb-1">
                              <span className="font-mono font-medium text-[#2a5c45]">{node.kind}</span>
                              <span className="font-mono tabular-nums">0{idx + 1}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#14171a]">{node.title}</p>
                            <p className="text-xs text-[#565e68] mt-1">{node.detail}</p>
                          </button>
                          {idx < currentTab.nodes.length - 1 && (
                            <div className="h-3 w-px bg-[#d0d5cf] mx-auto" aria-hidden="true" />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </Motion.div>
                </div>

                {/* Right Interactive Configuration & Live Test Inspector */}
                <div className="lg:col-span-5 p-6 bg-white flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3.5 border-b border-[#edf0ec]">
                      <div>
                        <p className="text-[11px] font-mono text-[#7f8791]">
                          Step 0{selectedNodeIdx + 1} · {currentTab.nodes[selectedNodeIdx]?.kind}
                        </p>
                        <h3 className="text-base font-semibold text-[#14171a] mt-0.5">
                          {currentTab.nodes[selectedNodeIdx]?.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={runLiveWorkbenchTest}
                        className="btn-periwinkle h-7 px-3 text-[11px]"
                      >
                        Run test
                      </button>
                    </div>

                    <div className="mt-4 space-y-4">
                      <div>
                        <label htmlFor="wb-engine" className="block text-xs font-medium text-[#565e68] mb-1">
                          Extraction engine
                        </label>
                        <select
                          id="wb-engine"
                          value={engineMode}
                          onChange={(e) => setEngineMode(e.target.value)}
                          className="w-full h-9 rounded-lg border border-[#e0e2dd] bg-white px-3 text-xs font-medium text-[#14171a] outline-none focus:border-[#14171a]"
                        >
                          <option>Gemini 2.5 Flash + Heuristic</option>
                          <option>OpenAI GPT-4o-mini + Heuristic</option>
                          <option>Deterministic Heuristic (&lt;0.5 ms)</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="wb-prompt" className="block text-xs font-medium text-[#565e68] mb-1">
                          Test community message (editable)
                        </label>
                        <textarea
                          id="wb-prompt"
                          rows={2}
                          value={testPrompt}
                          onChange={(e) => setTestPrompt(e.target.value)}
                          className="w-full rounded-lg border border-[#e0e2dd] bg-[#f8f9f7] p-2.5 text-xs text-[#14171a] outline-none focus:border-[#14171a] focus:bg-white resize-none"
                        />
                      </div>

                      {/* Interactive Toggle Switches */}
                      <div className="space-y-2.5 pt-1">
                        {[
                          ['Require verified GPS pin', requireGps, setRequireGps],
                          ['Reporter shared GPS pin', hasGps, setHasGps],
                          ['Auto-offer nearest volunteer', autoOffer, setAutoOffer],
                        ].map(([label, val, setter]) => (
                          <div key={label} className="flex items-center justify-between text-xs">
                            <span className="text-[#565e68]">{label}</span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={val}
                              aria-label={label}
                              onClick={() => {
                                const next = !val;
                                setter(next);
                                setLiveResult(
                                  simulateTriage(testPrompt, {
                                    requireGps: label === 'Require verified GPS pin' ? next : requireGps,
                                    hasGps: label === 'Reporter shared GPS pin' ? next : hasGps,
                                    autoOffer: label === 'Auto-offer nearest volunteer' ? next : autoOffer,
                                  })
                                );
                              }}
                              className={`w-9 h-5 rounded-full transition-colors p-0.5 flex items-center ${
                                val ? 'bg-[#2a5c45] justify-end' : 'bg-[#d6dad4] justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Live Output Readout with Scroll-triggered Demo pulse */}
                  <Motion.div
                    initial={{ scale: 0.98 }}
                    animate={workbenchInView ? { scale: [0.98, 1.015, 1] } : { scale: 0.98 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-5 rounded-xl border border-[#e0e2dd] bg-[#f4f6f3] p-3.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#565e68] mb-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Live triage output</span>
                        {workbenchInView && (
                          <span className="px-1.5 py-0.5 rounded bg-[#e2ebe5] text-[#1f4a37] text-[10px] font-semibold">
                            Auto-scored
                          </span>
                        )}
                      </span>
                      <span className="text-[#2a5c45] font-semibold">
                        {engineMode.startsWith('Deterministic')
                          ? '< 0.5 ms fallback'
                          : engineMode.startsWith('OpenAI')
                          ? 'GPT-4o-mini + fallback'
                          : 'Gemini + fallback'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs mb-2.5">
                      <div className="bg-white rounded-md border border-[#e0e2dd] p-2">
                        <p className="text-[10px] text-[#7f8791]">Category</p>
                        <p className="font-semibold text-[#14171a] capitalize">{liveResult.type}</p>
                      </div>
                      <div className="bg-white rounded-md border border-[#e0e2dd] p-2">
                        <p className="text-[10px] text-[#7f8791]">Urgency</p>
                        <p className="font-semibold font-mono tabular-nums text-[#14171a]">{liveResult.severity}/10</p>
                      </div>
                      <div className="bg-white rounded-md border border-[#e0e2dd] p-2">
                        <p className="text-[10px] text-[#7f8791]">Priority</p>
                        <p className="font-semibold font-mono tabular-nums text-[#2a5c45]">{liveResult.priority_score}</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#14171a] leading-snug">
                      <span className="font-semibold">Dispatch:</span> {liveResult.dispatch_state}
                    </p>
                  </Motion.div>
                </div>
              </div>
            </div>
          </div>
          </ZoomStage3D>

          {/* 4-Column Focus-Frame Tab Switcher */}
          <ParallaxLayer offsetY={14}>
          <div role="tablist" aria-label="Platform capabilities" className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {WORKBENCH_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSelectedNodeIdx(0);
                  }}
                  className={`relative text-left rounded-xl border p-4.5 cursor-pointer ${
                    selected
                      ? 'bg-white border-[#14171a]'
                      : 'bg-white/80 border-[#e0e2dd] hover:bg-white hover:border-[#b4bdb5]'
                  }`}
                >
                  {selected && (
                    <Motion.span
                      layoutId="wb-focus-frame"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[2px] rounded-[13px] ring-2 ring-[#b7c7be]"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#14171a]">{tab.title}</h3>
                    <span className={`w-2 h-2 rounded-xs ${selected ? 'bg-[#2a5c45]' : 'bg-[#d6dad4]'}`} />
                  </div>
                  <p className="text-xs text-[#565e68] mt-1.5 leading-relaxed">{tab.subtitle}</p>
                  <p className="text-[11px] font-mono text-[#7f8791] mt-3 pt-2.5 border-t border-[#edf0ec]">{tab.meta}</p>
                </button>
              );
            })}
          </div>
          </ParallaxLayer>
        </section>

        {/* SECTION 3: Sideways Text + Focus-Frame Slider Channel Composer */}
        <section id="simulator" className="border-t border-[#e0e2dd]">
          <div className="px-6 sm:px-10 lg:px-12 py-16">
          <SidewaysScrollTrack
            items={[
              'WhatsApp · Hinglish',
              'Hindi · देवनागरी',
              'Marathi · मराठी',
              'Web Intake · English',
              'Voice Copilot · Gemini Live',
              'Routes API Polyline',
              '5 km Hotspot Grid',
              'Photo-Verified Closure',
            ]}
            secondaryItems={[
              'Zero-PII CSV Export',
              '15-Min Auto-Handover',
              'HMAC Phone Hashing',
              '60 s Circuit Breaker',
              'Weighted 50/35/15 Match',
              'Google Maps Grounding',
              '< 0.5 ms Offline Fallback',
              'Atomic Volunteer Lock',
            ]}
          />
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <LineRevealHeadline
                as="h2"
                lines={['Dispatch community relief', 'from any channel or language']}
                className="font-display font-bold tracking-[-0.025em] text-[#14171a]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', textWrap: 'balance' }}
              />
              <p className="mt-2 text-base text-[#565e68]">
                Pick a channel and need type to inspect the live triage payload and volunteer ranking.
              </p>
            </div>
            <button type="button" onClick={onEnter} className="btn-outline h-10 px-4 text-xs shrink-0">
              Launch Live Intake
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Step rail (sticks gently on desktop while switching channels) */}
            <div className="lg:col-span-3 lg:sticky lg:top-24 space-y-6 pt-2 text-xs">
              <div className="flex items-center gap-2.5 text-[#14171a] font-semibold">
                <span className="w-2 h-2 rounded-xs bg-[#14171a]" />
                <span>1. Intake channel</span>
              </div>
              <div className="h-5 w-px bg-[#e0e2dd] ml-[3px]" />
              <div className="flex items-center gap-2.5 text-[#14171a] font-semibold">
                <span className="w-2 h-2 rounded-xs bg-[#2a5c45]" />
                <span>2. Need category</span>
              </div>
              <div className="h-5 w-px bg-[#e0e2dd] ml-[3px]" />
              <div className="flex items-center gap-2.5 text-[#14171a] font-semibold">
                <span className="w-2 h-2 rounded-xs bg-[#9bb5a6]" />
                <span>3. Triage &amp; match</span>
              </div>
            </div>

            {/* Interactive Controls + Output */}
            <ParallaxLayer offsetY={12} className="lg:col-span-9 space-y-4">
              {/* Row 1: Channel focus-frame slider */}
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Channel and language">
                {CHANNEL_OPTIONS.map((ch) => {
                  const active = channelId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setChannelId(ch.id)}
                      className={`relative h-9 px-3.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'text-white border-[#14171a]'
                          : 'bg-white text-[#565e68] border-[#e0e2dd] hover:border-[#b4bdb5] hover:text-[#14171a]'
                      }`}
                    >
                      {active && (
                        <Motion.span
                          layoutId="sim-channel-slider"
                          transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[7px] bg-[#14171a]"
                        />
                      )}
                      <span className="relative z-10">{ch.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Category focus-frame slider */}
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Need category">
                {Object.entries(CATEGORY_PRESETS).map(([key, item]) => {
                  const active = categoryKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategoryKey(key)}
                      className={`relative h-9 px-3.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'text-[#1f4a37] border-[#9fb5a8] font-semibold'
                          : 'bg-white text-[#565e68] border-[#e0e2dd] hover:border-[#b4bdb5] hover:text-[#14171a]'
                      }`}
                    >
                      {active && (
                        <Motion.span
                          layoutId="sim-category-slider"
                          transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[7px] bg-[#e2ebe5]"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Output Box with crossfade */}
              <div className="bg-white border border-[#e0e2dd] rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-[#edf0ec]">
                  <div className="flex items-center justify-between text-xs text-[#7f8791] mb-2.5">
                    <span className="font-mono">
                      POST /report · channel={currentChannel.channel} · lang={currentChannel.lang}
                    </span>
                    <span className="font-mono text-[#2a5c45]">
                      {channelId === 'wa-hi' ? 'Coords pending' : '19.0760, 72.8777'}
                    </span>
                  </div>
                  <AnimatePresence mode="wait">
                    <Motion.p
                      key={`${channelId}-${categoryKey}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="text-base sm:text-lg font-medium text-[#14171a] leading-relaxed"
                    >
                      &ldquo;{composedText}&rdquo;
                    </Motion.p>
                  </AnimatePresence>
                </div>

                <div className="p-5 bg-[#f7f8f6] flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#565e68]">
                    <span>
                      Type: <strong className="text-[#14171a] capitalize">{composedOutcome.type}</strong>
                    </span>
                    <span>
                      Urgency: <strong className="font-mono tabular-nums text-[#14171a]">{composedOutcome.severity}/10</strong>
                    </span>
                    <span>
                      Affected: <strong className="font-mono tabular-nums text-[#14171a]">{composedOutcome.people_affected}</strong>
                    </span>
                    <span>
                      Priority: <strong className="font-mono tabular-nums text-[#2a5c45]">{composedOutcome.priority_score}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={copyComposedJson} className="btn-outline h-9 px-3.5 text-xs">
                      {copiedPayload ? <Check size={13} className="text-[#2a5c45]" /> : <Copy size={13} />}
                      {copiedPayload ? 'Copied JSON' : 'Copy JSON'}
                    </button>
                    <button type="button" onClick={onEnter} className="btn-accent h-9 px-4 text-xs">
                      Open in Console
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-[#edf0ec] bg-white text-xs text-[#565e68] flex items-center justify-between">
                  <span>
                    <strong className="text-[#14171a]">Dispatch route:</strong> {composedOutcome.dispatch_state}
                  </span>
                </div>
              </div>
            </ParallaxLayer>
          </div>
          </div>
        </section>

        <ArchitecturalBandDivider />

        {/* SECTION 4: Pinned Heading + True 3D Isometric Stacking Cards */}
        <section id="architecture" className="px-6 sm:px-10 lg:px-12 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#2a5c45] mb-3">
                <Layers size={14} />
                <span>Layered execution stack</span>
              </div>
              <h2
                className="font-display font-bold tracking-[-0.025em] text-[#14171a]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', textWrap: 'balance' }}
              >
                {isoMode === 'build' ? 'Build resilient intake routes' : 'Improve every dispatch cycle'}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#565e68] leading-relaxed">
                {isoMode === 'build'
                  ? 'Every community message moves cleanly through six deterministic validation layers—from multilingual capture to photo-verified closure.'
                  : 'Compare how Smart Resource upgrades ad-hoc phone trees into verified coordinates, branched failover, and photo-audited closure.'}
              </p>

              <div className="mt-6 inline-flex rounded-xl border border-[#e0e2dd] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setIsoMode('build')}
                  className={`h-8 px-3.5 rounded-lg text-xs font-medium transition-colors ${
                    isoMode === 'build' ? 'bg-[#14171a] text-white' : 'text-[#565e68] hover:text-[#14171a]'
                  }`}
                >
                  Build stack
                </button>
                <button
                  type="button"
                  onClick={() => setIsoMode('improve')}
                  className={`h-8 px-3.5 rounded-lg text-xs font-medium transition-colors ${
                    isoMode === 'improve' ? 'bg-[#14171a] text-white' : 'text-[#565e68] hover:text-[#14171a]'
                  }`}
                >
                  Compare improvements
                </button>
              </div>

              {/* Layer quick-selector */}
              <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Select stack layer">
                {ISO_LAYERS.map((layer, idx) => {
                  const selected = activeIsoLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setActiveIsoLayer(layer.id)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-mono border transition-colors ${
                        selected
                          ? 'bg-[#14171a] text-white border-[#14171a]'
                          : 'bg-white text-[#565e68] border-[#e0e2dd] hover:border-[#b4bdb5]'
                      }`}
                    >
                      0{idx + 1} {layer.kind}
                    </button>
                  );
                })}
              </div>

              {/* Active layer inspection diff card */}
              {(() => {
                const layer = ISO_LAYERS.find((l) => l.id === activeIsoLayer) || ISO_LAYERS[0];
                return (
                  <div className="mt-4 bg-white border border-[#e0e2dd] rounded-xl p-4 shadow-xs">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#7f8791]">
                      <span>{layer.kind} · {layer.name}</span>
                      <span className="text-[#2a5c45]">Verified rule</span>
                    </div>
                    <p className="text-sm font-semibold text-[#14171a] mt-1">{layer.detail}</p>
                    <div className="mt-3 pt-3 border-t border-[#edf0ec] space-y-1.5 text-xs font-mono">
                      <p className="bg-[#f7ecec] text-[#8f3f3f] px-2.5 py-1 rounded-md">- {layer.diffOld}</p>
                      <p className="bg-[#e6efe9] text-[#1f4a37] font-medium px-2.5 py-1 rounded-md">+ {layer.diffNew}</p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* True Isometric Perspective Stage with Scroll-Scrubbed Fanning */}
            <div ref={isoStageRef} className="lg:col-span-7">
              <div className="relative bg-white border border-[#e0e2dd] rounded-2xl p-6 sm:p-8 dot-grid-canvas overflow-hidden shadow-[0_20px_50px_-24px_rgba(20,23,26,0.08)]">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#7f8791] mb-4">
                  <span>Click or hover any isometric plane</span>
                  <span className="text-[#2a5c45] font-medium">
                    {isoMode === 'improve' ? 'branch: v2-auto-handover' : 'pipeline: main'}
                  </span>
                </div>

                {/* Top dashed prompt origin block */}
                <div className="flex flex-col items-center mb-4">
                  <div className="relative max-w-xs w-full rounded-xl border border-dashed border-[#9aa2ac] bg-[#f4f6f3] px-4 py-2.5 text-[11px] font-mono text-[#565e68]">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#2a5c45] mr-2 align-middle" />
                    inbound_need: &ldquo;Ward 7 paani pipeline broken, 40 log&rdquo;
                  </div>
                  <div className="h-5 w-px border-l border-dashed border-[#9aa2ac]" aria-hidden="true" />
                </div>

                {/* Angled Isometric Plane Container */}
                <div className="relative py-4 flex justify-center" style={{ perspective: '1100px' }}>
                  <div className="w-full max-w-[460px] space-y-2.5 sm:px-4">
                    {ISO_LAYERS.map((layer, idx) => {
                      const selected = activeIsoLayer === layer.id;
                      const isBranchUpdated = isoMode === 'improve' && idx >= 3;
                      const staggerPx = idx * 8;
                      return (
                        <ScrollIsometricLayer
                          key={layer.id}
                          index={idx}
                          total={ISO_LAYERS.length}
                          progress={isoScrollProgress}
                        >
                          <div className="relative flex items-center" style={{ paddingLeft: `${staggerPx}px` }}>
                            {isBranchUpdated && (
                              <div
                                aria-hidden="true"
                                className="hidden sm:block absolute inset-0 -translate-x-3 translate-y-1.5 rounded-xl border border-dashed border-[#cfd6d0] bg-[#f8f9f7]/70 pointer-events-none"
                                style={{ transform: 'rotateX(22deg) skewX(-8deg)' }}
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => setActiveIsoLayer(layer.id)}
                              onMouseEnter={() => setActiveIsoLayer(layer.id)}
                              style={{
                                transform: selected
                                  ? 'rotateX(18deg) skewX(-6deg) translateY(-3px) scale(1.02)'
                                  : 'rotateX(18deg) skewX(-6deg)',
                              }}
                              className={`relative w-full text-left rounded-xl border px-4 py-3 transition-all duration-200 flex items-center justify-between gap-3 ${
                                selected
                                  ? 'bg-[#f4f6f3] border-[#14171a] ring-2 ring-[#b7c7be] shadow-md z-10'
                                  : isBranchUpdated
                                  ? 'bg-white border-[#b7c7be] hover:border-[#2a5c45] shadow-xs'
                                  : 'bg-white border-[#e0e2dd] hover:border-[#b4bdb5] shadow-xs'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-md text-[10px] font-mono font-semibold flex items-center justify-center shrink-0 ${
                                    selected
                                      ? 'bg-[#2a5c45] text-white'
                                      : isBranchUpdated
                                      ? 'bg-[#e6efe9] text-[#1f4a37] border border-[#c3d5ca]'
                                      : 'bg-[#f0f2ef] text-[#565e68]'
                                  }`}
                                >
                                  0{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#14171a] truncate">
                                    {layer.kind} · <span className="font-mono font-normal">{layer.name}</span>
                                  </p>
                                  <p className="text-[11px] text-[#565e68] truncate">{layer.detail}</p>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-mono shrink-0 px-2 py-0.5 rounded ${
                                  isBranchUpdated
                                    ? 'bg-[#e6efe9] text-[#1f4a37] font-medium'
                                    : 'text-[#7f8791]'
                                }`}
                              >
                                {isoMode === 'improve' ? layer.diffNew : 'Verified'}
                              </span>
                            </button>
                          </div>
                        </ScrollIsometricLayer>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: Interactive Git-Style Lifecycle & Observability Branch */}
        <section id="lifecycle" ref={lifecycleRef} className="border-t border-[#e0e2dd]">
          <div className="px-6 sm:px-10 lg:px-12 py-16">
          <ParallaxLayer offsetY={-10} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2
                className="font-display font-bold tracking-[-0.025em] text-[#14171a]"
                style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.2rem)', textWrap: 'balance' }}
              >
                Every task branches safely from intake to verified closure
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#565e68]">
                Click any milestone below to inspect triage branches, dispatch logs, live medians, and anonymized CSV exports.
              </p>
            </div>
            <button type="button" onClick={onEnter} className="btn-outline h-9 px-4 text-xs shrink-0">
              Explore observability
              <ArrowRight size={13} />
            </button>
          </ParallaxLayer>

          <ZoomStage3D>
          <div className="bg-white border border-[#e0e2dd] rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(20,23,26,0.07)]">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div
                className={`rounded-xl border p-4 transition-all duration-300 ${
                  activeLifecycle.highlight === 'diff'
                    ? 'border-[#14171a] ring-2 ring-[#dce6df] bg-[#f8f9f7]'
                    : 'border-[#e0e2dd] bg-white'
                }`}
              >
                <p className="text-[11px] font-mono text-[#7f8791] mb-2">Triage branch</p>
                <p className="text-xs font-semibold text-[#14171a] mb-2">Deduplicated intake check</p>
                <div className="space-y-1 font-mono text-[11px]">
                  <p className="bg-[#f7ecec] text-[#8f3f3f] px-2 py-0.5 rounded">- unverified_count: guess</p>
                  <p className="bg-[#e6efe9] text-[#1f4a37] px-2 py-0.5 rounded">+ people_known: false</p>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 transition-all duration-300 ${
                  activeLifecycle.highlight === 'status'
                    ? 'border-[#14171a] ring-2 ring-[#dce6df] bg-[#f8f9f7]'
                    : 'border-[#e0e2dd] bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-2">
                  <span className="font-semibold text-[#14171a]">Dispatch run</span>
                  <span className="font-mono text-[#2a5c45]">Accepted</span>
                </div>
                <div className="space-y-1.5 text-xs text-[#565e68]">
                  <div className="flex justify-between"><span>Trigger</span><span className="font-mono text-[#14171a]">WhatsApp</span></div>
                  <div className="flex justify-between"><span>Match</span><span className="font-mono text-[#14171a]">0.4 km</span></div>
                  <div className="flex justify-between"><span>Offer</span><span className="font-mono text-[#2a5c45]">YES</span></div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 transition-all duration-300 ${
                  activeLifecycle.highlight === 'analytics'
                    ? 'border-[#14171a] ring-2 ring-[#dce6df] bg-[#f8f9f7]'
                    : 'border-[#e0e2dd] bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-2">
                  <span className="font-semibold text-[#14171a]">Pilot analytics</span>
                  <span className="font-mono text-[#7f8791]">14 days</span>
                </div>
                <div className="space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between"><span className="text-[#565e68]">Offered</span><span className="text-[#14171a]">1.8 min</span></div>
                  <div className="flex justify-between"><span className="text-[#565e68]">Accepted</span><span className="text-[#2a5c45]">4.2 min</span></div>
                  <div className="flex justify-between"><span className="text-[#565e68]">Resolved</span><span className="text-[#14171a]">38.0 min</span></div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 transition-all duration-300 ${
                  activeLifecycle.highlight === 'cli'
                    ? 'border-[#14171a] ring-2 ring-[#dce6df] bg-[#f8f9f7]'
                    : 'border-[#e0e2dd] bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#14171a] mb-2">
                  <CheckCircle2 size={13} className="text-[#2a5c45]" />
                  <span>Audit-ready export</span>
                </div>
                <pre className="text-[11px] font-mono text-[#565e68] bg-[#f4f6f3] rounded-lg p-2.5 overflow-x-auto">
                  {`GET /metrics/requests.csv\n# zero names or phones`}
                </pre>
              </div>
            </div>

            {(() => {
              const activeIdx = Math.max(0, LIFECYCLE_STEPS.findIndex((s) => s.id === lifecycleId));
              const progressStops = [0.06, 0.34, 0.56, 0.78, 1.0];
              const pct = lifecycleInView ? (progressStops[activeIdx] ?? 0.34) : 0;
              const nodeCoords = [
                { cx: 80, cy: 42 },
                { cx: 260, cy: 14 },
                { cx: 480, cy: 42 },
                { cx: 710, cy: 42 },
                { cx: 910, cy: 42 },
              ];
              return (
                <svg viewBox="0 0 1000 56" className="w-full h-12 mb-6" aria-hidden="true">
                  <line x1="20" y1="42" x2="980" y2="42" stroke="#e0e2dd" strokeWidth="2" />
                  <path
                    d="M 80 42 C 135 42, 145 14, 210 14 L 460 14 C 520 14, 535 42, 590 42 L 940 42"
                    fill="none"
                    stroke="#e0e2dd"
                    strokeWidth="2"
                  />
                  <path
                    d="M 80 42 C 135 42, 145 14, 210 14 L 460 14 C 520 14, 535 42, 590 42 L 940 42"
                    fill="none"
                    stroke="#2a5c45"
                    strokeWidth="2.2"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={(1 - pct) * 100}
                    style={{ transition: 'stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                  {nodeCoords.map((pt, idx) => {
                    const isSelected = idx === activeIdx;
                    const isPassed = idx <= activeIdx;
                    return (
                      <g key={pt.cx}>
                        {isSelected && (
                          <rect
                            x={pt.cx - 9}
                            y={pt.cy - 9}
                            width="18"
                            height="18"
                            rx="4"
                            fill="#b7c7be"
                            opacity="0.55"
                          />
                        )}
                        <rect
                          x={pt.cx - 5}
                          y={pt.cy - 5}
                          width="10"
                          height="10"
                          rx="2"
                          fill={isSelected ? '#2a5c45' : isPassed ? '#d5e2da' : '#ffffff'}
                          stroke={isSelected ? '#14171a' : isPassed ? '#2a5c45' : '#9aa2ac'}
                          strokeWidth="2"
                        />
                      </g>
                    );
                  })}
                </svg>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {LIFECYCLE_STEPS.map((step) => {
                const Icon = step.icon;
                const active = step.id === lifecycleId;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setLifecycleId(step.id)}
                    className={`text-left rounded-xl p-3.5 border transition-all duration-300 ${
                      active
                        ? 'bg-[#f4f6f3] border-[#14171a]'
                        : 'bg-white border-transparent hover:bg-[#f8f9f7] hover:border-[#e0e2dd]'
                    }`}
                  >
                    <Icon size={15} className={active ? 'text-[#2a5c45]' : 'text-[#7f8791]'} />
                    <p className="text-xs font-semibold text-[#14171a] mt-2">{step.title}</p>
                    <p className="text-[11px] text-[#565e68] mt-1 leading-relaxed">{step.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
          </ZoomStage3D>
          </div>
        </section>

        {/* SECTION 6: Field Reliability Card Arc Carousel */}
        <section id="reliability" className="border-t border-[#e0e2dd]">
          <div className="px-6 sm:px-10 lg:px-12 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <LineRevealHeadline
                as="h2"
                lines={['Built to survive lost signal,', 'quota drops, and field stress']}
                className="font-display font-bold tracking-[-0.025em] text-[#14171a]"
                style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.2rem)', textWrap: 'balance' }}
              />
              <p className="mt-2 text-sm text-[#565e68]">
                Click or cycle any pillar to inspect field-hardened guarantees.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Previous reliability pillar"
                onClick={() => setActiveArcIdx((idx) => (idx - 1 + 4) % 4)}
                className="w-9 h-9 rounded-lg border border-[#e0e2dd] bg-white hover:border-[#14171a] flex items-center justify-center text-[#14171a] transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Next reliability pillar"
                onClick={() => setActiveArcIdx((idx) => (idx + 1) % 4)}
                className="w-9 h-9 rounded-lg border border-[#e0e2dd] bg-white hover:border-[#14171a] flex items-center justify-center text-[#14171a] transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <ParallaxLayer offsetY={18}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 py-3">
            {[
              {
                code: '01 / FALLBACK',
                icon: MessageSquare,
                title: 'Deterministic fallback',
                desc: 'If AI quota or network drops, multilingual keyword extraction completes in under 0.5 ms.',
              },
              {
                code: '02 / ATOMIC',
                icon: Users,
                title: 'No double-booking',
                desc: 'Atomic task assignment guarantees one active assignment per volunteer and per request.',
              },
              {
                code: '03 / PRIVACY',
                icon: ShieldCheck,
                title: 'Pseudonymized phones',
                desc: 'Phone numbers are HMAC-hashed for deduplication and never exposed in read APIs.',
              },
              {
                code: '04 / CLOSURE',
                icon: FileCheck2,
                title: 'Verified closure',
                desc: 'Volunteers close tasks with photo proof and notes, computing real median resolution times.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              const isFocused = activeArcIdx === idx;
              const arcRotate = (idx - 1.5) * 1.5;
              const arcDrop = Math.abs(idx - 1.5) > 1 ? 10 : 0;
              return (
                <Motion.button
                  key={item.title}
                  type="button"
                  onClick={() => setActiveArcIdx(idx)}
                  onMouseEnter={() => setActiveArcIdx(idx)}
                  animate={{
                    rotate: isFocused ? 0 : arcRotate,
                    y: isFocused ? -8 : arcDrop,
                    scale: isFocused ? 1.025 : 0.985,
                  }}
                  transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                  className={`text-left rounded-2xl border p-6 flex flex-col justify-between transition-colors cursor-pointer ${
                    isFocused
                      ? 'bg-white border-[#14171a] ring-3 ring-[#dce6df] shadow-[0_20px_44px_-16px_rgba(20,23,26,0.12)] z-10'
                      : 'bg-white/85 border-[#e0e2dd] hover:bg-white shadow-xs'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                          isFocused
                            ? 'border-[#b7c7be] bg-[#e6efe9] text-[#1f4a37]'
                            : 'border-[#e0e2dd] bg-[#f4f6f3] text-[#14171a]'
                        }`}
                      >
                        <Icon size={17} />
                      </div>
                      <span className="text-[10px] font-mono text-[#7f8791]">{item.code}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#14171a]">{item.title}</h3>
                    <p className="text-xs text-[#565e68] mt-2 leading-relaxed">{item.desc}</p>
                  </div>
                </Motion.button>
              );
            })}
          </div>
          </ParallaxLayer>
          </div>
        </section>

        <ArchitecturalBandDivider />

        {/* SECTION 6B: Minimal Editorial Grid Field-Proof Block */}
        <section className="px-6 sm:px-10 lg:px-12">
          <div className="relative border-x border-dashed border-[#cfd6d0] py-16 sm:py-20 px-5 sm:px-8 bg-gradient-to-b from-white/55 via-white/30 to-[#f0f2ef]/55">
            {/* Corner faceted diamond markers */}
            <span aria-hidden="true" className="absolute -top-[4px] -left-[4px] w-2 h-2 rotate-45 bg-[#9aa0a6] ring-2 ring-[#f6f7f5]" />
            <span aria-hidden="true" className="absolute -top-[4px] -right-[4px] w-2 h-2 rotate-45 bg-[#9aa0a6] ring-2 ring-[#f6f7f5]" />
            <span aria-hidden="true" className="absolute -bottom-[4px] -left-[4px] w-2 h-2 rotate-45 bg-[#9aa0a6] ring-2 ring-[#f6f7f5]" />
            <span aria-hidden="true" className="absolute -bottom-[4px] -right-[4px] w-2 h-2 rotate-45 bg-[#9aa0a6] ring-2 ring-[#f6f7f5]" />

            <ScrollDepthReveal className="max-w-2xl mx-auto text-center">
              <blockquote
                className="font-display font-medium tracking-[-0.02em] leading-[1.32] text-[#14171a]"
                style={{ fontSize: 'clamp(1.35rem, 2.5vw, 1.95rem)', textWrap: 'balance' }}
              >
                &ldquo;Ward messages in Hinglish and Marathi used to get buried in busy chat threads. Now{' '}
                <span className="italic font-semibold text-[#2a5c45]">urgent water and medical needs score automatically</span>{' '}
                and route straight to the nearest free volunteer.&rdquo;
              </blockquote>

              <div className="mt-7 inline-flex items-center gap-3.5 text-left">
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-md border border-[#d6dad4] shrink-0 shadow-xs"
                  style={{
                    background: 'linear-gradient(135deg, #d7e5dc 0%, #e4e8e6 56%, #d9e0e8 100%)',
                  }}
                />
                <div>
                  <p className="text-sm font-semibold text-[#14171a]">Field Coordinator, Mumbai Ward 7</p>
                  <p className="text-[11px] font-mono tracking-wide text-[#565e68] mt-0.5">
                    Two-week relief dispatch pilot
                  </p>
                </div>
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={onEnter}
                  className="btn-chamfer inline-flex items-center justify-center h-10 px-7 bg-[#14171a] hover:bg-[#24292e] text-white text-xs font-semibold transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                >
                  Inspect pilot workspace
                </button>
              </div>
            </ScrollDepthReveal>
          </div>
        </section>

        {/* SECTION 7: Pilot CTA Banner */}
        <section id="for-ngos" className="border-t border-[#e0e2dd]">
          <div className="px-6 sm:px-10 lg:px-12 py-16">
          <ZoomStage3D>
          <div className="relative overflow-hidden bg-[#14171a] text-white rounded-2xl p-8 sm:p-12 border border-[#262b30] shadow-[0_24px_60px_-24px_rgba(20,23,26,0.28)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-20 w-96 h-96 rounded-full blur-3xl opacity-25"
              style={{
                background: 'radial-gradient(circle, rgba(61,107,84,0.45), rgba(138,163,149,0.22) 60%, transparent 100%)',
              }}
            />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#a3c2b0] mb-3">
                  <Sparkles size={13} />
                  <span>Field-ready NGO coordination console</span>
                </div>
                <h2
                  className="font-display font-bold tracking-[-0.025em] text-white"
                  style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', textWrap: 'balance' }}
                >
                  Ready for a two-week pilot with your volunteer network
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#b8bfc7] leading-relaxed">
                  Sign in to log community needs, inspect the live Mumbai volunteer pool, dispatch sequential offers, and export anonymized pilot metrics.
                </p>

                <p className="mt-6 text-xs font-mono text-[#9da6b0]">
                  WhatsApp + Web Intake · EN · HI · Hinglish · MR · Zero-PII CSV Export
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="#workbench"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-lg border border-[#32383e] bg-[#1f2429] hover:bg-[#2a3036] text-xs font-semibold text-white transition-colors"
                >
                  Explore Workflows
                </a>
                <button
                  type="button"
                  onClick={onEnter}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-[#f6f7f5] hover:bg-white text-[#14171a] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Enter Console
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
          </ZoomStage3D>
          </div>
        </section>
      </main>

      {/* Painterly Stippled Botanical Hills & 6-Column Footer */}
      <StippledMeadowFooter
        onEnter={onEnter}
        onSelectTab={(tab) => setActiveTab(tab)}
        onSelectCategory={(cat) => setCategoryKey(cat)}
      />
    </div>
  );
}

export default EcoAllocLanding;
