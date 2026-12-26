"use client";

import * as React from "react";

/* ------------------------------------------------------------------ */
/*  Nimbus Icons                                                       */
/* ------------------------------------------------------------------ */

const NimbusIcons = {
  home: (p: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path
        d="M12 2.5L20.5 9.5V20.5H14.5V15C14.5 13.6193 13.3807 12.5 12 12.5C10.6193 12.5 9.5 13.6193 9.5 15V20.5H3.5V9.5L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  globe: (p: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M2.5 12H21.5M12 2.5C14.5 4.8 16 8.2 16 12C16 15.8 14.5 19.2 12 21.5M12 2.5C9.5 4.8 8 8.2 8 12C8 15.8 9.5 19.2 12 21.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  ),
  plane: (p: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path
        d="M21 3L3 10.5L10 13.5L13.5 20.5L21 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 13.5L14.5 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  drop: (p: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path
        d="M12 2.5C12 2.5 5.5 9 5.5 14.5C5.5 18.1 8.4 21 12 21C15.6 21 18.5 18.1 18.5 14.5C18.5 9 12 2.5 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  user: (p: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <circle cx="12" cy="8" r="4.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4 20.5C4 16.9 7.6 14 12 14C16.4 14 20 16.9 20 20.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  ),
};

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const DEFAULT_ITEMS: LiquidNavItem[] = [
  { label: "Home", icon: <NimbusIcons.home />, fx: "glow", href: "#" },
  { label: "Explore", icon: <NimbusIcons.globe />, fx: "spin", href: "#" },
  { label: "Flights", icon: <NimbusIcons.plane />, fx: "plane", href: "#" },
  { label: "Weather", icon: <NimbusIcons.drop />, fx: "drop", href: "#" },
  { label: "Profile", icon: <NimbusIcons.user />, fx: "pop", href: "#" },
];

const PAD = 6;
const GAP = 4;

const NIMBUS_CSS = `
.nimbus-nav{
  --n-h: 42px;
  --n-fg: #0B132B;
  --n-fg-soft: rgba(11,19,43,0.62);
  --n-tint: rgba(255,255,255,0.14);
  --n-rim: rgba(255,255,255,0.70);
  --n-shadow: rgba(0,40,90,0.50);
  --n-shine: rgba(255,255,255,0.95);
  --n-key: rgba(255,255,255,0.6);
  --n-key2: rgba(255,255,255,0.22);
  --n-edge: rgba(255,255,255,0.85);
  --n-glass-a1: 0.30;
  --n-glass-a2: 0.16;
  --n-glass-a3: 0.10;
  --n-glass-a4: 0.05;
  --n-glass-sat: 1.5;
  --n-water-a: 0.42;
  --n-water-b: 0.24;
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: ${GAP}px;
  height: calc(var(--n-h) + ${PAD * 2}px);
  padding: ${PAD}px;
  border-radius: 27px;
  color: var(--n-fg);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: -0.01em;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  isolation: isolate;
  transition: color .35s ease;
  max-width: 100%;
}
.nimbus-nav[data-tone="dark"] .nimbus-water-wrap,
.nimbus-nav[data-tone="dark"] .nimbus-rainbow-overlay{ display: none; }
.nimbus-nav[data-tone="dark"]{
  --n-fg: #F4F6FA;
  --n-fg-soft: rgba(244,246,250,0.64);
  --n-tint: rgba(40,60,90,0.16);
  --n-rim: rgba(255,255,255,0.22);
  --n-shadow: rgba(0,10,25,0.55);
  --n-shine: rgba(255,255,255,0.55);
  --n-key: rgba(255,255,255,0.30);
  --n-key2: rgba(255,255,255,0.12);
  --n-edge: rgba(255,255,255,0.32);
  --n-glass-a1: 0.10;
  --n-glass-a2: 0.06;
  --n-glass-a3: 0.04;
  --n-glass-a4: 0.018;
  --n-glass-sat: 1.35;
  --n-water-a: 0.34;
  --n-water-b: 0.18;
}
.nimbus-nav svg{ display:block; }
.nimbus-glass{
  position:absolute;
  inset:0;
  border-radius:inherit;
  overflow:hidden;
  z-index:0;
  box-shadow:
    0 20px 50px -14px var(--n-shadow),
    0 4px 12px -4px rgba(0,0,0,0.22),
    inset 0 0 0 1px var(--n-rim),
    inset 0 1px 0 0 var(--n-shine),
    inset 0 -1px 0 1px var(--n-edge);
  pointer-events:none;
}
.nimbus-glass-lens{
  position:absolute;
  inset:0;
  z-index:1;
  border-radius:inherit;
  backdrop-filter: blur(20px) saturate(var(--n-glass-sat)) brightness(1.04);
  -webkit-backdrop-filter: blur(20px) saturate(var(--n-glass-sat)) brightness(1.04);
  background: linear-gradient(180deg,
    rgba(255,255,255,var(--n-glass-a1)) 0%,
    rgba(255,255,255,var(--n-glass-a2)) 30%,
    rgba(255,255,255,var(--n-glass-a3)) 65%,
    rgba(255,255,255,var(--n-glass-a4)) 100%);
}
.nimbus-rainbow-overlay{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:2;
  background: linear-gradient(110deg,
    transparent 0%, rgba(0,220,255,0.06) 20%, rgba(255,255,255,0.15) 45%,
    rgba(255,180,0,0.08) 75%, transparent 100%);
  mix-blend-mode: screen;
  opacity: .7;
}
.nimbus-rim-light{
  position:absolute;
  top: 0;
  left: 10%;
  width: 80%;
  height: 1px;
  z-index: 3;
  background: linear-gradient(90deg, transparent, var(--n-key), transparent);
  pointer-events:none;
  mix-blend-mode: overlay;
}
.nimbus-rim-bottom{
  position:absolute;
  bottom: 0;
  left: 15%;
  width: 70%;
  height: 1px;
  z-index: 3;
  background: linear-gradient(90deg, transparent, var(--n-key2), transparent);
  pointer-events:none;
  mix-blend-mode: overlay;
}
.nimbus-water-wrap{
  position:absolute;
  inset:0;
  border-radius:inherit;
  overflow:hidden;
  z-index:4;
  pointer-events:none;
  mix-blend-mode: overlay;
  opacity: .95;
}
.nimbus-water-css{
  position:absolute;
  inset:0;
  border-radius:inherit;
  background:
    radial-gradient(120% 160% at 15% 10%, rgba(255,255,255,${0.45}) 0%, transparent 45%),
    radial-gradient(90% 140% at 85% 90%, rgba(180,230,255,0.35) 0%, transparent 50%),
    radial-gradient(60% 80% at 50% 50%, rgba(255,255,255,0.15) 0%, transparent 70%);
}
.nimbus-water{
  position:absolute;
  inset:0;
  width:100%;
  height:100%;
  display:block;
  border-radius:inherit;
  opacity: var(--n-water-a);
  transition: opacity .4s ease;
}
.nimbus-item{
  position: relative;
  z-index: 6;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: var(--n-h);
  padding: 0 16px;
  border-radius: 21px;
  color: var(--n-fg-soft);
  text-decoration: none;
  border: none;
  background: transparent;
  cursor: pointer;
  font: inherit;
  letter-spacing: inherit;
  white-space: nowrap;
  overflow: hidden;
  transition: color .3s ease, transform .25s cubic-bezier(.34,1.56,.64,1);
  -webkit-font-smoothing: antialiased;
}
.nimbus-trailing{
  position: relative;
  z-index: 6;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: var(--n-h);
  padding: 0 2px;
}
.nimbus-item:hover{ color: var(--n-fg); }
.nimbus-item:active{ transform: scale(.97); }
.nimbus-item:focus{ outline: none; }
.nimbus-item:focus-visible{
  outline: 2px solid rgba(0,162,255,0.85);
  outline-offset: 2px;
}
.nimbus-item[data-active="true"]{
  color: var(--n-fg);
  font-weight: 600;
}
.nimbus-label{
  position: relative;
  z-index: 2;
  display: inline-block;
  transition: opacity .25s ease, transform .25s ease;
}
.nimbus-nav[data-compact="true"] .nimbus-label{
  opacity: 0;
  width: 0;
  margin-left: -8px;
  overflow: hidden;
  pointer-events: none;
  transform: translateX(-4px);
}
.nimbus-nav[data-compact="true"] .nimbus-item{
  padding: 0 13px;
  gap: 0;
}
.nimbus-nav[data-compact="true"] .nimbus-item[data-active="true"]{
  padding: 0 15px;
}
.nimbus-ico{
  position: relative;
  z-index: 2;
  width: 18px;
  height: 18px;
  flex: none;
  display: grid;
  place-items: center;
  transition: transform .3s cubic-bezier(.34,1.56,.64,1);
}
.nimbus-ico svg{ width: 18px; height: 18px; }
.nimbus-drop{
  position: absolute;
  z-index: 5;
  left: 0;
  top: 0;
  height: 42px;
  width: 100px;
  border-radius: 21px;
  pointer-events: none;
  background: linear-gradient(180deg,
    rgba(255,255,255,0.92) 0%,
    rgba(235,252,255,0.55) 35%,
    rgba(160,235,255,0.28) 65%,
    rgba(210,245,255,0.42) 100%);
  backdrop-filter: blur(14px) saturate(1.9) brightness(1.06);
  -webkit-backdrop-filter: blur(14px) saturate(1.9) brightness(1.06);
  box-shadow:
    0 6px 18px -4px rgba(0,110,180,0.22),
    0 2px 6px -1px rgba(0,60,120,0.12),
    0 0 0 1px rgba(255,255,255,0.75),
    inset 0 1px 0 0 rgba(255,255,255,0.95),
    inset 0 -2px 4px 0 rgba(80,170,230,0.16),
    inset 0 0 18px 0 rgba(150,220,255,0.18);
  transform-origin: center center;
  will-change: transform, width;
  overflow: hidden;
}
.nimbus-drop::before{
  content: "";
  position: absolute;
  inset: 2px 4px auto 4px;
  height: 45%;
  border-radius: 21px 21px 50% 50%;
  background: linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.05));
  pointer-events: none;
}
.nimbus-drop::after{
  content: "";
  position: absolute;
  left: 50%;
  bottom: -8px;
  width: 70%;
  height: 14px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(110,200,255,0.35), transparent 70%);
  pointer-events: none;
}
.nimbus-drop[data-tone="dark"]{
  background: linear-gradient(180deg,
    rgba(255,255,255,0.28) 0%,
    rgba(160,235,255,0.14) 40%,
    rgba(80,190,255,0.10) 70%,
    rgba(180,240,255,0.12) 100%);
  box-shadow:
    0 6px 18px -4px rgba(0,20,45,0.5),
    0 0 0 1px rgba(255,255,255,0.30),
    inset 0 1px 0 0 rgba(255,255,255,0.45),
    inset 0 0 16px 0 rgba(120,210,255,0.12);
}
.nimbus-drop[data-tone="dark"]::before{
  background: linear-gradient(180deg, rgba(255,255,255,0.35), rgba(255,255,255,0.03));
}

.nimbus-drop-blob{
  position: absolute;
  left: 0;
  top: 0;
  width: 64px;
  height: 64px;
  z-index: 5;
  pointer-events: none;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(255,255,255,0.55), rgba(150,220,255,0.18) 60%, transparent);
  mix-blend-mode: screen;
  filter: blur(6px);
  will-change: transform;
}
.nimbus-fx{
  position: absolute;
  inset: 0;
  z-index: 7;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
  display: grid;
  place-items: center;
}
.nimbus-fx span{
  display: block;
  position: absolute;
  border-radius: 50%;
  will-change: transform, opacity;
}

@media (max-width: 520px){
  .nimbus-nav:not([data-compact="false"]) .nimbus-label{
    opacity: 0;
    width: 0;
    margin-left: -8px;
    overflow: hidden;
    pointer-events: none;
    transform: translateX(-4px);
  }
  .nimbus-nav:not([data-compact="false"]) .nimbus-item{
    padding: 0 13px;
    gap: 0;
  }
  .nimbus-nav:not([data-compact="false"]) .nimbus-item[data-active="true"]{
    padding: 0 15px;
  }
}
`;

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface LiquidNavItem {
  label: string;
  ariaLabel?: string;
  href?: string;
  icon?: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  fx?:
    | "glow"
    | "spin"
    | "wash"
    | "pop"
    | "plane"
    | "drop"
    | "ripple"
    | "bubble"
    | "none";
}

export interface LiquidNavbarProps {
  items?: LiquidNavItem[];
  active?: number;
  defaultActive?: number;
  onChange?: (index: number, item: LiquidNavItem) => void;
  onAction?: (index: number, rect: DOMRect) => void;
  trailing?: React.ReactNode;
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const LiquidNavbar = React.forwardRef<HTMLElement, LiquidNavbarProps>(
  function LiquidNavbar(
    {
      items = DEFAULT_ITEMS,
      active,
      defaultActive = 0,
      onChange,
      onAction,
      trailing,
      tone = "light",
      compact,
      className = "",
      style,
    },
    ref
  ) {
    const [current, setCurrent] = React.useState(defaultActive);
    const activeIndex = active !== undefined ? active : current;

    const navRef = React.useRef<HTMLElement | null>(null);
    const itemRefs = React.useRef<(HTMLElement | null)[]>([]);
    const dropRef = React.useRef<HTMLDivElement>(null);
    const fxRef = React.useRef<HTMLDivElement>(null);
    const waterRef = React.useRef<HTMLCanvasElement>(null);
    const blobRef = React.useRef<HTMLDivElement>(null);

    const prevRect = React.useRef({ left: 0, width: 0 });
    const initialized = React.useRef(false);
    const animRef = React.useRef<number>(0);
    const rectRef = React.useRef<DOMRect | null>(null);

    const loop = React.useCallback(() => {
      if (!navRef.current) return;
      const r = navRef.current.getBoundingClientRect();
      rectRef.current = r;

      if (waterRef.current) {
        const c = waterRef.current;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(r.width * dpr);
        const h = Math.round(r.height * dpr);
        if (w > 0 && h > 0 && (c.width !== w || c.height !== h)) {
          c.width = w;
          c.height = h;
        }
      }
    }, []);

    React.useEffect(() => {
      loop();
      const ro = new ResizeObserver(loop);
      if (navRef.current) ro.observe(navRef.current);
      return () => ro.disconnect();
    }, [loop]);

    /* ---------------------------------- */
    /*  Measure                           */
    /* ---------------------------------- */
    const measure = React.useCallback(
      (index: number, immediate = false) => {
        const el = itemRefs.current[index];
        if (!el || !dropRef.current) return;

        const nav = navRef.current!;
        const navRect = nav.getBoundingClientRect();
        const itemRect = el.getBoundingClientRect();

        const left = itemRect.left - navRect.left;
        const width = itemRect.width;

        const prev = prevRect.current;
        const prevLeft = prev.left;
        const prevWidth = prev.width;
        prevRect.current = { left, width };

        const drop = dropRef.current;
        const wasHidden = prevWidth === 0;

        if (immediate || wasHidden || prevLeft === 0) {
          drop.style.transition = "none";
          drop.style.transform = `translate3d(${left}px, ${PAD}px, 0)`;
          drop.style.width = `${width}px`;
          drop.style.opacity = "1";
          drop.getBoundingClientRect();
          initialized.current = true;
          return;
        }

        const totalW = width + Math.abs(left - prevLeft) * 0.65;
        const originX = left < prevLeft ? 0 : totalW;
        const min = Math.min(prevLeft, left);

        drop.style.transition = "none";
        drop.style.transformOrigin = `${originX}px center`;
        drop.style.width = `${prevWidth}px`;
        drop.style.transform = `translate3d(${prevLeft}px, ${PAD}px, 0)`;
        drop.getBoundingClientRect();

        drop.style.transition =
          "transform 460ms cubic-bezier(0.16, 1, 0.3, 1), width 460ms cubic-bezier(0.16, 1, 0.3, 1)";

        requestAnimationFrame(() => {
          const stretched = totalW;
          drop.style.width = `${stretched}px`;
          drop.style.transform = `translate3d(${min}px, ${PAD}px, 0)`;

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              drop.style.width = `${width}px`;
              drop.style.transform = `translate3d(${left}px, ${PAD}px, 0)`;
              drop.style.transformOrigin = "";
            });
          });
        });
      },
      []
    );

    React.useLayoutEffect(() => {
      measure(activeIndex, !initialized.current);
      const t = window.setTimeout(() => measure(activeIndex, true), 80);
      return () => window.clearTimeout(t);
    }, [activeIndex, measure]);

    React.useEffect(() => {
      if (!navRef.current) return;
      const ro = new ResizeObserver(() => {
        loop();
        measure(activeIndex, true);
      });
      ro.observe(navRef.current);
      return () => ro.disconnect();
    }, [activeIndex, loop, measure]);

    React.useEffect(() => {
      const blob = blobRef.current;
      const drop = dropRef.current;
      const nav = navRef.current;
      if (!blob || !drop || !nav) return;
      if (tone === "dark") {
        blob.style.display = "none";
        return;
      }

      let x = 0;
      let y = 0;
      let first = true;

      const tick = () => {
        const nr = nav.getBoundingClientRect();
        const dr = drop.getBoundingClientRect();
        const tx = dr.width ? dr.left - nr.left + dr.width / 2 : nr.width / 2;
        const ty = dr.height ? dr.top - nr.top + dr.height / 2 : nr.height / 2;
        if (first) {
          x = tx;
          y = ty;
          first = false;
        }
        x += (tx - x) * 0.14;
        y += (ty - y) * 0.14;
        blob.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        blob.style.display = "block";
        animRef.current = requestAnimationFrame(tick);
      };

      animRef.current = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(animRef.current);
    }, [tone]);

    /* ---------------------------------- */
    /*  FX                                */
    /* ---------------------------------- */
    const playFx = React.useCallback((index: number) => {
      const item = itemRefs.current[index];
      const fx = fxRef.current;
      const nav = navRef.current;
      if (!item || !fx || !nav) return;

      const navRect = nav.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const cx = itemRect.left - navRect.left + itemRect.width / 2;
      const cy = itemRect.top - navRect.top + itemRect.height / 2;

      fx.innerHTML = "";

      const add = (el: HTMLElement, kf: Keyframe[], dur: number, delay = 0) => {
        el.animate(kf, { duration: dur, delay, easing: "cubic-bezier(0.16,1,0.3,1)", fill: "both" }).onfinish = () => el.remove();
        fx.appendChild(el);
      };

      if (index === 0) return;

      const type = items[index]?.fx;
      if (!type || type === "none") return;

      if (type === "bubble" || type === "ripple") {
        const ring = document.createElement("span");
        ring.style.cssText = `left:${cx}px;top:${cy}px;width:12px;height:12px;margin-left:-6px;margin-top:-6px;border:1.5px solid currentColor;opacity:0.35;`;
        add(ring, [
          { transform: "scale(0.4)", opacity: 0.5 },
          { transform: "scale(3.2)", opacity: 0 },
        ], 700);
        return;
      }

      if (type === "glow") {
        const g = document.createElement("span");
        g.style.cssText = `left:${cx - 24}px;top:${cy - 24}px;width:48px;height:48px;background:radial-gradient(circle, rgba(255,255,255,0.85), transparent 70%);mix-blend-mode:screen;`;
        add(g, [
          { transform: "scale(0.3)", opacity: 0.75 },
          { transform: "scale(2.2)", opacity: 0 },
        ], 700);
        return;
      }

      if (type === "spin") {
        const g = document.createElement("span");
        g.style.cssText = `left:${cx - 20}px;top:${cy - 20}px;width:40px;height:40px;border:1.5px solid rgba(255,255,255,0.65);border-top-color:transparent;`;
        add(g, [
          { transform: "rotate(0deg) scale(0.6)", opacity: 0.65 },
          { transform: "rotate(220deg) scale(1.6)", opacity: 0 },
        ], 760);
        return;
      }

      if (type === "wash") {
        const g = document.createElement("span");
        g.style.cssText = `left:0;top:0;width:100%;height:100%;border-radius:inherit;background:linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent);`;
        add(g, [
          { transform: "translateX(-100%)", opacity: 0.5 },
          { transform: "translateX(100%)", opacity: 0 },
        ], 750);
        return;
      }

      if (type === "pop") {
        const g = document.createElement("span");
        g.style.cssText = `left:${cx - 18}px;top:${cy - 18}px;width:36px;height:36px;background:radial-gradient(circle, rgba(255,255,255,0.75), rgba(255,255,255,0.08) 60%, transparent);mix-blend-mode:screen;`;
        add(g, [
          { transform: "scale(0)", opacity: 0.9 },
          { transform: "scale(2.4)", opacity: 0 },
        ], 650);
        return;
      }

      if (type === "plane") {
        const g = document.createElement("span");
        g.style.cssText = `left:${cx - 12}px;top:${cy - 12}px;width:24px;height:2px;border-radius:2px;background:linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.8), rgba(255,255,255,0));`;
        add(g, [
          { transform: "translateX(-28px) scaleX(0.4)", opacity: 0 },
          { transform: "translateX(0px) scaleX(1)", opacity: 0.75, offset: 0.4 },
          { transform: "translateX(36px) scaleX(0.3)", opacity: 0 },
        ], 750);
        return;
      }

      if (type === "drop") {
        const g = document.createElement("span");
        g.style.cssText = `left:${cx - 8}px;top:${cy - 8}px;width:16px;height:16px;background:radial-gradient(circle, rgba(255,255,255,0.85), rgba(160,230,255,0.35) 55%, transparent);mix-blend-mode:screen;`;
        add(g, [
          { transform: "translateY(-14px) scale(0.4)", opacity: 0 },
          { transform: "translateY(0px) scale(1.1)", opacity: 0.9, offset: 0.4 },
          { transform: "translateY(22px) scale(2.4)", opacity: 0 },
        ], 700);
        return;
      }
    }, [items]);

    const select = (i: number) => {
      if (i !== current) {
        setCurrent(i);
        onChange?.(i, items[i]);
        measure(i);
        playFx(i);
        sound.play(i, items[i]?.fx);
        const el = itemRefs.current[i];
        if (el) onAction?.(i, el.getBoundingClientRect());
      }
    };

    /* ---------------------------------- */
    /*  WebGL water                       */
    /* ---------------------------------- */
    React.useEffect(() => {
      const canvas = waterRef.current;
      if (!canvas || tone === "dark") return;

      const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
      if (!gl) return;

      const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

      const FRAG = `
        precision highp float;
        uniform float uT; uniform vec2 uM; uniform vec2 uR;
        void main(){
          vec2 p = gl_FragCoord.xy / uR - vec2(0.5);
          float t = uT * 0.55;
          vec2 q = vec2(0.0);
          for(int i=0;i<3;i++){
            float fi = float(i);
            q.x += sin(p.y * (7.0 + fi*3.0) + t*1.4 + uM.x*2.0) * 0.012;
            q.y += cos(p.x * (6.0 + fi*2.5) - t*1.1 + uM.y*2.0) * 0.012;
          }
          float d = length(p * vec2(1.6, 2.6));
          float ring = sin(d * 24.0 - t * 3.0) * 0.5 + 0.5;
          float glint = smoothstep(0.55, 1.0, ring) * 0.9;
          vec3 col = mix(vec3(0.35,0.72,1.0), vec3(0.95,0.99,1.0), glint);
          float a = glint * 0.42 + 0.06;
          gl_FragColor = vec4(col * a, a);
        }`;

      const sh = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const vs = sh(gl.VERTEX_SHADER, VERT);
      const fs = sh(gl.FRAGMENT_SHADER, FRAG);
      const prog = gl.createProgram()!;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const uT = gl.getUniformLocation(prog, "uT");
      const uM = gl.getUniformLocation(prog, "uM");
      const uR = gl.getUniformLocation(prog, "uR");

      let raf = 0;
      let t0 = performance.now();
      let mx = 0;
      let my = 0;

      const render = (now: number) => {
        const c = canvas;
        gl.viewport(0, 0, c.width, c.height);
        const r = canvas.getBoundingClientRect();
        mx += ((mouse.x - mx) * 0.06);
        my += ((mouse.y - my) * 0.06);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(uT, (now - t0) / 1000);
        gl.uniform2f(uM, mx, my);
        gl.uniform2f(uR, r.width, r.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        raf = requestAnimationFrame(render);
      };
      raf = requestAnimationFrame(render);

      return () => cancelAnimationFrame(raf);
    }, [tone]);

    /* ---------------------------------- */
    /*  Global pointer                    */
    /* ---------------------------------- */
    React.useEffect(() => {
      const nav = navRef.current;
      if (!nav || tone === "dark") return;

      const bgState = { x: 0, y: 0, target: 0 };
      const bgEl = document.createElement("div");
      bgEl.className = "nimbus-rim-light";
      bgEl.style.cssText = "height:2px;filter:blur(0.5px);opacity:0;";
      nav.appendChild(bgEl);

      let raf = 0;
      const onMove = (e: PointerEvent) => {
        const r = nav.getBoundingClientRect();
        const inX = e.clientX >= r.left - 40 && e.clientX <= r.right + 40;
        const inY = e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40;

        if (inX && inY) {
          bgState.target = 1;
          const relX = (e.clientX - r.left) / r.width;
          const relY = (e.clientY - r.top) / r.height;
          bgEl.style.left = `${relX * 100}%`;
          bgEl.style.top = `${Math.max(0, relY * 100 - 30)}%`;
        } else {
          bgState.target = 0;
        }

        const item = (e.target as Element)?.closest?.(".nimbus-item") as HTMLElement | null;
        if (item) {
          bgEl.style.left = `${((e.clientX - r.left) / r.width) * 100}%`;
          bgEl.style.top = `${Math.max(0, ((e.clientY - r.top) / r.height) * 100 - 10)}%`;
        }
      };

      const tick = () => {
        bgState.x += (bgState.target - bgState.x) * 0.08;
        bgEl.style.opacity = String(bgState.x * 0.9);
        raf = requestAnimationFrame(tick);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      raf = requestAnimationFrame(tick);

      return () => {
        window.removeEventListener("pointermove", onMove);
        cancelAnimationFrame(raf);
        bgEl.remove();
      };
    }, [tone]);

    /* ---------------------------------- */
    /*  Smooth mouse                      */
    /* ---------------------------------- */
    React.useEffect(() => {
      const nav = navRef.current;
      if (!nav) return;

      const onMove = (e: PointerEvent) => {
        const r = nav.getBoundingClientRect();
        mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        mouse.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => window.removeEventListener("pointermove", onMove);
    }, []);

    /* ---------------------------------- */
    /*  Render                            */
    /* ---------------------------------- */
    return (
      <nav
        ref={(el) => {
          navRef.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) (ref as React.MutableRefObject<HTMLElement | null>).current = el;
        }}
        className={`nimbus-nav ${className}`}
        data-tone={tone}
        data-compact={compact === undefined ? undefined : String(compact)}
        style={style}
        aria-label="Main navigation"
        onPointerEnter={() => sound.resume()}
      >
        <style dangerouslySetInnerHTML={{ __html: NIMBUS_CSS }} />

        <div className="nimbus-glass" />
        <div className="nimbus-glass-lens" />
        <div className="nimbus-rainbow-overlay" />
        <div className="nimbus-rim-light" />
        <div className="nimbus-rim-bottom" />

        <div className="nimbus-water-wrap">
          <div className="nimbus-water-css" />
          <canvas ref={waterRef} className="nimbus-water" />
        </div>

        {items.map((it, i) => {
          const props = {
            className: "nimbus-item",
            "data-active": i === activeIndex ? "true" : "false",
            onPointerDown: () => sound.resume(),
            onClick: (e: React.MouseEvent) => {
              it.onClick?.(e);
              if (e.defaultPrevented) return;
              if (active !== undefined) {
                onChange?.(i, it);
                measure(i);
                playFx(i);
                sound.play(i, it.fx);
                const el = itemRefs.current[i];
                if (el) onAction?.(i, el.getBoundingClientRect());
              } else {
                select(i);
              }
            },
          };

          const content = (
            <>
              <span className="nimbus-ico">{it.icon}</span>
              <span className="nimbus-label">{it.label}</span>
            </>
          );

          return it.href ? (
            <a key={i} href={it.href} {...(props as any)} aria-label={it.ariaLabel ?? it.label}>
              {content}
            </a>
          ) : (
            <button key={i} type="button" {...(props as any)} aria-label={it.ariaLabel ?? it.label}>
              {content}
            </button>
          );
        })}

        {trailing ? <div className="nimbus-trailing">{trailing}</div> : null}

        <div ref={dropRef} className="nimbus-drop" data-tone={tone} style={{ opacity: 0 }} />
        <div ref={fxRef} className="nimbus-fx" />
        <div ref={blobRef} className="nimbus-drop-blob" style={{ display: "none" }} />
      </nav>
    );
  }
);

/* ------------------------------------------------------------------ */
/*  Sound + Mouse + Loop + Animation helpers                           */
/* ------------------------------------------------------------------ */

const mouse = { x: 0, y: 0 };

const sound = {
  ctx: null as AudioContext | null,
  resume() {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch {}
  },
  play(i: number, fx?: string) {
    try {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== "running") return;
      const fast = fx === "plane" || fx === "wash";
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(420 + i * 40, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(fast ? 880 : 260, ctx.currentTime + 0.15);
      g.gain.setValueAtTime(0.03, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (fast ? 0.22 : 0.18));
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.24);
    } catch {}
  },
};

export { LiquidNavbar as Component };
export { LiquidNavbar };
export default LiquidNavbar;
