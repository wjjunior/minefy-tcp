import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../entities/user.entity';
import { Tenant } from '../entities/tenant.entity';
import { Operation } from '../entities/operation.entity';
import { UsersService } from './users.service';
import { UsersResolver } from './users.resolver';
import { UsersController } from './users.controller';
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Tenant, Operation]),
    DataloaderModule,
  ],
  providers: [UsersService, UsersResolver],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
