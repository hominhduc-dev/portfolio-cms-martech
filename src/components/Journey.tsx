import SectionFlow from "./SectionFlow";

type JourneyItem = {
  id?: number;
  category?: string | null;
  title: string;
  description?: string | null;
};

type JourneyProps = {
  items?: JourneyItem[];
};

const defaultJourney: JourneyItem[] = [
  {
    category: "Marketing",
    title: "Started in Digital Marketing",
    description: "Managed campaigns, analyzed data, and discovered the power of automation.",
  },
  {
    category: "Operations",
    title: "Marketing Operations Lead",
    description: "Built email systems, CRM workflows, and learned to think in systems.",
  },
  {
    category: "Engineering",
    title: "Self-Taught Engineering",
    description: "Learned to code to build better tools - APIs, integrations, and custom solutions.",
  },
  {
    category: "Now",
    title: "Helping Others Bridge the Gap",
    description: "Teaching marketers and founders how to enter the technical side of business.",
  },
];

const Journey = ({ items }: JourneyProps) => {
  const milestones = items && items.length ? items : defaultJourney;

  return (
    <SectionFlow id="journey">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-16">
          <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-4">
            My Journey
          </span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-4">
            From Marketing to Engineering
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            The path I took — and the one I want to make easier for you.
          </p>
        </div>

        <div className="relative milestones">
          <div aria-hidden="true" className="journey-track absolute left-5 sm:left-8 top-0 bottom-0 w-0.5 bg-border md:left-1/2 -translate-x-1/2" />
          
          <div className="space-y-12">
            {milestones.map((milestone, index) => (
              <div key={milestone.title} className="journey-step relative pl-20 md:pl-0">
                <div className={`md:w-1/2 ${index % 2 === 0 ? 'md:pr-16' : 'md:ml-auto md:pl-16'}`}>
                  <div aria-hidden="true" className="journey-dot absolute left-5 sm:left-8 top-6 w-4 h-4 rounded-full bg-primary border-4 border-background md:left-1/2 -translate-x-1/2" />
                  
                  <div className="journey-card p-6 rounded-xl bg-gradient-card border border-border">
                    <span className="text-primary text-sm font-semibold tracking-wider uppercase">
                      {milestone.category}
                    </span>
                    <h3 className="font-display text-lg font-semibold mt-2 mb-2 text-foreground">
                      {milestone.title}
                    </h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {milestone.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SectionFlow>
  );
};

export default Journey;
