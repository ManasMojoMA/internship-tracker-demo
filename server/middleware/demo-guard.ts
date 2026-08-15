import { Request, Response, NextFunction } from 'express';

/**
 * Blocks account-management writes while the app runs as a public demo.
 *
 * The role buttons are public, so anyone holds a master_admin session. Left open,
 * a visitor could register an account under an address they control — which
 * survives every password rotation — or delete the demo logins and break the
 * demo for everyone after them. The invented internship records were never what
 * was at risk; the accounts are.
 *
 * These run server-side, as route middleware. Hiding buttons protects nothing:
 * these are plain HTTP endpoints and a bearer token lifted from DevTools is
 * enough to call them directly. The UI hiding is courtesy; this is the control.
 *
 * Everything that makes the product worth showing — students, weekly logs,
 * mentor sign-off, manager evaluations, certificates, master data — stays fully
 * editable.
 */

/** Reads the same flag the client build uses. It is a mode, not a secret. */
export const DEMO_MODE =
  process.env.DEMO_MODE === 'true' || process.env.VITE_DEMO_MODE === 'true';

/**
 * Refuse an account-management action in demo mode.
 *
 * Mount this AFTER the route's own authenticate/authorize middleware. Placed
 * before them, an anonymous caller would get "demo restricted" instead of 401 —
 * which confirms the endpoint exists and skips the authorisation behind it.
 */
export function blockInDemo(action = 'That action') {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!DEMO_MODE) return next();
    return res.status(403).json({
      success: false,
      error: 'demo_restricted',
      message:
        `${action} is disabled in this demo. Account management is frozen ` +
        `because the role logins are public — everything else is fully editable.`,
    });
  };
}
