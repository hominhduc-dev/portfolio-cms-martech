"use client";

import { useEffect, useRef } from "react";
import { portraits } from "@/lib/portrait";
import { gsap } from "gsap";

const clamp = gsap.utils.clamp(0, 1);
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

    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion:no-preference) and (min-width:768px) and (hover:hover) and (min-height:610px)",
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
        const contactIcons = contact
          ? art.querySelector(".story-tools")?.cloneNode(true) as HTMLElement | undefined
          : undefined;
        if (contactIcons) layer.append(contactIcons);

        const toolkit = main.querySelector<HTMLElement>("#toolkit");
        let viewport = stage.offsetHeight;

        const about = main.querySelector<HTMLElement>(
          "#about:has(.story-stop)",
        );
        const wrapper = about?.parentElement;
        const header = main.parentElement?.querySelector(".masthead");
        const linked = about && wrapper?.nextElementSibling === toolkit;
        let landingY = 0;

        // Share the About scene with Toolkit when both fit below the header.
        function centerAbout() {
          if (!linked || !wrapper) return;
          const headerHeight = header?.getBoundingClientRect().height ?? 0;
          const aboutHeight = about.offsetHeight;
          // Leave room for the sticky header offset when entering via #about.
          const toolkitSpace = (toolkit?.offsetHeight ?? 0) + Math.max(76, headerHeight) + 16;
          const fitsWithToolkit = aboutHeight + toolkitSpace + headerHeight + 32 <= viewport;
          const sceneHeight = viewport - (fitsWithToolkit ? toolkitSpace : 0);
          const center = (sceneHeight + headerHeight) / 2;
          const slot = about.querySelector<HTMLElement>(".story-stop")!;
          const offset =
            slot.getBoundingClientRect().top +
            slot.offsetHeight / 2 -
            about.getBoundingClientRect().top;
          const fits = aboutHeight <= sceneHeight - headerHeight - 32;
          const anchor = fits ? aboutHeight / 2 : offset;
          const inset = center - anchor;
          landingY = inset + offset;
          wrapper.style.setProperty("--about-inset", inset + "px");
          wrapper.style.setProperty("--about-tail", Math.max(0, sceneHeight - aboutHeight) + "px");
        }

        // Follow live layout, including sticky headings and late font changes.
        let wasActive = false;
        function render() {
          const remaining = hero!.getBoundingClientRect().bottom - viewport;
          const active = remaining < 0;
          if (active !== wasActive) {
            hero!.classList.toggle("in-flight", active);
            layer.hidden = !active;
            wasActive = active;
          }
          if (!active) return;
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
          const bridge = slots[0].closest("#about");
          if (!bridge) park();
          for (const slot of slots) {
            const rect = slot.getBoundingClientRect();
            const y = rect.top + rect.height / 2;
            const block = slot.closest<HTMLElement>("[data-block]")!.dataset.block!;
            if (block === "services") {
              if (rect.top >= viewport) break;
              left = rect.left + rect.width / 2;
              top = y;
              size = rect.width;
              radius = 50;
              mono = 0;
              zoom = 1;
              tone = block;
              park();
              continue;
            }
            const direct = bridge && slot === slots[0];
            const isAbout = linked && slot.closest("#about");
            const end = isAbout ? landingY : mid;
            const start = viewport * 0.92;
            const ratio = clamp((start - y) / (start - end));
            const progress = direct
              ? ease(clamp(-remaining / (viewport * 0.3)))
              : ease(ratio);
            if (!progress) break;

            // Move into the empty slot first, then expand without covering text.
            const approach = direct
              ? progress
              : ease(clamp(progress / 0.72));
            const expand = direct
              ? progress
              : ease(clamp((progress - 0.67) / 0.33));
            const mix = (a: number, b: number) =>
              gsap.utils.interpolate(a, b, approach);
            left = mix(left, rect.left + rect.width / 2);
            top = mix(top, y);
            size = gsap.utils.interpolate(size, rect.width, expand);
            radius = mix(radius, block === "about" ? 9 : 50);
            mono = mix(mono, block === "insights" ? 1 : 0);
            zoom = mix(zoom, 1);
            if (progress > 0.3) tone = block;
            if (progress === 1 && !isAbout) park();
          }

          const toolkitBox = toolkit?.getBoundingClientRect();
          const visibility = toolkitBox
            ? Math.max(
                ease(clamp((toolkitBox.top - viewport * 0.67) / (viewport * 0.23))),
                ease(clamp((viewport * 0.62 - toolkitBox.bottom) / (viewport * 0.18))),
              )
            : 1;
          const aboutExit = tone === "about" ? ease(clamp((top + size / 2) / 100)) : 0;
          if (contact && contactIcons) {
            const rect = contact.getBoundingClientRect();
            const center = rect.top + rect.height / 2;
            const progress = clamp((0.88 - center / viewport) / 0.48);
            const radius = 88 * (1 - ease(progress));
            const opacity = Math.min(progress / 0.35, (1 - progress) / 0.65);
            contactIcons.style.opacity = String(opacity);
            if (opacity > 0) {
              Array.from(contactIcons.children).forEach((icon, index, icons) => {
                const angle = (index * 2 * Math.PI) / icons.length;
                (icon as HTMLElement).style.transform = `translate3d(${radius * Math.cos(angle)}px,${radius * Math.sin(angle)}px,0)`;
              });
            }
          }
          layer.style.opacity = String(Math.max(visibility, aboutExit));
          if (layer.dataset.tone !== tone) layer.dataset.tone = tone;
          layer.style.transform = `translate3d(${left}px,${top}px,0)`;
          frame.style.transform = `scale(${size / baseSize})`;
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
          if (toolkit) observer.observe(toolkit);
          if (header) observer.observe(header);

          centerAbout();
        }
        window.addEventListener("scroll", schedule, { passive: true });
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
          window.removeEventListener("scroll", schedule);
          window.removeEventListener("resize", schedule);
          slots.forEach((el) => el.classList.remove("story-stop"));
          hero.classList.remove("in-flight");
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
