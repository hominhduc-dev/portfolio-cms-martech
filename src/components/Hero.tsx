import type { Landing } from "@/lib/landing";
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

export default function Hero({
  copy,
  available,
}: {
  copy: Landing["content"];
  available: (href: string) => boolean;
}) {
  return (
    <section className="intro">
      <div className="intro-grid">
        <div className="hero-copy">
          <span className="kicker">{copy.greeting}</span>
          <h1>
            {copy.firstName} <em>{copy.lastName}</em>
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
              <a href={copy.freelanceLink}>{copy.freelanceText}</a>
            )}
          </div>
        </div>
        <figure className="portrait">
          <div className="portrait-frame">
            <img
              src={copy.aboutImageUrl?.trim() || "/profile_image.jpg"}
              width="500"
              height="500"
              alt={copy.brand}
              fetchPriority="high"
            />
          </div>
          <svg aria-hidden="true" className="orbit" viewBox="0 0 500 500">
            <g transform="rotate(-23 250 250)">
              <path
                d="M-22 250a272 100 0 0 0 544 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="128" cy="339" r="7" fill="currentColor" />
            </g>
            <g
              transform="translate(421 63)"
              stroke="currentColor"
              strokeWidth="9"
            >
              {Array.from({ length: 6 }, (_, i) => (
                <path
                  key={i}
                  d="M0 -44V44"
                  transform={"rotate(" + i * 30 + ")"}
                />
              ))}
            </g>
          </svg>
          <figcaption>
            <span>{copy.signature}</span>
            <span>{copy.caption}</span>
          </figcaption>
        </figure>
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
                  <li key={icon.slug}>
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
