import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileSpreadsheet,
  GitBranch,
  Globe,
  Layers,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  Navigation,
  Route,
  ShieldCheck,
  Terminal,
  Users,
  X,
} from 'lucide-react';

/* --- Isometric Vector Wireframe Diagrams (Hover-Animated, Architectural Line Art) --- */

function IsoTreeWorkflowSvg() {
  return (
    <svg viewBox="0 0 210 96" className="w-full h-24 overflow-visible" aria-hidden="true">
      <g className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
        {/* Isometric dashed grid backdrop */}
        <path
          d="M115 24 L145 10 L175 24 L145 38 Z M145 38 L175 24 L205 38 L175 52 Z M115 52 L145 38 L175 52 L145 66 Z"
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="0.9"
          strokeDasharray="2.5 2.5"
        />
        {/* Active highlighted isometric nodes */}
        <circle cx="145" cy="10" r="2.6" fill="#2a5c45" />
        <circle cx="175" cy="24" r="2.6" fill="#2a5c45" />
        <circle cx="145" cy="38" r="2.6" fill="#7c9082" />
        <circle cx="175" cy="52" r="2.6" fill="#2a5c45" />
        {/* Signal flow line */}
        <path
          d="M36 22 L92 50 L144 76"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          className="group-hover:stroke-[#2a5c45] transition-colors duration-200"
        />
        {/* Floating isometric tiles */}
        <g transform="translate(12, 8)">
          <polygon points="0,12 22,2 48,14 26,24" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
          <polygon points="0,12 26,24 26,28 0,16" fill="#e8ece9" stroke="#64748b" strokeWidth="1" />
          <circle cx="16" cy="12" r="2.2" fill="#14171a" />
          <line x1="22" y1="12" x2="36" y2="18" stroke="#94a3b8" strokeWidth="1.2" />
        </g>
        <g
          transform="translate(64, 34)"
          className="transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:-translate-y-1"
        >
          <polygon points="0,14 26,2 60,18 34,30" fill="#ffffff" stroke="#14171a" strokeWidth="1.4" />
          <polygon points="0,14 34,30 34,35 0,19" fill="#dce6df" stroke="#14171a" strokeWidth="1.1" />
          <circle cx="20" cy="14" r="2.6" fill="#2a5c45" />
          <line x1="27" y1="14" x2="46" y2="23" stroke="#2a5c45" strokeWidth="1.4" />
        </g>
        <g transform="translate(126, 62)">
          <polygon points="0,12 22,2 48,14 26,24" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
          <polygon points="0,12 26,24 26,28 0,16" fill="#e8ece9" stroke="#64748b" strokeWidth="1" />
          <circle cx="17" cy="12" r="2.2" fill="#7c9082" />
          <line x1="23" y1="13" x2="37" y2="19" stroke="#64748b" strokeWidth="1.2" />
        </g>
      </g>
    </svg>
  );
}

