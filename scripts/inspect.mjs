import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const db = new DatabaseSync('references/convene_sqlite_kit/convene.db', {readOnly:true});
const tables = db.prepare("SELECT name, type, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all();
let report = {sqlite: db.prepare('SELECT sqlite_version() version').get(), integrity: db.prepare('PRAGMA integrity_check').all(), foreignKeys:db.prepare('PRAGMA foreign_key_check').all(), tables:tables.map(t => ({...t, ...(t.type==='table' ? {count:db.prepare(`SELECT COUNT(*) n FROM ${t.name}`).get().n,sample:db.prepare(`SELECT * FROM ${t.name} LIMIT 1`).all(), columns:db.prepare(`PRAGMA table_info(${t.name})`).all(), foreignKeys:db.prepare(`PRAGMA foreign_key_list(${t.name})`).all()}: {})})), dates: db.prepare('SELECT status,MIN(starts_at) earliest,MAX(starts_at) latest,COUNT(*) count FROM events GROUP BY status').all(), ticketIntegrity:db.prepare("SELECT COUNT(*) n FROM tickets t JOIN registrations r ON r.id=t.registration_id WHERE r.status='cancelled' AND t.revoked_at IS NULL").get()};
writeFileSync('references/database-inspection.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,tables:report.tables.filter(t=>t.type==='table').map(({name,count,sample})=>({name,count,sample}))},null,2));
const base='references/stitch_convene_campus_engagement_platform';
const screens=[];
for(const dir of readdirSync(base,{withFileTypes:true}).filter(x=>x.isDirectory())){
 try { const html=readFileSync(`${base}/${dir.name}/code.html`,'utf8'); screens.push({screen:dir.name,headings:[...html.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g)].map(x=>x[1].replace(/<[^>]+>/g,'').trim()),assets:[...new Set([...html.matchAll(/(?:src|href)="(https:[^"]+)"/g)].map(x=>x[1]))],colors:[...new Set(html.match(/#[0-9a-fA-F]{6}/g))]}); }catch{}
}
writeFileSync('references/design-inventory.json',JSON.stringify(screens,null,2));
console.log('DESIGNS',JSON.stringify(screens.map(({screen,headings,assets})=>({screen,headings,images:assets.filter(x=>!x.includes('fonts.')&&!x.includes('tailwind'))})),null,2));
