/**
 * Vercel function backing GET /api/history.
 *
 * A near-copy of triage.js, and it has to exist. Vercel routes by filesystem,
 * so a path with no matching file here never reaches Express at all — it falls
 * through to the static build and returns HTML. Locally this is invisible,
 * because the Vite dev proxy forwards every /api/* path to the one Express
 * server, so a route existing in app.js is sufficient there and not here.
 *
 * Same one-line re-export as triage.js for the same reason: an Express app is
 * itself a (request, response) handler, so the deployed API and the local one
 * are the same code rather than two implementations kept in step.
 */
export { default } from '../server/src/app.js';
