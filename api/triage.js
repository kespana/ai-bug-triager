/**
 * Vercel function backing POST /api/triage.
 *
 * Vercel's filesystem routing maps this file to the /api/triage path, and the
 * Express app already declares a matching route, so the request arrives with
 * the URL Express expects and no rewrite rule is involved.
 *
 * There is no logic here on purpose. An Express app is itself a
 * (request, response) handler, so the platform can call it directly — which
 * means the deployed API and the one running locally are the same code, not
 * two implementations that have to be kept in step.
 */
export { default } from '../server/src/app.js';