function IsoChannelFanSvg() {
  return (
    <svg viewBox="0 0 210 96" className="w-full h-24 overflow-visible" aria-hidden="true">
      <g className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
        {/* Fanout connectors */}
        <path
          d="M66 36 C98 48, 108 26, 134 20 M66 36 C96 52, 104 48, 126 42 M66 36 C90 56, 94 64, 110 66 M66 36 C78 60, 80 74, 92 80"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.1"
          className="group-hover:stroke-[#2a5c45] transition-colors duration-200"
        />
        {/* Origin Trigger Tile */}
        <g transform="translate(14, 14)">
          <polygon points="0,16 32,2 72,20 40,34" fill="#ffffff" stroke="#14171a" strokeWidth="1.4" />
          <polygon points="0,16 40,34 40,39 0,21" fill="#e8ece9" stroke="#14171a" strokeWidth="1.1" />
          <circle cx="24" cy="17" r="3" fill="#2a5c45" />
          <line x1="32" y1="17" x2="54" y2="27" stroke="#565e68" strokeWidth="1.4" />
        </g>
        {/* 4 Channel Target Tiles */}
        {[
          { x: 130, y: 8, tint: '#dce6df' },
          { x: 120, y: 31, tint: '#e8ece9' },
          { x: 102, y: 54, tint: '#f0f2ef' },
          { x: 84, y: 72, tint: '#dce6df' },
        ].map((tile, idx) => (
          <g
            key={idx}
            transform={`translate(${tile.x}, ${tile.y})`}
            className="transition-transform duration-300 ease-out group-hover:translate-x-1"
          >
            <polygon points="0,9 18,1 42,12 24,20" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" />
            <polygon points="0,9 24,20 24,23 0,12" fill={tile.tint} stroke="#64748b" strokeWidth="0.9" />
            <line x1="12" y1="9" x2="29" y2="17" stroke="#94a3b8" strokeWidth="1.1" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function IsoHotspotMeshSvg() {
  return (
    <svg viewBox="0 0 210 96" className="w-full h-24 overflow-visible" aria-hidden="true">
      <g className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
        {/* Isometric city grid diamond */}
        <g stroke="#cbd5e1" strokeWidth="0.9" fill="none">
          <path d="M40 60 L105 30 L170 60 L105 90 Z" />
          <path d="M56 52 L121 82 M72 45 L137 75 M88 37 L153 67" />
          <path d="M56 67 L121 37 M72 75 L137 45 M88 82 L153 52" />
        </g>
        {/* Active coordinate pins */}
        <circle cx="88" cy="52" r="3" fill="#2a5c45" />
        <circle cx="121" cy="52" r="3" fill="#7c9082" />
        <circle cx="105" cy="68" r="3.4" fill="#944747" />
        <circle cx="137" cy="60" r="2.6" fill="#2a5c45" />
        {/* Floating dispatch beacon above grid */}
        <line x1="105" y1="30" x2="105" y2="48" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" />
        <g
          transform="translate(74, 4)"
          className="transition-transform duration-300 ease-out group-hover:-translate-y-1"
        >
          <polygon points="0,12 31,0 62,13 31,26" fill="#ffffff" stroke="#14171a" strokeWidth="1.4" />
          <polygon points="0,12 31,26 31,30 0,16" fill="#dce6df" stroke="#14171a" strokeWidth="1" />
          <circle cx="23" cy="12" r="2.5" fill="#2a5c45" />
          <line x1="30" y1="12" x2="46" y2="19" stroke="#14171a" strokeWidth="1.2" />
        </g>
      </g>
    </svg>
  );
}

function IsoAuditCardSvg() {
  return (
    <svg viewBox="0 0 210 96" className="w-full h-24 overflow-visible" aria-hidden="true">
      <g className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
        {/* Base sheet */}
        <g transform="translate(56, 10) rotate(12) skewX(-22)">
          <rect x="0" y="0" width="92" height="58" rx="6" fill="#ffffff" stroke="#64748b" strokeWidth="1.3" />
          <rect x="8" y="8" width="44" height="7" rx="2" fill="#e8ece9" />
          <rect x="8" y="21" width="74" height="12" rx="2.5" fill="#f8f9f7" stroke="#d5dad4" strokeWidth="1" />
          <rect x="8" y="39" width="32" height="9" rx="2" fill="#14171a" />
        </g>
        {/* Overlay verified strip */}
        <g
          transform="translate(46, 36)"
          className="transition-transform duration-300 ease-out group-hover:translate-x-1"
        >
          <polygon points="0,10 20,1 86,29 66,38" fill="#ffffff" stroke="#14171a" strokeWidth="1.3" />
          <circle cx="24" cy="12" r="2.6" fill="#2a5c45" />
          <line x1="31" y1="13" x2="66" y2="27" stroke="#2a5c45" strokeWidth="1.6" />
        </g>
      </g>
    </svg>
  );
}

function IsoUseCaseSvg({ tint = '#dce6df', dot = '#2a5c45', variant = 'steps' }) {
  if (variant === 'pair') {
    return (
      <svg viewBox="0 0 200 84" className="w-full h-20 overflow-visible" aria-hidden="true">
        <line x1="66" y1="30" x2="128" y2="54" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 3" />
        <g transform="translate(36, 10)" className="transition-transform duration-300 group-hover:-translate-y-0.5">
          <polygon points="0,14 26,2 56,15 30,27" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
          <polygon points="0,14 30,27 30,31 0,18" fill="#f0f2ef" stroke="#64748b" strokeWidth="1" />
          <line x1="18" y1="12" x2="35" y2="19" stroke="#94a3b8" strokeWidth="1.3" />
        </g>
        <g transform="translate(96, 36)" className="transition-transform duration-300 group-hover:translate-x-1">
          <polygon points="0,14 28,2 58,15 30,27" fill="#ffffff" stroke="#14171a" strokeWidth="1.3" />
          <polygon points="0,14 30,27 30,31 0,18" fill={tint} stroke="#14171a" strokeWidth="1" />
          <circle cx="28" cy="14" r="3" fill={dot} />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 84" className="w-full h-20 overflow-visible" aria-hidden="true">
      <line x1="50" y1="24" x2="146" y2="62" stroke="#94a3b8" strokeWidth="1.1" strokeDasharray="2.5 2.5" />
      {[
        { x: 32, y: 8, fill: '#f6f7f5', stroke: '#64748b', d: '#64748b' },
        { x: 76, y: 26, fill: '#f6f7f5', stroke: '#565e68', d: '#7c9082' },
        { x: 120, y: 44, fill: tint, stroke: '#14171a', d: dot },
      ].map((tile, idx) => (
        <g
          key={idx}
          transform={`translate(${tile.x}, ${tile.y})`}
          className="transition-transform duration-300 group-hover:-translate-y-0.5"
        >
          <polygon points="0,12 22,2 48,13 26,23" fill="#ffffff" stroke={tile.stroke} strokeWidth="1.2" />
          <polygon points="0,12 26,23 26,27 0,16" fill={tile.fill} stroke={tile.stroke} strokeWidth="1" />
          <circle cx="23" cy="12" r="2.4" fill={tile.d} />
        </g>
      ))}
    </svg>
  );
}

/* --- Component --- */

function LandingNavbar({
  onEnter,
  onSelectTab,
  onSelectCategory,
  onJumpSection,
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'platform' | 'solutions' | 'architecture' | null
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState('platform');
  const [scrolled, setScrolled] = useState(false);

  const navWrapRef = useRef(null);
  const triggerRefs = useRef({});
  const closeTimerRef = useRef(null);
  const openedAtRef = useRef({ id: null, ts: 0 });
  const menuPanelId = useId();
  const [caretX, setCaretX] = useState(140);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (e) => {
      if (navWrapRef.current && !navWrapRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const updateCaretPosition = (menuId) => {
    const btn = triggerRefs.current[menuId];
    const container = navWrapRef.current;
    if (btn && container) {
      const btnRect = btn.getBoundingClientRect();
      const wrapRect = container.getBoundingClientRect();
      const center = btnRect.left - wrapRect.left + btnRect.width / 2;
      const maxW = menuId === 'architecture' ? 660 : 880;
      const containerW = container.clientWidth || 1140;
      const panelLeft = Math.max(0, (containerW - Math.min(containerW, maxW)) / 2);
      const relativeX = Math.max(28, Math.min(maxW - 36, Math.round(center - panelLeft)));
      setCaretX(relativeX);
    }
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleTriggerEnter = (menuId, e) => {
    clearCloseTimer();
    if (openMenu !== menuId) {
      openedAtRef.current = { id: menuId, ts: e?.timeStamp ?? 0 };
    }
    updateCaretPosition(menuId);
    setOpenMenu(menuId);
  };

  const handleScheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 170);
  };

  const handleTriggerClick = (menuId, e) => {
    clearCloseTimer();
    const clickTs = e?.timeStamp ?? 0;
    const justAutoOpened =
      openedAtRef.current.id === menuId &&
      openedAtRef.current.ts > 0 &&
      Math.abs(clickTs - openedAtRef.current.ts) < 450;
    if (openMenu === menuId && !justAutoOpened) {
      setOpenMenu(null);
      return;
    }
    openedAtRef.current = { id: menuId, ts: 0 };
    updateCaretPosition(menuId);
    setOpenMenu(menuId);
  };

  const navigateWorkbench = (tabId) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onSelectTab(tabId);
  };

  const navigateCategory = (catKey) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onSelectCategory(catKey);
  };

  const navigateSection = (sectionId, isoLayerId = null) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onJumpSection(sectionId, isoLayerId);
  };

  const megaWidthClass =
    openMenu === 'architecture' ? 'max-w-[660px]' : 'max-w-[880px]';

  return (
    <header className={`sticky z-50 px-2 sm:px-3.5 lg:px-4 transition-[top] duration-300 ${scrolled ? 'top-2' : 'top-2.5'}`}>
      <div
        ref={navWrapRef}
        onMouseLeave={handleScheduleClose}
        className={`relative mx-auto transition-[max-width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled ? 'max-w-[960px]' : 'max-w-[1320px]'
        }`}
      >
        {/* Transparent Frosted-Glass Floating Header Bar (compacts smoothly on scroll) */}
        <div
          className={`px-4 sm:px-5 border backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 flex items-center justify-between gap-6 ${
            scrolled
              ? 'h-12 rounded-xl bg-white/82 border-[#d5dad4] shadow-[0_12px_36px_-10px_rgba(20,23,26,0.14)]'
              : 'h-14 rounded-2xl bg-white/62 border-white/85 shadow-[0_8px_28px_-8px_rgba(20,23,26,0.08)]'
          }`}
        >
          {/* Zone 1: Uploaded Minimalist Network Hub Logo + Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateSection('top');
            }}
            className="font-display text-base sm:text-[17px] font-bold tracking-tight text-[#14171a] whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <img
              src="/assets/aistudio/Minimalist_Network_Hub_Logo_83395cd6.png"
              alt="Smart Resource logo"
              className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
            />
            Smart Resource
          </a>

          {/* Zone 2: Concise single-line navigation links + dropdown triggers */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5 text-[13px] font-medium">
            {[
              { id: 'platform', label: 'Platform' },
              { id: 'solutions', label: 'Use Cases' },
              { id: 'architecture', label: 'Architecture' },
            ].map((item) => {
              const active = openMenu === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    triggerRefs.current[item.id] = el;
                  }}
                  type="button"
                  aria-expanded={active}
                  aria-controls={menuPanelId}
                  onMouseEnter={(e) => handleTriggerEnter(item.id, e)}
                  onFocus={(e) => handleTriggerEnter(item.id, e)}
                  onClick={(e) => handleTriggerClick(item.id, e)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1b2430]/8 text-[#1b2430] font-semibold'
                      : 'text-[#4b5668] hover:text-[#1b2430] hover:bg-white/55'
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      active ? 'rotate-180 text-[#2a5c45]' : 'text-[#8a94a6]'
                    }`}
                  />
                </button>
              );
            })}

            <a
              href="#workbench"
              onMouseEnter={handleScheduleClose}
              onClick={(e) => {
                e.preventDefault();
                navigateSection('workbench');
              }}
              className="inline-flex items-center h-9 px-3 rounded-lg text-[#4b5668] hover:text-[#1b2430] hover:bg-white/55 transition-colors whitespace-nowrap shrink-0"
            >
              Workflows
            </a>
            <a
              href="#simulator"
              onMouseEnter={handleScheduleClose}
              onClick={(e) => {
                e.preventDefault();
                navigateSection('simulator');
              }}
              className="inline-flex items-center h-9 px-3 rounded-lg text-[#4b5668] hover:text-[#1b2430] hover:bg-white/55 transition-colors whitespace-nowrap shrink-0"
            >
              Channels
            </a>
          </nav>

          {/* Zone 3: Single Primary Action (+ responsive mobile drawer button) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEnter}
              className="btn-accent h-9 px-4 text-xs shadow-xs"
            >
              <span>Open Console</span>
              <ArrowRight size={13} />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#cbd5e1]/80 bg-white/70 text-[#1b2430] hover:bg-white transition-colors"
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Animated Transparent Glassmorphism Mega-Menu Popover (Desktop) */}
        {openMenu && (
          <div
            id={menuPanelId}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={handleScheduleClose}
            className={`hidden md:block absolute left-1/2 -translate-x-1/2 top-[calc(100%+10px)] w-full ${megaWidthClass} z-50`}
          >
            {/* Dynamic Pointer Caret aligned directly beneath active nav button */}
            <div
              className="mega-caret-animate absolute -top-[6px] w-3 h-3 rotate-45 bg-white/80 backdrop-blur-md border-l border-t border-white/90 transition-[left] duration-200 ease-out z-10"
              style={{ left: `${caretX}px` }}
              aria-hidden="true"
            />

            <div
              key={openMenu}
              className="mega-menu-enter relative rounded-2xl bg-white/72 backdrop-blur-2xl backdrop-saturate-150 border border-white/85 ring-1 ring-[#cbd5e1]/60 shadow-[0_28px_72px_-16px_rgba(27,36,48,0.20)] overflow-hidden"
            >
              {/* 1. PLATFORM MEGA-MENU (Knock Image 1 layout) */}
              {openMenu === 'platform' && (
                <div className="grid grid-cols-12">
                  {/* Left 2x2 Isometric Feature Grid */}
                  <div className="col-span-7 p-6 border-r border-[#d6dde7]/70">
                    <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-3.5">
                      platform core
                    </p>
                    <div className="grid grid-cols-2 gap-3.5">
                      <button
                        type="button"
                        onClick={() => navigateSection('top')}
                        className="mega-item-stagger group text-left rounded-xl p-3 bg-white/45 hover:bg-white/90 border border-transparent hover:border-[#cbd5e1]/80 transition-all duration-150 cursor-pointer"
                        style={{ animationDelay: '15ms' }}
                      >
                        <p className="text-[13px] font-semibold text-[#1b2430] group-hover:text-[#2a5c45] transition-colors">
                          3D Dispatch Tree
                        </p>
                        <p className="text-[11.5px] text-[#4b5668] mt-0.5 leading-snug">
                          Interactive architecture across every triage node
                        </p>
                        <div className="mt-2.5">
                          <IsoTreeWorkflowSvg />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateWorkbench('whatsapp')}
                        className="mega-item-stagger group text-left rounded-xl p-3 bg-white/45 hover:bg-white/90 border border-transparent hover:border-[#cbd5e1]/80 transition-all duration-150 cursor-pointer"
                        style={{ animationDelay: '45ms' }}
                      >
                        <p className="text-[13px] font-semibold text-[#1b2430] group-hover:text-[#2a5c45] transition-colors">
                          Sequential Dispatch
                        </p>
                        <p className="text-[11.5px] text-[#4b5668] mt-0.5 leading-snug">
                          1-to-1 volunteer offers with 15 min handover
                        </p>
                        <div className="mt-2.5">
                          <IsoChannelFanSvg />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateWorkbench('map')}
                        className="mega-item-stagger group text-left rounded-xl p-3 bg-white/45 hover:bg-white/90 border border-transparent hover:border-[#cbd5e1]/80 transition-all duration-150 cursor-pointer"
                        style={{ animationDelay: '75ms' }}
                      >
                        <p className="text-[13px] font-semibold text-[#1b2430] group-hover:text-[#2a5c45] transition-colors">
                          Live Maps &amp; Hotspots
                        </p>
                        <p className="text-[11.5px] text-[#4b5668] mt-0.5 leading-snug">
                          Google Maps routing and 5 km need clustering
                        </p>
                        <div className="mt-2.5">
                          <IsoHotspotMeshSvg />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateWorkbench('proof')}
                        className="mega-item-stagger group text-left rounded-xl p-3 bg-white/45 hover:bg-white/90 border border-transparent hover:border-[#cbd5e1]/80 transition-all duration-150 cursor-pointer"
                        style={{ animationDelay: '105ms' }}
                      >
                        <p className="text-[13px] font-semibold text-[#1b2430] group-hover:text-[#2a5c45] transition-colors">
                          Photo Proof &amp; Audit
                        </p>
                        <p className="text-[11.5px] text-[#4b5668] mt-0.5 leading-snug">
                          Verify relief closure and export pilot CSVs
                        </p>
                        <div className="mt-2.5">
                          <IsoAuditCardSvg />
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Capabilities + Channels */}
                  <div className="col-span-5 flex flex-col justify-between bg-white/30">
                    <div className="p-5 border-b border-[#d6dde7]/70">
                      <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-3">
                        capabilities
                      </p>
                      <div className="space-y-1.5">
                        {[
                          {
                            title: 'Multilingual AI Triage',
                            desc: 'EN, HI, Hinglish & MR with <0.5 ms fallback',
                            icon: Bot,
                            action: () => navigateWorkbench('workflow'),
                          },
                          {
                            title: 'Field Intelligence Grounding',
                            desc: 'Live hospitals, shelters & municipal ward advisories',
                            icon: Compass,
                            action: onEnter,
                          },
                          {
                            title: 'Real-Time Voice Copilot',
                            desc: 'Speak relief updates hands-free via Gemini Live',
                            icon: Mic,
                            action: onEnter,
                          },
                          {
                            title: 'Observability & Medians',
                            desc: 'Exact minutes from reported to verified resolution',
                            icon: BarChart3,
                            action: () => navigateSection('lifecycle'),
                          },
                        ].map((row, idx) => {
                          const Icon = row.icon;
                          return (
                            <button
                              key={row.title}
                              type="button"
                              onClick={row.action}
                              className="mega-item-stagger w-full group flex items-start gap-3 p-2 rounded-xl hover:bg-white/85 transition-colors text-left cursor-pointer"
                              style={{ animationDelay: `${30 + idx * 25}ms` }}
                            >
                              <span className="mt-0.5 w-8 h-8 rounded-lg border border-[#d6dde7] bg-white/80 group-hover:border-[#2a5c45]/40 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0 transition-colors">
                                <Icon size={15} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold text-[#1b2430] leading-tight">
                                  {row.title}
                                </p>
                                <p className="text-[11px] text-[#4b5668] mt-0.5 truncate">
                                  {row.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-5">
                      <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-2.5">
                        channels &amp; tools
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { label: 'WhatsApp', icon: MessageSquare, action: () => navigateSection('simulator') },
                          { label: 'Google Maps', icon: Navigation, action: () => navigateWorkbench('map') },
                          { label: 'Web Intake', icon: Globe, action: onEnter },
                          { label: 'Voice Live', icon: Mic, action: onEnter },
                          { label: 'Routes API', icon: Route, action: () => navigateWorkbench('map') },
                          { label: 'Pilot CSV', icon: FileSpreadsheet, action: () => navigateSection('lifecycle') },
                        ].map((ch) => {
                          const Icon = ch.icon;
                          return (
                            <button
                              key={ch.label}
                              type="button"
                              onClick={ch.action}
                              className="group flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/85 transition-colors text-left cursor-pointer"
                            >
                              <span className="w-7 h-7 rounded-lg border border-[#d6dde7] bg-white/80 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0">
                                <Icon size={13} />
                              </span>
                              <span className="text-xs font-medium text-[#1b2430] whitespace-nowrap">
                                {ch.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. USE CASES MEGA-MENU (Knock Image 2 layout) */}
              {openMenu === 'solutions' && (
                <div className="grid grid-cols-12">
                  {/* Left 2x2 Use-Case Cards */}
                  <div className="col-span-7 p-6 border-r border-[#d6dde7]/70">
                    <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-3.5">
                      by relief category
                    </p>
                    <div className="grid grid-cols-2 gap-3.5">
                      {[
                        {
                          key: 'water',
                          title: 'Drinking Water Relief',
                          desc: 'Tanker routing and broken pipeline triage',
                          tint: '#e5efe9',
                          dot: '#2a5c45',
                          variant: 'steps',
                        },
                        {
                          key: 'food',
                          title: 'Food & Ration Kits',
                          desc: 'Dispatch bulk meal packs to stranded wards',
                          tint: '#f2ece1',
                          dot: '#8c6d3f',
                          variant: 'pair',
                        },
                        {
                          key: 'medical',
                          title: 'Medical & First Aid',
                          desc: 'Nearest paramedic and clinic grounding links',
                          tint: '#f2e5e5',
                          dot: '#944747',
                          variant: 'pair',
                        },
                        {
                          key: 'shelter',
                          title: 'Flood & Shelter Aid',
                          desc: 'Urgent tarpaulins, evacuation & relief camps',
                          tint: '#e6eaee',
                          dot: '#485a6d',
                          variant: 'steps',
                        },
                      ].map((uc, idx) => (
                        <button
                          key={uc.key}
                          type="button"
                          onClick={() => navigateCategory(uc.key)}
                          className="mega-item-stagger group text-left rounded-xl p-3 bg-white/45 hover:bg-white/90 border border-transparent hover:border-[#cbd5e1]/80 transition-all duration-150 cursor-pointer"
                          style={{ animationDelay: `${idx * 25}ms` }}
                        >
                          <p className="text-[13px] font-semibold text-[#1b2430] group-hover:text-[#2a5c45] transition-colors">
                            {uc.title}
                          </p>
                          <p className="text-[11.5px] text-[#4b5668] mt-0.5 leading-snug">
                            {uc.desc}
                          </p>
                          <div className="mt-2">
                            <IsoUseCaseSvg tint={uc.tint} dot={uc.dot} variant={uc.variant} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Right Column: By Team / By Scale + By Field Module */}
                  <div className="col-span-5 flex flex-col justify-between bg-white/30">
                    <div className="p-5 border-b border-[#d6dde7]/70 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-2.5">
                          by role
                        </p>
                        <div className="space-y-1.5">
                          {[
                            { label: 'Coordinators', icon: Users, action: onEnter },
                            { label: 'Dispatch Leads', icon: Activity, action: () => navigateWorkbench('whatsapp') },
                            { label: 'Field Volunteers', icon: CheckCircle2, action: () => navigateWorkbench('proof') },
                          ].map((r) => {
                            const Icon = r.icon;
                            return (
                              <button
                                key={r.label}
                                type="button"
                                onClick={r.action}
                                className="w-full group flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/85 transition-colors text-left cursor-pointer"
                              >
                                <span className="w-7 h-7 rounded-lg border border-[#d6dde7] bg-white/80 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0">
                                  <Icon size={13} />
                                </span>
                                <span className="text-xs font-medium text-[#1b2430]">{r.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-2.5">
                          by scale
                        </p>
                        <div className="space-y-1.5">
                          {[
                            { label: 'Ward Pilot', icon: MapPin, action: () => navigateSection('lifecycle') },
                            { label: 'District NGO', icon: GitBranch, action: () => navigateSection('architecture') },
                            { label: 'City Network', icon: Globe, action: onEnter },
                          ].map((s) => {
                            const Icon = s.icon;
                            return (
                              <button
                                key={s.label}
                                type="button"
                                onClick={s.action}
                                className="w-full group flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/85 transition-colors text-left cursor-pointer"
                              >
                                <span className="w-7 h-7 rounded-lg border border-[#d6dde7] bg-white/80 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0">
                                  <Icon size={13} />
                                </span>
                                <span className="text-xs font-medium text-[#1b2430]">{s.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="p-5">
                      <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-2.5">
                        by field module
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { label: 'Places Search', icon: MapPin, action: onEnter },
                          { label: 'Routes Polyline', icon: Route, action: () => navigateWorkbench('map') },
                          { label: 'Maps Grounding', icon: Compass, action: onEnter },
                          { label: 'Ward Advisories', icon: Globe, action: onEnter },
                          { label: '5 km Hotspots', icon: Activity, action: () => navigateWorkbench('map') },
                          { label: 'Zero-PII CSV', icon: FileSpreadsheet, action: () => navigateSection('lifecycle') },
                        ].map((m) => {
                          const Icon = m.icon;
                          return (
                            <button
                              key={m.label}
                              type="button"
                              onClick={m.action}
                              className="group flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/85 transition-colors text-left cursor-pointer"
                            >
                              <span className="w-7 h-7 rounded-lg border border-[#d6dde7] bg-white/80 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0">
                                <Icon size={13} />
                              </span>
                              <span className="text-xs font-medium text-[#1b2430] whitespace-nowrap">{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. ARCHITECTURE MEGA-MENU (Knock Image 3 layout) */}
              {openMenu === 'architecture' && (
                <div>
                  <div className="p-6 border-b border-[#d6dde7]/70">
                    <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-3.5">
                      engineering &amp; verification
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        {
                          title: 'Multilingual Triage',
                          desc: 'Gemini schema extraction with <0.5 ms fallback',
                          icon: Bot,
                          action: () => navigateSection('architecture', 'ai'),
                        },
                        {
                          title: 'Priority Formula',
                          desc: 'Deterministic severity + log10(people affected)',
                          icon: BarChart3,
                          action: () => navigateSection('architecture', 'score'),
                        },
                        {
                          title: 'Verified Coordinates',
                          desc: 'Auto-holds approximate pins before dispatch',
                          icon: MapPin,
                          action: () => navigateSection('architecture', 'branch'),
                        },
                        {
                          title: 'Firebase & Security Rules',
                          desc: 'Google Sign-In + hardened Firestore access rules',
                          icon: ShieldCheck,
                          action: () => navigateSection('architecture', 'proof'),
                        },
                        {
                          title: 'Sequential Handover',
                          desc: '15 min auto-reassignment without double booking',
                          icon: Layers,
                          action: () => navigateSection('architecture', 'offer'),
                        },
                        {
                          title: 'Live Voice Copilot',
                          desc: 'Bidirectional 16kHz PCM audio WebSocket stream',
                          icon: Mic,
                          action: onEnter,
                        },
                      ].map((item, idx) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.title}
                            type="button"
                            onClick={item.action}
                            className="mega-item-stagger group flex items-start gap-3 p-2.5 rounded-xl hover:bg-white/85 transition-colors text-left cursor-pointer"
                            style={{ animationDelay: `${idx * 25}ms` }}
                          >
                            <span className="mt-0.5 w-8 h-8 rounded-lg border border-[#d6dde7] bg-white/85 group-hover:border-[#2a5c45]/40 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0 transition-colors">
                              <Icon size={15} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-semibold text-[#1b2430]">{item.title}</p>
                              <p className="text-[11px] text-[#4b5668] mt-0.5 leading-snug">{item.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-white/35">
                    <p className="text-[11px] font-mono tracking-wide text-[#8a94a6] mb-2.5">
                      quick jumps
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: '3D Stack View', icon: Layers, action: () => navigateSection('architecture') },
                        { label: 'Live Lifecycle', icon: Terminal, action: () => navigateSection('lifecycle') },
                        { label: 'User Manual', icon: BookOpen, action: onEnter },
                        { label: 'Enter Console', icon: ArrowRight, action: onEnter },
                      ].map((refItem) => {
                        const Icon = refItem.icon;
                        return (
                          <button
                            key={refItem.label}
                            type="button"
                            onClick={refItem.action}
                            className="group flex items-center gap-2 p-2 rounded-lg hover:bg-white/85 transition-colors text-left cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-lg border border-[#d6dde7] bg-white/85 group-hover:text-[#2a5c45] flex items-center justify-center text-[#4b5668] shrink-0">
                              <Icon size={13} />
                            </span>
                            <span className="text-xs font-medium text-[#1b2430] whitespace-nowrap">
                              {refItem.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Frosted-Glass Navigation Drawer (< md) */}
        {mobileOpen && (
          <div className="md:hidden mt-2 rounded-2xl bg-white/88 backdrop-blur-2xl border border-white/90 shadow-xl p-4 space-y-2 mega-menu-enter">
            {[
              {
                id: 'platform',
                title: 'Platform',
                items: [
                  { label: '3D Dispatch Tree', action: () => navigateSection('top') },
                  { label: 'Workflow Workbench', action: () => navigateWorkbench('workflow') },
                  { label: 'WhatsApp Dispatch', action: () => navigateWorkbench('whatsapp') },
                  { label: 'Live Maps & Hotspots', action: () => navigateWorkbench('map') },
                ],
              },
              {
                id: 'solutions',
                title: 'Use Cases',
                items: [
                  { label: 'Drinking Water Relief', action: () => navigateCategory('water') },
                  { label: 'Food & Ration Kits', action: () => navigateCategory('food') },
                  { label: 'Medical & First Aid', action: () => navigateCategory('medical') },
                  { label: 'Flood & Shelter Aid', action: () => navigateCategory('shelter') },
                ],
              },
              {
                id: 'architecture',
                title: 'Architecture',
                items: [
                  { label: 'Layered Execution Stack', action: () => navigateSection('architecture') },
                  { label: 'Lifecycle & Metrics', action: () => navigateSection('lifecycle') },
                  { label: 'Open Live Console', action: onEnter },
                ],
              },
            ].map((group) => {
              const expanded = mobileAccordion === group.id;
              return (
                <div key={group.id} className="rounded-xl border border-[#d6dde7]/70 bg-white/55 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMobileAccordion(expanded ? null : group.id)}
                    className="w-full min-h-[44px] px-3.5 flex items-center justify-between text-sm font-semibold text-[#1b2430]"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 ${expanded ? 'rotate-180 text-[#2a5c45]' : 'text-[#8a94a6]'}`}
                    />
                  </button>
                  {expanded && (
                    <div className="px-2 pb-2 space-y-1">
                      {group.items.map((sub) => (
                        <button
                          key={sub.label}
                          type="button"
                          onClick={sub.action}
                          className="w-full min-h-[44px] px-3 rounded-lg text-left text-xs font-medium text-[#4b5668] hover:bg-white hover:text-[#1b2430] transition-colors flex items-center justify-between"
                        >
                          <span>{sub.label}</span>
                          <ArrowRight size={12} className="text-[#8a94a6]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}

export default LandingNavbar;
