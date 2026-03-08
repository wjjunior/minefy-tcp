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

  @Field(() => String, { nullable: true })
  search?: string;
}

@InputType('AdminCreateUserInput')
export class AdminCreateUserInput {
  @Field(() => String)
  name!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String)
  password!: string;

  @Field(() => AdminUserRole)
  role!: AdminUserRole;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  avatar?: string;
}

@InputType('AdminUpdateUserInput')
export class AdminUpdateUserInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  email?: string;

  @Field(() => AdminUserRole, { nullable: true })
  role?: AdminUserRole;

  @Field(() => AdminUserStatus, { nullable: true })
  status?: AdminUserStatus;

  @Field(() => ID, { nullable: true })
  tenantId?: number;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  avatar?: string;
}

@InputType('AdminResetPasswordInput')
export class AdminResetPasswordInput {
  @Field(() => String)
  newPassword!: string;

  @Field(() => Boolean, { nullable: true })
  sendEmail?: boolean;
}

@InputType('AdminTenantFilterInput')
export class AdminTenantFilterInput {
  @Field(() => AdminTenantStatus, { nullable: true })
  status?: AdminTenantStatus;

  @Field(() => String, { nullable: true })
  search?: string;
}

@InputType('AdminCreateTenantInput')
export class AdminCreateTenantInput {
  @Field(() => String)
  name!: string;

  @Field(() => String)
  cnpj!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  logo?: string;

  @Field(() => String, { nullable: true })
  settings?: string;
}

@InputType('AdminUpdateTenantInput')
export class AdminUpdateTenantInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  email?: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  logo?: string;

  @Field(() => String, { nullable: true })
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

  @Field(() => String, { nullable: true })
  search?: string;
}

@InputType('AdminCreateOperationInput')
export class AdminCreateOperationInput {
  @Field(() => ID)
  tenantId!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  type!: string;

  @Field(() => String, { nullable: true })
  address?: string;

  @Field(() => String)
  timezone!: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  status?: AdminOperationStatus;

  @Field(() => String, { nullable: true })
  centerPoint?: string;

  @Field(() => String, { nullable: true })
  area?: string;

  @Field(() => String, { nullable: true })
  settings?: string;
}

@InputType('AdminUpdateOperationInput')
export class AdminUpdateOperationInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  type?: string;

  @Field(() => String, { nullable: true })
  address?: string;

  @Field(() => String, { nullable: true })
  timezone?: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  status?: AdminOperationStatus;

  @Field(() => String, { nullable: true })
  centerPoint?: string;

  @Field(() => String, { nullable: true })
  area?: string;

  @Field(() => String, { nullable: true })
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

  @Field(() => String, { nullable: true })
  search?: string;

  @Field(() => String, { nullable: true })
  plate?: string;

  @Field(() => String, { nullable: true })
  model?: string;

  @Field(() => String, { nullable: true })
  type?: string;
}

@InputType('AdminCreateVehicleInput')
export class AdminCreateVehicleInput {
  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model?: string;

  @Field(() => Int, { nullable: true })
  year?: number;

  @Field(() => String, { nullable: true })
  type?: string;

  @Field(() => String, { nullable: true })
  color?: string;

  @Field(() => String, { nullable: true })
  chassis?: string;

  @Field(() => AdminVehicleStatus, { nullable: true })
  status?: AdminVehicleStatus;
}

@InputType('AdminUpdateVehicleInput')
export class AdminUpdateVehicleInput {
  @Field(() => String, { nullable: true })
  plate?: string;

  @Field(() => String, { nullable: true })
  model?: string;

  @Field(() => Int, { nullable: true })
  year?: number;

  @Field(() => String, { nullable: true })
  type?: string;

  @Field(() => String, { nullable: true })
  color?: string;

  @Field(() => String, { nullable: true })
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

  @Field(() => String, { nullable: true })
  search?: string;

  @Field(() => String, { nullable: true })
  imei?: string;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

@InputType('AdminCreateDeviceInput')
export class AdminCreateDeviceInput {
  @Field(() => String)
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

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

@InputType('AdminAssignDeviceToVehicleInput')
export class AdminAssignDeviceToVehicleInput {
  @Field(() => ID)
  deviceId!: number;

  @Field(() => ID, { nullable: true })
  vehicleId?: number;
}
