import express from 'express';
import cors from 'cors';
import config from './config/env.js';
import { createCorsDelegate } from './config/cors.js';
import { triageRouter } from './routes/triage.routes.js';
import { historyRouter } from './routes/history.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

/**
 * Builds the Express application without starting it.
 *
 * Separating "what the app is" from "how it gets served" is what lets the same
 * code run in two very different places: index.js binds it to a port for local
 * development and CI, while api/triage.js hands it to Vercel as a function.
 * Neither knows about the other, and there is only one definition of the API.
 */
const app = express();

app.use(express.json());

// Lightweight health check used for readiness probes (e.g. wait-on in CI).
// Mounted ahead of CORS deliberately: platform probes are server-to-server and
// send no Origin header, so this stays reachable whatever the allowlist says.
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Only does anything when the frontend is served from a different origin. On
// the single-deployment setup it is a no-op, because the browser never makes a
// cross-origin request. Kept so splitting the two back apart stays a config
// change rather than a code change.
app.use(cors(createCorsDelegate(config)));

app.use('/api', historyRouter);

app.use('/api', triageRouter);

app.use(errorHandler);

export default app;
