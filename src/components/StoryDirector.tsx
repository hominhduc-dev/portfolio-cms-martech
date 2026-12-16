"use client";

import { useEffect, useRef } from "react";
import { portraits } from "@/lib/portrait";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const clamp = gsap.utils.clamp(0, 1);
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const ease = gsap.parseEase("power1.inOut");

export default function StoryDirector() {
  const marker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = marker.current!;
    const main = layer.parentElement!;
    const hero = main.querySelector<HTMLElement>("#hero");
    const art = hero?.querySelector<HTMLElement>(".story-art");
    const stage = hero?.querySelector<HTMLElement>(".story-stage");
    if (
      !hero ||
      !art ||
      !stage ||
      !CSS.supports("animation-timeline:view()") ||
      !CSS.supports("animation-range:contain 0% contain 100%")
    )
      return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion:no-preference) and (min-width:741px) and (min-height:610px), (prefers-reduced-motion:no-preference) and (min-width:320px) and (max-width:740px) and (min-height:580px)",
      () => {
        const slots = Array.from(
          main.querySelectorAll<HTMLElement>(
            '[data-block][data-static="false"] :is(.story-slot,.story-milestone,.story-return)',
          ),
        ).filter(
          (el) =>
            hero.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
        );
        if (!slots.length) return;
        slots.forEach((el) => el.classList.add("story-stop"));
        const photo = art
          .querySelector(".story-photo")!
          .cloneNode() as HTMLImageElement;
        const frame = document.createElement("div");
        const baseSize = 384;
        frame.style.width = baseSize + "px";
        frame.append(photo);
        const bundled = photo.getAttribute("src") === portraits.cutout;
        if (bundled) {
          for (const variant of ["avatar", "monochrome"] as const) {
            const image = new Image();
            image.src = portraits[variant];
            image.className = "scene-" + variant;
            image.alt = "";
            frame.append(image);
          }
        }
        layer.append(frame);
        const contact = main.querySelector(".story-return.story-stop");
        if (contact) {
          const icons = art
            .querySelector(".story-tools")!
            .cloneNode(true) as HTMLElement;
          layer.append(icons);
          gsap.fromTo(
            icons.children,
            {
              x: (i) =>
                88 * Math.cos((i * Math.PI * 2) / icons.children.length),
              y: (i) =>
                88 * Math.sin((i * Math.PI * 2) / icons.children.length),
              opacity: 0,
            },
            {
              keyframes: {
                "35%": { opacity: 1 },
                "100%": { x: 0, y: 0, opacity: 0 },
              },
              scrollTrigger: {
                trigger: contact,
                start: "center 66%",
                end: "center 37%",
                scrub: true,
              },
            },
          );
        }

        const dock = main.querySelector<HTMLElement>("#toolkit .story-stop");
        const toolkit = dock?.closest<HTMLElement>("#toolkit");
        const targets = Array.from(
          main.querySelectorAll<HTMLElement>("#toolkit ul:first-child li"),
        );
        const nodes = Array.from(
          art.querySelectorAll<HTMLElement>(".story-tools span"),
        );
        const routes = nodes.map((node) => ({
          node,
          target: targets.find(
            (item) => item.dataset.tool === node.dataset.tool,
          ),
        }));
        // The original hero nodes keep their identity and fly to matching CMS entries.
        // Match the CSS sticky stage (100svh), independent of browser chrome.
        const mobile = window.matchMedia("(max-width: 740px)");
        let viewport = stage.offsetHeight;
        let orbitComplete = false;
        function fly(
          left: number,
          top: number,
          size: number,
          distance: number,
        ) {
          if (!dock || !toolkit) {
            nodes.forEach((node) => (node.style.opacity = "0"));
            return size;
          }
          const section = toolkit.getBoundingClientRect();

          const progress = clamp(
            (viewport * 0.55 - section.top) /
              Math.max(1, section.height - viewport * 0.28),
          );

          if (progress === 1 && orbitComplete) return size;
          orbitComplete = progress === 1;
          const blend = ease(clamp(distance / 220));
          const radius = size * (0.6 + 0.2 * ease(clamp(progress * 5)));
          const widths = nodes.map((node) => node.offsetWidth);
          const centers = routes.map(({ target }) =>
            target?.querySelector("svg")?.getBoundingClientRect(),
          );
          routes.forEach(({ node, target }, i) => {
            const dest = centers[i];
            const initial =
              Math.PI * (75 / 180 + (2 * i) / nodes.length + 0.36 * blend);
            const start = 0.46 + i * 0.011;
            const angle = initial + Math.PI * Math.min(progress, start) * 1.2;
            // Follow the ring to its lower edge before crossing into the list.
            const phase = clamp((progress - start) / 0.37);
            const flight = dest ? ease(clamp((phase - 0.52) / 0.48)) : 0;
            const delta = Math.PI / 2 + (i - 5) * 0.34 - angle;
            const turn =
              angle +
              Math.atan2(Math.sin(delta), Math.cos(delta)) *
                ease(clamp(phase / 0.55));
            const x = left + radius * Math.cos(turn);
            const y = top + radius * Math.sin(turn);
            const width = widths[i];
            const scale = Math.min(1, (size * 0.18) / width);
            const tx = dest ? dest.left + dest.width / 2 : x;
            const ty = dest ? dest.top + dest.height / 2 : y;
            node.style.transform = `translate3d(${x + (tx - x) * flight}px,${y + (ty - y) * flight}px,0) scale(${scale + (52 / width - scale) * flight})`;
            node.style.opacity = String(
              dest ? 1 - clamp((flight - 0.94) / 0.06) : 1 - blend,
            );
            if (target) {
              target.style.opacity = String(clamp((flight - 0.94) / 0.06));
              node.style.setProperty("--flight", String(flight));
            }
          });
          dock.style.setProperty("--turn", progress * 360 + "deg");
          // Keep the orbit fixed and leave a small gap inside the moving badges.
          const gap = Math.max(0, ...widths) + 14;
          const diameter = Math.min(size * 1.34, 2 * radius - gap);
          return (
            size +
            Math.max(0, diameter - size) *
              ease(clamp(progress * 5)) *
              ease(clamp((1 - progress) * 5))
          );
        }

        const about = main.querySelector<HTMLElement>(
          "#about:has(.story-stop)",
        );
        const wrapper = about?.parentElement;
        const header = main.parentElement?.querySelector(".masthead");
        const linked =
          about && wrapper?.nextElementSibling === toolkit && !!dock;
        let landingY = 0;
        let releaseY = 0;

        // Hold the whole spread when it fits. On phones let the text scroll
        // through first, then hold the portrait at the same reading position.
        function centerAbout() {
          if (!linked || !wrapper) return;
          const headerHeight = header?.getBoundingClientRect().height ?? 0;
          const center = (viewport + headerHeight) / 2;
          const slot = about.querySelector<HTMLElement>(".story-stop")!;
          const offset =
            slot.getBoundingClientRect().top +
            slot.offsetHeight / 2 -
            about.getBoundingClientRect().top;
          const fits = about.offsetHeight <= viewport - headerHeight - 32;
          const anchor = fits ? about.offsetHeight / 2 : offset;
          const inset = center - anchor;
          landingY = inset + offset;
          releaseY = Math.min(viewport, inset + about.offsetHeight);
          wrapper.style.setProperty("--about-inset", inset + "px");
          wrapper.style.setProperty("--about-tail", viewport - releaseY + "px");
        }

        // Follow live layout, including sticky headings and late font changes.
        let wasActive = false;
        function render() {
          const remaining = hero!.getBoundingClientRect().bottom - viewport;
          const active = remaining < 0;
          if (active !== wasActive) {
            hero!.classList.toggle("in-flight", active);
            layer.hidden = !active;
          }
          if (!active) {
            if (!wasActive) return;
            wasActive = false;
            orbitComplete = false;
            wrapper?.style.removeProperty("--about-exit");
            for (const { node, target } of routes) {
              node.style.removeProperty("transform");
              node.style.removeProperty("opacity");
              target?.style.removeProperty("opacity");
            }
            return;
          }
          wasActive = true;
          const box = art!.getBoundingClientRect();
          const mid = viewport * 0.46;
          let left = box.left + box.width / 2;
          let top = box.top + box.height / 2;
          let size = box.width * 0.88;
          let radius = 50;
          let mono = 0;
          let zoom = 1.13;
          let tone = "automation";

          function park() {
            if (mobile.matches && tone !== "contact") {
              // Keep the portrait above the reading column as it moves to the edge.
              const edge = 14;
              const drift = smooth((viewport * 0.38 - top) / (viewport * 0.46));
              left += (innerWidth - edge - left) * drift;
              top += (viewport * 0.43 - top) * drift;
              size += (edge * 1.35 - size) * smooth(drift * 1.35);
              radius += (50 - radius) * drift;
              return;
            }
            // In long reading gaps park the portrait in the margin, clear of copy.
            const travel = ease(
              clamp(
                (Math.min(158, viewport * 0.24) - top) /
                  Math.min(158, viewport * 0.24),
              ),
            );
            const edge = Math.min(42, Math.max(14, innerWidth * 0.032));
            if (tone !== "contact") {
              left += (innerWidth - edge - left) * travel;
              top += (viewport * 0.3 - top) * travel;
              size += (edge * 1.45 - size) * ease(clamp(travel * 1.7));
              radius += (50 - radius) * travel;
            }
          }
          // Wide About layouts reserve a clear right column throughout the handoff.
          const bridge = innerWidth >= 768 && slots[0].closest("#about");
          if (bridge) top -= remaining;
          else park();
          let exit = 0;
          for (const slot of slots) {
            if (linked && slot === dock) {
              // Toolkit enters only after the centered About scene releases.
              const entry = toolkit!.getBoundingClientRect().top;
              const ring = slot.getBoundingClientRect();
              const center = ring.top + ring.height / 2;
              const t = ease(
                clamp(
                  (releaseY - entry) /
                    Math.max(1, releaseY + center - entry - mid),
                ),
              );
              exit = t;
              if (t === 0) break;
              left += (ring.left + ring.width / 2 - left) * t * t;
              top = t === 1 ? center : landingY + (mid - landingY) * t;
              size += (ring.width - size) * t;
              radius += (50 - radius) * t;
              if (t > 0.5) tone = "toolkit";
              if (t < 1) break;
              park();
              continue;
            }
            const rect = slot.getBoundingClientRect();
            const y = rect.top + rect.height / 2;
            const direct = bridge && slot === slots[0];
            const isAbout = linked && slot.closest("#about");
            const end = isAbout ? landingY : mid;
            const phone = mobile.matches;
            const start = viewport * (phone ? 1.1 : 0.92);
            const ratio = clamp((start - y) / (start - end));
            const progress = direct
              ? ease(clamp(-remaining / Math.max(1, y - remaining - end)))
              : phone
                ? ratio
                : ease(ratio);
            if (!progress) break;

            const block =
              slot.closest<HTMLElement>("[data-block]")!.dataset.block!;
            // Take the outside edge around the Toolkit labels on the way to Services.
            if (phone && block === "services" && tone === "toolkit") {
              const across = smooth(progress / 0.55);
              const down = smooth((progress - 0.35) / 0.65);
              left += (rect.left + rect.width / 2 - left) * across;
              size += (rect.width - size) * smooth(progress / 0.46);
              top += (y - top) * down;
              if (progress > 0.5) tone = block;
              if (progress < 1) break;
              park();
              continue;
            }
            // Move into the empty slot first, then expand without covering text.
            const approach = phone
              ? smooth((progress - 0.38) / 0.62)
              : direct
                ? progress
                : ease(clamp(progress / 0.72));
            const expand = phone
              ? approach
              : direct
                ? progress
                : ease(clamp((progress - 0.67) / 0.33));
            const mix = (a: number, b: number) =>
              gsap.utils.interpolate(a, b, approach);
            left = mix(left, rect.left + rect.width / 2);
            top = phone
              ? top + (y - top) * smooth(progress / 0.48)
              : mix(top, direct && progress < 1 ? end : y);
            size = gsap.utils.interpolate(size, rect.width, expand);
            radius = mix(radius, block === "about" ? 9 : 50);
            mono = mix(mono, block === "insights" ? 1 : 0);
            zoom = mix(zoom, 1);
            if (progress > 0.3) tone = block;
            if (progress === 1 && !isAbout) park();
          }

          const diameter = fly(left, top, size, -remaining);
          if (linked) wrapper?.style.setProperty("--about-exit", String(exit));
          if (layer.dataset.tone !== tone) layer.dataset.tone = tone;
          layer.style.transform = `translate3d(${left}px,${top}px,0)`;
          frame.style.transform = `scale(${diameter / baseSize})`;
          frame.style.borderRadius = radius + "%";
          photo.style.scale = String(zoom);
          if (!bundled) frame.style.filter = `grayscale(${mono})`;
        }
        let pending = 0;
        function schedule() {
          if (pending) return;
          pending = requestAnimationFrame(() => {
            pending = 0;
            render();
          });
        }
        const observer = new ResizeObserver(() => {
          viewport = stage.offsetHeight;
          centerAbout();
          schedule();
        });
        observer.observe(stage);
        if (linked && wrapper) {
          wrapper.classList.add("about-hold");
          observer.observe(about);
          if (header) observer.observe(header);

          centerAbout();
        }
        window.addEventListener("scroll", render, { passive: true });
        window.addEventListener("resize", schedule);
        render();

        const cards = main.querySelectorAll<HTMLElement>(
          "#services:has(.story-stop) .service-card",
        );
        const tilt = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          const card = event.currentTarget as HTMLElement;
          const rect = card.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          card.style.rotate = `${-y} ${x} 0 ${Math.hypot(x, y) * 10}deg`;
        };
        const reset = (event: PointerEvent) => {
          (event.currentTarget as HTMLElement).style.rotate = "";
        };
        cards.forEach((card) => {
          card.addEventListener("pointermove", tilt);
          card.addEventListener("pointerleave", reset);
        });

        return () => {
          observer.disconnect();
          cancelAnimationFrame(pending);
          wrapper?.classList.remove("about-hold");
          wrapper?.style.removeProperty("--about-inset");
          wrapper?.style.removeProperty("--about-tail");
          wrapper?.style.removeProperty("--about-exit");
          window.removeEventListener("scroll", render);
          window.removeEventListener("resize", schedule);
          slots.forEach((el) => el.classList.remove("story-stop"));
          hero.classList.remove("in-flight");
          dock?.style.removeProperty("--turn");
          for (const { node, target } of routes) {
            node.style.removeProperty("transform");
            node.style.removeProperty("opacity");
            node.style.removeProperty("--flight");
            target?.style.removeProperty("opacity");
          }

          cards.forEach((card) => {
            card.removeEventListener("pointermove", tilt);
            card.removeEventListener("pointerleave", reset);
            card.style.rotate = "";
          });
          layer.replaceChildren();
          layer.hidden = true;
        };
      },
    );
    return () => media.revert();
  });
  return (
    <div ref={marker} className="story-traveller" aria-hidden="true" hidden />
  );
}
