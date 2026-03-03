import {
  Resolver,
  Query,
  Mutation,
  Args,
  Int,
  Parent,
  ResolveField,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Webhook, WebhookStatus } from '../entities/webhook.entity';
import { WebhookDelivery, WebhookDeliveryStatus } from '../entities/webhook-delivery.entity';
import { EmailTemplate, EmailTemplateStatus } from '../entities/email-template.entity';
import { CreateWebhookInput, UpdateWebhookInput } from './types/webhook.inputs';
import { CreateEmailTemplateInput, UpdateEmailTemplateInput } from './types/email-template.inputs';

@Resolver('Webhook')
@UseGuards(JwtAuthGuard)
export class WebhooksResolver {
  constructor(
    @InjectRepository(Webhook)
    private readonly webhookRepo: Repository<Webhook>,
    @InjectRepository(WebhookDelivery)
    private readonly deliveryRepo: Repository<WebhookDelivery>,
  ) {}

  @Query(() => [Webhook])
  async webhooks(
    @Args('operationId', { type: () => Int }) operationId: number,
  ): Promise<Webhook[]> {
    return this.webhookRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  @Query(() => Webhook)
  async webhook(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<Webhook> {
    return this.webhookRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => Webhook)
  async createWebhook(
    @Args('input') input: CreateWebhookInput,
  ): Promise<Webhook> {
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

  @Mutation(() => Webhook)
  async updateWebhook(
    @Args('id', { type: () => Int }) id: number,
    @Args('input') input: UpdateWebhookInput,
  ): Promise<Webhook> {
    await this.webhookRepo.update({ id }, input);
    return this.webhookRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => Boolean)
  async deleteWebhook(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<boolean> {
    const result = await this.webhookRepo.delete({ id });
    return result.affected ? result.affected > 0 : false;
  }

  @Mutation(() => Webhook)
  async regenerateWebhookSecret(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<Webhook> {
    await this.webhookRepo.update({ id }, { secretKey: this.generateSecretKey() });
    return this.webhookRepo.findOneOrFail({ where: { id } });
  }

  @Query(() => [WebhookDelivery])
  async webhookDeliveries(
    @Args('webhookId', { type: () => Int }) webhookId: number,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
  ): Promise<WebhookDelivery[]> {
    return this.deliveryRepo.find({
      where: { webhookId },
      order: { createdAt: 'DESC' },
      take: limit || 50,
    });
  }

  @ResolveField('recentDeliveries')
  async getRecentDeliveries(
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

@Resolver('EmailTemplate')
@UseGuards(JwtAuthGuard)
export class EmailTemplatesResolver {
  constructor(
    @InjectRepository(EmailTemplate)
    private readonly templateRepo: Repository<EmailTemplate>,
  ) {}

  @Query(() => [EmailTemplate])
  async emailTemplates(
    @Args('operationId', { type: () => Int }) operationId: number,
  ): Promise<EmailTemplate[]> {
    return this.templateRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  @Query(() => EmailTemplate)
  async emailTemplate(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<EmailTemplate> {
    return this.templateRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => EmailTemplate)
  async createEmailTemplate(
    @Args('input') input: CreateEmailTemplateInput,
  ): Promise<EmailTemplate> {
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

  @Mutation(() => EmailTemplate)
  async updateEmailTemplate(
    @Args('id', { type: () => Int }) id: number,
    @Args('input') input: UpdateEmailTemplateInput,
  ): Promise<EmailTemplate> {
    await this.templateRepo.update({ id }, input);
    return this.templateRepo.findOneOrFail({ where: { id } });
  }

  @Mutation(() => Boolean)
  async deleteEmailTemplate(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<boolean> {
    const result = await this.templateRepo.delete({ id });
    return result.affected ? result.affected > 0 : false;
  }
}
