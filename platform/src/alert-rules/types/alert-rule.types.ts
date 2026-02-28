import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';
import { GraphQLScalarType, Kind } from 'graphql';
import { AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../../entities/alert-rule.entity';

// Register enums for GraphQL
registerEnumType(AlertRuleType, {
  name: 'AlertRuleType',
  description: 'Tipo de regra de alerta',
});

registerEnumType(AlertVehicleScope, {
  name: 'AlertVehicleScope',
  description: 'Escopo de veículos afetados pela regra',
});

registerEnumType(AlertRuleStatus, {
  name: 'AlertRuleStatus',
  description: 'Status da regra de alerta',
});

/**
 * Custom JSON scalar for GraphQL
 */
export const JSONScalar = new GraphQLScalarType({
  name: 'JSON',
  description: 'Arbitrary JSON value',
  serialize(value: unknown) {
    return value;
  },
  parseValue(value: unknown) {
    return value;
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.OBJECT) {
      return parseObject(ast);
    }
    if (ast.kind === Kind.LIST) {
      return ast.values.map((v) => parseLiteral(v));
    }
    return parseLiteral(ast);
  },
});

function parseLiteral(ast: any): unknown {
  switch (ast.kind) {
    case Kind.STRING:
      return ast.value;
    case Kind.BOOLEAN:
      return ast.value;
    case Kind.INT:
      return parseInt(ast.value, 10);
    case Kind.FLOAT:
      return parseFloat(ast.value);
    case Kind.OBJECT:
      return parseObject(ast);
    case Kind.LIST:
      return ast.values.map((v: any) => parseLiteral(v));
    case Kind.NULL:
      return null;
    default:
      return null;
  }
}

function parseObject(ast: any): Record<string, unknown> {
  const value: Record<string, unknown> = {};
  ast.fields.forEach((field: any) => {
    value[field.name.value] = parseLiteral(field.value);
  });
  return value;
}

/**
 * AlertRule GraphQL Type
 */
@ObjectType()
export class AlertRule {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => AlertRuleType)
  type!: AlertRuleType;

  @Field(() => JSONScalar)
  params!: Record<string, unknown>;

  @Field(() => AlertVehicleScope)
  vehicleScope!: AlertVehicleScope;

  @Field(() => [Int], { nullable: true })
  vehicleIds?: number[] | null;

  @Field(() => [String])
  channels!: string[];

  @Field(() => JSONScalar, { nullable: true })
  activeHours?: Record<string, unknown> | null;

  @Field(() => Int)
  cooldownMin!: number;

  @Field(() => AlertRuleStatus)
  status!: AlertRuleStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

/**
 * AlertRule pagination type
 */
@ObjectType()
export class AlertRulePagination {
  @Field(() => [AlertRule])
  items!: AlertRule[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;

  @Field(() => Boolean)
  hasMore!: boolean;
}
