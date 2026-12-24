import "dotenv/config";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import {
  transaction,
  databasePath,
  isPostgres,
  type DatabaseConnection,
} from "../src/lib/sqlite";
import { categories } from "../src/lib/categories";
import { migrate } from "./migrate.mjs";

export function demoId(key: string) {
  const s = createHash("sha256")
    .update(`convene-growth-demo-v1:${key}`)
    .digest("hex");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20, 32)}`;
}
const names = [
  "Aanya Rao",
  "Dev Menon",
  "Meera Shah",
  "Kabir Bose",
  "Isha Nair",
  "Arjun Sen",
  "Tara Joseph",
  "Rohan Das",
  "Nila Kapoor",
  "Vikram Ali",
  "Sana Roy",
  "Aditya Jain",
  "Leela Thomas",
  "Neel Verma",
  "Zoya Khan",
  "Maya Iyer",
];
export const titles = [
  [
    "Build a Campus Companion",
    "Robotics Open Lab",
    "Code for Cleaner Cities",
    "The Accessible Web Sprint",
  ],
  [
    "Sunrise Track Meet",
    "The Intercollege Badminton Open",
    "Five-a-Side Under Lights",
    "Climb Together: Beginner Bouldering",
  ],
  [
    "Stories Through a Lens",
    "The Campus Zine Studio",
    "Design for Everyday Access",
    "Sketch the City Walk",
  ],
  [
    "Acoustic Courtyard",
    "Curtain Call: Student Theatre",
    "Rhythm Exchange",
    "The Spoken Word Evening",
  ],
  [
    "The Campus Debate Open",
    "Ideas at the Round Table",
    "Speak with Confidence",
    "Student Leadership Forum",
  ],
  [
    "Riverbank Restoration Day",
    "Books Beyond Campus",
    "Community Digital Helpdesk",
    "Neighbourhood Learning Circle",
  ],
  [
    "Festival Production Studio",
    "Meet the Welcome Crew",
    "Behind the Main Stage",
    "Run the Campus Games",
  ],
  [
    "Make Your First Prototype",
    "Storytelling with Data",
    "Facilitation in Practice",
    "A Practical Guide to Presenting",
  ],
  [
    "The Student Founders Market",
    "Pitch in the Courtyard",
    "From Problem to Prototype",
    "The Social Enterprise Studio",
  ],
  [
    "Student Research Exchange",
    "Citizen Science Field Lab",
    "Open Science Poster Walk",
    "Questions Worth Testing",
  ],
  [
    "The Interdisciplinary Mixer",
    "Find Your Project People",
    "Peer Learning Picnic",
    "Newcomers at the Commons",
  ],
  [
    "Languages Around the Courtyard",
    "Heritage on a Plate",
    "The Campus Culture Trail",
    "Stories of Home Festival",
  ],
];
const skills = [
  ["programming", "teamwork"],
  ["teamwork", "fitness"],
  ["design", "storytelling"],
  ["performance", "communication"],
  ["public speaking", "leadership"],
  ["community service", "empathy"],
  ["event planning", "teamwork"],
  ["problem solving", "presentation"],
  ["entrepreneurship", "budgeting"],
  ["research", "critical thinking"],
  ["collaboration", "communication"],
  ["cultural awareness", "storytelling"],
];
export async function seedGrowth(db: DatabaseConnection, anchor = Date.now()) {
  const colleges = await db
    .prepare("SELECT id FROM colleges ORDER BY id LIMIT 4")
    .all();
  if (!colleges.length)
    throw new Error(
      "The preserved reference database must be initialized first.",
    );
  const iso = (days: number) =>
    new Date(anchor + days * 86400000).toISOString();
  const insert = (sql: string, ...args: any[]) => db.prepare(sql).run(...args);
  for (let i = 0; i < names.length; i++) {
    const user = demoId(`user:${i}`),
      area = categories[i % 12],
      college = colleges[i % colleges.length].id;
    await insert(
      "INSERT INTO users(id,email,display_name,college_id,is_demo,created_at) VALUES(?,?,?,?,1,?) ON CONFLICT(id) DO NOTHING",
      user,
      `growth-${i}@demo.invalid`,
      names[i],
      college,
      iso(-320),
    );
    await insert(
      "INSERT INTO growth_preferences(user_id,interests,skills,goals,roles,portfolio_public,leaderboard_opt_in) VALUES(?,?,?,?,?,1,1) ON CONFLICT(user_id) DO NOTHING",
      user,
      JSON.stringify([area[0], categories[(i + 3) % 12][0]]),
      JSON.stringify(skills[i % 12]),
      JSON.stringify([
        i % 3 === 0
          ? "Explore a new interest"
          : i % 3 === 1
            ? "Create something with a team"
            : "Contribute to my community",
      ]),
      JSON.stringify([i % 2 ? "volunteer" : "contributor"]),
    );
  }
  for (let c = 0; c < categories.length; c++) {
    const college = colleges[c % colleges.length].id,
      organization = demoId(`org:${c}`),
      owner = demoId(`user:${c}`);
    await insert(
      "INSERT INTO organizations(id,college_id,name,category,description,is_approved,is_demo) VALUES(?,?,?,?,?,1,1) ON CONFLICT(id) DO NOTHING",
      organization,
      college,
      `${categories[c][1]} Society`,
      categories[c][0],
      "A student society for shared projects, learning and campus activities.",
    );
    const venue = await db
      .prepare("SELECT id FROM venues WHERE college_id=? ORDER BY id LIMIT 1")
      .get(college);
    for (let j = 0; j < 4; j++) {
      const key = demoId(`event:${c}:${j}`),
        start = j < 2 ? -180 + c * 3 + j * 20 : 5 + c * 2 + j * 5;
      await insert(
        "INSERT INTO events(id,organization_id,venue_id,title,description,category,status,starts_at,ends_at,registration_opens_at,registration_closes_at,capacity,poster_url,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,'published',?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
        key,
        organization,
        venue?.id || null,
        titles[c][j],
        `Explore ${categories[c][1].toLowerCase()} through practical activities, peer collaboration and space to reflect.`,
        categories[c][0],
        iso(start),
        iso(start + 0.1),
        iso(Math.min(-10, start - 20)),
        iso(start - 1),
        40,
        `/growth-covers/${categories[c][0]}.webp`,
        owner,
        iso(-200),
        iso(-200),
      );
      await insert(
        "INSERT INTO growth_event_meta(event_id,category_id,format,skills,cost,minutes) VALUES(?,?,?,?,0,120) ON CONFLICT(event_id) DO NOTHING",
        key,
        categories[c][0],
        j % 2 ? "Workshop" : "Campus event",
        JSON.stringify(skills[c]),
      );
    }
  }
  for (let i = 0; i < 8; i++) {
    const key = demoId(`project:${i}`),
      c = i % 12,
      owner = demoId(`user:${i}`),
      teammate = demoId(`user:${i + 8}`);
    await insert(
      "INSERT INTO growth_projects(id,owner_id,event_id,college_id,title,description,category_id,skills,objectives,outcomes,open_roles,visibility,status,published,is_demo,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'public',?,1,1,?) ON CONFLICT(id) DO NOTHING",
      key,
      owner,
      demoId(`event:${c}:0`),
      colleges[i % colleges.length].id,
      [
        "Campus Access Map",
        "The Community Sports Diary",
        "Stories from the Commons",
        "An Evening of Many Voices",
        "The Student Listening Project",
        "Neighbourhood Learning Kit",
        "A Festival Handover Handbook",
        "The Everyday Data Studio",
      ][i],
      "A team project that continues after a campus event, with credited contributions and documented learning.",
      categories[c][0],
      JSON.stringify(skills[c]),
      "Turn a shared campus experience into a useful team outcome.",
      i % 2
        ? "A tested first version and a documented team reflection."
        : "A working prototype is being refined.",
      "Design, coordination and storytelling contributors",
      i % 2 ? "completed" : "active",
      iso(-90),
    );
    for (const [user, role] of [
      [owner, "owner"],
      [teammate, "contributor"],
    ])
      await insert(
        "INSERT INTO growth_members(project_id,user_id,role,contribution) VALUES(?,?,?,?) ON CONFLICT(project_id,user_id) DO NOTHING",
        key,
        user,
        role,
        "Research, collaboration and practical delivery.",
      );
    await insert(
      "INSERT INTO growth_project_items(id,project_id,author_id,assignee_id,kind,title,body,due_at,status,created_at) VALUES(?,?,?,?,'milestone',?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      demoId(`milestone:${i}`),
      key,
      owner,
      teammate,
      "Share a tested first version",
      "Team milestone with feedback and reflection.",
      iso(i % 2 ? -25 : 14),
      i % 2 ? "done" : "todo",
      iso(-40),
    );
    await insert(
      "INSERT INTO growth_opportunities(id,owner_id,project_id,college_id,title,description,category_id,kind,role,skills,learning,location,starts_at,ends_at,deadline,capacity,minutes,is_demo,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,5,120,1,?) ON CONFLICT(id) DO NOTHING",
      demoId(`opportunity:${i}`),
      owner,
      key,
      colleges[i % colleges.length].id,
      [
        "Document the community sports day",
        "Welcome newcomers to the studio",
        "Create a visual learning resource",
        "Support a student performance",
        "Host a listening circle",
        "Help at the digital support desk",
        "Coordinate a festival shift",
        "Present a research story",
      ][i],
      "A role with defined responsibilities and an opportunity to learn alongside a small student team.",
      categories[c][0],
      i % 2 ? "Event volunteering" : "Project role",
      i % 2 ? "volunteer" : "contributor",
      JSON.stringify(skills[c]),
      "Practise communication, teamwork and a focused contribution.",
      "Campus commons",
      iso(20 + i),
      iso(20.1 + i),
      iso(15 + i),
      iso(-5),
    );
  }
  for (let i = 0; i < names.length; i++) {
    const user = demoId(`user:${i}`),
      verifier = demoId(`user:${(i + 1) % 16}`);
    for (let j = 0; j < 10; j++) {
      const c = (i + (j > 5 ? 3 : 0)) % 12,
        verification =
          j % 4 === 0
            ? "self_reported"
            : j % 3 === 0
              ? "attendance"
              : "verified";
      await insert(
        "INSERT INTO growth_experiences(id,user_id,title,category_id,format,role,occurred_at,responsibilities,outcome,reflection,skills,source_key,verification,verifier_id,achievement,shared,is_demo,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?) ON CONFLICT(source_key) DO NOTHING",
        demoId(`experience:${i}:${j}`),
        user,
        `${titles[c][j % 4]} — ${["first steps", "practice", "team contribution", "reflection"][j % 4]}`,
        categories[c][0],
        ["Workshop", "Community activity", "Project", "Campus event"][j % 4],
        ["participant", "volunteer", "contributor", "organizer"][j % 4],
        iso(-280 + j * 27),
        "Contributed to a focused task with a student team.",
        "A practical contribution and a reflection on what to explore next.",
        "I enjoyed collaborating and want to try a more focused responsibility next time.",
        JSON.stringify(skills[c]),
        `demo:${i}:${j}`,
        verification,
        verification === "self_reported" ? null : verifier,
        +(j === 7 || j === 9),
        iso(-280 + j * 27),
      );
    }
    const project = i % 8,
      author = i < 8 ? demoId(`user:${i + 8}`) : demoId(`user:${i - 8}`);
    await insert(
      "INSERT INTO growth_feedback(id,subject_id,author_id,context_type,context_id,responsibility,contribution,collaboration,strengths,next_steps,shared,created_at) VALUES(?,?,?,'project',?,?,?,?,?,?,1,?) ON CONFLICT(id) DO NOTHING",
      demoId(`feedback:${i}`),
      user,
      author,
      demoId(`project:${project}`),
      "Team responsibility",
      "Delivered a clear, useful contribution to our shared work.",
      "Listened to peers and communicated progress.",
      "Thoughtful collaboration and dependable follow-through.",
      "Try sharing your work with a broader campus audience.",
      iso(-10),
    );
  }
  return {
    students: 16,
    events: 48,
    experiences: 160,
    projects: 8,
    opportunities: 8,
    feedback: 16,
  };
}
async function covers() {
  await mkdir("public/growth-covers", { recursive: true });
  for (const [index, c] of categories.entries()) {
    const label = c[1].replace(/&/g, "&amp;");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420"><rect width="720" height="420" fill="#f8f4ec"/><circle cx="620" cy="100" r="180" fill="#6f2b46"/><circle cx="620" cy="100" r="125" fill="none" stroke="#c9a66b" stroke-width="2"/><path d="M30 330 Q260 ${80 + index * 12} 680 370" fill="none" stroke="#c9a66b" stroke-width="3"/><text x="48" y="70" font-family="Georgia" font-size="30" fill="#6f2b46">Convene.</text><text x="48" y="255" font-family="Georgia" font-size="38" fill="#2b2b2b">${label}</text><text x="48" y="300" font-family="Arial" font-size="14" fill="#70676a">EXPLORE · CONTRIBUTE · GROW</text><text x="48" y="380" font-family="Arial" font-size="11" fill="#70676a">CAMPUS EXPERIENCE · ORIGINAL COVER</text></svg>`;
    await writeFile(
      `public/growth-covers/${c[0]}.webp`,
      await sharp(Buffer.from(svg)).webp({ quality: 78 }).toBuffer(),
    );
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve("scripts/seed-growth.ts")
) {
  if (
    isPostgres() ||
    process.env.NODE_ENV === "production" ||
    (!databasePath().startsWith(resolve("data") + "/") &&
      !databasePath().startsWith(resolve("data") + "\\"))
  )
    throw new Error(
      "Demo seeding is limited to this copy's local app/data directory.",
    );
  await migrate();
  console.log(await transaction((db) => seedGrowth(db)));
  await covers();
  console.log(
    "Demo data and original compact covers are ready. No authentication accounts were created.",
  );
}
