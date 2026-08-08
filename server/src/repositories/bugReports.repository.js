import { sql } from '../config/db.js';

export async function insertBugReport({ sessionId, bugReport, category, severity, summary, suggestedFix }) {
  return sql(
    `INSERT INTO bug_reports (session_id, bug_report, category, severity, summary, suggested_fix)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [sessionId, bugReport, category, severity, summary, suggestedFix]
  )
}

export async function getBugReportsBySessionId(sessionId) {
  return sql(
    `SELECT id, bug_report, category, severity, summary, suggested_fix, created_at
     FROM bug_reports
     WHERE session_id = $1
     ORDER BY created_at DESC, id DESC`,
    [sessionId]
  )
}