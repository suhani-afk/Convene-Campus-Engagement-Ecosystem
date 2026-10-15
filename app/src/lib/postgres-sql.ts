// Translate only the small, fixed SQLite dialect used by the application.
// Values remain bound parameters; caller input is never interpolated into SQL.
export function postgresSql(input: string) {
  let sql = input
    .replace(/GROUP_CONCAT\(ur\.role\)/g, "STRING_AGG(ur.role, ',')")
    .replace(
      /GROUP BY a\.id ORDER BY a\.created_at/g,
      "GROUP BY a.id,u.id ORDER BY a.created_at",
    )
    .replace(/([\w.]+)\s*=\s*\?\s+COLLATE NOCASE/gi, "LOWER($1)=LOWER(?)")
    .replace(/\bLIKE\b/g, "ILIKE")
    .replace(/\b(authId|profileId|collegeId)\b/g, '"$1"');
  if (/^\s*INSERT OR IGNORE/i.test(sql))
    sql =
      sql.replace(/INSERT OR IGNORE/i, "INSERT") + " ON CONFLICT DO NOTHING";
  let index = 0,
    quoted = false,
    result = "";
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'") {
      result += c;
      if (quoted && sql[i + 1] === "'") {
        result += sql[++i];
        continue;
      }
      quoted = !quoted;
    } else result += c === "?" && !quoted ? `$${++index}` : c;
  }
  return result;
}
