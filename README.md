# Personal Portfolio

[Visit dudeldups.dev](https://dudeldups.dev)

My portfolio in English and German, featuring selected projects, recent GitHub
activity and what I’m listening to on Spotify. Built with React, TypeScript,
Vite, Tailwind CSS and Express.

![Portfolio preview](./preview.png)

## Run locally

Use Node.js 22.13+ or 24 LTS and npm. Copy the
[frontend template](frontend/.env.example) and [backend template](backend/.env.example)
to `.env` in their respective folders. The frontend settings are public and
are included in the JavaScript bundle. Use your own contact details for local
development.

The backend needs a GitHub access token with read access to the repositories
you want to include, plus a Spotify client ID, client secret and refresh token.
Authorize Spotify for `user-read-currently-playing` and
`user-read-recently-played`. Keep credentials in `backend/.env` only.

Run the following commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The development server forwards
API requests to Express on port 4000.

## Check and build

```sh
npm run lint
npm test
npm run build
npm start
```

Stop the development servers before running `npm start`. Express serves the
built site and its API at [localhost:4000](http://localhost:4000).
See the [frontend README](frontend/README.md) for the optional browser checks.
