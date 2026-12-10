import { Body, Controller, Delete, Get, HttpCode, Ip, Param, ParseUUIDPipe, Post, Put, Query, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { CurrentUser, SessionUser } from '../auth/auth.guard';
import { CATALOG } from '../checklist/catalog';
import { toHtml, toMarkdown } from '../report/report';
import { ApplicationsService } from './applications.service';
import { AnswerDto, ApplicationDto, ComponentDto, FindingDto, FindingStatusDto, ScanDto } from './dto';

const Id = (name = 'id') => Param(name, new ParseUUIDPipe());

@Controller()
export class ApplicationsController {
  constructor(private readonly apps: ApplicationsService) {}

  @Get('catalog')
  catalog() {
    return CATALOG;
  }

  @Get('applications')
  list(@CurrentUser() user: SessionUser) {
    return this.apps.list(user.id);
  }

  @Post('applications')
  create(@CurrentUser() user: SessionUser, @Body() dto: ApplicationDto, @Ip() ip: string) {
    return this.apps.create(user.id, dto, ip);
  }

  @Get('applications/:id')
  overview(@CurrentUser() user: SessionUser, @Id() id: string) {
    return this.apps.overview(user.id, id);
  }

  @Put('applications/:id')
  update(@CurrentUser() user: SessionUser, @Id() id: string, @Body() dto: ApplicationDto) {
    return this.apps.update(user.id, id, dto);
  }

  @Delete('applications/:id') @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Id() id: string, @Ip() ip: string) {
    return this.apps.remove(user.id, id, ip);
  }

  @Put('applications/:id/answers/:controlId') @HttpCode(204)
  answer(@CurrentUser() user: SessionUser, @Id() id: string, @Param('controlId') controlId: string, @Body() dto: AnswerDto) {
    return this.apps.answer(user.id, id, controlId, dto);
  }

  @Post('applications/:id/components') @HttpCode(204)
  addComponent(@CurrentUser() user: SessionUser, @Id() id: string, @Body() dto: ComponentDto) {
    return this.apps.addComponent(user.id, id, dto);
  }

  @Delete('applications/:id/components/:componentId') @HttpCode(204)
  removeComponent(@CurrentUser() user: SessionUser, @Id() id: string, @Id('componentId') componentId: string) {
    return this.apps.removeComponent(user.id, id, componentId);
  }

  @Post('applications/:id/findings') @HttpCode(204)
  addFinding(@CurrentUser() user: SessionUser, @Id() id: string, @Body() dto: FindingDto) {
    return this.apps.addFinding(user.id, id, dto);
  }

  @Put('applications/:id/findings/:findingId') @HttpCode(204)
  changeFinding(
    @CurrentUser() user: SessionUser, @Id() id: string, @Id('findingId') findingId: string, @Body() dto: FindingStatusDto,
  ) {
    return this.apps.changeFindingStatus(user.id, id, findingId, dto);
  }

  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post('applications/:id/scan') @HttpCode(200)
  scan(@CurrentUser() user: SessionUser, @Id() id: string, @Body() dto: ScanDto, @Ip() ip: string) {
    return this.apps.scan(user.id, id, dto.url, ip);
  }

  @Get('applications/:id/report')
  async report(@CurrentUser() user: SessionUser, @Id() id: string, @Query('format') format: string, @Res() res: Response) {
    const data = await this.apps.reportData(user.id, id);
    const markdown = format === 'md';
    res
      .set({
        'Content-Type': markdown ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="relatorio-apphardener.${markdown ? 'md' : 'html'}"`,
      })
      .send(markdown ? toMarkdown(data) : toHtml(data));
  }
}
