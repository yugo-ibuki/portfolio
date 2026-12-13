CREATE TABLE page_engagement (
  view_id TEXT PRIMARY KEY NOT NULL,
  date TEXT NOT NULL,
  path TEXT NOT NULL,
  seq INTEGER NOT NULL,
  visible_ms INTEGER NOT NULL,
  scroll_depth INTEGER NOT NULL,
  github_clicks TEXT NOT NULL,
  contact_clicks INTEGER NOT NULL
);

CREATE INDEX page_engagement_date_path ON page_engagement(date, path);
