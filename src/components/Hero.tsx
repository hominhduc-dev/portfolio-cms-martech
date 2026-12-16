import { portraitUrl } from "@/lib/portrait";
import { PortraitLayers, StoryCopy } from "./PortraitStory";
import type { Landing } from "@/lib/landing";
import { ArrowText } from "@/components/ArrowText";
import {
  siN8n,
  siReact,
  siNodedotjs,
  siPrisma,
  siSupabase,
  siNextdotjs,
  siTypescript,
  siPostgresql,
  siVercel,
  siFigma,
  siDocker,
  siGithub,
} from "simple-icons";

const icons = [
  siN8n,
  siReact,
  siNodedotjs,
  siPrisma,
  siSupabase,
  siNextdotjs,
  siTypescript,
  siPostgresql,
  siVercel,
  siFigma,
  siDocker,
  siGithub,
];

function letters(word: string, offset = 0) {
  return Array.from(word, (letter, i) => (
    <span key={i} style={{ animationDelay: (offset + i) * 55 + "ms" }}>{letter}</span>
  ));
}

export default function Hero({
  copy,
  available,
}: {
  copy: Landing["content"];
  available: (href: string) => boolean;
}) {
  const photo = portraitUrl(copy.aboutImageUrl);
  return (
    <section className="intro story-stage">
      <div className="intro-grid">
        <div className="story-script">
          <div className="hero-copy">
            <span className="kicker">{copy.greeting}</span>
            <h1>
              {letters(copy.firstName)} <em>{letters(copy.lastName, copy.firstName.length)}</em>
            </h1>
            <div className="disciplines">
              {copy.discipline} <span>×</span> {copy.specialty}
            </div>
            <p>{copy.heroSubtitle}</p>
            <div className="profile-actions">
              {available(copy.experienceLink) && (
                <a className="action" href={copy.experienceLink}>
                  {copy.experienceText}
                </a>
              )}
              {available(copy.freelanceLink) && (
                <a href={copy.freelanceLink}><ArrowText text={copy.freelanceText} /></a>
              )}
            </div>
          </div>
          <StoryCopy />
        </div>
        <figure className="portrait">
          <PortraitLayers photo={photo} />
          <span className="sr-only">{copy.brand}</span>
          <figcaption>
            <span>{copy.signature}</span>
            <span>{copy.caption}</span>
          </figcaption>
        </figure>
      </div>
      <div className="story-meter" aria-hidden="true">
        <span>↓ &nbsp; Scroll to explore</span><i /><span>01 — 03</span>
      </div>
    </section>
  );
}

export function Toolkit({ data }: { data: Landing }) {
  const toolkit = data.design.tools.flatMap((name) =>
    icons.filter((icon) => icon.title === name),
  );
  return (
    <section className="intro">
      <div className="story-slot" aria-hidden="true" />
      <div className="toolkit">
        <span>{data.content.toolkitLabel}</span>
        <div className="toolkit-window">
          <div
            className="toolkit-track"
            style={{ animationDuration: data.design.speed + "s" }}
          >
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1}>
                {toolkit.map((icon) => (
                  <li key={icon.slug} data-tool={icon.slug}>
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      fill="currentColor"
                    >
                      <path d={icon.path} />
                    </svg>
                    {icon.title}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
