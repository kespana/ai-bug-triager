import express from 'express';
import cors from 'cors';
import config from './config/env.js';
import { createOriginCheck } from './config/cors.js';
import { triageRouter } from './routes/triage.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(express.json());

// Lightweight health check used for readiness probes (e.g. wait-on in CI).
// Mounted ahead of CORS deliberately: platform probes are server-to-server and
// send no Origin header, so this stays reachable whatever the allowlist says.
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Answers preflight OPTIONS as well as tagging actual responses.
app.use(cors({ origin: createOriginCheck(config) }));

app.use('/api', triageRouter);

app.use(errorHandler);

const PORT = config.port;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
