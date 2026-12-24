import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import {
  Aperture,
  BookOpenText,
  Bot,
  Camera,
  ChartNoAxesCombined,
  CircuitBoard,
  Clapperboard,
  CodeXml,
  Compass,
  Drama,
  Dumbbell,
  FerrisWheel,
  FlaskConical,
  Flower2,
  Footprints,
  Goal,
  HandHeart,
  Hammer,
  HeartHandshake,
  Landmark,
  Leaf,
  Lightbulb,
  Megaphone,
  MessagesSquare,
  MicVocal,
  Microscope,
  Mountain,
  Music2,
  NotebookPen,
  Palette,
  PenTool,
  Presentation,
  Rocket,
  ScanEye,
  Sparkles,
  Sprout,
  Store,
  Target,
  Theater,
  Trees,
  Trophy,
  UtensilsCrossed,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { categories, categoryId, type CategoryId } from "../src/lib/categories";
import { titles, demoId } from "./seed-growth";

export type PosterEvent = {
  eventId: string;
  title: string;
  category: string;
  url?: string;
  startsAt?: string;
};

const colors: Record<CategoryId, [string, string, string]> = {
  technology: ["#204fa5", "#d9e8ff", "#e9b866"],
  sports: ["#925407", "#ffead0", "#e9a334"],
  creative: ["#8d2d64", "#f7dfeb", "#d96e98"],
  performance: ["#922f41", "#f7e3df", "#dc8971"],
  leadership: ["#742a46", "#f3e1e7", "#ca8e9e"],
  service: ["#33604c", "#e0ebe2", "#94b790"],
  crew: ["#945020", "#f7e4d5", "#d99550"],
  learning: ["#357369", "#dff0e8", "#8cc6ad"],
  enterprise: ["#835b12", "#f7edcf", "#d5ad48"],
  research: ["#433f81", "#e9e7f7", "#a6a1d6"],
  community: ["#5a5084", "#ebe7f5", "#afa4d5"],
  culture: ["#a44258", "#f9e3e0", "#e89585"],
};

const subjects: [RegExp, LucideIcon, string][] = [
  [/robot/i, Bot, "ROBOTICS"],
  [/code|web/i, CodeXml, "DIGITAL"],
  [/engineering|circuit/i, CircuitBoard, "ENGINEERING"],
  [/prototype|build|makers?/i, Hammer, "MAKE"],
  [/badminton/i, Target, "ON COURT"],
  [/five-a-side|games?/i, Goal, "GAME DAY"],
  [/track|run|athletic/i, Footprints, "MOVE"],
  [/climb|boulder/i, Mountain, "REACH HIGHER"],
  [/fitness/i, Dumbbell, "MOVE"],
  [/lens|photograph|light walk/i, Camera, "THROUGH THE LENS"],
  [/zine|books?|stories|storytelling/i, BookOpenText, "STORIES"],
  [/sketch|design|creative/i, Palette, "CREATE"],
  [/acoustic|rhythm|music/i, Music2, "LISTEN"],
  [/spoken|speak/i, MicVocal, "YOUR VOICE"],
  [/theatre|curtain/i, Drama, "ON STAGE"],
  [
    /debate|dialogue|round table|ideas assembly/i,
    MessagesSquare,
    "IN CONVERSATION",
  ],
  [/facilitat|present|leadership/i, Presentation, "TAKE THE LEAD"],
  [/river|restoration|cleaner cit/i, Trees, "FOR OUR WORLD"],
  [/repair/i, Wrench, "REPAIR TOGETHER"],
  [/helpdesk|volunteer|community action/i, HandHeart, "GIVE BACK"],
  [
    /festival production|main stage|behind the/i,
    Clapperboard,
    "BEHIND THE SCENES",
  ],
  [/welcome crew|campus games/i, Megaphone, "MAKE IT HAPPEN"],
  [/data/i, ChartNoAxesCombined, "FIND THE STORY"],
  [/practical learning|workshop|guide|learn/i, BookOpenText, "LEARN TOGETHER"],
  [/market/i, Store, "FRESH IDEAS"],
  [/pitch|founder|startup|enterprise/i, Rocket, "START HERE"],
  [/research|science|testing|questions/i, FlaskConical, "STAY CURIOUS"],
  [/field lab/i, Microscope, "DISCOVER"],
  [
    /project people|mixer|peer|newcomer|connect/i,
    UsersRound,
    "FIND YOUR PEOPLE",
  ],
  [/heritage|culture|home|languages/i, Flower2, "CELEBRATE"],
  [/plate/i, UtensilsCrossed, "COME TO THE TABLE"],
];

const formats: [RegExp, LucideIcon, string][] = [
  [/fieldnotes/i, NotebookPen, "FIELD NOTES"],
  [/symposium|forum|assembly|roundtable/i, MessagesSquare, "OPEN CONVERSATION"],
  [/courtyard|commons/i, Landmark, "IN THE COMMONS"],
  [/open house|discovery|explorations/i, Compass, "EXPLORE"],
  [/showcase|exhibition/i, ScanEye, "ON SHOW"],
  [/challenge|competition/i, Trophy, "TAKE PART"],
  [/practice|workshop/i, Target, "HANDS ON"],
  [/studio|lab/i, PenTool, "IN THE STUDIO"],
  [/collective|gathering|circle|meetup/i, HeartHandshake, "TOGETHER"],
  [/festival|carnival/i, FerrisWheel, "CELEBRATE"],
  [/retreat|weekender/i, Sprout, "TAKE TIME"],
  [/exchange|perspectives|sessions/i, Aperture, "NEW PERSPECTIVES"],
];

const fallback: Record<CategoryId, [LucideIcon, string]> = {
  technology: [CircuitBoard, "MAKE SOMETHING"],
  sports: [Footprints, "GET MOVING"],
  creative: [Palette, "CREATE"],
  performance: [Theater, "TAKE THE STAGE"],
  leadership: [MessagesSquare, "SPEAK UP"],
  service: [HandHeart, "LEND A HAND"],
  crew: [Megaphone, "MAKE IT HAPPEN"],
  learning: [BookOpenText, "LEARN TOGETHER"],
  enterprise: [Lightbulb, "START SOMETHING"],
  research: [Microscope, "BE CURIOUS"],
  community: [UsersRound, "BELONG"],
  culture: [Sparkles, "CELEBRATE"],
};

const secondaryByCategory: Record<CategoryId, LucideIcon> = {
  technology: CircuitBoard,
  sports: Trophy,
  creative: Sparkles,
  performance: Music2,
  leadership: Megaphone,
  service: Leaf,
  crew: Lightbulb,
  learning: NotebookPen,
  enterprise: Store,
  research: ScanEye,
  community: HeartHandshake,
  culture: Flower2,
};

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const slug = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const hash = (value: string) =>
  [...value].reduce(
    (result, char) => (result * 31 + char.charCodeAt(0)) >>> 0,
    7,
  );

function titleLines(title: string) {
  const words = title.split(/\s+/);
  for (const size of [57, 53, 49, 45, 41]) {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.length - 1;
      if (
        last >= 0 &&
        (lines[last].length + word.length + 1) * size * 0.62 < 455
      )
        lines[last] += ` ${word}`;
      else lines.push(word);
    }
    if (
      lines.length <= 4 &&
      lines.every((line) => line.length * size * 0.62 < 460)
    )
      return { lines, size };
  }
  return { lines: [title], size: 35 };
}

