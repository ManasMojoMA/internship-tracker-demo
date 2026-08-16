/**
 * Demo seed.
 *
 * Creates the four role logins and a complete internship cohort, so every module
 * a recruiter can open has something real in it.
 *
 * THE LINKAGES ARE THE POINT. Each role finds its data by a different key, and
 * the first version of this seed got all three wrong — every dashboard came up
 * empty or errored, while the database was full:
 *
 *   Student  — /api/student/profile looks up findStudentById(req.user.userId),
 *              so UserAccount.userId must EQUAL Student.studentId. Seeding the
 *              account as "demo-student" and the record as "demo-student-1"
 *              produced "Failed to Load Profile" on a student that existed.
 *   Faculty  — the dashboard queries Student.assignedFacultyId, not the
 *              FacultyAllocation table. Allocations alone show nobody.
 *   Manager  — mapped through ManagerDetail.managerEmail, which was never
 *              seeded at all.
 *
 * Shape matters more than volume: one student mid-flight, one with no logs yet,
 * several finished and evaluated. Seeding everyone identically renders every
 * screen and demonstrates none of the workflow.
 *
 * Every name, company, roll number, mark and certificate here is invented.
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

/**
 * The demo student's account id doubles as their student id — see the note
 * above. Everyone else in the cohort has no login, which is realistic: an
 * internship cell tracks far more students than are ever signed in at once.
 */
const DEMO_STUDENT_ID = 'demo-student';

const COHORT = [
  { id: DEMO_STUDENT_ID, name: 'Aisha Verma',     roll: 'NB2026118', company: 'Meridian Analytics', designation: 'Data Analyst Intern',  spec: 'Business Analytics', state: 'in_progress' },
  { id: 'demo-student-2', name: 'Rohan Deshpande', roll: 'NB2026124', company: 'Kestrel Logistics',  designation: 'Operations Intern',    spec: 'Operations',         state: 'complete' },
  { id: 'demo-student-3', name: 'Fatima Sheikh',   roll: 'NB2026131', company: 'Alder & Finch',      designation: 'Marketing Intern',     spec: 'Marketing',          state: 'complete' },
  { id: 'demo-student-4', name: 'Daniel Okonkwo',  roll: 'NB2026137', company: 'Brightline Capital', designation: 'Finance Intern',       spec: 'Finance',            state: 'in_progress' },
  { id: 'demo-student-5', name: 'Mei Lin Tan',     roll: 'NB2026142', company: 'Northwind Consumer', designation: 'Brand Intern',         spec: 'Marketing',          state: 'awaiting_logs' },
  { id: 'demo-student-6', name: 'Yusuf Ahmed',     roll: 'NB2026149', company: 'Coral Reef Systems', designation: 'Product Intern',       spec: 'Business Analytics', state: 'complete' },
];

const TASKS = [
  'Cleaned and reconciled the weekly sales extract; documented three recurring data-quality issues.',
  'Shadowed the demand-planning meeting and rebuilt the shortfall report as a pivot.',
  'Drafted the competitor pricing summary for the category review.',
  'Built the first cut of the retention dashboard and walked the team through it.',
  'Ran the supplier follow-ups and logged the delivery slippage against forecast.',
];

