import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminResolver } from './admin.resolver';
import { AdminService } from './admin.service';
import { AuthModule } from '../auth/auth.module';
import { User } from '../entities/user.entity';
import { Tenant } from '../entities/tenant.entity';
import { Operation } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Device } from '../entities/device.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Tenant, Operation, Vehicle, Device]),
    AuthModule,
  ],
  providers: [AdminResolver, AdminService],
  exports: [AdminService],
})
export class AdminModule {}
