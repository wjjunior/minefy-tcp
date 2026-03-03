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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertVehicleScope } from '../types/alert-rules';
import { useVehicles } from '../hooks/useVehicles';
import { Car, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StepVehicleScopeProps {
  form: UseFormReturn<{
    vehicleScope: AlertVehicleScope;
    vehicleIds: string[] | null;
    operationId: string;
  }>;
}

export function StepVehicleScope({ form }: StepVehicleScopeProps) {
  const scope = form.watch('vehicleScope');
  const vehicleIds = form.watch('vehicleIds') || [];
  const operationId = form.watch('operationId');
  const { vehicles, loading } = useVehicles({ operationId });

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Escolha o escopo</h3>
        <p className="text-sm text-muted-foreground">
          Defina quais veículos serão monitorados por esta regra
        </p>
      </div>

      <FormField
        control={form.control}
        name="vehicleScope"
        render={({ field }) => (
          <FormItem className="space-y-4">
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  if (value === AlertVehicleScope.ALL) {
                    form.setValue('vehicleIds', null);
                  } else {
                    form.setValue('vehicleIds', []);
                  }
                }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div
                  className={cn(
                    'flex items-center space-x-3 border rounded-lg p-4 cursor-pointer transition-all',
                    field.value === AlertVehicleScope.ALL
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                      : 'hover:border-primary/50'
                  )}
                  onClick={() => {
                    field.onChange(AlertVehicleScope.ALL);
                    form.setValue('vehicleIds', null);
                  }}
                >
                  <RadioGroupItem value={AlertVehicleScope.ALL} id="scope-all" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-muted-foreground" />
                      <label
                        htmlFor="scope-all"
                        className="font-medium cursor-pointer"
                      >
                        Todos os veículos
                      </label>
                    </div>
                    <p className="text-sm text-muted-foreground ml-7 mt-1">
                      Aplicar a todos os veículos da operação
                    </p>
                  </div>
                </div>

                <div
                  className={cn(
                    'flex items-center space-x-3 border rounded-lg p-4 cursor-pointer transition-all',
                    field.value === AlertVehicleScope.SPECIFIC
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                      : 'hover:border-primary/50'
                  )}
                  onClick={() => {
                    field.onChange(AlertVehicleScope.SPECIFIC);
                    form.setValue('vehicleIds', []);
                  }}
                >
                  <RadioGroupItem value={AlertVehicleScope.SPECIFIC} id="scope-specific" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Car className="h-5 w-5 text-muted-foreground" />
                      <label
                        htmlFor="scope-specific"
                        className="font-medium cursor-pointer"
                      >
                        Veículos específicos
                      </label>
                    </div>
                    <p className="text-sm text-muted-foreground ml-7 mt-1">
                      Selecionar apenas veículos específicos
                    </p>
                  </div>
                </div>
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {scope === AlertVehicleScope.SPECIFIC && (
        <FormField
          control={form.control}
          name="vehicleIds"
          render={() => (
            <FormItem>
              <FormLabel>Selecione os veículos</FormLabel>
              <FormDescription>
                Escolha um ou mais veículos para monitorar
              </FormDescription>
              <div className="mt-4 border rounded-lg p-4 max-h-64 overflow-y-auto">
                {loading ? (
                  <div className="text-center py-4 text-muted-foreground">
                    Carregando veículos...
                  </div>
                ) : vehicles.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    Nenhum veículo encontrado para esta operação
                  </div>
                ) : (
                  <div className="space-y-2">
                    {vehicles.map((vehicle) => (
                      <FormField
                        key={vehicle.id}
                        control={form.control}
                        name="vehicleIds"
                        render={({ field }) => (
                          <FormItem
                            key={vehicle.id}
                            className="flex items-center space-x-3 space-y-0"
                          >
                            <FormControl>
                              <Checkbox
                                checked={field.value?.includes(vehicle.id)}
                                onCheckedChange={(checked) => {
                                  const current = field.value || [];
                                  if (checked) {
                                    field.onChange([...current, vehicle.id]);
                                  } else {
                                    field.onChange(
                                      current.filter((id: string) => id !== vehicle.id)
                                    );
                                  }
                                }}
                              />
                            </FormControl>
                            <FormLabel className="font-normal cursor-pointer flex items-center gap-2">
                              <Car className="h-4 w-4 text-muted-foreground" />
                              <span>{vehicle.name}</span>
                              {vehicle.plate && (
                                <span className="text-xs text-muted-foreground">
                                  ({vehicle.plate})
                                </span>
                              )}
                            </FormLabel>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </div>
  );
}
