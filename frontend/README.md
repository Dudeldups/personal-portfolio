# Portfolio frontend

React 19 runs in the browser. Vite generates three HTML entry documents with
English metadata. React replaces the initial tags on navigation or language
selection. The interface supports German and English. The stored language
preference is independent of the public activity feeds.

Use the [root installation and configuration instructions](../README.md).
The development server proxies `/api` to port 4000. For a production check
run `npm run build` and use the Express server. A plain Vite preview does
not exercise the backend's status codes or cache headers.

## Browser check

With Chrome and Playwright installed, run `node backend/test/browser.cjs`
from the repository root after building. Make Playwright available on
`NODE_PATH` when installed outside the project. Set `AXE_CORE` to the
absolute path of the installed axe-core module to include automated
accessibility checks. These tools are optional and have no runtime role.

The test uses disposable browser contexts, mock GitHub and Spotify responses
and a local server. Analytics is intercepted. Check the printed metrics under
identical conditions when comparing builds. Routing interception disables
the browser HTTP cache, so use the backend HTTP tests for cache validators.
