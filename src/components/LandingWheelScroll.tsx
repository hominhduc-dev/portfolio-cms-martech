"use client";

import { useEffect } from "react";

export default function LandingWheelScroll() {
  useEffect(() => {
    const preference = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let frame = 0;
    let startY = 0;
    let targetY = 0;
    let wheelTarget = 0;
    let startedAt = 0;
    let duration = 520;
    let sceneUntil = 0;
    let sceneDelta = 0;
    const root = document.documentElement;

    function stopAnimation() {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }

    function cancel() {
      stopAnimation();
      sceneUntil = 0;
      sceneDelta = 0;
      root.removeAttribute("data-landing-wheel");
    }

    function tick(now: number) {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      const next = Math.round(startY + (targetY - startY) * eased);
      if (Math.round(window.scrollY) !== next) {
        window.scrollTo({ top: next, behavior: "instant" });
      }
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        frame = 0;
      }
    }

    function hasSectionSnap() {
      return root.hasAttribute("data-landing-wheel") || getComputedStyle(root).scrollSnapType !== "none";
    }

    function aboutHandoff(current: number) {
      const hero = document.querySelector("#hero");
      const about = document.querySelector<HTMLElement>(".about-hold");
      const stage = hero?.querySelector<HTMLElement>(".story-stage");
      if (!hero || !about || !stage) return;
      const rect = hero.getBoundingClientRect();
      const afterAbout = about.nextElementSibling;
      const next = afterAbout?.id === "toolkit" ? afterAbout.nextElementSibling : afterAbout;
      const services = next?.matches('[data-block="services"]') ? next : null;
      const servicesStart = services
        ? current + services.getBoundingClientRect().top - (Number.parseFloat(getComputedStyle(services).scrollMarginTop) || 0)
        : undefined;
      return {
        heroStart: Math.max(0, current + rect.top),
        heroEnd: Math.floor(current + rect.bottom - stage.offsetHeight),
        aboutCenter: current + about.getBoundingClientRect().top,
        servicesStart,
      };
    }

    function moveHeroScene(event: WheelEvent, current: number, step: number) {
      const handoff = aboutHandoff(current);
      if (!handoff || !hasSectionSnap()) return false;
      const { heroStart, heroEnd, aboutCenter, servicesStart } = handoff;
      if (heroEnd <= heroStart || aboutCenter <= heroEnd) return false;

      const now = performance.now();
      if (now < sceneUntil) {
        event.preventDefault();
        return true;
      }
      const lastStop = servicesStart !== undefined && servicesStart > aboutCenter + 8
        ? servicesStart
        : aboutCenter;
      if (current > lastStop + 8 || (step > 0 && current >= lastStop - 8)) {
        sceneDelta = 0;
        return false;
      }

      const span = heroEnd - heroStart;
      const stops = [heroStart, heroStart + span * 0.28, heroStart + span * 0.55, heroStart + span * 0.86, aboutCenter];
      if (lastStop > aboutCenter) stops.push(lastStop);
      const next = step > 0
        ? stops.find((stop) => stop > current + 8)
        : stops.findLast((stop) => stop < current - 8);
      if (next === undefined) {
        sceneDelta = 0;
        return false;
      }

      event.preventDefault();
      sceneDelta = Math.sign(step) === Math.sign(sceneDelta) ? sceneDelta + step : step;
      if (Math.abs(sceneDelta) < 24) return true;
      stopAnimation();
      sceneDelta = 0;
      startY = current;
      targetY = next;
      wheelTarget = next;
      duration = 680;
      startedAt = now;
      sceneUntil = now + duration + 140;
      root.setAttribute("data-landing-wheel", "");
      frame = window.requestAnimationFrame(tick);
      return true;
    }

    function nearbySnap(target: number, current: number, direction: number, limit: number) {
      let next = target;
      let distance = Math.min(120, window.innerHeight * 0.17);
      const sections = document.querySelectorAll<HTMLElement>(
        '.landing[data-snap="true"] :is(main > [data-block], #client-reviews, #contact, footer)',
      );
      for (const section of sections) {
        const style = getComputedStyle(section);
        const rect = section.getBoundingClientRect();
        if (style.scrollSnapAlign === "none" || rect.height === 0) continue;
        const top = current + rect.top - (Number.parseFloat(style.scrollMarginTop) || 0);
        const bottom = current + rect.bottom + (Number.parseFloat(style.scrollMarginBottom) || 0);
        const aligned = style.scrollSnapAlign.startsWith("center")
          ? (top + bottom - root.clientHeight) / 2
          : top;
        const point = Math.max(0, Math.min(limit, aligned));
        const gap = Math.abs(point - target);
        if ((point - current) * direction > 2 && gap < distance) {
          distance = gap;
          next = point;
        }
      }
      return next;
    }

    function wheel(event: WheelEvent) {
      const { deltaMode, deltaX, deltaY } = event;
      if (
        !preference.matches || !event.cancelable || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.shiftKey || deltaX !== 0 ||
        deltaY === 0 || deltaMode === 2
      ) {
        cancel();
        return;
      }

      for (const node of event.composedPath()) {
        if (!(node instanceof HTMLElement) || node === document.body) continue;
        if (node.matches("select, textarea, [contenteditable], dialog, [role=dialog]") ||
          (node.clientHeight > 0 && node.scrollHeight > node.clientHeight &&
            /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY))) {
          cancel();
          return;
        }
      }

      const scroller = document.scrollingElement;
      if (!scroller) return;
      const current = window.scrollY;
      const step = deltaMode === 1 ? deltaY * (100 / 3) : deltaY;
      if (moveHeroScene(event, current, step)) return;
      const snap = hasSectionSnap();
      const base = frame && Math.sign(wheelTarget - current) === Math.sign(step) ? wheelTarget : current;
      let next = base + step;
      let crossesHandoff = false;
      const handoff = aboutHandoff(current);
      if (handoff && step < 0 && next < handoff.aboutCenter - 2 && next > handoff.heroEnd) {
        next = handoff.heroEnd;
        crossesHandoff = true;
      } else if (handoff && step > 0 && !snap && current < handoff.aboutCenter - 2 && next > handoff.heroEnd) {
        next = Math.max(next, handoff.aboutCenter);
        crossesHandoff = true;
      }
      if (!crossesHandoff && deltaMode === 0 && Math.abs(deltaY) < 50) {
        cancel();
        return;
      }
      const limit = scroller.scrollHeight - scroller.clientHeight;
      next = Math.min(limit, Math.max(0, next));
      if (next === current) return;

      event.preventDefault();
      startY = current;
      duration = 520;
      wheelTarget = next;
      targetY = snap && !crossesHandoff ? nearbySnap(next, current, Math.sign(step), limit) : next;
      if (snap) root.setAttribute("data-landing-wheel", "");
      startedAt = performance.now();
      if (!frame) frame = window.requestAnimationFrame(tick);
    }

    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", cancel);
    window.addEventListener("pointerdown", cancel);
    preference.addEventListener("change", cancel);
    return () => {
      cancel();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", cancel);
      window.removeEventListener("pointerdown", cancel);
      preference.removeEventListener("change", cancel);
    };
  }, []);

  return null;
}
