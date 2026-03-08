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

  @Field(() => String)
  name!: string;

  @Field(() => String)
  subject!: string;

  @Field(() => String)
  htmlContent!: string;

  @Field(() => String, { nullable: true })
  textContent?: string;

  @Field(() => EmailTemplateStatus, { nullable: true })
  status?: EmailTemplateStatus;
}

@InputType()
export class UpdateEmailTemplateInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  subject?: string;

  @Field(() => String, { nullable: true })
  htmlContent?: string;

  @Field(() => String, { nullable: true })
  textContent?: string;

  @Field(() => EmailTemplateStatus, { nullable: true })
  status?: EmailTemplateStatus;
}
