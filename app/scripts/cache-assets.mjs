import {
  readdirSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import sharp from "sharp";
const base = "../references/stitch_convene_campus_engagement_platform";
mkdirSync("public/design", { recursive: true });
mkdirSync("public/fonts", { recursive: true });
const manifest = {};
const failures = [];
for (const screen of readdirSync(base, { withFileTypes: true }).filter((x) =>
  x.isDirectory(),
)) {
  let html;
  try {
    html = readFileSync(`${base}/${screen.name}/code.html`, "utf8");
  } catch {
    continue;
  }
  const urls = [
    ...new Set(
      [
        ...html.matchAll(
          /https:\/\/lh3\.googleusercontent\.com\/aida-public\/[A-Za-z0-9_-]+/g,
        ),
      ].map((m) => m[0]),
    ),
  ];
  manifest[screen.name] = [];
  for (let n = 0; n < urls.length; n++) {
    const target = `public/design/${screen.name}-${n}.webp`;
    try {
      if (!existsSync(target)) {
        const response = await fetch(urls[n], {
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await sharp(Buffer.from(await response.arrayBuffer()))
          .resize({ width: 1600, withoutEnlargement: true })
          .webp({ quality: 85 })
          .toFile(target);
      }
      manifest[screen.name].push(`/design/${screen.name}-${n}.webp`);
    } catch (e) {
      failures.push({ screen: screen.name, url: urls[n], error: e.message });
    }
  }
  console.log(screen.name, manifest[screen.name].length, "cached");
}
for (const [name, family] of [
  ["inter", "Inter:wght@400;500;600;700"],
  ["playfair", "Playfair+Display:wght@500;600;700"],
]) {
  try {
    const response = await fetch(
      `https://fonts.googleapis.com/css2?family=${family}&display=swap`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
    );
    const css = await response.text();
    const url = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) throw new Error("No font URL");
    const font = await fetch(url);
    writeFileSync(
      `public/fonts/${name}.woff2`,
      Buffer.from(await font.arrayBuffer()),
    );
  } catch (e) {
    failures.push({ font: name, error: e.message });
  }
}
writeFileSync("public/design/manifest.json", JSON.stringify(manifest, null, 2));
writeFileSync(
  "../references/asset-download-report.json",
  JSON.stringify({ manifest, failures }, null, 2),
);
console.log("Asset failures:", failures.length);
