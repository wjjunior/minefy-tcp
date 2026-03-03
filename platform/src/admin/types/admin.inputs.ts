import { Field, ID, InputType, Int, registerEnumType } from '@nestjs/graphql';
import { AdminUserRole, AdminUserStatus, AdminDeviceStatus, AdminVehicleStatus, AdminOperationStatus, AdminTenantStatus } from './admin.enums';

registerEnumType(AdminUserRole, { name: 'AdminUserRoleInput' });
registerEnumType(AdminUserStatus, { name: 'AdminUserStatusInput' });
registerEnumType(AdminDeviceStatus, { name: 'AdminDeviceStatusInput' });
registerEnumType(AdminVehicleStatus, { name: 'AdminVehicleStatusInput' });
registerEnumType(AdminOperationStatus, { name: 'AdminOperationStatusInput' });
registerEnumType(AdminTenantStatus, { name: 'AdminTenantStatusInput' });

@InputType('AdminPaginationInput')
export class AdminPaginationInput {
  @Field(() => Int, { defaultValue: 1 })
  page!: number;

  @Field(() => Int, { defaultValue: 20 })
  limit!: number;
}

@InputType('AdminUserFilterInput')
export class AdminUserFilterInput {
  @Field(() => AdminUserRole, { nullable: true })
  role?: AdminUserRole;

  @Field(() => AdminUserStatus, { nullable: true })
  status?: AdminUserStatus;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  search?: string;
}

@InputType('AdminCreateUserInput')
export class AdminCreateUserInput {
  @Field()
  name!: string;

  @Field()
  email!: string;

  @Field()
  password!: string;

  @Field(() => AdminUserRole)
  role!: AdminUserRole;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  phone?: string;

  @Field({ nullable: true })
  avatar?: string;
}

@InputType('AdminUpdateUserInput')
export class AdminUpdateUserInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  email?: string;

  @Field(() => AdminUserRole, { nullable: true })
  role?: AdminUserRole;

  @Field(() => AdminUserStatus, { nullable: true })
  status?: AdminUserStatus;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  phone?: string;

  @Field({ nullable: true })
  avatar?: string;
}

@InputType('AdminResetPasswordInput')
export class AdminResetPasswordInput {
  @Field()
  newPassword!: string;

  @Field({ nullable: true })
  sendEmail?: boolean;
}

@InputType('AdminTenantFilterInput')
export class AdminTenantFilterInput {
  @Field(() => AdminTenantStatus, { nullable: true })
  status?: AdminTenantStatus;

  @Field({ nullable: true })
  search?: string;
}

@InputType('AdminCreateTenantInput')
export class AdminCreateTenantInput {
  @Field()
  name!: string;

  @Field()
  cnpj!: string;

  @Field()
  email!: string;

  @Field({ nullable: true })
  phone?: string;

  @Field({ nullable: true })
  logo?: string;

  @Field({ nullable: true })
  settings?: string;
}

@InputType('AdminUpdateTenantInput')
export class AdminUpdateTenantInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  email?: string;

  @Field({ nullable: true })
  phone?: string;

  @Field({ nullable: true })
  logo?: string;

  @Field({ nullable: true })
  settings?: string;

  @Field(() => AdminTenantStatus, { nullable: true })
  status?: AdminTenantStatus;
}

@InputType('AdminOperationFilterInput')
export class AdminOperationFilterInput {
  @Field(() => AdminOperationStatus, { nullable: true })
  status?: AdminOperationStatus;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  search?: string;
}

@InputType('AdminCreateOperationInput')
export class AdminCreateOperationInput {
  @Field(() => ID)
  tenantId!: number;

  @Field()
  name!: string;

  @Field()
  type!: string;

  @Field({ nullable: true })
  address?: string;

  @Field()
  timezone!: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  status?: AdminOperationStatus;

  @Field({ nullable: true })
  centerPoint?: string;

  @Field({ nullable: true })
  area?: string;

  @Field({ nullable: true })
  settings?: string;
}

