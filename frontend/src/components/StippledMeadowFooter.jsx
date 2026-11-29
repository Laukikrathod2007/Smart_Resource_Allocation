import React, { useEffect, useRef } from 'react';
import { BarChart3, Cpu, Globe, MapPin, MessageSquare, ShieldCheck } from 'lucide-react';
import { ScrollHorizonLift } from './MotionPrimitives';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOOTER_COLUMNS = [
  {
    heading: 'product',
    links: [
      { label: '3D System Tree', href: '#top' },
      { label: 'Workflow Builder', href: '#workbench', tab: 'workflow' },
      { label: 'AI Triage Engine', href: '#workbench', tab: 'workflow' },
      { label: 'WhatsApp Dispatch', href: '#workbench', tab: 'whatsapp' },
      { label: 'Live Map & Hotspots', href: '#workbench', tab: 'map' },
      { label: 'Proof Verification', href: '#workbench', tab: 'proof' },
      { label: 'Pilot Metrics', href: '#lifecycle' },
    ],
  },
  {
    heading: 'solutions',
    links: [
      { label: 'Drinking Water Relief', href: '#simulator', cat: 'water' },
      { label: 'Food & Ration Runs', href: '#simulator', cat: 'food' },
      { label: 'Medical First Aid', href: '#simulator', cat: 'medical' },
      { label: 'Emergency Shelter', href: '#simulator', cat: 'shelter' },
      { label: 'Flood Rescue Dispatch', href: '#simulator', cat: 'rescue' },
      { label: 'Two-Week NGO Pilots', href: '#for-ngos' },
    ],
  },
  {
    heading: 'channels',
    links: [
      { label: 'WhatsApp Webhook', href: '#simulator' },
      { label: 'Web Intake Form', href: '#simulator' },
      { label: 'Field Worker Chat', href: '#simulator' },
      { label: 'English & Hinglish', href: '#simulator' },
      { label: 'Hindi & Marathi', href: '#simulator' },
      { label: 'Offline Fallback (<0.5ms)', href: '#architecture' },
    ],
  },
  {
    heading: 'architecture',
    links: [
      { label: 'Severity + Scale Scoring', href: '#architecture' },
      { label: 'Weighted Volunteer Match', href: '#architecture' },
      { label: '15-Min Auto-Handover', href: '#architecture' },
      { label: '5 km Hotspot Grid', href: '#architecture' },
      { label: '60 s Circuit Breaker', href: '#architecture' },
      { label: 'HMAC Phone Hashing', href: '#architecture' },
    ],
  },
  {
    heading: 'observability',
    links: [
      { label: 'Triage Branch Logs', href: '#lifecycle' },
      { label: 'Offer Status Timeline', href: '#lifecycle' },
      { label: 'Resolution Medians', href: '#lifecycle' },
      { label: 'Zero-PII CSV Export', href: '#lifecycle' },
      { label: 'Field Reliability', href: '#reliability' },
    ],
  },
  {
    heading: 'console',
    links: [
      { label: 'Open Live Workspace', action: 'console' },
      { label: 'Coordinator Sign-In', action: 'console' },
      { label: 'Volunteer Directory', action: 'console' },
      { label: 'Hotspot Radar', action: 'console' },
      { label: 'Emergency: Call 112', href: '#for-ngos' },
    ],
  },
];

