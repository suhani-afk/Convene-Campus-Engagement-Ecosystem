"use client";

import { useState } from "react";
import Link from "next/link";
import { categories } from "@/lib/categories";
import { botanicalCategories } from "@/lib/botanical-categories";
import { BotanicalSymbol } from "./botanical-symbol";

type Experience = Record<string, any>;

// Fixed points follow the illustrated branches; data changes the markers, never their positions.
const positions: Record<string, [number, number]> = {
  technology: [18, 25],
  sports: [34, 14],
  creative: [70, 18],
  performance: [84, 29],
  leadership: [13, 48],
  service: [29, 40],
  crew: [72, 39],
  learning: [87, 51],
  enterprise: [20, 64],
  research: [36, 58],
  community: [67, 61],
  culture: [82, 70],
};

export function growthStage(count: number) {
  return count === 0
    ? "Seed"
    : count < 3
      ? "Sprout"
      : count < 8
        ? "Young plant"
        : count < 16
          ? "Developing tree"
          : "Flourishing tree";
}

export function OrganicGrove({
  experiences,
  interests = [],
  publicView = false,
  counts,
  compact = false,
  onSelect,
}: {
  experiences: Experience[];
  interests?: string[];
  publicView?: boolean;
  counts?: Record<string, number>;
  compact?: boolean;
  onSelect?: (experience: Experience) => void;
}) {
  const confirmed = experiences.filter(
    (x) => x.verification !== "self_reported",
  );
  const total = counts
    ? Object.values(counts).reduce((sum, count) => sum + count, 0)
    : confirmed.length;
  const [selected, setSelected] = useState<Experience | null>(null);
  const branches = categories
    .map(([id, label]) => {
      const entries = confirmed.filter((x) => x.category_id === id);
      const count = counts?.[id] ?? entries.length;
      const representative =
        entries.find((x) => !!x.achievement) ||
        entries.find((x) => x.verification === "verified") ||
        entries[0];
      return { id, label, count, representative };
    })
    .filter((x) => x.count > 0 && x.representative);
  const select = (entry: Experience) => {
    setSelected(entry);
    onSelect?.(entry);
  };
  return (
    <section
      className={`panel botanical-grove botanical-grove-illustrated ${compact ? "compact" : ""}`}
    >
      {!compact && (
        <div className="row-between">
          <div>
            <p className="eyebrow">YOUR GROVE · {growthStage(total)}</p>
            <h2>
              {total
                ? "Every branch holds a story"
                : "Your story starts with a seed"}
            </h2>
          </div>
          <span className="badge">{total} confirmed experiences</span>
        </div>
      )}
      <div
        className={`grove-art grove-stage-${total === 0 ? "seed" : total < 3 ? "sprout" : total < 8 ? "young" : total < 16 ? "developing" : "flourishing"}`}
        role="group"
        aria-label={`${growthStage(total)}: ${total} confirmed experiences. Select a category marker for details.`}
      >
        {total === 0 ? (
          <div className="grove-seed" aria-label="A seed waiting to grow">
            ◉
          </div>
        ) : (
          <img
            src="/growth-covers/botanical-grove.webp"
            alt="Watercolour tree with a burgundy trunk and green leaves"
            className="grove-art-tree"
            width="900"
            height="780"
          />
        )}
        {branches.map(({ id, label, count, representative }) => {
          const [left, top] = positions[id];
          const item = representative!;
          const categoryEntries = confirmed.filter((x) => x.category_id === id);
          const hasFruit = categoryEntries.some((x) => !!x.achievement);
          const hasFlower = categoryEntries.some(
            (x) => x.verification === "verified",
          );
          const kind = hasFruit ? "fruit" : hasFlower ? "flower" : "leaf";
          const spec = botanicalCategories[id];
          return (
            <button
              key={id}
              type="button"
              className={`grove-branch grove-branch-${kind}`}
              style={{ left: `${left}%`, top: `${top}%`, color: spec.color }}
              aria-label={`${label}: ${count} confirmed experiences. ${hasFlower ? spec.flower + " verified contribution. " : ""}${hasFruit ? spec.fruit + " achievement. " : ""}${kind === "leaf" ? "Attendance leaf. " : ""}Select for details.`}
              aria-pressed={selected?.category_id === id}
              onClick={() => select(item)}
            >
              <svg viewBox="-24 -24 48 48" aria-hidden="true">
                {kind === "leaf" ? (
                  <path d="M-15 10Q-18-15 16-13Q19 13-15 10Z" fill="#82936b" />
                ) : (
                  <>
                    <g
                      transform={
                        hasFruit ? "translate(-7 -5) scale(.72)" : undefined
                      }
                    >
                      <BotanicalSymbol category={id} />
                    </g>
                    {hasFruit && (
                      <g transform="translate(10 10) scale(.52)">
                        <BotanicalSymbol category={id} fruit />
                      </g>
                    )}
                  </>
                )}
              </svg>
              <span className="grove-branch-count">{count}</span>
            </button>
          );
        })}
      </div>
      {!compact && (
        <>
          <div className="grove-category-key">
            {branches.map(({ id, label, count, representative }) => (
              <button
                key={id}
                type="button"
                aria-pressed={selected?.category_id === id}
                onClick={() => select(representative!)}
              >
                <span style={{ background: botanicalCategories[id].color }} />
                {label} <small>{count}</small>
              </button>
            ))}
          </div>
          {selected && (
            <div className="notice grove-selected" role="status">
              <strong>{selected.title}</strong>
              <p>
                {selected.role} · {selected.verification.replaceAll("_", " ")}
              </p>
              <Link
                className="text-link"
                href={
                  publicView
                    ? "#experience-timeline"
                    : `/passport#experience-${selected.id}`
                }
              >
                Read the experience →
              </Link>
            </div>
          )}
          <p className="small muted">
            Leaves mark attendance · Flowers mark verified contributions · Fruit
            marks achievements. Attendance does not certify skill mastery.
            Earned growth remains during quiet seasons.
          </p>
          <Link
            className="text-link"
            href={publicView ? "#experience-timeline" : "/passport"}
          >
            Read the accessible experience timeline →
          </Link>
        </>
      )}
    </section>
  );
}
