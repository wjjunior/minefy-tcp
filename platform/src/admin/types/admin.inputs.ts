import { Field, ID, InputType, Int, registerEnumType } from '@nestjs/graphql';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsNotEmpty,
  IsInt,
  IsBoolean,
  IsArray,
  Min,
  Max,
  MinLength,
  MaxLength,
  IsEnum,
} from 'class-validator';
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
  @IsInt()
  @Min(1)
  page!: number;

  @Field(() => Int, { defaultValue: 20 })
  @IsInt()
  @Min(1)
  @Max(100)
  limit!: number;
}

@InputType('AdminUserFilterInput')
export class AdminUserFilterInput {
  @Field(() => AdminUserRole, { nullable: true })
  @IsOptional()
  @IsEnum(AdminUserRole)
  role?: AdminUserRole;

  @Field(() => AdminUserStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminUserStatus)
  status?: AdminUserStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;
}

@InputType('AdminCreateUserInput')
export class AdminCreateUserInput {
  @Field(() => String)
  @IsString()
  @MinLength(2)
  name!: string;

  @Field(() => String)
  @IsEmail()
  email!: string;

  @Field(() => String)
  @IsString()
  @MinLength(6)
  password!: string;

  @Field(() => AdminUserRole)
  @IsEnum(AdminUserRole)
  role!: AdminUserRole;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  avatar?: string;
}

@InputType('AdminUpdateUserInput')
export class AdminUpdateUserInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  email?: string;

  @Field(() => AdminUserRole, { nullable: true })
  @IsOptional()
  @IsEnum(AdminUserRole)
  role?: AdminUserRole;

  @Field(() => AdminUserStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminUserStatus)
  status?: AdminUserStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  avatar?: string;
}

@InputType('AdminResetPasswordInput')
export class AdminResetPasswordInput {
  @Field(() => String)
  @IsString()
  @MinLength(6)
  newPassword!: string;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;
}

@InputType('AdminTenantFilterInput')
export class AdminTenantFilterInput {
  @Field(() => AdminTenantStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminTenantStatus)
  status?: AdminTenantStatus;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;
}

@InputType('AdminCreateTenantInput')
export class AdminCreateTenantInput {
  @Field(() => String)
  @IsString()
  @MinLength(2)
  name!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  cnpj?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  email?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  logo?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  settings?: string;
}

@InputType('AdminUpdateTenantInput')
export class AdminUpdateTenantInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  email?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  logo?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  settings?: string;

  @Field(() => AdminTenantStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminTenantStatus)
  status?: AdminTenantStatus;
}

@InputType('AdminOperationFilterInput')
export class AdminOperationFilterInput {
  @Field(() => AdminOperationStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminOperationStatus)
  status?: AdminOperationStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;
}

@InputType('AdminCreateOperationInput')
export class AdminCreateOperationInput {
  @Field(() => ID)
  @IsNotEmpty()
  tenantId!: number;

  @Field(() => String)
  @IsString()
  @MinLength(2)
  name!: string;

  @Field(() => String)
  @IsString()
  type!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  address?: string;

  @Field(() => String)
  @IsString()
  timezone!: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminOperationStatus)
  status?: AdminOperationStatus;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  centerPoint?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  area?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  settings?: string;
}

@InputType('AdminUpdateOperationInput')
export class AdminUpdateOperationInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  type?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  address?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  timezone?: string;

  @Field(() => AdminOperationStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminOperationStatus)
  status?: AdminOperationStatus;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  centerPoint?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  area?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  settings?: string;
}

@InputType('AdminAssignTenantToOperationInput')
export class AdminAssignTenantToOperationInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field(() => ID)
  @IsNotEmpty()
  tenantId!: number;
}

@InputType('AdminVehicleFilterInput')
export class AdminVehicleFilterInput {
  @Field(() => AdminVehicleStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminVehicleStatus)
  status?: AdminVehicleStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  operationId?: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  plate?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  model?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  type?: string;
}

@InputType('AdminCreateVehicleInput')
export class AdminCreateVehicleInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field(() => String)
  @IsString()
  plate!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  year?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  type?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  color?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  chassis?: string;

  @Field(() => AdminVehicleStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminVehicleStatus)
  status?: AdminVehicleStatus;
}

@InputType('AdminUpdateVehicleInput')
export class AdminUpdateVehicleInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  plate?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  year?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  type?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  color?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  chassis?: string;

  @Field(() => AdminVehicleStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminVehicleStatus)
  status?: AdminVehicleStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  operationId?: number;
}

@InputType('AdminBulkVehicleOperationInput')
export class AdminBulkVehicleOperationInput {
  @Field(() => [ID])
  @IsArray()
  vehicleIds!: number[];

  @Field(() => AdminVehicleStatus)
  @IsEnum(AdminVehicleStatus)
  newStatus!: AdminVehicleStatus;
}

@InputType('AdminTransferVehicleInput')
export class AdminTransferVehicleInput {
  @Field(() => ID)
  @IsNotEmpty()
  vehicleId!: number;

  @Field(() => ID)
  @IsNotEmpty()
  targetOperationId!: number;
}

@InputType('AdminDeviceFilterInput')
export class AdminDeviceFilterInput {
  @Field(() => AdminDeviceStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminDeviceStatus)
  registrationStatus?: AdminDeviceStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  imei?: string;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@InputType('AdminCreateDeviceInput')
export class AdminCreateDeviceInput {
  @Field(() => String)
  @IsString()
  imei!: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  hwVersion?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  fwVersion?: number;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  hasCan?: boolean;
}

@InputType('AdminUpdateDeviceInput')
export class AdminUpdateDeviceInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  tenantId?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  hwVersion?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  fwVersion?: number;

  @Field(() => AdminDeviceStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AdminDeviceStatus)
  registrationStatus?: AdminDeviceStatus;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  hasCan?: boolean;
}

@InputType('AdminAssignDeviceToVehicleInput')
export class AdminAssignDeviceToVehicleInput {
  @Field(() => ID)
  @IsNotEmpty()
  deviceId!: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  vehicleId?: number;
}

@InputType('AdminActivateDeviceInput')
export class AdminActivateDeviceInput {
  @Field(() => ID)
  @IsNotEmpty()
  deviceId!: number;

  @Field(() => ID)
  @IsNotEmpty()
  vehicleId!: number;
}