function drawStippledLandscape(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const rand = mulberry32(20261128);

  // 1. Soft atmospheric alabaster -> pale sage wash
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#f6f7f5');
  skyGrad.addColorStop(0.32, '#f2f4f1');
  skyGrad.addColorStop(0.7, '#ebeeea');
  skyGrad.addColorStop(1, '#e1e8e3');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const ridgeY = (x, layer) => {
    const nx = x / width;
    if (layer === 0) return height * (0.24 + Math.sin(nx * 5.2 + 0.4) * 0.045 + Math.cos(nx * 9.5) * 0.018);
    if (layer === 1) return height * (0.37 + Math.cos(nx * 4.4 + 1.1) * 0.05 + Math.sin(nx * 8.2) * 0.02);
    if (layer === 2) return height * (0.54 + Math.sin(nx * 3.8 - 0.6) * 0.065 + Math.cos(nx * 7.1) * 0.015);
    return height * (0.73 + Math.cos(nx * 3.2 + 0.3) * 0.055);
  };

  // 2. Soft distant hills wash
  const fillHill = (layer, fillStyle) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      ctx.lineTo(x, ridgeY(x, layer));
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  };
  fillHill(0, 'rgba(222, 227, 222, 0.48)');
  fillHill(1, 'rgba(235, 238, 234, 0.72)');
  fillHill(2, 'rgba(218, 229, 222, 0.56)');

  // 3. Delicate stippled topographic contour tracks across slopes
  const trackCount = 14;
  for (let t = 0; t < trackCount; t++) {
    const baseRatio = 0.32 + (t / trackCount) * 0.65;
    const isSage = t % 4 === 0;
    ctx.fillStyle = isSage ? 'rgba(138, 163, 149, 0.38)' : 'rgba(127, 135, 145, 0.28)';
    const steps = Math.floor(width / 5);
    for (let s = 0; s < steps; s++) {
      if (rand() < 0.28) continue;
      const x = (s / steps) * width + (rand() - 0.5) * 2.5;
      const nx = x / width;
      const wave = Math.sin(nx * (3.4 + t * 0.12) + t * 0.6) * (10 + t * 1.4);
      const y = height * baseRatio + wave + (rand() - 0.5) * 2.2;
      const r = 0.55 + (t / trackCount) * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Helper to paint an organic pointillist tree/shrub cluster
  const paintBotanicalCluster = (cx, cy, radiusX, radiusY, palette, density, alphaScale = 1) => {
    const count = Math.floor(density);
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.62);
      const px = cx + Math.cos(ang) * dist * radiusX;
      const py = cy + Math.sin(ang) * dist * radiusY;
      const dotR = 0.7 + rand() * (1.2 + radiusX * 0.045);
      const col = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = (0.35 + rand() * 0.55) * alphaScale;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // 4. Distant misty skyline cypress & ridge foliage
  const mistyPalette = ['#949d98', '#a3b3aa', '#707b75', '#9ab3a4', '#7f998b'];
  const distantCount = Math.floor(width / 18);
  for (let i = 0; i < distantCount; i++) {
    const x = (i / distantCount) * width + (rand() - 0.5) * 18;
    const y = ridgeY(x, 0) - 4 + (rand() - 0.5) * 8;
    const h = 10 + rand() * 18;
    paintBotanicalCluster(x, y - h * 0.35, 5 + rand() * 7, h * 0.65, mistyPalette, 36, 0.42);
  }

  // 5. Midground rolling orchard hedgerows & curving tree lines
  const midPalette = ['#234233', '#2a5c45', '#3d6b54', '#557d69', '#1c3328', '#8aa897'];
  const hedgeBands = 5;
  for (let b = 0; b < hedgeBands; b++) {
    const bandT = b / (hedgeBands - 1);
    const shrubs = Math.floor(width / 38);
    for (let s = 0; s < shrubs; s++) {
      const x = (s / shrubs) * width + Math.sin(b * 2.1 + s) * 16 + (rand() - 0.5) * 14;
      const y =
        height * (0.4 + bandT * 0.48) +
        Math.sin((x / width) * 4.1 + b * 0.9) * 16 +
        (rand() - 0.5) * 12;

      const scale = 0.55 + bandT * 0.95;
      ctx.fillStyle = 'rgba(20, 23, 26, 0.38)';
      for (let k = 0; k < 6; k++) {
        ctx.fillRect(x + (rand() - 0.5) * 2.2, y - rand() * 14 * scale, 1.1, 1.8);
      }
      paintBotanicalCluster(
        x,
        y - 14 * scale,
        (9 + rand() * 8) * scale,
        (11 + rand() * 9) * scale,
        midPalette,
        52 * scale,
        0.55 + bandT * 0.32
      );
    }
  }

  // 6. Sweeping sunlit meadow stipples + foreground botanical banks
  const meadowPalette = ['#1c3328', '#2a5c45', '#3d6b54', '#557d69', '#8aa897', '#a6bdb0', '#b7c4bd', '#7f8791'];
  const totalMeadowDots = Math.min(9500, Math.floor(width * 6.4));
  for (let i = 0; i < totalMeadowDots; i++) {
    const x = rand() * width;
    const tY = Math.pow(rand(), 0.72);
    const y = height * 0.28 + tY * height * 0.72;
    const r = 0.55 + tY * 1.45 * rand();
    const colorIdx = Math.floor(rand() * meadowPalette.length);
    ctx.globalAlpha = 0.14 + tY * 0.52;
    ctx.fillStyle = meadowPalette[colorIdx];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 7. Foreground framing shrubs
  const fgPalette = ['#182921', '#234233', '#2a5c45', '#3d6b54', '#557d69', '#8aa897', '#14171a'];
  const corners = [
    [width * 0.06, height * 0.9, 64, 34],
    [width * 0.16, height * 0.94, 46, 26],
    [width * 0.79, height * 0.92, 58, 30],
    [width * 0.92, height * 0.89, 72, 36],
  ];
  for (const [cx, cy, rx, ry] of corners) {
    paintBotanicalCluster(cx, cy, rx, ry, fgPalette, 320, 0.88);
  }
}

export default function StippledMeadowFooter({ onEnter, onSelectTab, onSelectCategory }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    drawStippledLandscape(canvas);

    const observer = new ResizeObserver(() => {
      drawStippledLandscape(canvas);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const handleLinkClick = (e, link) => {
    if (link.action === 'console') {
      e.preventDefault();
      onEnter?.();
      return;
    }
    if (link.tab) {
      onSelectTab?.(link.tab);
    }
    if (link.cat) {
      onSelectCategory?.(link.cat);
    }
  };

  return (
    <footer className="relative z-10 border-t border-[#e0e2dd] bg-white pt-14 overflow-hidden">
      {/* 6-Column Architectural Sitemap */}
      <div className="max-w-[1320px] mx-auto px-6 sm:px-10 lg:px-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-8 pb-12">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading}>
              <p className="text-[11px] font-mono text-[#7f8791] mb-3.5">{col.heading}</p>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.href ? (
                      <a
                        href={link.href}
                        onClick={(e) => handleLinkClick(e, link)}
                        className="text-[13px] font-medium text-[#14171a] hover:text-[#2a5c45] transition-colors"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleLinkClick(e, link)}
                        className="text-[13px] font-medium text-[#14171a] hover:text-[#2a5c45] transition-colors text-left"
                      >
                        {link.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Middle Utility Strip */}
        <div className="py-5 border-t border-[#edf0ec] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-[#14171a]">
            <span className="inline-flex items-center gap-2.5 text-xs font-display font-bold mr-2">
              <img
                src="/assets/aistudio/Minimalist_Network_Hub_Logo_83395cd6.png"
                alt="Smart Resource"
                className="w-6 h-6 object-contain mix-blend-multiply shrink-0"
              />
              Smart Resource
            </span>
            <span className="h-4 w-px bg-[#e0e2dd] hidden sm:inline-block" aria-hidden="true" />
            <div className="flex items-center gap-3 text-[#4b5668]" aria-label="Supported platform modules">
              <MessageSquare size={15} />
              <Globe size={15} />
              <MapPin size={15} />
              <Cpu size={15} />
              <BarChart3 size={15} />
              <ShieldCheck size={15} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#8a94a6]">
            <span>Zero-PII CSV export</span>
            <span aria-hidden="true">/</span>
            <span>&lt;0.5 ms offline triage</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#4b5668]">Not an emergency service · Call 112</span>
          </div>
        </div>
      </div>

      {/* Full-Bleed High-DPI Painterly Stippled Botanical Horizon Artwork with gentle scroll lift */}
      <ScrollHorizonLift className="relative w-full h-56 sm:h-68 md:h-76 mt-2 select-none overflow-hidden" aria-hidden="true">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </ScrollHorizonLift>
    </footer>
  );
}
