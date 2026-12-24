import { DatabaseSync } from 'node:sqlite';
const path = process.argv[2];
if (!path) throw new Error('Pass the SQLite database path.');
const db = new DatabaseSync(path);
for (const name of ['colleges', 'users', 'auth_users', 'events', 'registrations', 'tickets', 'growth_experiences']) {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM ${name}`).get();
  console.log(`${name}: ${row.n}`);
}
console.log(`quick_check: ${db.prepare('PRAGMA quick_check').get().quick_check}`);
db.close();
