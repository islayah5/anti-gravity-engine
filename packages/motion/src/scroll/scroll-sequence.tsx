/**
 * @module scroll-sequence
 * @description Apple-style image sequence driven by scroll position.
 * Renders frames to a sticky `<canvas>` element using GSAP ScrollTrigger.
 */

import {
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
  type CSSProperties,
} from 'react';
import { useReducedMotion } from '../providers/reduced-motion.js';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Props for {@link ScrollSequence}. */
export interface ScrollSequenceProps {
  /** Array of frame image URLs (in order). */
  images: string[];
  /** Height of the scroll container in vh units. @default 300 */
  scrollLength?: number;
  /** Number of frames to preload ahead of current. @default 10 */
  preload?: number;
  /** Canvas width in CSS pixels. @default window.innerWidth */
  width?: number;
  /** Canvas height in CSS pixels. @default window.innerHeight */
  height?: number;
  /** Extra class name on the outer container. */
  className?: string;
  /** Extra styles on the outer container. */
  style?: CSSProperties;
  /** Fired when all images have loaded. */
  onLoadComplete?: () => void;
}

/** Ref handle exposed by ScrollSequence. */
export interface ScrollSequenceHandle {
  /** The underlying canvas element. */
  canvas: HTMLCanvasElement | null;
  /** Jump to a specific frame index. */
  goToFrame: (index: number) => void;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

/**
 * Renders a scroll-driven image sequence to a `<canvas>`.
 *
 * Wraps the canvas in a tall scrollable container and uses GSAP ScrollTrigger
 * to map scroll progress → frame index. The canvas is `position: sticky` so it
 * stays in the viewport.
 *
 * @example
 * ```tsx
 * const frames = Array.from({ length: 120 }, (_, i) =>
 *   `/seq/frame-${String(i).padStart(4, '0')}.webp`,
 * );
 * <ScrollSequence images={frames} scrollLength={400} preload={20} />
 * ```
 */
export const ScrollSequence = forwardRef<ScrollSequenceHandle, ScrollSequenceProps>(
  function ScrollSequence(
    {
      images,
      scrollLength = 300,
      preload = 10,
      width,
      height,
      className,
      style,
      onLoadComplete,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const frameCache = useRef<Map<number, HTMLImageElement>>(new Map());
    const currentFrame = useRef(0);
    const reduced = useReducedMotion();

    // Expose imperative handle.
    useImperativeHandle(ref, () => ({
      canvas: canvasRef.current,
      goToFrame: (index: number) => {
        currentFrame.current = Math.max(0, Math.min(index, images.length - 1));
        drawFrame(currentFrame.current);
      },
    }));

    /** Draw a specific frame to the canvas. */
    function drawFrame(index: number) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const img = frameCache.current.get(index);
      if (!img || !img.complete) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Cover-fit the image into the canvas.
      const scale = Math.max(
        canvas.width / img.naturalWidth,
        canvas.height / img.naturalHeight,
      );
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;

      ctx.drawImage(img, x, y, w, h);
    }

    /** Progressively load images. */
    function loadImage(index: number): Promise<HTMLImageElement> {
      return new Promise((resolve, reject) => {
        if (frameCache.current.has(index)) {
          resolve(frameCache.current.get(index)!);
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.src = images[index];
        img.onload = () => {
          frameCache.current.set(index, img);
          resolve(img);
        };
        img.onerror = reject;
      });
    }

    /** Preload a window of frames around the current index. */
    async function preloadAround(center: number) {
      const start = Math.max(0, center - 2);
      const end = Math.min(images.length - 1, center + preload);
      const promises: Promise<HTMLImageElement>[] = [];
      for (let i = start; i <= end; i++) {
        if (!frameCache.current.has(i)) {
          promises.push(loadImage(i));
        }
      }
      await Promise.allSettled(promises);
    }

    // ---- Setup ScrollTrigger + canvas sizing ----
    useEffect(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      // Set canvas resolution to match CSS size (DPR aware).
      const dpr = window.devicePixelRatio || 1;
      const w = width ?? window.innerWidth;
      const h = height ?? window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr, dpr);

      // Reduced motion: show last frame statically.
      if (reduced) {
        loadImage(images.length - 1).then(() => drawFrame(images.length - 1));
        return;
      }

      // Load first frame immediately.
      loadImage(0).then(() => drawFrame(0));

      // Preload initial batch.
      preloadAround(0);

      // Preload ALL images in background for smooth playback.
      (async () => {
        for (let i = 0; i < images.length; i++) {
          await loadImage(i);
        }
        onLoadComplete?.();
      })();

      // GSAP ScrollTrigger
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gsap = (globalThis as any).gsap;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ScrollTrigger = (globalThis as any).ScrollTrigger ?? gsap?.ScrollTrigger;

      if (!gsap || !ScrollTrigger) {
        console.warn(
          '[@ag/motion] ScrollSequence requires GSAP + ScrollTrigger to be registered globally.',
        );
        return;
      }

      const obj = { frame: 0 };
      const tween = gsap.to(obj, {
        frame: images.length - 1,
        snap: 'frame',
        ease: 'none',
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          const frameIndex = Math.round(obj.frame);
          if (frameIndex !== currentFrame.current) {
            currentFrame.current = frameIndex;
            preloadAround(frameIndex);
            drawFrame(frameIndex);
          }
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [images, scrollLength, preload, width, height, reduced]);

    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          height: `${scrollLength}vh`,
          position: 'relative',
          ...style,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            position: 'sticky',
            top: 0,
            left: 0,
            width: width ?? '100vw',
            height: height ?? '100vh',
            display: 'block',
          }}
        />
      </div>
    );
  },
);
