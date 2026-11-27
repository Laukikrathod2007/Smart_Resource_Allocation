# Frontend

React 19 + Vite + Tailwind. See the root [README](../README.md) for setup.

- `npm run dev` starts the dev server on :5173
- `npm run lint` runs ESLint
- `npm run build` writes the production bundle to `dist/`

Config: `VITE_API_BASE_URL` in `.env`. Every `VITE_` variable ends up in public JavaScript, so never put secrets there.
