# Convene SQLite starter kit

Files:
- `convene.db`: ready-to-open SQLite 3 database with fictional demonstration records.
- `schema.sql`: relational schema, constraints, indexes, and a registration statistics view.
- `build.py`: repeatable deterministic demo database generator; **overwrites convene.db** in this folder.
- `CODEX_PROMPT.md`: prompt for Codex to implement the full application from the Stitch export.

Counts: 8 colleges, 250 fictional user profiles, 20 organizations, 80 organization memberships, 60 events, 1,250 confirmed registrations, 1,250 tickets, 500 check-ins, 300 notifications and 100 fictional audit entries.

All seeded profiles are fictional, with `example.test` emails. They are **not login accounts**. Set up actual accounts via Auth.js and associate them securely with profiles. The database contains demo ticket identifiers; never trust these as production-issued ticket credentials. No production secrets or real student data are included.

Run `python build.py` to regenerate (deletes the existing DB). Validate with `python -c "import sqlite3; c=sqlite3.connect('convene.db'); print(c.execute('PRAGMA integrity_check').fetchone()); print(c.execute('PRAGMA foreign_key_check').fetchall())"`.

Dates are generated relative to the day the build script is run. Keep the kit separate from the production database. For an existing application schema, do not blindly replace tables: ask Codex to map/migrate the starter schema first. SQLite uses database file storage, not a database server. Online deployments need persistent storage, backups and server-side authorization.
