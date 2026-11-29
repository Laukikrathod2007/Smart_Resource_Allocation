import React, { useRef } from 'react';
import {
  motion as Motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];
const SPRING_SMOOTH = { stiffness: 150, damping: 26, mass: 0.25 };

/**
 * 1. Top hairline scroll-progress indicator driven smoothly by page scroll.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <Motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[60] origin-left bg-gradient-to-r from-[#14171a] via-[#2a5c45] to-[#7c9082] pointer-events-none"
      style={{ scaleX }}
    />
  );
}

/**
 * 2. Line-by-line Masked Headline Reveal (Effect #4).
 * Splits an array of lines so each line glides cleanly upward inside an overflow mask.
 */
export function LineRevealHeadline({
  lines,
  className = '',
  style = {},
  as = 'h2',
  immediate = false,
}) {
  const Tag = as;
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const active = immediate || inView;

  return (
    <Tag ref={ref} className={className} style={style}>
      {lines.map((line, idx) => (
        <span key={line} className="block overflow-hidden pb-[0.06em]">
          <Motion.span
            className="block"
            initial={
              prefersReduced
                ? { y: '0%', opacity: 1 }
                : immediate
                ? { y: '35%', opacity: 0.01 }
                : { y: '65%', opacity: 0 }
            }
            animate={
              active || prefersReduced
                ? { y: '0%', opacity: 1 }
                : { y: '65%', opacity: 0 }
            }
            transition={{
              duration: prefersReduced ? 0 : 0.42,
              delay: prefersReduced ? 0 : idx * 0.075,
              ease: EASE_OUT_EXPO,
            }}
          >
            {line}
          </Motion.span>
        </span>
      ))}
    </Tag>
  );
}

/**
 * 3. Layered Parallax wrapper (Effect #1 & #7).
 * Applies smooth spring-damped scroll-linked Y/X translation using compositor transforms only.
 */
export function ParallaxLayer({ children, offsetY = 20, offsetX = 0, className = '' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [-offsetY, offsetY]);
  const rawX = useTransform(scrollYProgress, [0, 1], [-offsetX, offsetX]);
  const y = useSpring(rawY, SPRING_SMOOTH);
  const x = useSpring(rawX, SPRING_SMOOTH);

  return (
    <div ref={ref} className={className}>
      <Motion.div
        style={prefersReduced ? undefined : { y, x }}
        className="will-change-transform"
      >
        {children}
      </Motion.div>
    </div>
  );
}

/**
 * 4. 3D Card Zoom stage (Effect #3).
 * Spring-damped perspective tilt and scale expansion as the workbench enters center viewport.
 */
export function ZoomStage3D({ children, className = '' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 95%', 'start 28%'],
  });

  const rawScale = useTransform(scrollYProgress, [0, 1], [0.945, 1]);
  const rawRotateX = useTransform(scrollYProgress, [0, 1], [6, 0]);
  const rawY = useTransform(scrollYProgress, [0, 1], [22, 0]);
  const opacity = useTransform(scrollYProgress, [0, 0.4], [0.84, 1]);

  const scale = useSpring(rawScale, SPRING_SMOOTH);
  const rotateX = useSpring(rawRotateX, SPRING_SMOOTH);
  const y = useSpring(rawY, SPRING_SMOOTH);

  return (
    <div ref={ref} className={className} style={{ perspective: '1250px' }}>
      <Motion.div
        style={
          prefersReduced
            ? undefined
            : {
                scale,
                rotateX,
                y,
                opacity,
                transformOrigin: 'center top',
              }
        }
        className="will-change-transform"
      >
        {children}
      </Motion.div>
    </div>
  );
}

/**
 * 5. Dual-Track Scroll-Scrubbed Sideways Text Strip (Effect #5).
 * Counter-scrolls two architectural mono rows horizontally in proportion to vertical page scroll.
 */
