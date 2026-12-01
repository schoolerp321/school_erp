import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  AdmissionApplicationMode,
  AdmissionApplicationStatus,
} from '../generated/prisma/client';
import type { Prisma } from '../generated/prisma/client';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateAdmissionApplicationDto } from './dto/create-admission-application.dto';
import type { ListAdmissionApplicationsDto } from './dto/list-admission-applications.dto';

const applicationSelect = {
  id: true,
  applicationNumber: true,
  applicationMode: true,
  status: true,
  academicYearId: true,
  applyingForClassId: true,
  studentFirstName: true,
  studentLastName: true,
  dateOfBirth: true,
  gender: true,
  guardianName: true,
  guardianRelation: true,
  guardianPhone: true,
  guardianEmail: true,
  address: true,
  correctionNote: true,
  rejectionReason: true,
  submittedAt: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  applyingForClass: { select: { name: true } },
  reviewer: { select: { displayName: true } },
} satisfies Prisma.AdmissionApplicationSelect;

type Decision = 'review' | 'correction' | 'approve' | 'reject' | 'waitlist';

function toApplicationResponse(application: Prisma.AdmissionApplicationGetPayload<{ select: typeof applicationSelect }>) {
  const { applyingForClass, reviewer, dateOfBirth, ...fields } = application;
  return {
    ...fields,
    dateOfBirth: dateOfBirth.toISOString().slice(0, 10),
    applyingForClassName: applyingForClass.name,
    reviewedByName: reviewer?.displayName ?? null,
  };
}

@Injectable()
export class AdmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  async getOptions() {
    const year = await this.prisma.academicYear.findFirst({
      where: { isCurrent: true },
      select: { id: true, name: true },
    });
    if (!year) throw new NotFoundException('No current academic year is configured.');
    const classes = await this.prisma.schoolClass.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, name: true },
    });
    return { academicYear: year, classes };
  }

  async create(
    input: CreateAdmissionApplicationDto,
    mode: AdmissionApplicationMode,
    actorUserId: string | null,
    requestInfo: { ipAddress?: string; userAgent?: string },
  ) {
    if ([input.studentFirstName, input.studentLastName, input.guardianName, input.guardianRelation, input.address]
      .some((value) => !value.trim())) {
      throw new BadRequestException('Required application fields cannot be blank.');
    }
    const dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
    if (dateOfBirth.getTime() > Date.now()) {
      throw new BadRequestException('Date of birth cannot be in the future.');
    }

    const year = await this.prisma.academicYear.findFirst({ where: { isCurrent: true } });
    if (!year) throw new ConflictException('No current academic year is configured.');
    const schoolClass = await this.prisma.schoolClass.findFirst({
      where: { id: input.applyingForClassId, isActive: true },
      select: { id: true },
    });
    if (!schoolClass) throw new BadRequestException('Choose an active class.');

    const applicationNumber = `APP-${year.name.slice(0, 4)}-${randomBytes(4).toString('hex').toUpperCase()}`;
    return this.prisma.$transaction(async (transaction) => {
      const application = await transaction.admissionApplication.create({
        data: {
          applicationNumber,
          academicYearId: year.id,
          applyingForClassId: schoolClass.id,
          applicationMode: mode,
          status: AdmissionApplicationStatus.SUBMITTED,
          studentFirstName: input.studentFirstName.trim(),
          studentLastName: input.studentLastName.trim(),
          dateOfBirth,
          gender: input.gender,
          guardianName: input.guardianName.trim(),
          guardianRelation: input.guardianRelation.trim(),
          guardianPhone: input.guardianPhone.trim(),
          guardianEmail: input.guardianEmail?.trim().toLowerCase() || null,
          address: input.address.trim(),
        },
        select: applicationSelect,
      });
      await this.audit.record({
        actorUserId,
        action: 'admissions.application.submitted',
        entityType: 'admission_application',
        entityId: application.id,
        newValues: { status: application.status, applicationMode: application.applicationMode },
        ...requestInfo,
      }, transaction);
      return toApplicationResponse(application);
    });
  }

  async list(query: ListAdmissionApplicationsDto) {
    const where: Prisma.AdmissionApplicationWhereInput = {
      ...(query.status ? { status: query.status as AdmissionApplicationStatus } : {}),
      ...(query.applicationMode ? { applicationMode: query.applicationMode as AdmissionApplicationMode } : {}),
      ...(query.applyingForClassId ? { applyingForClassId: query.applyingForClassId } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { applicationNumber: { contains: query.search.trim(), mode: 'insensitive' } },
              { studentFirstName: { contains: query.search.trim(), mode: 'insensitive' } },
              { studentLastName: { contains: query.search.trim(), mode: 'insensitive' } },
              { guardianName: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.pageSize;
    const [rows, totalItems] = await this.prisma.$transaction([
      this.prisma.admissionApplication.findMany({
        where,
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: query.pageSize,
        select: applicationSelect,
      }),
      this.prisma.admissionApplication.count({ where }),
    ]);
    return {
      data: rows.map(toApplicationResponse),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / query.pageSize),
      },
    };
  }

  async summary() {
    const groups = await this.prisma.admissionApplication.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    return Object.fromEntries(groups.map(({ status, _count }) => [status, _count._all]));
  }

  async get(id: string) {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
      select: applicationSelect,
    });
    if (!application) throw new NotFoundException('Admission application was not found.');
    return toApplicationResponse(application);
  }

  async transition(
    id: string,
    decision: Decision,
    actorUserId: string,
    requestInfo: { ipAddress?: string; userAgent?: string },
    reason?: string,
  ) {
    const requirements: Record<Decision, { from: AdmissionApplicationStatus[]; to: AdmissionApplicationStatus }> = {
      review: { from: [AdmissionApplicationStatus.SUBMITTED], to: AdmissionApplicationStatus.UNDER_REVIEW },
      correction: { from: [AdmissionApplicationStatus.UNDER_REVIEW], to: AdmissionApplicationStatus.CORRECTION_REQUIRED },
      approve: { from: [AdmissionApplicationStatus.UNDER_REVIEW], to: AdmissionApplicationStatus.APPROVED },
      reject: { from: [AdmissionApplicationStatus.UNDER_REVIEW], to: AdmissionApplicationStatus.REJECTED },
      waitlist: { from: [AdmissionApplicationStatus.UNDER_REVIEW], to: AdmissionApplicationStatus.WAITLISTED },
    };
    const transition = requirements[decision];

    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.admissionApplication.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!current) throw new NotFoundException('Admission application was not found.');
      if (!transition.from.includes(current.status)) {
        throw new ConflictException(`Cannot ${decision} an application in ${current.status} status.`);
      }

      const changed = await transaction.admissionApplication.updateMany({
        where: { id, status: current.status },
        data: {
          status: transition.to,
          reviewedBy: actorUserId,
          reviewedAt: new Date(),
          correctionNote: decision === 'correction' ? reason : null,
          rejectionReason: decision === 'reject' ? reason : null,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('The application changed while this decision was being processed.');
      }
      const updated = await transaction.admissionApplication.findUniqueOrThrow({
        where: { id },
        select: applicationSelect,
      });
      await this.audit.record({
        actorUserId,
        action: `admissions.application.${decision}`,
        entityType: 'admission_application',
        entityId: id,
        oldValues: { status: current.status } as Prisma.InputJsonObject,
        newValues: { status: updated.status } as Prisma.InputJsonObject,
        ...requestInfo,
      }, transaction);
      return toApplicationResponse(updated);
    });
  }
}
