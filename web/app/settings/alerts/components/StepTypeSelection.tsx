'use client';

import { UseFormReturn } from 'react-hook-form';
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertRuleType, ALERT_TYPE_CONFIG } from '../types/alert-rules';
import { Gauge, WifiOff, BatteryWarning, Fuel, Thermometer, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICON_MAP = {
  Gauge: Gauge,
  WifiOff: WifiOff,
  BatteryWarning: BatteryWarning,
  Fuel: Fuel,
  Thermometer: Thermometer,
  MapPin: MapPin,
};

interface StepTypeSelectionProps {
  form: UseFormReturn<{ type: AlertRuleType }>;
}

export function StepTypeSelection({ form }: StepTypeSelectionProps) {
  const selectedType = form.watch('type');

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Escolha o tipo de alerta</h3>
        <p className="text-sm text-muted-foreground">
          Selecione o tipo de evento que deseja monitorar
        </p>
      </div>

      <FormField
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(ALERT_TYPE_CONFIG).map(([type, config]) => {
                  const Icon = ICON_MAP[config.icon as keyof typeof ICON_MAP] || Gauge;
                  const isSelected = field.value === type;

                  return (
                    <Card
                      key={type}
                      className={cn(
                        'cursor-pointer transition-all hover:border-primary/50',
                        isSelected && 'border-primary ring-2 ring-primary/20'
                      )}
                      onClick={() => field.onChange(type)}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start gap-4">
                          <div
                            className={cn(
                              'p-3 rounded-lg transition-colors',
                              isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted'
                            )}
                          >
                            <Icon className="h-6 w-6" />
                          </div>
                          <div className="flex-1">
                            <CardTitle className="text-base">{config.label}</CardTitle>
                            <CardDescription className="text-sm mt-1">
                              {config.description}
                            </CardDescription>
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                              <svg
                                className="h-3 w-3 text-primary-foreground"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={3}
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
