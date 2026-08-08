import { getBugReportsBySessionId } from '../repositories/bugReports.repository.js';
import { validateSessionId } from '../utils/validateSessionId.js';

export async function handleHistory(req, res, next) {
    try {
        // 1. pull sessionId off req.query
        const { sessionId } = req.query;

        // 2. validate it and capture the cleaned value
        const cleanSessionId = validateSessionId(sessionId);

        // 3. await the repository call
        const reports = await getBugReportsBySessionId(cleanSessionId);

        // 4. res.status(200).json({ reports: <the rows> })
        res.status(200).json({ reports });

    } catch (err) {
        next(err);
    }
}