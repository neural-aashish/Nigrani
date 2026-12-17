import { useIsFetching } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function GlobalQueryLoadingBar() {
  const isFetching = useIsFetching();
  if (!isFetching) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading data"
      aria-valuetext="Fetching live records"
      className="fixed top-0 left-0 right-0 z-50 h-0.5 overflow-hidden bg-[#033624]/20 pointer-events-none"
    >
      <div className="route-rail-indicator h-full w-1/2 bg-[#10B981]" />
    </div>
  );
}

export function ScrollProgressHairline() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      document.documentElement.style.setProperty('--scroll-progress', '0');
      return undefined;
    }

    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      document.documentElement.style.setProperty('--scroll-progress', String(progress));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.documentElement.style.setProperty('--scroll-progress', '0');
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-16 left-0 right-0 z-30 h-[2px] bg-[#064E3B]/10 pointer-events-none"
    >
      <div className="scroll-hairline-bar h-full w-full bg-[#10B981]" />
    </div>
  );
}

export function ScrollReveal({ children, className = '' }) {
  const ref = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setRevealed(true);
      return undefined;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return undefined;
    }

    const checkPosition = () => {
      const rect = node.getBoundingClientRect();
      const inComfortZone = rect.top <= window.innerHeight * 0.78;
      const nearDocBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24;
      const fitsBottom = rect.bottom <= window.innerHeight * 0.96 && rect.top < window.innerHeight;
      if (inComfortZone || nearDocBottom || fitsBottom) {
        setRevealed(true);
        return true;
      }
      return false;
    };

    if (checkPosition()) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || checkPosition()) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -22% 0px', threshold: 0.01 }
    );

    observer.observe(node);

    const onScrollFallback = () => {
      if (checkPosition()) {
        observer.disconnect();
        window.removeEventListener('scroll', onScrollFallback);
      }
    };
    window.addEventListener('scroll', onScrollFallback, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScrollFallback);
    };
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      data-reveal-block="true"
      data-revealed={revealed ? 'true' : 'false'}
      className={className}
    >
      {children}
    </div>
  );
}

export function ParallaxFrame({ children, className = '' }) {
  const frameRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const node = frameRef.current;
    if (!node || reducedMotion || typeof window === 'undefined') {
      if (node) node.style.setProperty('--parallax', '0');
      return undefined;
    }

    let rafId = null;

    const updateParallax = () => {
      rafId = null;
      const rect = node.getBoundingClientRect();
      const viewportMid = window.innerHeight / 2;
      const frameMid = rect.top + rect.height / 2;
      const raw = (viewportMid - frameMid) / (window.innerHeight * 0.75);
      const bounded = Math.max(-1, Math.min(1, raw));
      node.style.setProperty('--parallax', bounded.toFixed(4));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  return (
    <div ref={frameRef} className={`overflow-hidden ${className}`}>
      {children}
    </div>
  );
}
