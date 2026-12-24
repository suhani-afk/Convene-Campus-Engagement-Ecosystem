type Evidence = Record<string, any>;
export function stepEvidence(entries: Evidence[], path: string, stage: number) {
  const patterns: Record<string, RegExp[]> = {
    build: [
      /workshop|learning|lab/i,
      /project|practice|prototype/i,
      /contributor|team/i,
      /showcase|exhibition|presentation|published/i,
    ],
    serve: [
      /volunteer/i,
      /recurring|return|regular/i,
      /organizer|lead|coordinator/i,
      /mentor/i,
    ],
    play: [
      /practice|fitness|training/i,
      /team|league/i,
      /recurring|regular|training/i,
      /competition|tournament|event volunteer/i,
    ],
    create: [
      /workshop|learning/i,
      /personal|project|design/i,
      /collaboration|contributor|team/i,
      /exhibition|showcase|performance/i,
    ],
  };
  return entries.filter(
    (x) =>
      x.verification !== "self_reported" &&
      (patterns[path] || patterns.build)[stage].test(
        `${x.format} ${x.role} ${x.title} ${x.responsibilities} ${x.outcome}`,
      ),
  );
}
