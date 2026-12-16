"use client";

import { useEffect, useRef } from "react";

// Coordinates in workflow.svg, keyed by the CMS service icon rather than list position.
const chips = {
  mail: [70, 125, "M70 159V210L128 242"],
  database: [470, 116, "M470 150V197L412 231"],
  workflow: [470, 385, "M470 351V332L413 301"],
  code: [70, 380, "M70 346V342L127 310"],
} as const;

export default function WorkflowImage({ still }: { still: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const diagram = frame.current!;
    const section = diagram.closest(".service-scenes")!;
    const cards = Array.from(
      section.querySelectorAll<HTMLElement>("[data-service]"),
    );
    if (!cards.length) return;
    let hovered: HTMLElement | null = null;
    let focused: HTMLElement | null = null;
    let current: HTMLElement | undefined;
    const update = () => {
      const line = window.innerHeight * (innerWidth < 768 ? 0.72 : 0.48);
      let closest = Infinity;
      let next = hovered ?? focused;
      if (!next) {
        for (const card of cards) {
          const rect = card.getBoundingClientRect();
          const distance = Math.abs(rect.top + rect.height / 2 - line);
          if (distance < closest) {
            closest = distance;
            next = card;
          }
        }
      }
      if (!next || next === current) return;
      current?.removeAttribute("data-current");
      current = next;
      current.dataset.current = "true";
      const icon = current.dataset.service!;
      diagram.dataset.active =
        icon === "crm"
          ? "database"
          : icon === "automation"
            ? "workflow"
            : Object.hasOwn(chips, icon)
              ? icon
              : "mail";
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      hovered = event.currentTarget as HTMLElement;
      update();
    };
    const leave = () => {
      hovered = null;
      update();
    };
    const focus = (event: FocusEvent) => {
      focused = event.currentTarget as HTMLElement;
      update();
    };
    const blur = () => {
      focused = null;
      update();
    };
    const controller = new AbortController();
    const { signal } = controller;
    for (const card of cards) {
      card.addEventListener("pointerenter", enter, { signal });
      card.addEventListener("pointerleave", leave, { signal });
      card.addEventListener("focus", focus, { signal });
      card.addEventListener("blur", blur, { signal });
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener("scroll", update, { passive: true, signal });
        update();
      } else window.removeEventListener("scroll", update);
    });
    observer.observe(section);
    window.addEventListener("resize", update, { signal });
    update();
    return () => {
      observer.disconnect();
      controller.abort();
      current?.removeAttribute("data-current");
    };
  });

  return (
    <div ref={frame} className="workflow-diagram">
      <img
        src={still ? "/workflow.svg#still" : "/workflow.svg"}
        width="540"
        height="500"
        alt="Automation connecting email, CRM and APIs"
        loading="lazy"
      />
      <svg
        viewBox="0 0 540 500"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      >
        {Object.entries(chips).map(([key, [x, y, path]]) => (
          <g key={key} data-chip={key}>
            <rect
              x={x - 35}
              y={y - 35}
              width="70"
              height="70"
              rx="18"
              fill="currentColor"
              fillOpacity=".13"
            />
            <path d={path} strokeLinecap="round" />
          </g>
        ))}
      </svg>
    </div>
  );
}
