## Usage

Those templates dependencies are maintained via [pnpm](https://pnpm.io) via `pnpm up -Lri`.

This is the reason you see a `pnpm-lock.yaml`. That being said, any package manager will work. This file can be safely be removed once you clone a template.

```bash
$ npm install # or pnpm install or yarn install
```

### Learn more on the [Solid Website](https://solidjs.com) and come chat with us on our [Discord](https://discord.com/invite/solidjs)

## Available Scripts

In the project directory, you can run:

### `npm run dev` or `npm start`

Runs the app in the development mode.<br>
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.<br>

### `npm run build`

Builds the Solid start-mode app as a Cloudflare Worker, with client assets and the SSR Worker bundle written to `.cloudflare/output`.

### `npm run preview`

Runs the built Worker locally in workerd.

## Local development

API requests sign session cookies with the `SESSION_SECRET` Worker secret binding. For local development, set a long random `SESSION_SECRET` in the git-ignored `.env` file (for example, `openssl rand -base64 32`). Deployed Workers must configure `SESSION_SECRET` as a Worker secret as well.

## Deployment

The app is deployed as a single Cloudflare Worker using Solid's SSR start mode. Run `npm run deploy` to build and deploy with `cf`.

## This project was created with the [Solid CLI](https://github.com/solidjs-community/solid-cli)
