import {
  IsOptional,
  IsEnum,
  IsObject,
  IsArray,
  ArrayMinSize,
  IsString,
  IsInt,
  Min,
} from 'class-validator';
import {
  AlertRuleType,
  AlertVehicleScope,
  AlertRuleStatus,
} from '../../entities/alert-rule.entity';

/**
 * DTO for updating an alert rule with validation (all fields optional)
 */
export class UpdateAlertRuleDto {
  @IsOptional()
  @IsEnum(AlertRuleType)
  type?: AlertRuleType;

  @IsOptional()
  @IsObject()
  params?: Record<string, unknown>;

  @IsOptional()
  @IsEnum(AlertVehicleScope)
  vehicleScope?: AlertVehicleScope;

  @IsOptional()
  @IsInt({ each: true })
  vehicleIds?: number[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one notification channel is required' })
  @IsString({ each: true })
  channels?: string[];

  @IsOptional()
  @IsObject()
  activeHours?: Record<string, unknown>;

  @IsOptional()
  @IsInt()
  @Min(0, { message: 'Cooldown must be >= 0 minutes' })
  cooldownMin?: number;

  @IsOptional()
  @IsEnum(AlertRuleStatus)
  status?: AlertRuleStatus;
}
