/**
 * Branding and demo configuration.
 *
 * The institution's name, its email domain and its logo were hardcoded across a
 * dozen components. None of that can ship in a public demo, so it is env-driven
 * now with neutral defaults — the deployed demo and a real deployment differ by
 * configuration rather than by a code change.
 *
 * Nothing in this file may contain a real institution, person, or email address.
 */

const env = import.meta.env;

export const brand = {
  organisation: env.VITE_ORG_NAME || 'Northbridge Institute',
  department: env.VITE_ORG_DEPARTMENT || 'School of Management',
  productName: env.VITE_PRODUCT_NAME || 'Internship Tracker',
};

/** Used for placeholder text and sample CSVs. Not a security control. */
export const STAFF_EMAIL_DOMAIN =
  env.VITE_STAFF_EMAIL_DOMAIN || 'northbridge.demo';

/**
 * Demo mode. When on, the login screen offers one-click role buttons instead of
 * asking a visitor to type credentials they were never given.
 *
 * This app has five roles and they see genuinely different things — a student
 * files a weekly log, a faculty mentor signs it off, a manager rates the intern,
 * an admin issues the certificate. One shared login would show a quarter of the
 * product.
 */
export const DEMO_MODE = env.VITE_DEMO_MODE === 'true';

/**
 * Account management is frozen while the demo is on, and enforced server-side —
 * not merely hidden here.
 *
 * The role buttons are public, so anyone holds a master_admin session. Left open,
 * a visitor could register an admin under an address they control, which survives
 * every password rotation, or delete the demo accounts and break the demo for
 * everyone after them. The invented internship records were never what was at
 * risk; the accounts are.
 *
 * Students, logs, evaluations, certificates and the master data behind them all
 * stay fully editable. Those are what a visitor came to see.
 */
export const ACCOUNT_MANAGEMENT_LOCKED = DEMO_MODE;

export interface DemoRole {
  key: string;
  label: string;
  blurb: string;
  email: string;
  password: string;
}

/**
 * Accounts created in Postgres at seed time, passwords bcrypt-hashed like any
 * other. Public by design: they exist so a visitor can look around without
 * asking for credentials. Acceptable only because every record behind them is
 * invented and they are privileged no further than this one demo database.
 *
 * Vite only inlines statically analysable import.meta.env member expressions, so
 * each variable is written out rather than built in a loop.
 */
const ALL_DEMO_ROLES: DemoRole[] = [
  {
    key: 'student',
    label: 'Explore as Student',
    blurb: 'File weekly logs, upload an offer letter, track your own progress',
    email: env.VITE_DEMO_STUDENT_EMAIL || '',
    password: env.VITE_DEMO_STUDENT_PASSWORD || '',
  },
  {
    key: 'faculty',
    label: 'Explore as Faculty Mentor',
    blurb: 'Review and sign off the logs of the students allocated to you',
    email: env.VITE_DEMO_FACULTY_EMAIL || '',
    password: env.VITE_DEMO_FACULTY_PASSWORD || '',
  },
  {
    key: 'manager',
    label: 'Explore as Industry Manager',
    blurb: 'Rate an intern you supervised and submit the final evaluation',
    email: env.VITE_DEMO_MANAGER_EMAIL || '',
    password: env.VITE_DEMO_MANAGER_PASSWORD || '',
  },
  {
    key: 'admin',
    label: 'Explore as Admin',
    blurb: 'Allocate mentors, verify records, generate and email certificates',
    email: env.VITE_DEMO_ADMIN_EMAIL || '',
    password: env.VITE_DEMO_ADMIN_PASSWORD || '',
  },
];

/** A role with no password configured would render a button that cannot sign in. */
export const DEMO_ROLES: DemoRole[] = ALL_DEMO_ROLES.filter(
  (r) => r.email && r.password,
);
