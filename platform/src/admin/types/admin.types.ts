import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { AdminUserStatus, AdminUserRole } from './admin.enums';

registerEnumType(AdminUserRole, {
  name: 'AdminUserRole',
  description: 'User roles for admin panel',
});

registerEnumType(AdminUserStatus, {
  name: 'AdminUserStatus',
  description: 'User statuses for admin panel',
});

@ObjectType('AdminUser')
export class AdminUserType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID, { nullable: true })
  tenantId!: number | null;

  @Field()
  name!: string;

  @Field()
  email!: string;

  @Field(() => AdminUserRole)
  role!: AdminUserRole;

  @Field(() => AdminUserStatus)
  status!: AdminUserStatus;

  @Field({ nullable: true })
  phone!: string | null;

  @Field({ nullable: true })
  avatar!: string | null;

  @Field({ nullable: true })
  lastLogin!: Date | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => AdminTenantType, { nullable: true })
  tenant?: AdminTenantType;

  @Field(() => [AdminOperationType], { nullable: true })
  operations?: AdminOperationType[];
}

@ObjectType('AdminTenant')
export class AdminTenantType {
  @Field(() => ID)
  id!: number;

  @Field()
  name!: string;

  @Field()
  cnpj!: string;

  @Field()
  email!: string;

  @Field({ nullable: true })
  phone!: string | null;

  @Field()
  status!: string;

  @Field({ nullable: true })
  logo!: string | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => [AdminUserType], { nullable: true })
  users?: AdminUserType[];

  @Field(() => [AdminOperationType], { nullable: true })
  operations?: AdminOperationType[];
}

@ObjectType('AdminOperation')
export class AdminOperationType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  tenantId!: number;

  @Field()
  name!: string;

  @Field()
  type!: string;

  @Field()
  status!: string;

  @Field({ nullable: true })
  address!: string | null;

  @Field()
  timezone!: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => AdminTenantType, { nullable: true })
  tenant?: AdminTenantType;

  @Field(() => [AdminVehicleType], { nullable: true })
  vehicles?: AdminVehicleType[];

  @Field(() => [AdminUserType], { nullable: true })
  users?: AdminUserType[];
}

@ObjectType('AdminVehicle')
export class AdminVehicleType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field()
  plate!: string;

  @Field({ nullable: true })
  model!: string | null;

  @Field({ nullable: true })
  year!: number | null;

  @Field()
  type!: string;

  @Field({ nullable: true })
  color!: string | null;

  @Field({ nullable: true })
  chassis!: string | null;

  @Field()
  status!: string;

  @Field(() => ID, { nullable: true })
  currentDeviceId!: number | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => AdminOperationType, { nullable: true })
  operation?: AdminOperationType;

  @Field(() => AdminDeviceType, { nullable: true })
  currentDevice?: AdminDeviceType;
}

@ObjectType('AdminDevice')
export class AdminDeviceType {
  @Field(() => ID)
  id!: number;

  @Field()
  imei!: string;

  @Field(() => ID, { nullable: true })
  tenantId!: number | null;

  @Field({ nullable: true })
  hwVersion!: number | null;

  @Field({ nullable: true })
  fwVersion!: number | null;

  @Field()
  registrationStatus!: string;

  @Field()
  isActive!: boolean;

  @Field({ nullable: true })
  firstSeen!: Date | null;

  @Field({ nullable: true })
  lastSeen!: Date | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => AdminTenantType, { nullable: true })
  tenant?: AdminTenantType;

  @Field(() => AdminVehicleType, { nullable: true })
  vehicle?: AdminVehicleType;
}

// Pagination types
@ObjectType('PageInfo')
export class PageInfoType {
  @Field()
  hasNextPage!: boolean;

  @Field()
  hasPreviousPage!: boolean;

  @Field({ nullable: true })
  startCursor!: string | null;

  @Field({ nullable: true })
  endCursor!: string | null;

  @Field()
  totalCount!: number;
}

@ObjectType('AdminUserEdge')
export class AdminUserEdgeType {
  @Field(() => AdminUserType)
  node!: AdminUserType;

  @Field()
  cursor!: string;
}

@ObjectType('AdminUserConnection')
export class AdminUserConnectionType {
  @Field(() => [AdminUserEdgeType])
  edges!: AdminUserEdgeType[];

  @Field(() => PageInfoType)
  pageInfo!: PageInfoType;
}

@ObjectType('AdminVehicleEdge')
export class AdminVehicleEdgeType {
  @Field(() => AdminVehicleType)
  node!: AdminVehicleType;

  @Field()
  cursor!: string;
}

@ObjectType('AdminVehicleConnection')
export class AdminVehicleConnectionType {
  @Field(() => [AdminVehicleEdgeType])
  edges!: AdminVehicleEdgeType[];

  @Field(() => PageInfoType)
  pageInfo!: PageInfoType;
}

@ObjectType('AdminDeviceEdge')
export class AdminDeviceEdgeType {
  @Field(() => AdminDeviceType)
  node!: AdminDeviceType;

  @Field()
  cursor!: string;
}

@ObjectType('AdminDeviceConnection')
export class AdminDeviceConnectionType {
  @Field(() => [AdminDeviceEdgeType])
  edges!: AdminDeviceEdgeType[];

  @Field(() => PageInfoType)
  pageInfo!: PageInfoType;
}

@ObjectType('AdminOperationEdge')
export class AdminOperationEdgeType {
  @Field(() => AdminOperationType)
  node!: AdminOperationType;

  @Field()
  cursor!: string;
}

@ObjectType('AdminOperationConnection')
export class AdminOperationConnectionType {
  @Field(() => [AdminOperationEdgeType])
  edges!: AdminOperationEdgeType[];

  @Field(() => PageInfoType)
  pageInfo!: PageInfoType;
}

// Bulk operation result
@ObjectType('BulkOperationResult')
export class BulkOperationResultType {
  @Field()
  success!: boolean;

  @Field()
  processedCount!: number;

  @Field()
  successCount!: number;

  @Field(() => [String])
  errors!: string[];
}
