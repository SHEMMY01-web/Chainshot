# Devvit Web Platform Guardrails & Negative Constraints

These rules MUST be strictly followed across all turns and files in this codebase:

1. **NO Three.js or WebGL engines**:
   - Use only pure HTML5 2D Offscreen Canvas (`256×256`) and CSS 3D perspective transforms (`perspective`, `rotateX`, `rotateY`).
2. **NO external network calls or CDNs from `src/client`**:
   - Devvit's Content Security Policy (CSP) blocks external network requests, fonts, images, and CDN scripts.
   - Do NOT use Google Fonts `<link>` tags or external script tags.
   - Use local system font stacks (`ui-serif, Georgia, Cambria, serif` for washi aesthetics) and inline SVGs for all icons.
3. **NO `localStorage` or `sessionStorage`**:
   - Devvit iframe origins change per release version, wiping client storage.
   - Persist all streaks, puzzle attempts, warmup status, and bloopers in **Devvit Redis** via `@devvit/web/server`.
4. **NO Node fs, WebSockets, or streaming in `src/server`**:
   - Devvit server code runs in a serverless single request/response sandbox with a 30s timeout and 4MB request / 10MB response limits.
5. **ALL server endpoints must start with `/api/`**:
   - Wire all routes under the `/api` Hono router.
6. **NO publishing commands**:
   - Do NOT run `npm run launch` or publish the app during development.
   - Use `devvit playtest` or `npm run deploy` for private testing to ensure hackathon submissions stay private until judging concludes.
