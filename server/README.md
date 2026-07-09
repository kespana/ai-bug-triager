# AI Bug Triage Backend

Express.js backend for the AI-powered bug triage system. Implements layered architecture: routes → controllers → services.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file in the `server/` directory (copy from `.env.example`):
   ```bash
   cp .env.example .env
   ```

3. Update `.env` with your settings:
   ```
   NODE_ENV=development
   PORT=3000
   ANTHROPIC_API_KEY=your_api_key_here
   ```
   
   **Note:** `ANTHROPIC_API_KEY` is required to run the server (Phase 2 onwards). Get your API key from [Anthropic Console](https://console.anthropic.com).

## Running

**Development (with auto-reload):**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

The server will start at `http://localhost:3000` (or your configured `PORT`).

## API Endpoints

### `POST /api/triage`

Analyzes a bug report and returns categorized triage results.

**Request:**
```json
{
  "bugReport": "When I click submit on the checkout page, nothing happens and the console shows a 500 error."
}
```

**Response (200 OK):**
```json
{
  "category": "backend",
  "severity": "high",
  "summary": "Checkout submission fails silently due to a server-side 500 error.",
  "suggested_fix": "Check server logs for the checkout endpoint's 500 error; likely an unhandled exception in the payment or order-creation logic."
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": "bugReport is required and cannot be empty."
}
```

## Architecture

- **`routes/`** — HTTP endpoint definitions
- **`controllers/`** — Request/response parsing and validation
- **`services/`** — Business logic (Phase 2: LLM integration via Anthropic Claude API with Structured Outputs)
- **`middleware/`** — Express middleware (error handling, etc.)
- **`utils/`** — Shared utilities (e.g. `AppError` class)
- **`config/`** — Configuration (environment variables)


## API Tests

Tests are written in Bruno and located in `tests/bruno/`.

To run:
1. Open Bruno and import the collection from `tests/bruno/`
2. Select the `local` environment
3. Run the collection