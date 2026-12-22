CREATE TABLE IF NOT EXISTS traffic (
  day TEXT NOT NULL, page TEXT NOT NULL, country TEXT NOT NULL,
  source TEXT NOT NULL, medium TEXT NOT NULL, campaign TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0,
  engaged INTEGER NOT NULL DEFAULT 0, github_clicks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,page,country,source,medium,campaign)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS totals (page TEXT PRIMARY KEY, views INTEGER NOT NULL) WITHOUT ROWID;
CREATE VIEW IF NOT EXISTS article_channels AS
SELECT page,source,medium,campaign,sum(views) AS views,sum(visits) AS entrances,
       sum(engaged) AS engaged,sum(github_clicks) AS github_clicks
FROM traffic GROUP BY page,source,medium,campaign;

-- A bounded list of country/time groups, with no link to pages or traffic sources.
CREATE TABLE IF NOT EXISTS recent_regions (
  slot INTEGER NOT NULL,
  country TEXT NOT NULL,
  PRIMARY KEY(slot,country)
) WITHOUT ROWID;
