# Phase 1 verification

Four dependency-free unit tests passed in an isolated Node 22.16.0 environment using copies of the committed files. Full build and HTTP integration are unverified because GitHub and npm registry DNS resolution failed in the terminal.

## Local verification (PowerShell)

Use a fresh clone of caspian-v2-development. Never copy production credentials. Install Node 22 and a local MongoDB instance. In backend run `npm ci` and `npm test`. Copy `.env.example` to `.env` only after checking it points to mongodb://127.0.0.1:27017/caspian_dev. Run `npm start` and check http://localhost:5000/api/health. In frontend run `npm ci`, `npm run build`, then `npm run dev`. Check workload GET, invalid POST (400), valid POST, clusters and settings using only disposable local data. Do not run the seed script against production. Kubernetes execution is disabled pending safety fixes.

## Phase 2 gates

Verify frontend build, backend startup, API integration, socket updates, and credential rotation. Consolidate scheduling engines and replace simulated carbon savings with evidence-based estimates. No deployment or merge authorized.