export function SidewaysScrollTrack({ items, secondaryItems = null }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawX1 = useTransform(scrollYProgress, [0, 1], ['4%', '-14%']);
  const rawX2 = useTransform(scrollYProgress, [0, 1], ['-12%', '4%']);
  const x1 = useSpring(rawX1, { stiffness: 160, damping: 30, mass: 0.25 });
  const x2 = useSpring(rawX2, { stiffness: 160, damping: 30, mass: 0.25 });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="overflow-hidden py-3 mb-8 border-y border-[#e0e2dd] select-none space-y-2"
      style={{
        WebkitMaskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
        maskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
      }}
    >
      <Motion.div
        style={prefersReduced ? undefined : { x: x1 }}
        className="flex items-center gap-6 whitespace-nowrap will-change-transform"
      >
        {items.map((item, idx) => (
          <React.Fragment key={`${item}-${idx}`}>
            <span className="text-xs font-mono tracking-wide text-[#565e68]">
              {item}
            </span>
            <span className="w-1 h-1 rotate-45 bg-[#2a5c45]/60 shrink-0" />
          </React.Fragment>
        ))}
      </Motion.div>

      {secondaryItems && (
        <Motion.div
          style={prefersReduced ? undefined : { x: x2 }}
          className="flex items-center gap-6 whitespace-nowrap will-change-transform"
        >
          {secondaryItems.map((item, idx) => (
            <React.Fragment key={`${item}-${idx}`}>
              <span className="text-[11px] font-mono tracking-wide text-[#7f8791]">
                {item}
              </span>
              <span className="w-1 h-1 rotate-45 bg-[#9aa0a6]/70 shrink-0" />
            </React.Fragment>
          ))}
        </Motion.div>
      )}
    </div>
  );
}

/**
 * 6. Atmospheric Gradient Veil layered smoothly over the architectural grid.
 * Multi-depth sunlit alabaster and muted mineral-sage washes drifting smoothly on scroll.
 */
export function AtmosphericGridGradient() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const topOrbY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const midOrbY = useTransform(scrollYProgress, [0, 1], ['6%', '-18%']);
  const lowOrbY = useTransform(scrollYProgress, [0, 1], ['-4%', '14%']);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <Motion.div
        style={{
          y: prefersReduced ? 0 : topOrbY,
          background:
            'radial-gradient(closest-side, rgba(255, 255, 255, 0.92), rgba(226, 236, 230, 0.42) 55%, transparent 100%)',
        }}
        className="absolute -top-36 left-[10%] w-[780px] h-[560px] rounded-full blur-3xl will-change-transform"
      />
      <Motion.div
        style={{
          y: prefersReduced ? 0 : midOrbY,
          background:
            'radial-gradient(closest-side, rgba(214, 224, 229, 0.38), rgba(226, 235, 229, 0.25) 55%, transparent 100%)',
        }}
        className="absolute top-[34%] right-[5%] w-[660px] h-[520px] rounded-full blur-3xl will-change-transform"
      />
      <Motion.div
        style={{
          y: prefersReduced ? 0 : lowOrbY,
          background:
            'radial-gradient(closest-side, rgba(225, 234, 228, 0.36), rgba(235, 238, 236, 0.22) 60%, transparent 100%)',
        }}
        className="absolute top-[72%] left-[18%] w-[580px] h-[440px] rounded-full blur-3xl will-change-transform"
      />
    </div>
  );
}

/**
 * 7. Scroll-Minimize Perspective Stage for the Hero showcase.
 * Spring-damped scale + subtle perspective recede as the user scrolls down into the workspace.
 */
