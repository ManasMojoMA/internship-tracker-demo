/**
 * Vercel entry point.
 *
 * Vercel runs the Express app as a serverless function rather than a long-lived
 * process, so this hands it the app object and never calls listen(). The static
 * frontend is served by Vercel's CDN straight from dist/ — see vercel.json.
 *
 * createApp() is awaited once per cold start and the promise is cached, so
 * warm invocations reuse the same app rather than rebuilding every route and
 * reopening the database pool on each request.
 */
import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../server/index';

let appPromise: Promise<any> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!appPromise) appPromise = createApp();
  const app = await appPromise;
  return app(req, res);
}
