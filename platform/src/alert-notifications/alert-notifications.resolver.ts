import {
  Resolver,
  Query,
  Mutation,
  Args,
  Int,
  Parent,
  ResolveField,
} from '@nestjs/graphql';
import { UseGuards, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';
import { UserRole } from '../entities/user.entity';
import { Operation } from '../entities/operation.entity';
import { Webhook, WebhookStatus } from '../entities/webhook.entity';
import { WebhookDelivery } from '../entities/webhook-delivery.entity';
import { EmailTemplate, EmailTemplateStatus } from '../entities/email-template.entity';
import { WebhookGQL, WebhookDeliveryGQL } from './types/webhook.types';
import { EmailTemplateGQL } from './types/email-template.types';
import { CreateWebhookInput, UpdateWebhookInput } from './types/webhook.inputs';
import { CreateEmailTemplateInput, UpdateEmailTemplateInput } from './types/email-template.inputs';

@Resolver(() => WebhookGQL)
@UseGuards(JwtAuthGuard)
export class WebhooksResolver {
  constructor(
    @InjectRepository(Webhook)
    private readonly webhookRepo: Repository<Webhook>,
    @InjectRepository(WebhookDelivery)
    private readonly deliveryRepo: Repository<WebhookDelivery>,
    @InjectRepository(Operation)
    private readonly operationRepo: Repository<Operation>,
  ) {}

  /**
   * Verify the operation belongs to the caller's tenant.
   * Super admins bypass the check.
   */
  private async verifyOperationTenant(operationId: number, caller: JwtPayload): Promise<Operation> {
    const operation = await this.operationRepo.findOne({ where: { id: operationId } });
    if (!operation) {
      throw new NotFoundException(`Operation ${operationId} not found`);
    }
    if (caller.role !== UserRole.SUPER_ADMIN && operation.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied: operation belongs to another tenant');
    }
    return operation;
  }

  @Query(() => [WebhookGQL])
  async webhooks(
    @Args('operationId', { type: () => Int }) operationId: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<Webhook[]> {
    await this.verifyOperationTenant(operationId, caller);
    return this.webhookRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  @Query(() => WebhookGQL)
  async webhook(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<Webhook> {
    const webhook = await this.webhookRepo.findOne({ where: { id } });
    if (!webhook) {
      throw new NotFoundException(`Webhook ${id} not found`);
    }
    await this.verifyOperationTenant(webhook.operationId, caller);
    return webhook;
  }

  @Mutation(() => WebhookGQL)
  async createWebhook(
    @Args('input') input: CreateWebhookInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<Webhook> {
    await this.verifyOperationTenant(input.operationId, caller);
    const webhook = this.webhookRepo.create({
      operationId: input.operationId,
      url: input.url,
      secretKey: this.generateSecretKey(),
      events: input.events || ['*'],
      retryCount: input.retryCount || 3,
      status: input.status || WebhookStatus.ACTIVE,
    });

    return this.webhookRepo.save(webhook);
  }

  @Mutation(() => WebhookGQL)
  async updateWebhook(
    @Args('id', { type: () => Int }) id: number,
    @Args('input') input: UpdateWebhookInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<Webhook> {
    const webhook = await this.webhookRepo.findOne({ where: { id } });
    if (!webhook) {
      throw new NotFoundException(`Webhook ${id} not found`);
    }
    await this.verifyOperationTenant(webhook.operationId, caller);
    await this.webhookRepo.update({ id }, input);
    return this.webhookRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => Boolean)
  async deleteWebhook(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<boolean> {
    const webhook = await this.webhookRepo.findOne({ where: { id } });
    if (!webhook) {
      throw new NotFoundException(`Webhook ${id} not found`);
    }
    await this.verifyOperationTenant(webhook.operationId, caller);
    const result = await this.webhookRepo.delete({ id });
    return result.affected ? result.affected > 0 : false;
  }

  @Mutation(() => WebhookGQL)
  async regenerateWebhookSecret(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<Webhook> {
    const webhook = await this.webhookRepo.findOne({ where: { id } });
    if (!webhook) {
      throw new NotFoundException(`Webhook ${id} not found`);
    }
    await this.verifyOperationTenant(webhook.operationId, caller);
    await this.webhookRepo.update({ id }, { secretKey: this.generateSecretKey() });
    return this.webhookRepo.findOneOrFail({ where: { id } });
  }

  @Query(() => [WebhookDeliveryGQL])
  async webhookDeliveries(
    @Args('webhookId', { type: () => Int }) webhookId: number,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
    @CurrentUser() caller?: JwtPayload,
  ): Promise<WebhookDelivery[]> {
    // Verify webhook exists and belongs to caller's tenant
    const webhook = await this.webhookRepo.findOne({ where: { id: webhookId } });
    if (!webhook) {
      throw new NotFoundException(`Webhook ${webhookId} not found`);
    }
    if (caller) {
      await this.verifyOperationTenant(webhook.operationId, caller);
    }
    return this.deliveryRepo.find({
      where: { webhookId },
      order: { createdAt: 'DESC' },
      take: limit || 50,
    });
  }

  @ResolveField(() => [WebhookDeliveryGQL])
  async recentDeliveries(
    @Parent() webhook: Webhook,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
  ): Promise<WebhookDelivery[]> {
    return this.deliveryRepo.find({
      where: { webhookId: webhook.id },
      order: { createdAt: 'DESC' },
      take: limit || 10,
    });
  }

  private generateSecretKey(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'whsec_';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}

@Resolver(() => EmailTemplateGQL)
@UseGuards(JwtAuthGuard)
export class EmailTemplatesResolver {
  constructor(
    @InjectRepository(EmailTemplate)
    private readonly templateRepo: Repository<EmailTemplate>,
    @InjectRepository(Operation)
    private readonly operationRepo: Repository<Operation>,
  ) {}

  /**
   * Verify the operation belongs to the caller's tenant.
   * Super admins bypass the check.
   */
  private async verifyOperationTenant(operationId: number, caller: JwtPayload): Promise<Operation> {
    const operation = await this.operationRepo.findOne({ where: { id: operationId } });
    if (!operation) {
      throw new NotFoundException(`Operation ${operationId} not found`);
    }
    if (caller.role !== UserRole.SUPER_ADMIN && operation.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied: operation belongs to another tenant');
    }
    return operation;
  }

  @Query(() => [EmailTemplateGQL])
  async emailTemplates(
    @Args('operationId', { type: () => Int }) operationId: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<EmailTemplate[]> {
    await this.verifyOperationTenant(operationId, caller);
    return this.templateRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  @Query(() => EmailTemplateGQL)
  async emailTemplate(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<EmailTemplate> {
    const template = await this.templateRepo.findOne({ where: { id } });
    if (!template) {
      throw new NotFoundException(`Email template ${id} not found`);
    }
    await this.verifyOperationTenant(template.operationId, caller);
    return template;
  }

  @Mutation(() => EmailTemplateGQL)
  async createEmailTemplate(
    @Args('input') input: CreateEmailTemplateInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<EmailTemplate> {
    await this.verifyOperationTenant(input.operationId, caller);
    const template = this.templateRepo.create({
      operationId: input.operationId,
      name: input.name,
      subject: input.subject,
      htmlContent: input.htmlContent,
      textContent: input.textContent,
      status: input.status || EmailTemplateStatus.ACTIVE,
    });

    return this.templateRepo.save(template);
  }

  @Mutation(() => EmailTemplateGQL)
  async updateEmailTemplate(
    @Args('id', { type: () => Int }) id: number,
    @Args('input') input: UpdateEmailTemplateInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<EmailTemplate> {
    const template = await this.templateRepo.findOne({ where: { id } });
    if (!template) {
      throw new NotFoundException(`Email template ${id} not found`);
    }
    await this.verifyOperationTenant(template.operationId, caller);
    await this.templateRepo.update({ id }, input);
    return this.templateRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => Boolean)
  async deleteEmailTemplate(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<boolean> {
    const template = await this.templateRepo.findOne({ where: { id } });
    if (!template) {
      throw new NotFoundException(`Email template ${id} not found`);
    }
    await this.verifyOperationTenant(template.operationId, caller);
    const result = await this.templateRepo.delete({ id });
    return result.affected ? result.affected > 0 : false;
  }
}
