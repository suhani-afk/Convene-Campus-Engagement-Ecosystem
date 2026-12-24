import { DatabaseSync } from 'node:sqlite';
const email=process.argv[2];
if (!/^convene-smoke-[0-9a-f]{32}@example\.com$/.test(email || '')) throw new Error('Only this deployment smoke account may be removed.');
const db=new DatabaseSync('/var/lib/convene/convene.db');
db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE;');
try {
  const auth=db.prepare('SELECT id,profile_id FROM auth_users WHERE email=?').get(email);
  const user=db.prepare('SELECT id,is_demo FROM users WHERE email=?').get(email);
  if (!auth && !user) { db.exec('ROLLBACK'); console.log('No smoke account existed.'); process.exit(0); }
  if (!auth || !user || auth.profile_id!==user.id || user.is_demo!==0) throw new Error('Smoke account ownership check failed.');
  const id=user.id;
  for (const table of ['audit_logs','notification_preferences','user_roles','growth_preferences','growth_journeys']) {
    const column=table==='audit_logs'?'actor_id':'user_id';
    db.prepare(`DELETE FROM ${table} WHERE ${column}=?`).run(id);
  }
  db.prepare('DELETE FROM auth_users WHERE id=?').run(auth.id);
  db.prepare('DELETE FROM users WHERE id=?').run(id);
  db.exec('COMMIT');
  console.log('Only the temporary CONVENE smoke account was removed.');
} catch (error) { db.exec('ROLLBACK'); throw error; }
console.log(`quick_check: ${db.prepare('PRAGMA quick_check').get().quick_check}`);
db.close();
