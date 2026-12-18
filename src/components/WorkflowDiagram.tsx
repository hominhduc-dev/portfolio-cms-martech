"use client";

import { useId } from "react";

export default function WorkflowDiagram({ still }: { still?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const ids = {
    dots: `wf-dots-${uid}`,
    coreGrad: `wf-core-${uid}`,
    plateGrad: `wf-plate-${uid}`,
    shadow: `wf-shadow-${uid}`,
    tile: `wf-tile-${uid}`,
    layer: `wf-layer-${uid}`,
    chip: `wf-chip-${uid}`,
  };

  return (
    <div className="aspect-[540/500] max-w-[540px] mx-auto">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 540 500"
        role="img"
        aria-label="Automation connecting AI agents, CRM, APIs and n8n workflows"
        className={`wf-svg w-full h-full overflow-visible${still ? " wf-still" : ""}`}
      >
        <defs>
          <pattern
            id={ids.dots}
            width="17"
            height="17"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" className="wf-dot-fill" />
          </pattern>
          <linearGradient id={ids.coreGrad} x2="1" y2="1">
            <stop offset="0" className="wf-b-0" />
            <stop offset=".55" className="wf-b-1" />
            <stop offset="1" className="wf-b-2" />
          </linearGradient>
          <linearGradient id={ids.plateGrad} x2=".75" y2="1">
            <stop offset="0" className="wf-w-0" />
            <stop offset="1" className="wf-w-1" />
          </linearGradient>
          <filter id={ids.shadow} x="-50%" y="-50%" width="200%" height="240%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="12"
              className="wf-drop-shadow"
            />
          </filter>
          <path
            id={ids.tile}
            d="M-136 -7 L-13 -74 Q0 -81 13 -74 L136 -7 Q149 0 136 7 L13 74 Q0 81 -13 74 L-136 7 Q-149 0 -136 -7"
          />
          <g id={ids.layer} filter={`url(#${ids.shadow})`}>
            <use href={`#${ids.tile}`} y="13" className="wf-layer-back" />
            <use
              href={`#${ids.tile}`}
              fill={`url(#${ids.plateGrad})`}
              strokeWidth="2"
              className="wf-layer-front"
            />
          </g>
          <g id={ids.chip} filter={`url(#${ids.shadow})`}>
            <rect
              x="-34"
              y="-34"
              width="68"
              height="68"
              rx="17"
              className="wf-chip-rect"
            />
          </g>
        </defs>

        <rect
          x="8"
          y="8"
          width="524"
          height="484"
          fill={`url(#${ids.dots})`}
          opacity=".7"
          className="wf-grid"
        />

        <g className="wf-connections" fill="none" strokeWidth="2">
          <path
            pathLength={1}
            className="wf-conn-line"
            d="M70 125V210L245 308"
          />
          <path
            pathLength={1}
            className="wf-conn-line"
            d="M470 116V197L310 290"
          />
          <path
            pathLength={1}
            className="wf-conn-line"
            d="M70 380V342L178 282"
          />
          <path
            pathLength={1}
            className="wf-conn-line"
            d="M470 385V332L365 274"
          />
          <path
            className="wf-trace"
            d="M70 125V210L245 308M470 116V197L310 290M70 380V342L178 282M470 385V332L365 274"
          />
        </g>

        <g transform="translate(270 315)">
          <g className="wf-base">
            <use href={`#${ids.layer}`} />
            <use
              href={`#${ids.tile}`}
              transform="scale(.8)"
              fill="none"
              className="wf-base-ring"
            />
          </g>
        </g>

        <g transform="translate(270 245)" filter={`url(#${ids.shadow})`}>
          <g className="wf-core">
            <use href={`#${ids.tile}`} y="16" className="wf-core-back" />
            <use
              href={`#${ids.tile}`}
              fill={`url(#${ids.coreGrad})`}
              strokeWidth="2"
              className="wf-core-front"
            />
            <use
              href={`#${ids.tile}`}
              transform="scale(.83)"
              fill="none"
              className="wf-core-ring"
            />
          </g>
        </g>

        <g className="wf-cap">
          <use href={`#${ids.layer}`} x="270" y="174" />
          <g
            transform="translate(270 168) scale(1 .71) rotate(-30)"
            strokeWidth="8"
            className="wf-cap-icon"
          >
            <path d="M-53 -3H-10Q0 -3 0 -15V-26H46M0 -8V24H46" fill="none" />
            <circle cx="-53" cy="-3" r="12" />
            <circle cx="46" cy="-26" r="12" />
            <circle cx="46" cy="24" r="12" />
          </g>
        </g>

        <g
          className="wf-nodes"
          strokeWidth="3"
          fill="none"
          strokeLinejoin="round"
        >
          <g className="wf-node wf-node-tl">
            <g transform="translate(70 125)">
              <use href={`#${ids.chip}`} />
              <path d="M-2 -14Q-2 2 14 2Q-2 2 -2 18Q-2 2 -18 2Q-2 2 -2 -14ZM13 -18Q13 -12 19 -12Q13 -12 13 -6Q13 -12 7 -12Q13 -12 13 -18Z" />
            </g>
            <text
              x="70"
              y="76"
              textAnchor="middle"
              fontFamily="Consolas, monospace"
              fontSize="14"
              stroke="none"
              className="wf-labels"
            >
              AI Agents
            </text>
          </g>

          <g className="wf-node wf-node-tr">
            <g transform="translate(470 116)">
              <use href={`#${ids.chip}`} />
              <ellipse cy="-11" rx="14" ry="6" />
              <path d="M-14 -11V11A14 6 0 0 0 14 11V-11M-14 0A14 6 0 0 0 14 0" />
            </g>
            <text
              x="470"
              y="67"
              textAnchor="middle"
              fontFamily="Consolas, monospace"
              fontSize="14"
              stroke="none"
              className="wf-labels"
            >
              CRM
            </text>
          </g>

          <g className="wf-node wf-node-bl">
            <g transform="translate(70 380)">
              <use href={`#${ids.chip}`} />
              <path d="M-18 0L-7 -11M-18 0L-7 11M18 0L7 -11M18 0L7 11M4 -16L-4 16" />
            </g>
            <text
              x="70"
              y="439"
              textAnchor="middle"
              fontFamily="Consolas, monospace"
              fontSize="14"
              stroke="none"
              className="wf-labels"
            >
              API
            </text>
          </g>

          <g className="wf-node wf-node-br">
            <g transform="translate(470 385)">
              <use href={`#${ids.chip}`} />
              <path d="M-13 0H-3L5 -10H13M-3 0L5 10H13" />
              <circle cx="-17" cy="0" r="4" />
              <circle cx="17" cy="-10" r="4" />
              <circle cx="17" cy="10" r="4" />
            </g>
            <text
              x="470"
              y="444"
              textAnchor="middle"
              fontFamily="Consolas, monospace"
              fontSize="14"
              stroke="none"
              className="wf-labels"
            >
              n8n Flows
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}