function chooseSubject(title: string, category: CategoryId) {
  const matched =
    subjects.find(([pattern]) => pattern.test(title)) ||
    formats.find(([pattern]) => pattern.test(title));
  return matched ? ([matched[1], matched[2]] as const) : fallback[category];
}

function iconSvg(Icon: LucideIcon, color: string, size: number) {
  return renderToStaticMarkup(
    createElement(Icon, {
      size,
      color,
      strokeWidth: size > 100 ? 3.4 : 2.2,
      absoluteStrokeWidth: true,
    }),
  );
}

function badmintonArt(color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="252" height="252" viewBox="0 0 252 252" fill="none" stroke="${color}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="112" cy="91" rx="57" ry="76" transform="rotate(31 112 91)"/>
    <path d="M62 57l99 62M54 83l96 60M64 31l103 64M89 20l92 56M61 101l87-49M77 135l99-62M100 156l81-57M145 143l59 76M197 209l23 32"/>
    <path d="M29 178l28 12-7 27-21-39ZM29 178l-7 31 28 8M29 178l21 39"/>
  </svg>`;
}

function posterSvg(event: PosterEvent) {
  const category = categoryId(event.category);
  const [ink, tint, accent] = colors[category];
  const label = categories.find(([id]) => id === category)![1].toUpperCase();
  const seed = hash(event.eventId);
  const variant = seed % 4;
  const dark = variant === 1;
  const paper = dark ? ink : variant === 2 ? tint : "#f8f5ed";
  const text = dark ? "#fffbf3" : ink;
  const artBack = dark ? tint : variant === 3 ? ink : tint;
  const artInk = variant === 3 ? "#fffaf0" : ink;
  const [Icon, note] = chooseSubject(event.title, category);
  const secondary = secondaryByCategory[category];
  const { lines, size } = titleLines(event.title);
  const firstY = 287 - (lines.length - 1) * (size * 0.53);
  const date =
    event.startsAt && !Number.isNaN(Date.parse(event.startsAt))
      ? new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
          .format(new Date(event.startsAt))
          .toUpperCase()
      : "CAMPUS EXPERIENCE";
  const art = /badminton/i.test(event.title)
    ? badmintonArt(artInk)
    : iconSvg(Icon, artInk, 252);
  const small = iconSvg(secondary, artInk, 58);
  const x = 587 + (seed % 3) * 13;
  const y = 159 + (seed % 4) * 8;
  const decorations = Array.from({ length: 5 }, (_, i) => {
    const px = 603 + ((seed >> (i + 1)) % 286);
    const py = 73 + ((seed >> (i + 4)) % 445);
    return `<circle cx="${px}" cy="${py}" r="${i % 2 ? 3 : 5}" fill="${accent}" opacity=".9"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
    <rect width="960" height="600" fill="${paper}"/>
    <rect x="558" y="0" width="402" height="600" fill="${artBack}"/>
    <path d="M558 0v600" stroke="${accent}" stroke-width="5"/>
    <rect x="24" y="24" width="912" height="552" rx="2" fill="none" stroke="${dark ? "#ffffff79" : ink + "69"}" stroke-width="1.5"/>
    <path d="M581 504c70-90 184-114 312-91M610 76c78 40 172 30 258-16" fill="none" stroke="${artInk}" stroke-opacity=".2" stroke-width="2"/>
    <circle cx="770" cy="297" r="184" fill="none" stroke="${artInk}" stroke-opacity=".22" stroke-width="2"/>
    <circle cx="770" cy="297" r="152" fill="none" stroke="${artInk}" stroke-opacity=".12" stroke-width="2"/>
    ${decorations}
    <g transform="translate(${x} ${y}) rotate(${(seed % 13) - 6} 126 126)">${art}</g>
    <g transform="translate(798 455)">${small}</g>
    <text x="56" y="76" font-family="Georgia, serif" font-size="28" fill="${text}">Convene<tspan fill="${accent}">.</tspan></text>
    <path d="M56 101h45" stroke="${accent}" stroke-width="4"/>
    <text x="56" y="144" font-family="Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2.3" fill="${text}">${escape(label)}</text>
    ${lines.map((line, i) => `<text x="54" y="${Math.round(firstY + i * size * 1.09)}" font-family="Georgia, serif" font-size="${size}" font-weight="700" fill="${text}">${escape(line)}</text>`).join("")}
    <path d="M56 479h444" stroke="${text}" stroke-opacity=".4"/>
    <text x="56" y="517" font-family="Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="1.8" fill="${text}">${escape(date)}</text>
    <text x="56" y="550" font-family="Arial, sans-serif" font-size="12" letter-spacing="2" fill="${text}" opacity=".7">A CONVENE CAMPUS EXPERIENCE</text>
    <text x="586" y="555" font-family="Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="2" fill="${artInk}">${escape(note)}</text>
  </svg>`;
}

export async function renderCataloguePosters(events: PosterEvent[]) {
  const directory = "public/growth-covers";
  mkdirSync(directory, { recursive: true });
  const records = [];
  for (const event of events) {
    const filename =
      event.url && /^\/growth-covers\/[a-z0-9-]+\.webp$/.test(event.url)
        ? basename(event.url)
        : `${slug(event.title)}-${event.eventId.slice(0, 8)}.webp`;
    const buffer = await sharp(Buffer.from(posterSvg(event)))
      .webp({ quality: 82, effort: 5 })
      .toBuffer();
    if (buffer.length > 122_880)
      throw Error(`${event.title} poster exceeds 120 KB`);
    writeFileSync(join(directory, filename), buffer);
    records.push({
      eventId: event.eventId,
      title: event.title,
      category: categoryId(event.category),
      url: `/growth-covers/${filename}`,
      bytes: buffer.length,
      source:
        "Original event-specific vector design in scripts/catalogue-art.ts",
      license: "Original project artwork; no third-party image assets.",
    });
  }
  writeFileSync(
    join(directory, "catalogue-sources.json"),
    JSON.stringify(records, null, 2),
  );
  return records;
}

export async function generateCatalogueArt(extra: PosterEvent[] = []) {
  const base = categories.flatMap(([category], ci) =>
    titles[ci].map((title, index) => ({
      eventId: demoId(`event:${ci}:${index}`),
      title,
      category,
      url: `/growth-covers/${category}-${["atelier", "commons", "gathering", "discovery"][index]}.webp`,
    })),
  );
  return renderCataloguePosters([...base, ...extra]);
}
