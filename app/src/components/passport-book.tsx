"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  BookOpen,
  Printer,
} from "lucide-react";
import { categories } from "@/lib/categories";
import { botanicalCategories } from "@/lib/botanical-categories";
import { BotanicalSymbol } from "./botanical-symbol";
import { ApiForm } from "./actions";

type Entry = Record<string, any>;
type Profile = { display_name: string; campus: string; created_at: string };
const list = (value?: string): string[] => {
  try {
    return JSON.parse(value || "[]").map(String);
  } catch {
    return [];
  }
};
const day = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
const label = (entry: Entry) =>
  entry.verification === "verified"
    ? "Verified contribution"
    : entry.verification === "attendance"
      ? "Attendance confirmed"
      : "Self-reported";

export function PassportBook({
  experiences,
  total,
  profile,
}: {
  experiences: Entry[];
  total: number;
  profile: Profile;
}) {
  const [page, setPage] = useState(-1);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const [direction, setDirection] = useState("forward");
  const [indexOpen, setIndexOpen] = useState(false);
  const chosen = page < 0 ? null : categories[page];
  const chosenEntries = chosen
    ? experiences.filter((x) => x.category_id === chosen[0])
    : [];
  const selected = chosenEntries.find((x) => x.id === entryId);
  const confirmed = experiences.filter(
    (x) => x.verification !== "self_reported",
  );
  const visited = categories.filter(([id]) =>
    confirmed.some((x) => x.category_id === id),
  ).length;
  const contributions = experiences.filter(
    (x) => x.verification === "verified",
  ).length;

  function goTo(next: number, id: string | null = null) {
    setDirection(next < page ? "back" : "forward");
    setPage(Math.max(-1, Math.min(categories.length - 1, next)));
    setEntryId(id);
    setTurn((n) => n + 1);
    setIndexOpen(false);
  }
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (hash.startsWith("experience-")) {
      const item = experiences.find((x) => x.id === hash.slice(11));
      if (item) {
        const n = categories.findIndex(([id]) => id === item.category_id);
        setPage(n);
        setEntryId(item.id);
      }
    } else if (hash.startsWith("category-")) {
      const n = categories.findIndex(([id]) => id === hash.slice(9));
      if (n >= 0) setPage(n);
    }
  }, [experiences]);
  useEffect(() => {
    if (!entryId) return;
    const node = document.getElementById(`experience-${entryId}`);
    if (!node) return;
    node.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [entryId, page]);
  const initial = profile.display_name.trim().charAt(0).toUpperCase() || "S";
  return (
    <div className="passport-shell">
      <div className="passport-toolbar">
        <div>
          <p className="eyebrow">YOUR LIFE BEYOND ACADEMICS</p>
          <p>Open your stamps to read the experiences behind them.</p>
        </div>
        <button
          type="button"
          className="btn secondary small"
          onClick={() => window.print()}
        >
          <Printer size={16} /> Print passport
        </button>
      </div>
      <div className="passport-spread">
        <div
          className="passport-cover"
          aria-label="Convene Experience Passport cover"
        >
          <div className="passport-cover-frame">
            <p className="passport-cover-kicker">CONVENE · STUDENT PASSPORT</p>
            <svg
              className="passport-cover-emblem"
              viewBox="0 0 170 160"
              aria-hidden="true"
            >
              <circle
                cx="85"
                cy="62"
                r="46"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                opacity=".55"
              />
              <path
                d="M85 13V7M85 117v-6M32 62h-7m120 0h-7M49 26l-5-5m82 82-5-5m5-72 5-5m-82 82-5 5"
                stroke="currentColor"
              />
              <path
                d="M85 31l8 31-8 31-8-31z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M85 97Q57 82 23 89v42q36-8 62 13 26-21 62-13V89q-34-7-62 8zm0 0v47"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M32 99q25-3 43 7m20 0q19-10 43-7M32 110q25-3 43 7m20 0q19-10 43-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </svg>
            <h2>
              EXPERIENCE
              <br />
              PASSPORT
            </h2>
            <p className="passport-cover-tagline">
              Explore. Contribute. Belong.
            </p>
            <div className="passport-holder">
              <span className="passport-monogram">{initial}</span>
              <div>
                <small>HOLDER</small>
                <strong>{profile.display_name}</strong>
                <small>INSTITUTION</small>
                <strong>{profile.campus || "Your campus"}</strong>
              </div>
            </div>
            <p className="passport-cover-foot">
              A RECORD OF YOUR CAMPUS JOURNEY
            </p>
          </div>
        </div>
        <div
          className="passport-paper"
          key={`${page}-${turn}`}
          data-direction={direction}
        >
          {page === -1 ? (
            <>
              <div className="passport-page-head">
                <div>
                  <small>01 · ENTRY RECORD</small>
                  <h2>Identity &amp; entry record</h2>
                </div>
                <span className="passport-private">
                  <LockKeyhole size={13} /> Private by default
                </span>
              </div>
              <div className="passport-identity">
                <span className="passport-identity-initial">{initial}</span>
                <div>
                  <small>NAME</small>
                  <strong>{profile.display_name}</strong>
                </div>
                <div>
                  <small>CAMPUS</small>
                  <strong>{profile.campus || "Your campus"}</strong>
                </div>
                <div>
                  <small>MEMBER SINCE</small>
                  <strong>{new Date(profile.created_at).getFullYear()}</strong>
                </div>
              </div>
              <div className="passport-stats">
                <div>
                  <strong>{total}</strong>
                  <small>Experiences</small>
                </div>
                <div>
                  <strong>{visited}</strong>
                  <small>Areas explored</small>
                </div>
                <div>
                  <strong>{contributions}</strong>
                  <small>Verified contributions</small>
                </div>
              </div>
              <div className="passport-section-head">
                <h3>Campus entry stamps</h3>
                <span>{visited} of 12 areas visited</span>
              </div>
              <div className="passport-stamp-grid">
                {categories.map(([id, name]) => {
                  const entries = confirmed.filter((x) => x.category_id === id);
                  const spec = botanicalCategories[id];
                  return (
                    <button
                      type="button"
                      key={id}
                      className={`passport-stamp ${entries.length ? "earned" : "unearned"}`}
                      style={{ color: spec.color }}
                      onClick={() =>
                        goTo(categories.findIndex(([key]) => key === id))
                      }
                      aria-label={`${name}: ${entries.length} confirmed ${entries.length === 1 ? "entry" : "entries"}. Open category page.`}
                    >
                      <svg viewBox="-24 -24 48 48" aria-hidden="true">
                        <g
                          transform={
                            entries.some((x) => !!x.achievement)
                              ? "translate(-6 -4) scale(.72)"
                              : undefined
                          }
                        >
                          <BotanicalSymbol category={id} />
                        </g>
                        {entries.some((x) => !!x.achievement) && (
                          <g transform="translate(10 10) scale(.52)">
                            <BotanicalSymbol category={id} fruit />
                          </g>
                        )}
                      </svg>
                      <span>
                        <strong>{name}</strong>
                        <small>
                          {entries.length
                            ? `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`
                            : "Not yet stamped"}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="passport-stamp-hint">
                Select a stamp to turn to its category page and read the
                experiences behind it.
              </p>
            </>
          ) : (
            chosen && (
              <>
                <div className="passport-page-head">
                  <div>
                    <small>
                      {String(page + 2).padStart(2, "0")} · CATEGORY RECORD
                    </small>
                    <h2>{chosen[1]}</h2>
                    <p>{chosen[2]}</p>
                  </div>
                  <span className="passport-private">
                    {
                      chosenEntries.filter(
                        (x) => x.verification !== "self_reported",
                      ).length
                    }{" "}
                    confirmed
                  </span>
                </div>
                <div
                  className="passport-category-seal"
                  style={{ color: botanicalCategories[chosen[0]].color }}
                >
                  <svg viewBox="-24 -24 48 48" aria-hidden="true">
                    <BotanicalSymbol category={chosen[0]} />
                  </svg>
                  <div>
                    <strong>{botanicalCategories[chosen[0]].flower}</strong>
                    <span>
                      {botanicalCategories[chosen[0]].fruit} marks an
                      achievement
                    </span>
                  </div>
                  {chosenEntries.some(
                    (x) => !!x.achievement && x.verification === "verified",
                  ) && (
                    <svg
                      viewBox="-24 -24 48 48"
                      aria-label={`${botanicalCategories[chosen[0]].fruit} achievement`}
                    >
                      <BotanicalSymbol category={chosen[0]} fruit />
                    </svg>
                  )}
                </div>
                <div className="passport-section-head">
                  <h3>Experience entries</h3>
                  <span>{chosenEntries.length} in this area</span>
                </div>
                {chosenEntries.length ? (
                  <div className="passport-entry-list">
                    {chosenEntries.map((x) => (
                      <div key={x.id} className="passport-entry-item">
                        <button
                          type="button"
                          aria-expanded={entryId === x.id}
                          onClick={() =>
                            setEntryId(entryId === x.id ? null : x.id)
                          }
                        >
                          <span>
                            <small>
                              {day(x.occurred_at)} · {x.role}
                            </small>
                            <strong>{x.title}</strong>
                          </span>
                          <span className="passport-entry-status">
                            {label(x)} <ChevronRight size={14} />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="passport-empty">
                    <BookOpen size={30} />
                    <strong>A new page to fill</strong>
                    <p>Explore this area to earn its first entry stamp.</p>
                  </div>
                )}
                {selected && (
                  <article
                    id={`experience-${selected.id}`}
                    className="passport-entry-detail"
                  >
                    <div className="passport-entry-detail-head">
                      <small>{label(selected)}</small>
                      <button
                        type="button"
                        onClick={() => setEntryId(null)}
                        aria-label="Close experience details"
                      >
                        ×
                      </button>
                    </div>
                    <h3>{selected.title}</h3>
                    <p className="passport-entry-meta">
                      {day(selected.occurred_at)} · {selected.format} ·{" "}
                      {selected.role}
                    </p>
                    {selected.responsibilities && (
                      <p>
                        <strong>Contribution</strong>
                        <br />
                        {selected.responsibilities}
                      </p>
                    )}
                    {selected.outcome && (
                      <p>
                        <strong>Outcome</strong>
                        <br />
                        {selected.outcome}
                      </p>
                    )}
                    {list(selected.skills).length > 0 && (
                      <p>
                        <strong>Skills explored</strong>
                        <br />
                        {list(selected.skills).join(" · ")}
                      </p>
                    )}
                    {selected.achievement ? (
                      <p className="passport-achievement">
                        <svg viewBox="-24 -24 48 48" aria-hidden="true">
                          <BotanicalSymbol
                            category={selected.category_id}
                            fruit
                          />
                        </svg>
                        Achievement recorded
                      </p>
                    ) : null}
                    {selected.verifier && (
                      <p className="passport-verifier">
                        Confirmed by {selected.verifier}
                      </p>
                    )}
                    {selected.evidence_url && (
                      <a
                        className="text-link"
                        href={selected.evidence_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Supporting evidence ↗
                      </a>
                    )}
                    <details>
                      <summary>Reflection and sharing</summary>
                      <ApiForm
                        action="growth-experience-sharing"
                        initial={{ id: selected.id }}
                        submitLabel="Save reflection and sharing"
                      >
                        <label className="field">
                          What did you learn?
                          <textarea
                            name="reflection"
                            rows={3}
                            defaultValue={selected.reflection || ""}
                            maxLength={2000}
                          />
                        </label>
                        <label className="check-label">
                          <input
                            type="checkbox"
                            name="shared"
                            defaultChecked={!!selected.shared}
                          />{" "}
                          Include this experience in my shared portfolio
                        </label>
                      </ApiForm>
                    </details>
                  </article>
                )}
              </>
            )
          )}
          <div className="passport-page-number">
            CONVENE · YOUR CAMPUS JOURNEY{" "}
            <span>{String(page + 2).padStart(2, "0")}</span>
          </div>
        </div>
      </div>
      <div className="passport-controls">
        <button
          type="button"
          className="btn secondary small"
          disabled={page === -1}
          onClick={() => goTo(page - 1)}
        >
          <ChevronLeft size={16} /> Previous page
        </button>
        <button
          type="button"
          className="text-link"
          aria-expanded={indexOpen}
          onClick={() => setIndexOpen(!indexOpen)}
        >
          Page index · {page === -1 ? "Overview" : chosen?.[1]}
        </button>
        <button
          type="button"
          className="btn secondary small"
          disabled={page === categories.length - 1}
          onClick={() => goTo(page + 1)}
        >
          Next page <ChevronRight size={16} />
        </button>
      </div>
      {indexOpen && (
        <div className="passport-index">
          <button type="button" onClick={() => goTo(-1)}>
            Overview
          </button>
          {categories.map(([id, name], i) => (
            <button type="button" key={id} onClick={() => goTo(i)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {total > experiences.length && (
        <p className="small muted">
          Showing the most recent {experiences.length} experiences in this
          volume. Older records remain available in the archive.
        </p>
      )}
      <div className="passport-print-record">
        <h1>{profile.display_name} · Experience Passport</h1>
        <p>
          {profile.campus} · {total} experiences
        </p>
        {categories.map(([id, name]) => (
          <section key={id}>
            <h2>{name}</h2>
            {experiences
              .filter((x) => x.category_id === id)
              .map((x) => (
                <article key={x.id}>
                  <h3>{x.title}</h3>
                  <p>
                    {day(x.occurred_at)} · {x.role} · {label(x)}
                  </p>
                  <p>
                    {x.responsibilities} {x.outcome}
                  </p>
                </article>
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}
