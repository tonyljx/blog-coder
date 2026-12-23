import { ExternalLink } from "./external-link";
import { Row, Section } from "./row";

const offers = [
  {
    title: "Consultation",
    description: "Get on a paid call with me to discuss your things.",
    href: "https://cal.com/runningpig-pmtfab/chat",
  },
  {
    title: "Hire me and my team",
    description: "Let's build a world class website for your business.",
    href: "https://x.com/abc30037274",
  },
];

export const WorkWithMe = () => {
  return (
    <Section title="Work with me">
      <ul className="flex flex-col gap-4">
        {offers.map((offer) => (
          <Row
            key={offer.href}
            label={
              <ExternalLink href={offer.href} className="font-medium">
                {offer.title}
              </ExternalLink>
            }
          >
            <p className="text-muted-foreground">{offer.description}</p>
          </Row>
        ))}
      </ul>
    </Section>
  );
};
