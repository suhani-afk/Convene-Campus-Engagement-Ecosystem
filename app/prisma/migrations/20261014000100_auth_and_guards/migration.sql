-- Additive migration. Existing profiles, roles, memberships, events and tickets are unchanged.
CREATE TABLE auth_users (
 id TEXT PRIMARY KEY NOT NULL,
 profile_id TEXT NOT NULL UNIQUE REFERENCES users(id),
 email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 password_hash TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
 email_verified TEXT,
 session_version INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE auth_accounts (
 id TEXT PRIMARY KEY NOT NULL,
 auth_user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
 provider TEXT NOT NULL,
 provider_account_id TEXT NOT NULL,
 UNIQUE(provider,provider_account_id)
);
CREATE TABLE auth_tokens (
 token_hash TEXT PRIMARY KEY NOT NULL,
 auth_user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('reset','verify')),
 expires_at INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_auth_tokens_expiry ON auth_tokens(expires_at);
CREATE TABLE rate_limits (
 key TEXT PRIMARY KEY NOT NULL,
 hits INTEGER NOT NULL,
 resets_at INTEGER NOT NULL
);
CREATE INDEX idx_rate_limit_expiry ON rate_limits(resets_at);
CREATE TABLE event_settings (
 event_id TEXT PRIMARY KEY NOT NULL REFERENCES events(id) ON DELETE CASCADE,
 visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','college')),
 moderation TEXT NOT NULL DEFAULT 'allowed' CHECK(moderation IN ('allowed','blocked')),
 requirements TEXT NOT NULL DEFAULT '',
 department TEXT,
 min_year INTEGER CHECK(min_year BETWEEN 1 AND 6)
);
CREATE TABLE member_permissions (
 member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
 permission TEXT NOT NULL CHECK(permission IN ('events','registrations','attendance','analytics')),
 allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),
 PRIMARY KEY(member_id,permission)
);
CREATE TABLE ticket_types (
 id TEXT PRIMARY KEY NOT NULL,
 event_id TEXT NOT NULL UNIQUE REFERENCES events(id),
 name TEXT NOT NULL DEFAULT 'General admission',
 price INTEGER NOT NULL DEFAULT 0 CHECK(price=0)
);
CREATE TABLE ticket_credentials (
 ticket_id TEXT PRIMARY KEY NOT NULL REFERENCES tickets(id),
 credential TEXT NOT NULL UNIQUE,
 ticket_type_id TEXT REFERENCES ticket_types(id)
);
CREATE TABLE uploads (
 id TEXT PRIMARY KEY NOT NULL,
 owner_id TEXT NOT NULL REFERENCES auth_users(id),
 filename TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL,
 size INTEGER NOT NULL CHECK(size>0 AND size<=5242880),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id, created_at);
CREATE INDEX idx_events_venue ON events(venue_id);
CREATE INDEX idx_tickets_registration ON tickets(registration_id);
CREATE TRIGGER registration_capacity_insert BEFORE INSERT ON registrations
WHEN NEW.status='confirmed' AND (SELECT COUNT(*) FROM registrations WHERE event_id=NEW.event_id AND status='confirmed') >= (SELECT capacity FROM events WHERE id=NEW.event_id)
BEGIN SELECT RAISE(ABORT,'EVENT_FULL'); END;
CREATE TRIGGER registration_capacity_update BEFORE UPDATE OF status,event_id ON registrations
WHEN NEW.status='confirmed' AND (OLD.status<>'confirmed' OR OLD.event_id<>NEW.event_id)
AND (SELECT COUNT(*) FROM registrations WHERE event_id=NEW.event_id AND status='confirmed' AND id<>NEW.id) >= (SELECT capacity FROM events WHERE id=NEW.event_id)
BEGIN SELECT RAISE(ABORT,'EVENT_FULL'); END;
CREATE TRIGGER event_capacity_update BEFORE UPDATE OF capacity ON events
WHEN NEW.capacity < (SELECT COUNT(*) FROM registrations WHERE event_id=NEW.id AND status='confirmed')
BEGIN SELECT RAISE(ABORT,'CAPACITY_BELOW_REGISTRATIONS'); END;
CREATE TRIGGER attendance_valid_insert BEFORE INSERT ON attendance
WHEN NOT EXISTS (SELECT 1 FROM tickets t JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id WHERE t.id=NEW.ticket_id AND t.revoked_at IS NULL AND r.status='confirmed' AND e.status='published')
BEGIN SELECT RAISE(ABORT,'INVALID_TICKET'); END;
CREATE TRIGGER auth_real_profile_insert BEFORE INSERT ON auth_users
WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.profile_id AND is_demo=0)
BEGIN SELECT RAISE(ABORT,'DEMO_PROFILE_CANNOT_AUTHENTICATE'); END;
CREATE TRIGGER auth_real_profile_update BEFORE UPDATE OF profile_id ON auth_users
WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.profile_id AND is_demo=0)
BEGIN SELECT RAISE(ABORT,'DEMO_PROFILE_CANNOT_AUTHENTICATE'); END;
