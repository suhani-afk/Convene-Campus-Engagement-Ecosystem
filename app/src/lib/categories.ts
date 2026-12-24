export const categories = [
  ["technology", "Tech Playground", "technology and engineering"],
  ["sports", "Sports Arena", "sports and fitness"],
  ["creative", "Creative Corner", "art, design, writing and photography"],
  ["performance", "Centre Stage", "performing arts"],
  ["leadership", "Debate & Dialogue", "debate, communication and leadership"],
  ["service", "Volunteer Circle", "community and social volunteering"],
  ["crew", "Event Crew", "event volunteering and production"],
  ["learning", "Workshop Junction", "workshops and learning"],
  ["enterprise", "Startup Street", "entrepreneurship and business"],
  ["research", "Research Radar", "research and science"],
  ["community", "Campus Connect", "networking and peer activities"],
  ["culture", "Culture Carnival", "cultural and campus celebrations"],
] as const;
export type CategoryId = (typeof categories)[number][0];
const legacy: Record<string, CategoryId> = {
  "Behind the Scenes": "crew",
  Technology: "technology",
  Hackathon: "technology",
  Workshop: "learning",
  Sports: "sports",
  Cultural: "culture",
  Music: "performance",
  Art: "creative",
  Seminar: "learning",
  Entrepreneurship: "enterprise",
  Social: "service",
  Debate: "leadership",
  Research: "research",
};
export function categoryId(value: string): CategoryId {
  return (
    categories.find((c) => c[0] === value || c[1] === value)?.[0] ||
    legacy[value] ||
    "community"
  );
}
export const categoryLabel = (value: string) =>
  categories.find((c) => c[0] === categoryId(value))![1];
