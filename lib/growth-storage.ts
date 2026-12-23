import type { GrowthEvent } from "./growth-report";

export async function loadGrowthEvents(db: D1Database, now: number) {
  const start = new Date(now - 30 * 86400000).toISOString();
  // Link a first observed visit to a new account without importing old accounts.
  const result = await db.prepare(`WITH observed AS (
      SELECT visitor,user_id,workspace_id,event,channel,created_at FROM growth_events WHERE created_at >= ?
    ), initial AS (
      SELECT user_id, min(created_at) AS first_seen FROM observed WHERE user_id IS NOT NULL GROUP BY user_id
    ), actions AS (
      SELECT * FROM observed
      UNION ALL
      SELECT '',u.id,NULL,'signup','direct',i.first_seen FROM users u JOIN initial i ON u.id=i.user_id
      WHERE julianday(i.first_seen)-julianday(u.created_at) BETWEEN 0 AND 0.041667 AND julianday(u.created_at) >= julianday(?)
    )
    , connections AS (
      SELECT user_id, workspace_id, max(created_at) AS mcp_connected, max(last_used_at) AS mcp_used
      FROM integration_tokens
      WHERE provider IN ('chatgpt','claude','claude_code') OR (provider IS NULL AND name='ChatGPT OAuth')
      GROUP BY user_id, workspace_id
    )
    SELECT a.*, c.mcp_connected, c.mcp_used, CASE WHEN g.role IS NOT NULL OR u.email_normalized LIKE '%@%.invalid' THEN 1 ELSE 0 END AS internal
    FROM actions a LEFT JOIN connections c ON c.user_id=a.user_id AND c.workspace_id=a.workspace_id
    LEFT JOIN growth_access g ON g.user_id=a.user_id LEFT JOIN users u ON u.id=a.user_id
    ORDER BY a.created_at LIMIT 100001`).bind(start, start).all<GrowthEvent>();
  return result.results;
}
