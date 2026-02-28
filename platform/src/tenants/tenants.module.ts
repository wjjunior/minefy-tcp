import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantsResolver } from './tenants.resolver';
import { TenantsService } from './tenants.service';
import { Tenant } from '../entities/tenant.entity';
import { User } from '../entities/user.entity';
import { Operation } from '../entities/operation.entity';
import { Contract } from '../entities/contract.entity';
import { Device } from '../entities/device.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      User,
      Operation,
      Contract,
      Device,
    ]),
  ],
  providers: [TenantsResolver, TenantsService],
  exports: [TenantsService],
})
export class TenantsModule {}