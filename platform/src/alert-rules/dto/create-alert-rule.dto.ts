import {
  IsInt,
  IsOptional,
  IsEnum,
  IsObject,
  IsArray,
  ArrayMinSize,
  IsString,
  Min,
} from 'class-validator';
import {
  AlertRuleType,
  AlertVehicleScope,
  AlertRuleStatus,
} from '../../entities/alert-rule.entity';

/**
 * DTO for creating an alert rule with validation
 */
export class CreateAlertRuleDto {
  @IsInt()
  operationId!: number;

  @IsEnum(AlertRuleType)
  type!: AlertRuleType;

  @IsObject()
  params!: Record<string, unknown>;

  @IsEnum(AlertVehicleScope)
  vehicleScope!: AlertVehicleScope;

  @IsOptional()
  @IsInt({ each: true })
  vehicleIds?: number[];

  @IsArray()
  @ArrayMinSize(1, { message: 'At least one notification channel is required' })
  @IsString({ each: true })
  channels!: string[];

  @IsOptional()
  @IsObject()
  activeHours?: Record<string, unknown>;

  @IsInt()
  @Min(0, { message: 'Cooldown must be >= 0 minutes' })
  cooldownMin!: number;

  @IsEnum(AlertRuleStatus)
  status!: AlertRuleStatus;
}
