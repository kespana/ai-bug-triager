import { triageBugReport } from '../services/triage.service.js';
import { AppError } from '../utils/AppError.js';

export async function handleTriage(req, res, next) {
  try {
    const { bugReport } = req.body;

    if (!bugReport || typeof bugReport !== 'string' || !bugReport.trim()) {
      throw new AppError('bugReport is required and cannot be empty.', 400);
    }

    const result = await triageBugReport(bugReport.trim());
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
