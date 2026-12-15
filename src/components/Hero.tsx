type HeroProps = {
  portrait?: string;
  subtitle?: string;
};

const Hero = ({
  portrait,
  subtitle = "I help online businesses build stable systems around email marketing, CRM, and n8n automation - so they can grow without breaking.",
}: HeroProps) => {
  return (
    <section className="intro">
      <div className="intro-grid">
        <div className="hero-copy">
          <span className="kicker">Hello, I’m</span>
          <h1>Nhan <em>Ho.</em></h1>
          <div className="disciplines">Marketing <span>×</span> Technology</div>
          <p>{subtitle}</p>
          <div className="profile-actions">
            <a className="action" href="#journey">My experience ↓</a>
            <a href="#services">Freelance services ↗</a>
          </div>
        </div>
        <figure className="portrait">
          <div className="portrait-frame">
            <img src={portrait?.trim() || "/profile_image.jpg"} width="500" height="500" alt="Nhan Ho" fetchPriority="high" />
          </div>
          <svg aria-hidden="true" className="orbit" viewBox="0 0 500 500">
            <g transform="rotate(-23 250 250)">
              <path d="M-22 250a272 100 0 0 0 544 0" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="128" cy="339" r="7" fill="currentColor"/>
            </g>
            <g transform="translate(421 63)" stroke="currentColor" strokeWidth="9">
              {Array.from({length: 6}, (_, i) => <path key={i} d="M0 -44V44" transform={"rotate(" + i * 30 + ")"} />)}
            </g>
          </svg>
          <figcaption><span>NH / 01</span><span>CRM · Email · Automation</span></figcaption>
        </figure>
      </div>
      <div className="toolkit">
        <span>My toolkit</span>
        {["n8n","React","Node.js","Prisma","Supabase"].map(tool => <strong key={tool}>{tool}</strong>)}
      </div>
    </section>
  );
};
export default Hero;