@InputType('AdminUpdateOperationInput')
export class AdminUpdateOperationInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  type?: string;

  @Field({ nullable: true })
  address?: string;

  @Field({ nullable: true })
  timezone?: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  status?: AdminOperationStatus;

  @Field({ nullable: true })
  centerPoint?: string;

  @Field({ nullable: true })
  area?: string;

  @Field({ nullable: true })
  settings?: string;
}

@InputType('AdminAssignTenantToOperationInput')
export class AdminAssignTenantToOperationInput {
  @Field(() => ID)
  operationId!: number;

  @Field(() => ID)
  tenantId!: number;
}

@InputType('AdminVehicleFilterInput')
export class AdminVehicleFilterInput {
  @Field(() => AdminVehicleStatus, { nullable: true })
  status?: AdminVehicleStatus;

  @Field(() => ID, { nullable: true })
  operationId?: number;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  search?: string;

  @Field({ nullable: true })
  plate?: string;

  @Field({ nullable: true })
  model?: string;

  @Field({ nullable: true })
  type?: string;
}

@InputType('AdminCreateVehicleInput')
export class AdminCreateVehicleInput {
  @Field(() => ID)
  operationId!: number;

  @Field()
  plate!: string;

  @Field({ nullable: true })
  model?: string;

  @Field(() => Int, { nullable: true })
  year?: number;

  @Field({ nullable: true })
  type?: string;

  @Field({ nullable: true })
  color?: string;

  @Field({ nullable: true })
  chassis?: string;

  @Field(() => AdminVehicleStatus, { nullable: true })
  status?: AdminVehicleStatus;
}

@InputType('AdminUpdateVehicleInput')
export class AdminUpdateVehicleInput {
  @Field({ nullable: true })
  plate?: string;

  @Field({ nullable: true })
  model?: string;

  @Field(() => Int, { nullable: true })
  year?: number;

  @Field({ nullable: true })
  type?: string;

  @Field({ nullable: true })
  color?: string;

  @Field({ nullable: true })
  chassis?: string;

  @Field(() => AdminVehicleStatus, { nullable: true })
  status?: AdminVehicleStatus;

  @Field(() => ID, { nullable: true })
  operationId?: number;
}

@InputType('AdminBulkVehicleOperationInput')
export class AdminBulkVehicleOperationInput {
  @Field(() => [ID])
  vehicleIds!: number[];

  @Field(() => AdminVehicleStatus)
  newStatus!: AdminVehicleStatus;
}

@InputType('AdminTransferVehicleInput')
export class AdminTransferVehicleInput {
  @Field(() => ID)
  vehicleId!: number;

  @Field(() => ID)
  targetOperationId!: number;
}

@InputType('AdminDeviceFilterInput')
export class AdminDeviceFilterInput {
  @Field(() => AdminDeviceStatus, { nullable: true })
  registrationStatus?: AdminDeviceStatus;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field({ nullable: true })
  search?: string;

  @Field({ nullable: true })
  imei?: string;

  @Field({ nullable: true })
  isActive?: boolean;
}

@InputType('AdminCreateDeviceInput')
export class AdminCreateDeviceInput {
  @Field()
  imei!: string;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field(() => Int, { nullable: true })
  hwVersion?: number;

  @Field(() => Int, { nullable: true })
  fwVersion?: number;
}

@InputType('AdminUpdateDeviceInput')
export class AdminUpdateDeviceInput {
  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field(() => Int, { nullable: true })
  hwVersion?: number;

  @Field(() => Int, { nullable: true })
  fwVersion?: number;

  @Field(() => AdminDeviceStatus, { nullable: true })
  registrationStatus?: AdminDeviceStatus;

  @Field({ nullable: true })
  isActive?: boolean;
}

@InputType('AdminAssignDeviceToVehicleInput')
export class AdminAssignDeviceToVehicleInput {
  @Field(() => ID)
  deviceId!: number;

  @Field(() => ID, { nullable: true })
  vehicleId?: number;
}
