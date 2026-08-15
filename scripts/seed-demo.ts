/**
 * Demo seed.
 *
 * Creates the four role logins, then enough of an internship cohort that each
 * role lands on something worth looking at rather than an empty table.
 *
 * The shape matters more than the volume. One student is deliberately mid-flight
 * with logs filed but no final evaluation, so the Faculty seat has something to
 * sign off and the Student seat has something to continue. One is finished and
 * evaluated, so the Admin seat has a certificate to issue. Seeding everyone into
 * the same state would render every screen and demonstrate none of the workflow.
 *
 * Every name, company, roll number and mark here is invented.
 */
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const ACCOUNTS = [
  { key: 'STUDENT', role: 'student', name: 'Aisha Verma' },
  { key: 'FACULTY', role: 'faculty', name: 'Dr Ramesh Iyer' },
  { key: 'MANAGER', role: 'manager', name: 'Priya Nandakumar' },
  { key: 'ADMIN', role: 'master_admin', name: 'Internship Cell' },
];

const COHORT = [
  { name: 'Aisha Verma',      roll: 'NB2026118', company: 'Meridian Analytics',  designation: 'Data Analyst Intern',    spec: 'Business Analytics', state: 'in_progress' },
  { name: 'Rohan Deshpande',  roll: 'NB2026124', company: 'Kestrel Logistics',   designation: 'Operations Intern',      spec: 'Operations',         state: 'complete' },
  { name: 'Fatima Sheikh',    roll: 'NB2026131', company: 'Alder & Finch',       designation: 'Marketing Intern',       spec: 'Marketing',          state: 'complete' },
  { name: 'Daniel Okonkwo',   roll: 'NB2026137', company: 'Brightline Capital',  designation: 'Finance Intern',         spec: 'Finance',            state: 'in_progress' },
  { name: 'Mei Lin Tan',      roll: 'NB2026142', company: 'Northwind Consumer',  designation: 'Brand Intern',           spec: 'Marketing',          state: 'awaiting_logs' },
  { name: 'Yusuf Ahmed',      roll: 'NB2026149', company: 'Coral Reef Systems',  designation: 'Product Intern',         spec: 'Business Analytics', state: 'complete' },
];

const TASKS = [
  'Cleaned and reconciled the weekly sales extract; documented three recurring data-quality issues.',
  'Shadowed the demand-planning meeting and rebuilt the shortfall report as a pivot.',
  'Drafted the competitor pricing summary for the category review.',
  'Built the first cut of the retention dashboard and walked the team through it.',
  'Ran the supplier follow-ups and logged the delivery slippage against forecast.',
];

