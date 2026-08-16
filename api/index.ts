/**
 * Vercel entry point.
 *
 * Vercel runs the Express app as a serverless function rather than a long-lived
 * process, so this hands it the app object and never calls listen(). The static
 * frontend is served by Vercel's CDN straight from dist/ — see vercel.json.
 *
 * It imports a PRE-BUNDLED server rather than ../server/index directly. The
 * direct import compiled cleanly and then failed on every single request with
 * "Cannot find module '/var/task/server/index'": Vercel compiles api/*.ts itself
 * but does not trace an extensionless relative import out of the api directory
 * into the rest of the source tree, so server/ was simply absent from the
 * deployed function. esbuild flattens the whole server into one ESM file during the
 * build (see the buildCommand in vercel.json), leaving nothing to resolve at
 * runtime. ESM rather than CJS because the dependency tree contains ESM-only
 * packages — vite, and ky by way of google-spreadsheet — which a CJS bundle
 * cannot require() at all.
 *
 * createApp() is awaited once per cold start and the promise cached, so warm
 * invocations reuse the same app rather than rebuilding every route and
 * reopening the database pool on each request.
 */
import type { IncomingMessage, ServerResponse } from 'http';
// @ts-expect-error — produced by the build step, so absent from the source tree.
import { createApp } from './_server.mjs';

let appPromise: Promise<any> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!appPromise) appPromise = createApp();
  const app = await appPromise;
  return app(req, res);
}
