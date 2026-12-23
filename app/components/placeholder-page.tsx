import Container from "./container";
import { PageTitle } from "./page-title";

export const PlaceholderPage = ({
  title,
  blurb,
}: {
  title: string;
  blurb: string;
}) => {
  return (
    <Container className="pt-6">
      <PageTitle>{title}</PageTitle>
      <p className="mt-4 text-balance">{blurb}</p>
      <p className="text-muted-foreground mt-2 text-sm">Coming soon.</p>
    </Container>
  );
};
