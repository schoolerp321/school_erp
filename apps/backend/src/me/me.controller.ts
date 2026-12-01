import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { MeService } from './me.service';
import { AllowAuthenticated } from '../common/authorization.decorator';

@Controller('me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  @AllowAuthenticated()
  getCurrentUser(@Req() request: Request) {
    return this.meService.getCurrentUser(request.actor!.userId);
  }
}
