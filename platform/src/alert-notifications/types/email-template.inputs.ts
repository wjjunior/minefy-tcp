import { InputType, Field, Int, registerEnumType } from '@nestjs/graphql';
import { EmailTemplateStatus } from '../../entities/email-template.entity';

registerEnumType(EmailTemplateStatus, {
  name: 'EmailTemplateStatus',
  description: 'Email template status',
});

@InputType()
export class CreateEmailTemplateInput {
  @Field(() => Int)
  operationId!: number;

  @Field()
  name!: string;

  @Field()
  subject!: string;

  @Field()
  htmlContent!: string;

  @Field({ nullable: true })
  textContent?: string;

  @Field(() => EmailTemplateStatus, { nullable: true })
  status?: EmailTemplateStatus;
}

@InputType()
export class UpdateEmailTemplateInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  subject?: string;

  @Field({ nullable: true })
  htmlContent?: string;

  @Field({ nullable: true })
  textContent?: string;

  @Field(() => EmailTemplateStatus, { nullable: true })
  status?: EmailTemplateStatus;
}
