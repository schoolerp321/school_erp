import 'dotenv/config';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { PrismaClient, UserAccountStatus } from '../src/generated/prisma/client';

const roleGrants: Record<string, string[]> = {
  super_admin: ['*'],
  principal: [
    'dashboard.read', 'users.read', 'staff.read', 'academic.read', 'admissions.read',
    'admissions.approve', 'admissions.decide', 'admissions.capacity.read', 'students.read',
    'students.update', 'students.withdraw', 'students.health.read', 'students.emergency.read',
    'guardians.read', 'enrollments.read', 'fees.read', 'payments.read', 'refunds.approve',
    'attendance.read', 'attendance.correct.approve', 'staff-attendance.read', 'staff-leave.read',
    'staff-leave.approve', 'exams.read', 'marks.read', 'reports.read', 'reports.fees.read',
    'reports.students.read', 'reports.attendance.read', 'reports.admissions.read',
    'reports.exams.read', 'reports.staff-attendance.read', 'reports.staff.read', 'timetable.read',
    'homework.read', 'announcements.read', 'announcements.create', 'announcements.publish',
    'calendar.read', 'calendar.manage', 'exports.create', 'exports.read', 'files.read',
    'profile-changes.read', 'profile-changes.review',
  ],
  admission_staff: [
    'dashboard.read', 'admissions.create', 'admissions.read', 'admissions.manage',
    'admissions.submit', 'admissions.review', 'admissions.approve', 'admissions.decide',
    'admissions.payment', 'admissions.convert', 'admissions.capacity.read', 'students.read',
    'students.create', 'guardians.read', 'guardians.manage', 'enrollments.read',
    'enrollments.manage', 'files.upload', 'files.read', 'reports.admissions.read',
    'exports.create', 'exports.read', 'calendar.read',
  ],
  accountant: [
    'dashboard.read', 'students.read', 'fees.read', 'fees.manage', 'fees.assign', 'payments.read',
    'payments.reconcile', 'refunds.request', 'reports.read', 'reports.fees.read', 'exports.create',
    'exports.read', 'files.read',
  ],
  academic_coordinator: [
    'dashboard.read', 'academic.read', 'academic.manage', 'staff.read', 'teaching.read',
    'teaching.manage', 'staff-leave.read', 'students.read', 'enrollments.read', 'enrollments.manage',
    'enrollments.transfer', 'attendance.read', 'exams.read', 'exams.manage', 'marks.read',
    'reports.read', 'reports.publish', 'reports.students.read', 'reports.attendance.read',
    'reports.exams.read', 'reports.staff-attendance.read', 'staff-attendance.read',
    'staff-attendance.manage', 'staff-attendance.correct', 'timetable.read', 'timetable.manage',
    'timetable.publish', 'timetable.substitute', 'homework.read', 'homework.update',
    'announcements.read', 'announcements.create', 'announcements.publish', 'calendar.read',
    'calendar.manage', 'exports.create', 'exports.read', 'files.read', 'profile-changes.read',
    'profile-changes.review',
  ],
  teacher: [
    'dashboard.read', 'teaching.read', 'students.read', 'students.emergency.read',
    'enrollments.read', 'staff-leave.read', 'staff-leave.request', 'staff-attendance.read',
    'staff-attendance.correct', 'attendance.read', 'attendance.mark', 'attendance.correct.request',
    'exams.read', 'marks.read', 'marks.write', 'marks.submit', 'timetable.read', 'homework.read',
    'homework.create', 'homework.update', 'homework.publish', 'announcements.read',
    'announcements.create', 'announcements.publish', 'calendar.read', 'files.upload', 'files.read',
  ],
  parent: [
    'dashboard.read', 'admissions.submit', 'admissions.payment', 'students.read',
    'students.health.read', 'students.emergency.read', 'guardians.read', 'enrollments.read',
    'profile-changes.request', 'profile-changes.read', 'fees.read', 'payments.create',
    'payments.read', 'refunds.request', 'attendance.read', 'attendance.correct.request',
    'reports.read', 'timetable.read', 'homework.read', 'announcements.read', 'calendar.read',
    'files.upload', 'files.read',
  ],
  staff: [
    'staff-leave.read', 'staff-leave.request', 'staff-attendance.read', 'staff-attendance.correct',
  ],
};

