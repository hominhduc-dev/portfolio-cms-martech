import { portraits } from "@/lib/portrait";
import { Bot, Database, Mail, Workflow } from "lucide-react";
import {
  siClaude,
  siGooglegemini,
  siN8n,
  siNodedotjs,
  siPostgresql,
} from "simple-icons";

const acts = [
  [
    "Workflow",
    "Capture",
    "the signal.",
    "A lead, form or CRM update fires a webhook. Clean data models and marketing ops logic decide what happens next.",
  ],
  [
    "AI Agents",
    "Add",
    "intelligence.",
    "An AI agent enriches the record, qualifies intent and drafts the next action with structured outputs and clear guardrails.",
  ],
  [
    "n8n Automation",
    "Ship it",
    "to production.",
    "Self-hosted n8n workflows orchestrate APIs, sync your CRM and alert your team—with retries, logging and zero manual busywork.",
  ],
];

export function StoryCopy() {
  return (
    <>
      {acts.map(([label, title, accent, body], index) => (
        <div key={label} className={`story-act act-${index + 1}`}>
          <span className="kicker">
            0{index + 1} / 03 · {label}
          </span>
          <h2>
            {title}
            <br />
            <em>{accent}</em>
          </h2>
          <p>{body}</p>
        </div>
      ))}
    </>
  );
}

export function PortraitLayers({ photo }: { photo: string }) {
  return (
    <div className="story-art" aria-hidden="true">
      <div className="story-disc">
        <div className="story-subject">
          {photo === portraits.cutout && (
            <img className="story-shadow" src={portraits.shadow} alt="" />
          )}
          <img
            className="story-photo"
            src={photo}
            width={1024}
            height={1024}
            alt=""
            fetchPriority="high"
          />
        </div>
      </div>
      <svg className="story-arc-label" viewBox="0 0 400 400" aria-hidden="true">
        <defs>
          <path id="portrait-label-arc" d="M -52 200 A 252 252 0 0 1 200 -52" />
        </defs>
        <text>
          <textPath href="#portrait-label-arc" startOffset="6%">
            AI AGENTS · N8N WORKFLOWS · SYSTEMS
          </textPath>
        </text>
      </svg>
      <svg
        className="story-network"
        viewBox="0 0 400 400"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="200" cy="200" r="194" strokeDasharray="2 7" />
        <polygon
          pathLength="1"
          points="200,6 324.7,51.4 391,166.3 368,297 266.4,382.3 133.6,382.3 32,297 9,166.3 75.3,51.4"
        />
        <polygon
          className="story-pulse"
          pathLength="1"
          points="200,6 324.7,51.4 391,166.3 368,297 266.4,382.3 133.6,382.3 32,297 9,166.3 75.3,51.4"
        />
      </svg>
      <div className="story-tools">
        {[
          <Workflow key="workflow" />,
          <Database key="crm" />,
          <Mail key="mail" />,
          <Bot key="ai" />,
          ...[
            siClaude,
            siGooglegemini,
            siN8n,
            siNodedotjs,
            siPostgresql,
          ].map((icon) => (
            <svg key={icon.slug} viewBox="0 0 24 24" fill="currentColor">
              <path d={icon.path} />
            </svg>
          )),
        ].map((icon, i) => (
          <span
            key={icon.key}
            data-tool={icon.key}
            style={{
              left:
                (50 + 48.5 * Math.sin((2 * Math.PI * i) / 9)).toFixed(4) + "%",
              top:
                (50 - 48.5 * Math.cos((2 * Math.PI * i) / 9)).toFixed(4) + "%",
            }}
          >
            {icon}
          </span>
        ))}
      </div>
    </div>
  );
}
