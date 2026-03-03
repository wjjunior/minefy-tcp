import { z } from 'zod';
import { AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../types/alert-rules';

// Step 1: Type Selection
export const stepTypeSchema = z.object({
  type: z.nativeEnum(AlertRuleType, {
    message: 'Selecione um tipo de alerta',
  }),
});

// Step 2: Parameters (dynamic based on type)
export const speedParamsSchema = z.object({
  maxSpeed: z.number().min(0).max(200).default(80),
});

export const offlineParamsSchema = z.object({
  timeoutMinutes: z.number().min(1).max(1440).default(30),
});

export const batteryParamsSchema = z.object({
  minVoltage: z.number().min(0).max(30).default(11.5),
});

export const fuelDropParamsSchema = z.object({
  maxDropPercent: z.number().min(1).max(100).default(10),
  timeWindowMinutes: z.number().min(1).max(60).default(5),
});

export const coolantParamsSchema = z.object({
  maxTemp: z.number().min(0).max(150).default(100),
});

export const rpmParamsSchema = z.object({
  maxRpm: z.number().min(0).max(10000).default(4000),
});

export const geofenceParamsSchema = z.object({
  geofenceId: z.string().min(1, 'Selecione uma geocerca'),
});

export const stepParamsSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal(AlertRuleType.SPEED), params: speedParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.OFFLINE), params: offlineParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.BATTERY), params: batteryParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.FUEL_DROP), params: fuelDropParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.COOLANT), params: coolantParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.RPM), params: rpmParamsSchema }),
  z.object({ type: z.literal(AlertRuleType.GEOFENCE), params: geofenceParamsSchema }),
]);

// Step 3: Vehicle Scope
export const stepVehicleScopeSchema = z.object({
  vehicleScope: z.nativeEnum(AlertVehicleScope),
  vehicleIds: z.array(z.string()).optional().nullable(),
});

// Step 4: Channels
export const stepChannelsSchema = z.object({
  channels: z.array(z.string()).min(1, 'Selecione pelo menos um canal de notificação'),
});

// Step 5: Active Hours
export const stepActiveHoursSchema = z.object({
  activeHours: z.object({
    enabled: z.boolean().default(false),
    startTime: z.string().optional().nullable(),
    endTime: z.string().optional().nullable(),
    timezone: z.string().optional().nullable(),
  }),
});

// Step 6: Cooldown
export const stepCooldownSchema = z.object({
  cooldownMin: z.number().min(1).max(1440).default(15),
});

// Complete Wizard Schema
export const alertRuleWizardSchema = z.object({
  type: z.nativeEnum(AlertRuleType),
  params: z.record(z.string(), z.unknown()),
  vehicleScope: z.nativeEnum(AlertVehicleScope),
  vehicleIds: z.array(z.string()).nullable().optional(),
  channels: z.array(z.string()),
  activeHours: z
    .object({
      enabled: z.boolean(),
      startTime: z.string().optional().nullable(),
      endTime: z.string().optional().nullable(),
      timezone: z.string().optional().nullable(),
    })
    .nullable()
    .optional(),
  cooldownMin: z.number(),
  status: z.nativeEnum(AlertRuleStatus).default(AlertRuleStatus.ACTIVE),
});

export type AlertRuleWizardData = z.infer<typeof alertRuleWizardSchema>;
export type StepTypeData = z.infer<typeof stepTypeSchema>;
export type StepParamsData = z.infer<typeof stepParamsSchema>;
export type StepVehicleScopeData = z.infer<typeof stepVehicleScopeSchema>;
export type StepChannelsData = z.infer<typeof stepChannelsSchema>;
export type StepActiveHoursData = z.infer<typeof stepActiveHoursSchema>;
export type StepCooldownData = z.infer<typeof stepCooldownSchema>;
