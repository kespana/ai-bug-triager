import app from './app.js';
import config from './config/env.js';

/**
 * Local and CI entry point: binds the app to a port.
 *
 * The deployed function does not run this file — it imports the app directly
 * from app.js, because a serverless platform owns the listening socket itself.
 */
app.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
});