const roleNames: Record<string, string> = {
  super_admin: 'Super Admin',
  principal: 'Principal',
  admission_staff: 'Admission Staff',
  accountant: 'Accountant',
  academic_coordinator: 'Academic Coordinator',
  teacher: 'Teacher',
  parent: 'Parent / Guardian',
  staff: 'Other Staff',
};

const superAdminOnlyPermissions = [
  'imports.create', 'imports.read', 'imports.retry', 'roles.manage', 'roles.read',
  'staff.manage', 'users.manage',
];

function assertLocalDemoDatabase(): void {
  if (process.env.DEMO_SEED_ENABLED !== 'true') {
    throw new Error('Set DEMO_SEED_ENABLED=true to run the local demo seed.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The demo seed must never run in production.');
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const hostname = new URL(databaseUrl).hostname.replace(/^\[|\]$/g, '');
  if (!['localhost', '127.0.0.1', '::1'].includes(hostname)) {
    throw new Error('The demo seed is restricted to a local PostgreSQL database.');
  }
}

async function seed(): Promise<void> {
  assertLocalDemoDatabase();
  const prisma = new PrismaClient();

  try {
    const codes = [
      ...new Set([
        ...Object.values(roleGrants).flatMap((grants) => grants).filter((code) => code !== '*'),
        ...superAdminOnlyPermissions,
      ]),
    ].sort();
    const allCodes = new Set(codes);
    for (const grants of Object.values(roleGrants)) {
      if (grants.includes('*')) for (const code of codes) allCodes.add(code);
    }

    const roleIds = new Map<string, string>();
    for (const [code, name] of Object.entries(roleNames)) {
      const role = await prisma.role.upsert({
        where: { code },
        update: { name, isSystemRole: true },
        create: { code, name, isSystemRole: true },
        select: { id: true },
      });
      roleIds.set(code, role.id);
    }

    const permissionIds = new Map<string, string>();
    for (const code of [...allCodes].sort()) {
      const [module, ...actionParts] = code.split('.');
      const action = actionParts.join('.');
      const permission = await prisma.permission.upsert({
        where: { code },
        update: { module, action },
        create: { code, module, action },
        select: { id: true },
      });
      permissionIds.set(code, permission.id);
    }

    await prisma.$transaction(async (transaction) => {
      for (const [roleCode, grants] of Object.entries(roleGrants)) {
        const roleId = roleIds.get(roleCode)!;
        const codesForRole = grants.includes('*') ? [...allCodes] : grants;
        await transaction.rolePermission.deleteMany({ where: { roleId } });
        await transaction.rolePermission.createMany({
          data: codesForRole.map((code) => ({
            roleId,
            permissionId: permissionIds.get(code)!,
          })),
        });
      }
    });

    await prisma.academicYear.updateMany({
      where: { isCurrent: true, name: { not: '2026-2027' } },
      data: { isCurrent: false },
    });
    await prisma.academicYear.upsert({
      where: { name: '2026-2027' },
      update: {
        startDate: new Date('2026-04-01T00:00:00.000Z'),
        endDate: new Date('2027-03-31T00:00:00.000Z'),
        isCurrent: true,
      },
      create: {
        name: '2026-2027',
        startDate: new Date('2026-04-01T00:00:00.000Z'),
        endDate: new Date('2027-03-31T00:00:00.000Z'),
        isCurrent: true,
      },
      select: { id: true },
    });
    const classNames = [
      'Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4',
      'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
    ];
    for (const [sortOrder, name] of classNames.entries()) {
      await prisma.schoolClass.upsert({
        where: { name },
        update: { sortOrder, isActive: true },
        create: { name, sortOrder, isActive: true },
      });
    }

    const firebaseUid = process.env.DEMO_SUPER_ADMIN_FIREBASE_UID;
    const superAdminEmail = process.env.DEMO_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    if (firebaseUid || superAdminEmail) {
      if (!firebaseUid || !superAdminEmail) {
        throw new Error('Set both DEMO_SUPER_ADMIN_FIREBASE_UID and DEMO_SUPER_ADMIN_EMAIL.');
      }
      const firebaseApp = getApps()[0] ?? initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
      const firebaseUser = await getAuth(firebaseApp).getUser(firebaseUid);
      if (!firebaseUser.emailVerified || firebaseUser.email?.trim().toLowerCase() !== superAdminEmail) {
        throw new Error('The Firebase user must have a verified email matching DEMO_SUPER_ADMIN_EMAIL.');
      }
      if ((firebaseUser.multiFactor?.enrolledFactors.length ?? 0) === 0) {
        throw new Error('The Firebase Super Admin must have MFA enrolled before local linking.');
      }

      const user = await prisma.user.upsert({
        where: { firebaseUid },
        update: {
          email: superAdminEmail,
          displayName: firebaseUser.displayName ?? superAdminEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        create: {
          firebaseUid,
          email: superAdminEmail,
          displayName: firebaseUser.displayName ?? superAdminEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        select: { id: true },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: roleIds.get('super_admin')! } },
        update: {},
        create: { userId: user.id, roleId: roleIds.get('super_admin')! },
      });
    }

    const admissionStaffUid = process.env.DEMO_ADMISSION_STAFF_FIREBASE_UID;
    const admissionStaffEmail = process.env.DEMO_ADMISSION_STAFF_EMAIL?.trim().toLowerCase();
    if (admissionStaffUid || admissionStaffEmail) {
      if (!admissionStaffUid || !admissionStaffEmail) {
        throw new Error('Set both DEMO_ADMISSION_STAFF_FIREBASE_UID and DEMO_ADMISSION_STAFF_EMAIL.');
      }
      const firebaseApp = getApps()[0] ?? initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
      const firebaseUser = await getAuth(firebaseApp).getUser(admissionStaffUid);
      if (!firebaseUser.emailVerified || firebaseUser.email?.trim().toLowerCase() !== admissionStaffEmail) {
        throw new Error('The Firebase user must have a verified email matching DEMO_ADMISSION_STAFF_EMAIL.');
      }
      if ((firebaseUser.multiFactor?.enrolledFactors.length ?? 0) === 0) {
        throw new Error('The Firebase Admission Staff user must have MFA enrolled before local linking.');
      }
      const user = await prisma.user.upsert({
        where: { firebaseUid: admissionStaffUid },
        update: {
          email: admissionStaffEmail,
          displayName: firebaseUser.displayName ?? admissionStaffEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        create: {
          firebaseUid: admissionStaffUid,
          email: admissionStaffEmail,
          displayName: firebaseUser.displayName ?? admissionStaffEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        select: { id: true },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: roleIds.get('admission_staff')! } },
        update: {},
        create: { userId: user.id, roleId: roleIds.get('admission_staff')! },
      });
    }

    const teacherUid = process.env.DEMO_TEACHER_FIREBASE_UID;
    const teacherEmail = process.env.DEMO_TEACHER_EMAIL?.trim().toLowerCase();
    if (teacherUid || teacherEmail) {
      if (!teacherUid || !teacherEmail) {
        throw new Error('Set both DEMO_TEACHER_FIREBASE_UID and DEMO_TEACHER_EMAIL.');
      }
      const firebaseApp = getApps()[0] ?? initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
      const firebaseUser = await getAuth(firebaseApp).getUser(teacherUid);
      if (!firebaseUser.emailVerified || firebaseUser.email?.trim().toLowerCase() !== teacherEmail) {
        throw new Error('The Firebase user must have a verified email matching DEMO_TEACHER_EMAIL.');
      }
      if ((firebaseUser.multiFactor?.enrolledFactors.length ?? 0) === 0) {
        throw new Error('The Firebase Teacher user must have MFA enrolled before local linking.');
      }
      const user = await prisma.user.upsert({
        where: { firebaseUid: teacherUid },
        update: {
          email: teacherEmail,
          displayName: firebaseUser.displayName ?? teacherEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        create: {
          firebaseUid: teacherUid,
          email: teacherEmail,
          displayName: firebaseUser.displayName ?? teacherEmail,
          accountStatus: UserAccountStatus.ACTIVE,
        },
        select: { id: true },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: roleIds.get('teacher')! } },
        update: {},
        create: { userId: user.id, roleId: roleIds.get('teacher')! },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Demo seed failed.');
  process.exitCode = 1;
});
