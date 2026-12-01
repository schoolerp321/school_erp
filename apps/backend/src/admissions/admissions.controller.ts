import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AdmissionApplicationMode } from '../generated/prisma/client';
import { RequirePermissions } from '../common/authorization.decorator';
import { Public } from '../common/public.decorator';
import type { CreateAdmissionApplicationDto } from './dto/create-admission-application.dto';
import { CreateAdmissionApplicationDto as CreateDto } from './dto/create-admission-application.dto';
import { AdmissionCorrectionDto, AdmissionDecisionDto } from './dto/admission-decision.dto';
import { ListAdmissionApplicationsDto } from './dto/list-admission-applications.dto';
import { AdmissionsService } from './admissions.service';
import { AdmissionRateLimitService } from './admission-rate-limit.service';

@Controller()
export class AdmissionsController {
  constructor(
    private readonly admissions: AdmissionsService,
    private readonly rateLimit: AdmissionRateLimitService,
  ) {}

  @Public()
  @Get('public/admission-options')
  getPublicOptions() {
    return this.admissions.getOptions();
  }

  @Public()
  @Post('public/admission-applications')
  async submitOnline(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() input: CreateDto,
  ) {
    const limited = this.rateLimit.consume(`admission-submit:${request.ip}`);
    if (!limited.allowed) {
      response.setHeader('Retry-After', String(limited.retryAfterSeconds));
      throw new HttpException('Submission limit reached. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const application = await this.admissions.create(input, AdmissionApplicationMode.ONLINE, null, {
      ipAddress: request.ip,
      userAgent,
    });
    return { applicationNumber: application.applicationNumber, status: application.status };
  }

  @RequirePermissions('admissions.create')
  @Post('admission-applications')
  createOffline(
    @Req() request: Request,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() input: CreateDto,
  ) {
    return this.admissions.create(input, AdmissionApplicationMode.OFFLINE, request.actor!.userId, {
      ipAddress: request.ip,
      userAgent,
    });
  }

  @RequirePermissions('admissions.read')
  @Get('admission-applications')
  list(@Query() query: ListAdmissionApplicationsDto) {
    return this.admissions.list(query);
  }

  @RequirePermissions('admissions.read')
  @Get('admission-applications/summary')
  summary() {
    return this.admissions.summary();
  }

  @RequirePermissions('admissions.read')
  @Get('admission-applications/:id')
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.admissions.get(id);
  }

  @RequirePermissions('admissions.review')
  @Post('admission-applications/:id/review')
  review(@Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.admissions.transition(id, 'review', request.actor!.userId, this.requestInfo(request));
  }

  @RequirePermissions('admissions.review')
  @Post('admission-applications/:id/request-correction')
  requestCorrection(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: Request,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: AdmissionCorrectionDto,
  ) {
    return this.admissions.transition(
      id,
      'correction',
      request.actor!.userId,
      { ipAddress: request.ip, userAgent },
      body.note,
    );
  }

  @RequirePermissions('admissions.approve')
  @Post('admission-applications/:id/approve')
  approve(@Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.admissions.transition(id, 'approve', request.actor!.userId, this.requestInfo(request));
  }

  @RequirePermissions('admissions.decide')
  @Post('admission-applications/:id/reject')
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: Request,
    @Body() body: AdmissionDecisionDto,
  ) {
    return this.admissions.transition(
      id,
      'reject',
      request.actor!.userId,
      this.requestInfo(request),
      body.reason,
    );
  }

  @RequirePermissions('admissions.decide')
  @Post('admission-applications/:id/waitlist')
  waitlist(@Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.admissions.transition(id, 'waitlist', request.actor!.userId, this.requestInfo(request));
  }

  private requestInfo(request: Request) {
    return { ipAddress: request.ip, userAgent: request.header('user-agent') };
  }
}
