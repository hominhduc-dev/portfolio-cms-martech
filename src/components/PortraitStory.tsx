import { portraits } from "@/lib/portrait";
import { Mail, Database, ChartNoAxesCombined } from "lucide-react";
import {
  siN8n,
  siReact,
  siNodedotjs,
  siPostgresql,
  siPrisma,
  siSupabase,
} from "simple-icons";

const acts = [
  [
    "Marketing",
    "Start with",
    "a signal.",
    "A signup tells me someone is interested. I use that first signal to decide which email will actually help them.",
  ],
  [
    "Technology",
    "Connect",
    "the data.",
    "I connect the signup form to the CRM so the next message reflects what that person has already done.",
  ],
  [
    "Automation",
    "Let it",
    "run.",
    "An n8n workflow checks the contact, sends the right email and records the result. I can see where the next signup gets stuck.",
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
            MARKETING · TECHNOLOGY · AUTOMATION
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
          <Mail key="mail" />,
          <Database key="crm" />,
          <ChartNoAxesCombined key="stats" />,
          ...[
            siReact,
            siNodedotjs,
            siPostgresql,
            siN8n,
            siPrisma,
            siSupabase,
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
