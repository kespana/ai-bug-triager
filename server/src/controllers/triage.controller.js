import { triageBugReport } from '../services/triage.service.js';
import { AppError } from '../utils/AppError.js';
import { insertBugReport } from '../repositories/bugReports.repository.js';
import { validateSessionId } from '../utils/validateSessionId.js';

export async function handleTriage(req, res, next) {
  try {
    const { bugReport, sessionId } = req.body;

    if (!bugReport || typeof bugReport !== 'string' || !bugReport.trim()) {
      throw new AppError('bugReport is required and cannot be empty.', 400);
    }

    const cleanBugReport = bugReport.trim();
    const cleanSessionId = validateSessionId(sessionId);

    const result = await triageBugReport(cleanBugReport);

    await insertBugReport({
      sessionId: cleanSessionId,
      bugReport: cleanBugReport,
      category: result.category,
      severity: result.severity,
      summary: result.summary,
      suggestedFix: result.suggested_fix,
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}