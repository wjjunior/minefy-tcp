'use client';

import { UseFormReturn } from 'react-hook-form';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormDescription,
  FormMessage,
} from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Clock } from 'lucide-react';

interface StepActiveHoursProps {
  form: UseFormReturn<{
    activeHours: {
      enabled: boolean;
      startTime?: string | null;
      endTime?: string | null;
    } | null;
  }>;
}

export function StepActiveHours({ form }: StepActiveHoursProps) {
  const enabled = form.watch('activeHours')?.enabled ?? false;

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Horário de funcionamento</h3>
        <p className="text-sm text-muted-foreground">
          Defina quando a regra de alerta deve estar ativa
        </p>
      </div>

      <FormField
        control={form.control}
        name="activeHours.enabled"
        render={({ field }) => (
          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <FormLabel className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-muted-foreground" />
                Limitar horário de atuação
              </FormLabel>
              <FormDescription>
                Ative para definir um horário específico de funcionamento
              </FormDescription>
            </div>
            <FormControl>
              <Switch
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  if (!checked) {
                    form.setValue('activeHours.startTime', null);
                    form.setValue('activeHours.endTime', null);
                  }
                }}
              />
            </FormControl>
          </FormItem>
        )}
      />

      {enabled && (
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="activeHours.startTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Horário de início</FormLabel>
                <FormControl>
                  <Input
                    type="time"
                    value={field.value || ''}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription>Quando a regra começa a funcionar</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="activeHours.endTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Horário de término</FormLabel>
                <FormControl>
                  <Input
                    type="time"
                    value={field.value || ''}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription>Quando a regra para de funcionar</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      )}

      {!enabled && (
        <div className="text-center py-8 bg-muted rounded-lg">
          <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground">Regra ativa 24 horas por dia, 7 dias por semana</p>
        </div>
      )}
    </div>
  );
}
