# Zurika Frontend

React (JavaScript) + Vite + Tailwind CSS v4 frontend for Zurika Motor Insurance Claims. It talks to the Django API in the repository root.

## Requirements

- Node.js 20.19+ (Node 22 LTS recommended, see `.nvmrc`)
- npm 10+

## Scripts

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173, proxies /api and /media to http://localhost:8001
npm run build     # production build in dist/
npm run preview   # serve the production build
npm run lint      # ESLint (flat config in eslint.config.js)
```

Set `VITE_API_BASE_URL` to call an API on a different origin; by default requests are same-origin (`/api/...`).

## Roles

Sign in with a real account. The API's `role` decides the workspace; there are exactly three:

| API role         | Label                 | Workspace                                      |
| ---------------- | --------------------- | ---------------------------------------------- |
| `client`         | Customer              | Dashboard, File a Claim, My Claims             |
| `claims_officer` | Claims Officer        | Shared officer dashboard and claims queue      |
| `senior_officer` | Senior Claims Officer | Same shared officer dashboard and claims queue |

Any other role (for example `admin`) is not allowed to sign in to this app.

Officers approve or reject a claim from its detail page (`POST /api/v1/claims/{id}/review/`). Whether the buttons are available is decided by the API's `can_decide` flag. After a decision the claims are re-fetched and the new status is shown. Payouts (M-Pesa up to KES 250,000, bank above that) are created and settled by the backend; the app only displays the claim's `payout_status`.

## Project structure

```text
frontend/
├── public/assets/
├── src/
│   ├── components/      # Layout and shared UI
│   ├── constants/       # Role values and labels
│   ├── context/         # Session + claims state (WorkspaceProvider, useWorkspace)
│   ├── features/claims/ # Claim submission steps and hook (customers)
│   ├── pages/           # Login, Dashboard, Claims, ClaimDetail, SubmitClaim, Help
│   ├── utils/           # Formatting helpers
│   ├── api.js           # API client and response mapping
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
├── eslint.config.js
├── index.html
├── package.json
└── vite.config.js
```
