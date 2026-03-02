'use client';

import { useState, useEffect } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StepTypeSelection } from './StepTypeSelection';
import { StepParameters } from './StepParameters';
import { StepVehicleScope } from './StepVehicleScope';
import { StepChannels } from './StepChannels';
import { StepActiveHours } from './StepActiveHours';
import { StepCooldown } from './StepCooldown';
import { RulePreview } from './RulePreview';
import {
  AlertRuleType,
  AlertVehicleScope,
  AlertRuleStatus,
  ALERT_TYPE_CONFIG,
  AlertRule,
} from '../types/alert-rules';
import {
  stepTypeSchema,
  stepVehicleScopeSchema,
  stepChannelsSchema,
  stepCooldownSchema,
} from '../lib/validation';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { cn } from '@/lib/utils';

const WIZARD_STEPS = [
  { id: 'type', label: 'Tipo', component: StepTypeSelection },
  { id: 'params', label: 'Parâmetros', component: StepParameters },
  { id: 'scope', label: 'Escopo', component: StepVehicleScope },
  { id: 'channels', label: 'Canais', component: StepChannels },
  { id: 'hours', label: 'Horário', component: StepActiveHours },
  { id: 'cooldown', label: 'Cooldown', component: StepCooldown },
  { id: 'preview', label: 'Prévia', component: RulePreview },
];

const wizardSchema = z.object({
  type: z.nativeEnum(AlertRuleType),
  params: z.record(z.unknown()),
  vehicleScope: z.nativeEnum(AlertVehicleScope),
  vehicleIds: z.array(z.string()).nullable().optional(),
  channels: z.array(z.string()),
  activeHours: z
    .object({
      enabled: z.boolean(),
      startTime: z.string().optional().nullable(),
      endTime: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
  cooldownMin: z.number().min(1).default(15),
  status: z.nativeEnum(AlertRuleStatus).default(AlertRuleStatus.ACTIVE),
  operationId: z.string(),
});

type WizardData = z.infer<typeof wizardSchema>;

interface AlertRuleWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<WizardData, 'operationId'>) => Promise<void>;
  initialData?: AlertRule | null;
  operationId: string;
  isLoading?: boolean;
}

export function AlertRuleWizard({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  operationId,
  isLoading = false,
}: AlertRuleWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const isEditing = !!initialData;

  const methods = useForm<WizardData>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      type: AlertRuleType.SPEED,
      params: ALERT_TYPE_CONFIG[AlertRuleType.SPEED].defaultParams,
      vehicleScope: AlertVehicleScope.ALL,
      vehicleIds: null,
      channels: ['in-app'],
      activeHours: { enabled: false },
      cooldownMin: 15,
      status: AlertRuleStatus.ACTIVE,
      operationId,
    },
    mode: 'onChange',
  });

  // Reset form when opening/closing
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        methods.reset({
          type: initialData.type,
          params: initialData.params,
          vehicleScope: initialData.vehicleScope,
          vehicleIds: initialData.vehicleIds,
          channels: initialData.channels,
          activeHours: (initialData.activeHours as WizardData['activeHours']) || { enabled: false },
          cooldownMin: initialData.cooldownMin,
          status: initialData.status,
          operationId,
        });
      } else {
        methods.reset({
          type: AlertRuleType.SPEED,
          params: ALERT_TYPE_CONFIG[AlertRuleType.SPEED].defaultParams,
          vehicleScope: AlertVehicleScope.ALL,
          vehicleIds: null,
          channels: ['in-app'],
          activeHours: { enabled: false },
          cooldownMin: 15,
          status: AlertRuleStatus.ACTIVE,
          operationId,
        });
      }
      setCurrentStep(0);
    }
  }, [isOpen, initialData, methods, operationId]);

  // Update params when type changes
  const currentType = methods.watch('type');
  useEffect(() => {
    const defaultParams = ALERT_TYPE_CONFIG[currentType]?.defaultParams;
    if (defaultParams) {
      methods.setValue('params', defaultParams);
    }
  }, [currentType, methods]);

  const CurrentStepComponent = WIZARD_STEPS[currentStep].component;
  const isLastStep = currentStep === WIZARD_STEPS.length - 1;
  const isFirstStep = currentStep === 0;

  const canProceed = () => {
    const values = methods.getValues();

    switch (currentStep) {
      case 0: // Type
        return !!values.type;
      case 1: // Params
        return Object.keys(values.params).length > 0;
      case 2: // Scope
        if (values.vehicleScope === AlertVehicleScope.SPECIFIC) {
          return (values.vehicleIds?.length || 0) > 0;
        }
        return true;
      case 3: // Channels
        return values.channels.length > 0;
      case 4: // Hours
        if (values.activeHours?.enabled) {
          return !!(values.activeHours.startTime && values.activeHours.endTime);
        }
        return true;
      case 5: // Cooldown
        return values.cooldownMin > 0;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (isLastStep) {
      handleSubmit();
    } else {
      setCurrentStep((prev) => Math.min(prev + 1, WIZARD_STEPS.length - 1));
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const handleSubmit = async () => {
    const values = methods.getValues();
    const submitData = {
      type: values.type,
      params: values.params,
      vehicleScope: values.vehicleScope,
      vehicleIds: values.vehicleIds,
      channels: values.channels,
      activeHours: values.activeHours,
      cooldownMin: values.cooldownMin,
      status: values.status,
    };
    await onSubmit(submitData);
  };

  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Editar Regra de Alerta' : 'Nova Regra de Alerta'}
          </DialogTitle>
          <DialogDescription>
            Configure as regras para monitoramento em tempo real
          </DialogDescription>
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center justify-between py-4 border-b">
          {WIZARD_STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => setCurrentStep(index)}
                className={cn(
                  'flex flex-col items-center gap-1 px-2 py-1 rounded transition-colors',
                  index === currentStep && 'text-primary',
                  index < currentStep && 'text-green-600',
                  index > currentStep && 'text-muted-foreground'
                )}
                disabled={isLoading}
              >
                <div
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-colors',
                    index === currentStep && 'bg-primary text-primary-foreground',
                    index < currentStep && 'bg-green-100 text-green-700',
                    index > currentStep && 'bg-muted text-muted-foreground'
                  )}
                >
                  {index < currentStep ? '✓' : index + 1}
                </div>
                <span className="text-xs hidden sm:inline">{step.label}</span>
              </button>
              {index < WIZARD_STEPS.length - 1 && (
                <div
                  className={cn(
                    'w-4 sm:w-8 h-0.5 mx-1',
                    index < currentStep ? 'bg-green-600' : 'bg-muted'
                  )}
                />
              )}
            </div>
          ))}
        </div>

        {/* Form Content */}
        <FormProvider {...methods}>
          <div className="py-6 min-h-[300px]">
            {currentStep === 6 ? (
              <RulePreview data={methods.getValues()} />
            ) : (
              <CurrentStepComponent form={methods as never} />
            )}
          </div>
        </FormProvider>

        {/* Footer */}
        <DialogFooter className="flex justify-between sm:justify-between gap-2">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={isFirstStep || isLoading}
            className="gap-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>

          <Button
            onClick={handleNext}
            disabled={!canProceed() || isLoading}
            className="gap-1"
          >
            {isLoading ? (
              <>
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Salvando...
              </>
            ) : isLastStep ? (
              <>
                <Save className="h-4 w-4" />
                {isEditing ? 'Salvar alterações' : 'Criar regra'}
              </>
            ) : (
              <>
                Próximo
                <ChevronRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
