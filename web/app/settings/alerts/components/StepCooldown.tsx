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
import { Input } from '@/components/ui/input';
import { Timer } from 'lucide-react';

interface StepCooldownProps {
  form: UseFormReturn<{ cooldownMin: number }>;
}

export function StepCooldown({ form }: StepCooldownProps) {
  const cooldownMin = form.watch('cooldownMin');

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Cooldown</h3>
        <p className="text-sm text-muted-foreground">
          Tempo mínimo entre alertas consecutivos do mesmo tipo
        </p>
      </div>

      <FormField
        control={form.control}
        name="cooldownMin"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-muted-foreground" />
              Tempo de cooldown (minutos)
            </FormLabel>
            <FormControl>
              <div className="flex items-center gap-4">
                <Input
                  type="number"
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  min={1}
                  max={1440}
                  className="w-32"
                />
                <span className="text-sm text-muted-foreground">minutos</span>
              </div>
            </FormControl>
            <FormDescription>
              Evita spam de alertas. Após um alerta ser disparado, a regra só poderá
              disparar novamente após este período.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="bg-muted rounded-lg p-4">
        <h4 className="font-medium mb-2 flex items-center gap-2">
          <Timer className="h-4 w-4" />
          Exemplo prático
        </h4>
        <p className="text-sm text-muted-foreground">
          Com <strong>{cooldownMin} minutos</strong> de cooldown:
          se um alerta for disparado às 10:00, o próximo só poderá ser disparado
          a partir das {new Date(Date.now() + cooldownMin * 60000).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          })} (no mesmo dia).
        </p>
      </div>
    </div>
  );
}
