import sharp from "sharp";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = "../design/screenshots";
const files = readdirSync(dir).filter((f) => f.endsWith(".png"));
const cells = [];
for (let i = 0; i < files.length; i++) {
  const buffer = await sharp(`${dir}/${files[i]}`)
    .resize({ width: 300, height: 300, fit: "contain", background: "#ffffff" })
    .png()
    .toBuffer();
  const label = Buffer.from(
    `<svg width="300" height="30"><rect width="300" height="30" fill="#f8f4ec"/><text x="8" y="20" font-size="12" fill="#531430">${files[i].replaceAll("&", "&amp;").replace(".png", "")}</text></svg>`,
  );
  cells.push(
    { input: buffer, top: Math.floor(i / 4) * 335, left: (i % 4) * 305 },
    { input: label, top: Math.floor(i / 4) * 335 + 300, left: (i % 4) * 305 },
  );
}
await sharp({
  create: {
    width: 1220,
    height: Math.ceil(files.length / 4) * 335,
    channels: 3,
    background: "#fcfbf8",
  },
})
  .composite(cells)
  .png()
  .toFile("../references/design-contact-sheet.png");
console.log("Created source screen contact sheet.");
