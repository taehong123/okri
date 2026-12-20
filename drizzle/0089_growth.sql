CREATE TABLE growth_access (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('internal','operator'))
);
--> statement-breakpoint
CREATE TABLE growth_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor TEXT NOT NULL CHECK (length(visitor)=36),
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  channel TEXT NOT NULL,
  created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX growth_by_time ON growth_events(created_at);
--> statement-breakpoint
CREATE INDEX growth_by_user ON growth_events(user_id, created_at);
--> statement-breakpoint
CREATE INDEX growth_by_visit ON growth_events(visitor, event, created_at);
