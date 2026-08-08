import { AppError } from './AppError.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates an incoming session id and returns the cleaned value.
 *
 * Shared by the triage and history controllers: both take a sessionId from the
 * client and both must reject anything Postgres' UUID column would refuse.
 *
 * @param {unknown} sessionId - raw value from req.body or req.query
 * @returns {string} the trimmed, validated session id
 * @throws {AppError} 400 when the value is missing or not UUID-shaped
 */

export function validateSessionId(sessionId) {
    // Step 1: Type check
    if (!sessionId || typeof sessionId !== 'string') {
        throw new AppError('sessionId is required and must be a valid UUID.', 400)
    }
    // Step 2: Trim sessionId
    const trimmedSessionId = sessionId.trim()
    // Step 3: Pattern match
    if (!UUID_PATTERN.test(trimmedSessionId)) {
        throw new AppError('sessionId is required and must be a valid UUID.', 400)
    }
    // Step 4: Return trimmed sessionId
    return trimmedSessionId
}