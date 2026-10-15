CREATE TABLE event_views (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
 viewed_at TEXT NOT NULL,
 PRIMARY KEY(user_id,event_id)
);
CREATE INDEX idx_event_views_user_time ON event_views(user_id,viewed_at);