async function main() {
  const missing = ACCOUNTS.filter(
    (a) => !process.env[`VITE_DEMO_${a.key}_EMAIL`] || !process.env[`VITE_DEMO_${a.key}_PASSWORD`],
  );
  if (missing.length) {
    throw new Error(`Missing env for: ${missing.map((m) => m.key).join(', ')}`);
  }

  console.log('Seeding…\n');

  // ── Accounts ──────────────────────────────────────────────────────────────
  for (const a of ACCOUNTS) {
    const email = process.env[`VITE_DEMO_${a.key}_EMAIL`]!.toLowerCase();
    const passwordHash = await bcrypt.hash(process.env[`VITE_DEMO_${a.key}_PASSWORD`]!, 12);
    await prisma.userAccount.upsert({
      where: { email },
      update: { passwordHash, role: a.role, accountStatus: 'active', emailVerified: true },
      create: {
        userId: `demo-${a.key.toLowerCase()}`,
        email,
        passwordHash,
        role: a.role,
        displayName: a.name,
        emailVerified: true,
        accountStatus: 'active',
      },
    });
    console.log(`  ${a.role.padEnd(13)} ${a.name}`);
  }

  // ── Faculty mentor ────────────────────────────────────────────────────────
  const facultyEmail = process.env.VITE_DEMO_FACULTY_EMAIL!.toLowerCase();
  const faculty = await prisma.facultyMaster.upsert({
    where: { facultyEmail },
    update: {},
    create: {
      facultyId: 'demo-faculty',
      facultyName: 'Dr Ramesh Iyer',
      facultyEmail,
    },
  });

  // ── Cohort ────────────────────────────────────────────────────────────────
  const managerEmail = process.env.VITE_DEMO_MANAGER_EMAIL!.toLowerCase();
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  let logs = 0;
  let evals = 0;

  for (let i = 0; i < COHORT.length; i++) {
    const c = COHORT[i];
    const studentId = `demo-student-${i + 1}`;
    // The demo student login must map to the first student, or signing in as
    // Student lands on a dashboard belonging to nobody.
    const email =
      i === 0
        ? process.env.VITE_DEMO_STUDENT_EMAIL!.toLowerCase()
        : `${c.roll.toLowerCase()}@northbridge.demo`;

    const start = new Date(today.getTime() - (70 + i * 3) * 864e5);
    const end = new Date(start.getTime() + 84 * 864e5);

    await prisma.student.upsert({
      where: { studentId },
      update: {},
      create: {
        studentId,
        name: c.name,
        rollNo: c.roll,
        email,
        mobile: `98${String(10000000 + i * 137).slice(0, 8)}`,
        program: 'MBA',
        admissionYear: '2025',
        section: i % 2 === 0 ? 'A' : 'B',
        specialisation: c.spec,
        company: c.company,
        designation: c.designation,
        startDate: iso(start),
        endDate: iso(end),
        reportingFrequency: 'Weekly',
      },
    });

    await prisma.facultyAllocation.upsert({
      where: { allocationId: `demo-alloc-${i + 1}` },
      update: {},
      create: {
        allocationId: `demo-alloc-${i + 1}`,
        facultyId: faculty.facultyId,
        studentId,
        specialisation: c.spec,
        allocationStatus: 'Active',
        approvedBy: 'Internship Cell',
        approvedAt: new Date(start.getTime() + 2 * 864e5),
      },
    });

    // Weekly logs, except for the student deliberately left with none.
    const logCount = c.state === 'awaiting_logs' ? 0 : c.state === 'complete' ? 5 : 3;
    for (let n = 1; n <= logCount; n++) {
      const weekStart = new Date(start.getTime() + (n - 1) * 7 * 864e5);
      const weekEnd = new Date(weekStart.getTime() + 6 * 864e5);
      await prisma.coreTaskLog.upsert({
        where: { logId: `demo-log-${i + 1}-${n}` },
        update: {},
        create: {
          logId: `demo-log-${i + 1}-${n}`,
          studentId,
          reportNumber: n,
          dateRange: `${iso(weekStart)} to ${iso(weekEnd)}`,
          taskDetails: TASKS[(i + n) % TASKS.length],
          managerName: 'Priya Nandakumar',
          managerEmail,
          companyName: c.company,
          submittedAt: new Date(weekEnd.getTime() + 864e5),
        },
      });
      logs++;
    }

    // Only the finished interns carry a final evaluation, so the Admin seat has
    // certificates to issue and the Faculty seat has something still pending.
    if (c.state === 'complete') {
      await prisma.finalEvaluation.upsert({
        where: { evaluationId: `demo-eval-${i + 1}` },
        update: {},
        create: {
          evaluationId: `demo-eval-${i + 1}`,
          studentId,
          facultyId: faculty.facultyId,
          attemptNumber: 1,
          status: 'Reviewed',
          marks: String(72 + ((i * 7) % 21)),
          feedback:
            i % 2 === 0
              ? 'Reliable and well organised. Asked good questions of the data.'
              : 'Strong finish. Took ownership of the supplier follow-ups unprompted.',
          submittedAt: new Date(end.getTime() + 864e5),
          reviewedAt: new Date(end.getTime() + 4 * 864e5),
        },
      });
      evals++;
    }
  }

  // ── Master data the admin screens read from ───────────────────────────────
  for (const [model, names] of [
    ['programme', ['MBA', 'BBA', 'MBA (Business Analytics)']],
    ['batch', ['2024-26', '2025-27']],
    ['semester', ['Semester 3', 'Semester 4']],
    ['specialisation', ['Marketing', 'Finance', 'Operations', 'Business Analytics']],
  ] as const) {
    for (const name of names) {
      try {
        await (prisma as any)[model].create({ data: { name } });
      } catch {
        // Unique constraint — already seeded by an earlier run.
      }
    }
  }

  console.log(`\n  ${COHORT.length} interns across 4 specialisations`);
  console.log(`  ${logs} weekly logs, ${evals} final evaluations`);
  console.log(`  1 intern left with no logs and 2 mid-flight, so every role has work waiting`);
  console.log('\nDone.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
