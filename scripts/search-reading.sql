-- Use on the activity database. No raw requests or personal identifiers.
-- Only completed Kuwait calendar days, excluding today and the last 30 minutes.
WITH bounds AS (
 SELECT date('now','+3 hours','-30 minutes') AS cutoff
), windows AS (
 SELECT date(cutoff, '-28 days') AS start_day,cutoff AS end_exclusive FROM bounds
 UNION ALL SELECT date(cutoff,'-56 days'),date(cutoff,'-28 days') FROM bounds
), counts AS (
 SELECT w.start_day, date(w.end_exclusive,'-1 day') AS end_day,
  count(DISTINCT CASE WHEN event='search_entry' THEN day END) AS days_with_entries,
  sum(CASE WHEN event='search_entry' THEN total ELSE 0 END) AS entries,
  sum(CASE WHEN event='search_visible_read' THEN total ELSE 0 END) AS reads
 FROM windows w LEFT JOIN usage_daily d ON d.day >= w.start_day AND d.day < w.end_exclusive
   AND d.asset='' AND d.event IN ('search_entry','search_visible_read')
 GROUP BY w.start_day, w.end_exclusive
)
SELECT *, round(100.0 * reads / nullif(entries,0),2) AS percent_started
FROM counts ORDER BY start_day DESC;
