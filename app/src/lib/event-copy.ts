export function eventDescription(description = "") {
  return description
    .replace(
      /^An original fictional ([^.]+?) experience: ([^.]+)\. Practise with a small group, share your contribution and reflect on your next step\. Local demonstration only\.$/i,
      (_match, area: string, title: string) =>
        `Explore ${area} at ${title}. Practise with a small group, share your work and discover a next step.`,
    )
    .replace(
      /^A fictional (.+?) gathering: ([^.]+)\. Join a practical session with guided exploration, shared work and a short reflection\. This original local sample is not an external organizer's event\.$/i,
      (_match, area: string, title: string) =>
        `Join ${title} for ${area} activities, shared work and a chance to reflect on what you learned.`,
    )
    .replace(
      /^Fictional demo event focused on /i,
      "A campus event focused on ",
    );
}