const HR_CONTACTS = [
  ['Nisha Kapoor', 'nisha.kapoor@meridian.demo', '9800100101'],
  ['Arun Patel', 'arun.patel@kestrel.demo', '9800100102'],
  ['Sophie Lambert', 'sophie.lambert@alderfinch.demo', '9800100103'],
  ['Marcus Reed', 'marcus.reed@brightline.demo', '9800100104'],
  ['Hana Suzuki', 'hana.suzuki@northwind.demo', '9800100105'],
  ['Elena Marku', 'elena.marku@coralreef.demo', '9800100106'],
];

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const missing = ACCOUNTS.filter(
    (a) => !process.env[`VITE_DEMO_${a.key}_EMAIL`] || !process.env[`VITE_DEMO_${a.key}_PASSWORD`],
  );
  if (missing.length) {
    throw new Error(`Missing env for: ${missing.map((m) => m.key).join(', ')}`);
  }

  const managerEmail = process.env.VITE_DEMO_MANAGER_EMAIL!.toLowerCase();
  const facultyEmail = process.env.VITE_DEMO_FACULTY_EMAIL!.toLowerCase();
  const FACULTY_ID = 'demo-faculty';

  console.log('Seeding…\n');

  // ── Accounts ──────────────────────────────────────────────────────────────
  for (const a of ACCOUNTS) {
    const email = process.env[`VITE_DEMO_${a.key}_EMAIL`]!.toLowerCase();
    const passwordHash = await bcrypt.hash(process.env[`VITE_DEMO_${a.key}_PASSWORD`]!, 12);
    // The student's account id IS their student id. Everything the student seat
    // shows hangs off that equality.
    const userId =
      a.key === 'STUDENT' ? DEMO_STUDENT_ID : a.key === 'FACULTY' ? FACULTY_ID : `demo-${a.key.toLowerCase()}`;

    await prisma.userAccount.upsert({
      where: { email },
      update: { userId, passwordHash, role: a.role, accountStatus: 'active', emailVerified: true },
      create: {
        userId,
        email,
        passwordHash,
        role: a.role,
        displayName: a.name,
        emailVerified: true,
        accountStatus: 'active',
      },
    });
    console.log(`  ${a.role.padEnd(13)} ${a.name.padEnd(20)} userId=${userId}`);
  }

  await prisma.facultyMaster.upsert({
    where: { facultyEmail },
    update: { facultyId: FACULTY_ID },
    create: { facultyId: FACULTY_ID, facultyName: 'Dr Ramesh Iyer', facultyEmail },
  });

  // ── Cohort ────────────────────────────────────────────────────────────────
  const today = new Date();
  let logs = 0, reviews = 0, evals = 0, certs = 0;

  for (let i = 0; i < COHORT.length; i++) {
    const c = COHORT[i];
    const isDemo = c.id === DEMO_STUDENT_ID;
    const email = isDemo
      ? process.env.VITE_DEMO_STUDENT_EMAIL!.toLowerCase()
      : `${c.roll.toLowerCase()}@northbridge.demo`;

    const start = new Date(today.getTime() - (70 + i * 3) * 864e5);
    const end = new Date(start.getTime() + 84 * 864e5);
    const done = c.state === 'complete';

    await prisma.student.upsert({
      where: { studentId: c.id },
      update: {
        // assignedFacultyId is what the faculty dashboard actually filters on.
        assignedFacultyId: FACULTY_ID,
        registrationStatus: 'Approved',
        finalSignOff: done ? 'completed' : 'pending',
      },
      create: {
        studentId: c.id,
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
        sourceOfInternship: i % 2 === 0 ? 'Campus placement' : 'Self sourced',
        startDate: iso(start),
        endDate: iso(end),
        reportingFrequency: 'Weekly',
        assignedFacultyId: FACULTY_ID,
        registrationStatus: 'Approved',
        finalSignOff: done ? 'completed' : 'pending',
      },
    });

    // Industry manager mapping — the only thing the manager dashboard reads.
    await prisma.managerDetail.upsert({
      where: { studentId: c.id },
      update: { managerEmail },
      create: {
        studentId: c.id,
        managerName: 'Priya Nandakumar',
        managerDesignation: 'Senior Manager, Analytics',
        managerEmail,
        managerPhone: '9800200201',
        detailsProvided: true,
        updatedBy: 'Student',
      },
    });

    const [hrName, hrEmail, hrPhone] = HR_CONTACTS[i % HR_CONTACTS.length];
    await prisma.hRDetail.upsert({
      where: { studentId: c.id },
      update: {},
      create: { studentId: c.id, hrName, hrEmail, hrPhone },
    });

    await prisma.verificationStatus.upsert({
      where: { studentId: c.id },
      update: {},
      create: {
        verificationId: `demo-ver-${i + 1}`,
        studentId: c.id,
        facultyId: FACULTY_ID,
        status: c.state === 'awaiting_logs' ? 'Review_Pending' : 'Verified',
        reviewedAt: c.state === 'awaiting_logs' ? null : new Date(start.getTime() + 3 * 864e5),
      },
    });

    await prisma.facultyAllocation.upsert({
      where: { allocationId: `demo-alloc-${i + 1}` },
      update: {},
      create: {
        allocationId: `demo-alloc-${i + 1}`,
        facultyId: FACULTY_ID,
        studentId: c.id,
        specialisation: c.spec,
        allocationStatus: 'Active',
        approvedBy: 'Internship Cell',
        approvedAt: new Date(start.getTime() + 2 * 864e5),
      },
    });

    // Weekly logs, plus a manager review for each one.
    const logCount = c.state === 'awaiting_logs' ? 0 : done ? 5 : 3;
    for (let n = 1; n <= logCount; n++) {
      const ws = new Date(start.getTime() + (n - 1) * 7 * 864e5);
      const we = new Date(ws.getTime() + 6 * 864e5);
      const dateRange = `${iso(ws)} to ${iso(we)}`;

      await prisma.coreTaskLog.upsert({
        where: { logId: `demo-log-${i + 1}-${n}` },
        update: {},
        create: {
          logId: `demo-log-${i + 1}-${n}`,
          studentId: c.id,
          reportNumber: n,
          dateRange,
          taskDetails: TASKS[(i + n) % TASKS.length],
          managerName: 'Priya Nandakumar',
          managerEmail,
          companyName: c.company,
          submittedAt: new Date(we.getTime() + 864e5),
        },
      });
      logs++;

      // The manager seat needs its own submitted reviews to look worked-in.
      if (n <= logCount - 1) {
        await prisma.performanceReview.upsert({
          where: { reviewId: `demo-rev-${i + 1}-${n}` },
          update: {},
          create: {
            reviewId: `demo-rev-${i + 1}-${n}`,
            studentId: c.id,
            reportNumber: n,
            dateRange,
            reviewDetails:
              n % 2 === 0
                ? 'Picked up the reporting pipeline quickly and asked good questions of the data.'
                : 'Steady week. Needs to flag blockers earlier rather than absorbing them.',
            q1OverallPerformance: 3 + ((i + n) % 3),
            q2LikelyToHire: 3 + ((i + n + 1) % 3),
            q3AreasOfImprovement:
              n % 2 === 0 ? 'Could present findings more concisely.' : 'More proactive stakeholder updates.',
            managerName: 'Priya Nandakumar',
            managerEmail,
            submittedAt: new Date(we.getTime() + 2 * 864e5),
          },
        });
        reviews++;
      }
    }

    if (done) {
      await prisma.finalEvaluation.upsert({
        where: { evaluationId: `demo-eval-${i + 1}` },
        update: {},
        create: {
          evaluationId: `demo-eval-${i + 1}`,
          studentId: c.id,
          facultyId: FACULTY_ID,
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

  // ── Certificates ──────────────────────────────────────────────────────────
  // Something for a recruiter to open on the Certificates tab. A real PDF is
  // attached below by scripts/seed-certificates.ts; these are the records.
  const CERTS = [
    { type: 'NOC', idx: 1, student: COHORT[1] },
    { type: 'LOR', idx: 2, student: COHORT[2] },
    { type: 'NOC', idx: 3, student: COHORT[5] },
    { type: 'LOR', idx: 4, student: COHORT[1] },
  ];

  for (const c of CERTS) {
    const s = c.student;
    const start = new Date(today.getTime() - 70 * 864e5);
    await prisma.certificate.upsert({
      where: { referenceNumber: `NB/${c.type}/2026/${String(c.idx).padStart(3, '0')}` },
      update: {},
      create: {
        type: c.type,
        studentName: s.name,
        admissionNo: s.roll,
        gender: c.idx % 2 === 0 ? 'Female' : 'Male',
        contactNo: '9800100100',
        studentEmail: `${s.roll.toLowerCase()}@northbridge.demo`,
        managerName: 'Priya Nandakumar',
        managerEmail,
        programme: 'MBA',
        batch: '2025-27',
        semester: c.type === 'NOC' ? 'Semester 3' : null,
        companyName: s.company,
        companyAddress: `${s.company}, Level 4, Harbour Business Park`,
        designation: s.designation,
        startDate: iso(start),
        endDate: iso(new Date(start.getTime() + 84 * 864e5)),
        backlogCount: 0,
        duration: '12 weeks',
        referenceNumber: `NB/${c.type}/2026/${String(c.idx).padStart(3, '0')}`,
        serialNumber: c.idx,
        emailStatusStudent: 'SENT',
        emailStatusManager: 'SENT',
      },
    });
    certs++;
  }

  await prisma.certificateSequence.upsert({
    where: { type: 'GLOBAL' },
    update: { nextSerial: CERTS.length + 1 },
    create: { type: 'GLOBAL', nextSerial: CERTS.length + 1 },
  });

  // ── Master data the admin screens read ────────────────────────────────────
  for (const [model, names] of [
    ['programme', ['MBA', 'BBA', 'MBA (Business Analytics)']],
    ['batch', ['2024-26', '2025-27']],
    ['semester', ['Semester 3', 'Semester 4']],
  ] as const) {
    for (const name of names) {
      try {
        await (prisma as any)[model].create({ data: { name } });
      } catch {
        /* unique constraint — already seeded */
      }
    }
  }

  console.log(`\n  ${COHORT.length} interns, all allocated to ${FACULTY_ID} and mapped to the demo manager`);
  console.log(`  ${logs} weekly logs, ${reviews} manager reviews, ${evals} final evaluations`);
  console.log(`  ${certs} certificates (NOC + LOR)`);
  console.log(`  1 intern with no logs, 2 mid-flight, 3 finished — every role has work waiting`);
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