export function ScrollMinimizeStage({ children, className = '' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  const rawScale = useTransform(scrollYProgress, [0, 0.85], [1, 0.935]);
  const rawY = useTransform(scrollYProgress, [0, 0.85], [0, 28]);
  const rawRotateX = useTransform(scrollYProgress, [0, 0.85], [0, 3.5]);
  const opacity = useTransform(scrollYProgress, [0, 0.92], [1, 0.78]);

  const scale = useSpring(rawScale, SPRING_SMOOTH);
  const y = useSpring(rawY, SPRING_SMOOTH);
  const rotateX = useSpring(rawRotateX, SPRING_SMOOTH);

  return (
    <div ref={ref} className={className} style={{ perspective: '1400px' }}>
      <Motion.div
        style={
          prefersReduced
            ? undefined
            : {
                scale,
                y,
                rotateX,
                opacity,
                transformOrigin: 'center top',
              }
        }
        className="will-change-transform"
      >
        {children}
      </Motion.div>
    </div>
  );
}

/**
 * 8. Minimal Architectural Band Divider with 7-column hairline grid & scroll-rotating corner diamonds.
 */
export function ArchitecturalBandDivider() {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rotate = useTransform(scrollYProgress, [0, 1], [45, 225]);
  const barX = useTransform(scrollYProgress, [0, 1], ['-18%', '118%']);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative h-9 sm:h-11 border-y border-[#e0e2dd] arch-band-grid bg-[#f6f7f5]/55 overflow-visible"
    >
      {/* Subtle traveling hairline glint along the top rail on scroll */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <Motion.div
          style={prefersReduced ? undefined : { x: barX }}
          className="h-full w-28 bg-gradient-to-r from-transparent via-[#2a5c45]/10 to-transparent"
        />
      </div>
      {[
        '-top-[3.5px] -left-[3.5px]',
        '-top-[3.5px] -right-[3.5px]',
        '-bottom-[3.5px] -left-[3.5px]',
        '-bottom-[3.5px] -right-[3.5px]',
      ].map((posClass) => (
        <Motion.span
          key={posClass}
          style={prefersReduced ? { rotate: 45 } : { rotate }}
          className={`absolute ${posClass} w-[7px] h-[7px] bg-[#9aa0a6] ring-2 ring-[#f6f7f5]`}
        />
      ))}
    </div>
  );
}

/**
 * 9. Scroll-Scrubbed Isometric Stack Fan (Effect #8).
 * Fans stacked planes open in depth as the section enters center viewport.
 */
export function ScrollIsometricLayer({ index, total, progress, children, className = '' }) {
  const prefersReduced = useReducedMotion();
  const mid = (total - 1) / 2;
  const spreadStart = (mid - index) * 14;
  const rawY = useTransform(progress, [0, 0.65], [spreadStart, 0]);
  const rawScale = useTransform(progress, [0, 0.65], [0.955, 1]);
  const y = useSpring(rawY, SPRING_SMOOTH);
  const scale = useSpring(rawScale, SPRING_SMOOTH);

  return (
    <Motion.div
      style={prefersReduced ? undefined : { y, scale }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </Motion.div>
  );
}

/**
 * 10. Scroll-Triggered Stagger Reveal & Depth Lift for card grids and showcase banners.
 */
export function ScrollDepthReveal({ children, delay = 0, className = '', yOffset = 12 }) {
  const prefersReduced = useReducedMotion();

  return (
    <Motion.div
      initial={prefersReduced ? false : { opacity: 0.65, y: yOffset, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.02 }}
      transition={{
        duration: prefersReduced ? 0 : 0.42,
        delay: prefersReduced ? 0 : delay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
    >
      {children}
    </Motion.div>
  );
}

/**
 * 11. Scroll-Linked Parallax Stage for the Stippled Botanical Footer Horizon.
 */
export function ScrollHorizonLift({ children, className = '' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end end'],
  });

  const rawY = useTransform(scrollYProgress, [0, 1], [24, 0]);
  const rawScale = useTransform(scrollYProgress, [0, 1], [1.03, 1]);
  const y = useSpring(rawY, SPRING_SMOOTH);
  const scale = useSpring(rawScale, SPRING_SMOOTH);

  return (
    <div ref={ref} className={className}>
      <Motion.div
        style={prefersReduced ? undefined : { y, scale, transformOrigin: 'center bottom' }}
        className="w-full h-full will-change-transform"
      >
        {children}
      </Motion.div>
    </div>
  );
}
