import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { EmailTemplateStatus } from '../../entities/email-template.entity';

// Register enums for GraphQL
registerEnumType(EmailTemplateStatus, {
  name: 'EmailTemplateStatus',
  description: 'Status do template de email (active, inactive)',
});

@ObjectType('EmailTemplateType')
export class EmailTemplateGQL {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  subject!: string;

  @Field(() => String)
  htmlContent!: string;

  @Field(() => String, { nullable: true })
  textContent!: string | null;

  @Field(() => EmailTemplateStatus)
  status!: EmailTemplateStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
