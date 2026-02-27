import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardResolver } from './dashboard.resolver';
import { OperationsModule } from '../operations/operations.module';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';

@Module({
  imports: [OperationsModule],
  providers: [DashboardService, DashboardResolver, ReadPermissionGuard],
})
export class DashboardModule {}
