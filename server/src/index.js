import express from 'express';
import config from './config/env.js';
import { triageRouter } from './routes/triage.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(express.json());

// Lightweight health check used for readiness probes (e.g. wait-on in CI)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api', triageRouter);

app.use(errorHandler);

const PORT = config.port;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
