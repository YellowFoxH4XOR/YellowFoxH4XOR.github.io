"use client";

import { useEffect, useRef, useState } from "react";
import type { GatewayMachine } from "@/lib/gateway-machine";

// Hosts the 3D gateway machine. The still image is server-rendered and stays
// for good without JavaScript, without WebGL, or under reduced motion; in those
// cases three.js is never downloaded. Otherwise it loads once the page is idle
// and takes over on exactly the frame the still shows.
export function GatewayScene() {
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paused = useRef(false);
  const refresh = useRef<() => void>(() => {});
  const [live, setLive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const element = host.current!;
    const surface = canvas.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stacked = window.matchMedia("(max-width: 860px)");
    let cancelled = false;
    let stop = () => {};

    const start = async () => {
      // Deferred on purpose: a static import would put three.js in the first load.
      const { createGatewayMachine, PLACEMENT, STILL_TIME } = await import("@/lib/gateway-machine");
      if (cancelled) return;
      let machine: GatewayMachine;
      try {
        machine = createGatewayMachine(surface);
      } catch {
        return; // No WebGL: the still image stays.
      }

      let time = STILL_TIME;
      let last = 0;
      let frame = 0;
      let visible = true;
      const target = { x: 0, y: 0 };

      const tick = (now: number) => {
        // A long gap (a hidden tab) must not make the machine jump ahead.
        const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now;
        time += delta;
        const ease = 1 - Math.exp(-4 * delta);
        machine.pointer.x += (target.x - machine.pointer.x) * ease;
        machine.pointer.y += (target.y - machine.pointer.y) * ease;
        machine.render(time);
        frame = requestAnimationFrame(tick);
      };
      const sync = () => {
        cancelAnimationFrame(frame);
        last = 0;
        if (visible && !paused.current) frame = requestAnimationFrame(tick);
      };
      const resize = () => {
        const placement = stacked.matches ? PLACEMENT.centred : PLACEMENT.beside;
        machine.resize(element.clientWidth, element.clientHeight, Math.min(window.devicePixelRatio, 2), placement);
        machine.render(time);
      };
      const move = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        target.x = (event.clientX / window.innerWidth) * 2 - 1;
        target.y = (event.clientY / window.innerHeight) * 2 - 1;
      };

      const size = new ResizeObserver(resize);
      const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
      stop = () => {
        cancelAnimationFrame(frame);
        size.disconnect();
        view.disconnect();
        window.removeEventListener("pointermove", move);
        machine.dispose();
      };
      resize();
      size.observe(element);
      view.observe(element);
      window.addEventListener("pointermove", move, { passive: true });
      refresh.current = sync;
      setLive(true);
    };

    if (reduced.matches) return;
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(start, { timeout: 2000 });
    return () => {
      cancelled = true;
      cancelIdle(handle);
      stop();
    };
  }, []);

  return (
    <figure ref={host} className="scene" data-live={live || undefined}>
      <picture>
        <source media="(max-width: 860px)" srcSet="/images/gateway-narrow.webp" width={1280} height={860} />
        <img
          src="/images/gateway-wide.webp"
          width={2600}
          height={1632}
          fetchPriority="high"
          alt="A machine takes in a round, a triangular and a cross-shaped piece and sends out identical yellow blocks, the way the gateway turns different agent requests into one format"
        />
      </picture>
      <canvas ref={canvas} aria-hidden />
      {live && (
        <button
          type="button"
          className="scene-pause"
          aria-label={isPaused ? "Play animation" : "Pause animation"}
          onClick={() => {
            paused.current = !paused.current;
            setIsPaused(paused.current);
            refresh.current();
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d={isPaused ? "M6 3.5v13l10.5-6.5Z" : "M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.5z"} />
          </svg>
        </button>
      )}
    </figure>
  );
}
