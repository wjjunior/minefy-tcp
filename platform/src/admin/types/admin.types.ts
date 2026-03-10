import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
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

  @Field(() => String)
  name!: string;

  @Field(() => String)
  email!: string;

  @Field(() => AdminUserRole)
  role!: AdminUserRole;

  @Field(() => AdminUserStatus)
  status!: AdminUserStatus;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String, { nullable: true })
  avatar!: string | null;

  @Field(() => Date, { nullable: true })
  lastLogin!: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType('AdminTenant')
export class AdminTenantType {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  cnpj!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String)
  status!: string;

  @Field(() => String, { nullable: true })
  logo!: string | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType('AdminOperationTenant')
export class AdminOperationTenantType {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;
}

@ObjectType('AdminOperation')
export class AdminOperationType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  tenantId!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  type!: string;

  @Field(() => String)
  status!: string;

  @Field(() => String, { nullable: true })
  address!: string | null;

  @Field(() => String)
  timezone!: string;

  @Field(() => AdminOperationTenantType, { nullable: true })
  tenant?: AdminOperationTenantType;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType('AdminVehicle')
export class AdminVehicleType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model!: string | null;

  @Field(() => Int, { nullable: true })
  year!: number | null;

  @Field(() => String)
  type!: string;

  @Field(() => String, { nullable: true })
  color!: string | null;

  @Field(() => String, { nullable: true })
  chassis!: string | null;

  @Field(() => String)
  status!: string;

  @Field(() => ID, { nullable: true })
  currentDeviceId!: number | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType('AdminDevice')
export class AdminDeviceType {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => ID, { nullable: true })
  tenantId!: number | null;

  @Field(() => Int, { nullable: true })
  hwVersion!: number | null;

  @Field(() => Int, { nullable: true })
  fwVersion!: number | null;

  @Field(() => String)
  registrationStatus!: string;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Boolean)
  hasCan!: boolean;

  @Field(() => Date, { nullable: true })
  firstSeen!: Date | null;

  @Field(() => Date, { nullable: true })
  lastSeen!: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

// Pagination types
@ObjectType('AdminPageInfo')
export class PageInfoType {
  @Field(() => Boolean)
  hasNextPage!: boolean;

  @Field(() => Boolean)
  hasPreviousPage!: boolean;

  @Field(() => String, { nullable: true })
  startCursor!: string | null;

  @Field(() => String, { nullable: true })
  endCursor!: string | null;

  @Field(() => Int)
  totalCount!: number;
}

@ObjectType('AdminUserEdge')
export class AdminUserEdgeType {
  @Field(() => AdminUserType)
  node!: AdminUserType;

  @Field(() => String)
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

  @Field(() => String)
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

  @Field(() => String)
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

  @Field(() => String)
  cursor!: string;
}

@ObjectType('AdminOperationConnection')
export class AdminOperationConnectionType {
  @Field(() => [AdminOperationEdgeType])
  edges!: AdminOperationEdgeType[];

  @Field(() => PageInfoType)
  pageInfo!: PageInfoType;
}

// Dashboard stats
@ObjectType('AdminDashboardStats')
export class AdminDashboardStatsType {
  @Field(() => Int)
  totalTenants!: number;

  @Field(() => Int)
  totalUsers!: number;

  @Field(() => Int)
  totalOperations!: number;

  @Field(() => Int)
  totalVehicles!: number;

  @Field(() => Int)
  totalDevices!: number;
}

// Bulk operation result
@ObjectType('BulkOperationResult')
export class BulkOperationResultType {
  @Field(() => Boolean)
  success!: boolean;

  @Field(() => Int)
  processedCount!: number;

  @Field(() => Int)
  successCount!: number;

  @Field(() => [String])
  errors!: string[];
}
