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
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertRuleType, ALERT_TYPE_CONFIG } from '../types/alert-rules';
import { useGeofences } from '../hooks/useGeofences';
import { useVehicles } from '../hooks/useVehicles';

interface StepParametersProps {
  form: UseFormReturn<{
    type: AlertRuleType;
    params: Record<string, unknown>;
    operationId: string;
  }>;
}

export function StepParameters({ form }: StepParametersProps) {
  const type = form.watch('type');
  const operationId = form.watch('operationId');
  const { geofences } = useGeofences({ operationId });

  const typeConfig = type ? ALERT_TYPE_CONFIG[type] : null;

  const renderParamFields = () => {
    switch (type) {
      case AlertRuleType.SPEED:
        return (
          <FormField
            control={form.control}
            name="params.maxSpeed"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Velocidade Máxima (km/h)</FormLabel>
                <FormControl>
                  <div className="space-y-4">
                    <Slider
                      value={[field.value as number]}
                      onValueChange={(value) => field.onChange(value[0])}
                      min={0}
                      max={200}
                      step={5}
                    />
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        min={0}
                        max={200}
                        className="w-24"
                      />
                      <span className="text-sm text-muted-foreground">km/h</span>
                    </div>
                  </div>
                </FormControl>
                <FormDescription>
                  Alerta será disparado quando a velocidade exceder este valor
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case AlertRuleType.OFFLINE:
        return (
          <FormField
            control={form.control}
            name="params.timeoutMinutes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Timeout (minutos)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    value={field.value}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                    min={1}
                    max={1440}
                  />
                </FormControl>
                <FormDescription>
                  Tempo sem comunicação antes de considerar o veículo offline
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case AlertRuleType.BATTERY:
        return (
          <FormField
            control={form.control}
            name="params.minVoltage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tensão Mínima (V)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    value={field.value}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                    min={0}
                    max={30}
                    step={0.1}
                  />
                </FormControl>
                <FormDescription>
                  Alerta quando a tensão da bateria estiver abaixo deste valor
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case AlertRuleType.FUEL_DROP:
        return (
          <div className="space-y-6">
            <FormField
              control={form.control}
              name="params.maxDropPercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Queda Máxima (%)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      min={1}
                      max={100}
                    />
                  </FormControl>
                  <FormDescription>
                    Porcentagem de queda no combustível para disparar o alerta
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="params.timeWindowMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Janela de Tempo (minutos)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      min={1}
                      max={60}
                    />
                  </FormControl>
                  <FormDescription>
                    Período em que a queda deve ocorrer para considerar suspeita
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        );

      case AlertRuleType.COOLANT:
        return (
          <FormField
            control={form.control}
            name="params.maxTemp"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Temperatura Máxima (°C)</FormLabel>
                <FormControl>
                  <div className="space-y-4">
                    <Slider
                      value={[field.value as number]}
                      onValueChange={(value) => field.onChange(value[0])}
                      min={0}
                      max={150}
                      step={5}
                    />
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        min={0}
                        max={150}
                        className="w-24"
                      />
                      <span className="text-sm text-muted-foreground">°C</span>
                    </div>
                  </div>
                </FormControl>
                <FormDescription>
                  Alerta quando a temperatura do motor exceder este valor
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case AlertRuleType.RPM:
        return (
          <FormField
            control={form.control}
            name="params.maxRpm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>RPM Máximo</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    value={field.value}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                    min={0}
                    max={10000}
                    step={100}
                  />
                </FormControl>
                <FormDescription>
                  Alerta quando as rotações do motor excederem este valor
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case AlertRuleType.GEOFENCE:
        return (
          <FormField
            control={form.control}
            name="params.geofenceId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Geocerca</FormLabel>
                <Select value={field.value as string} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione uma geocerca" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {geofences.map((geofence) => (
                      <SelectItem key={geofence.id} value={geofence.id}>
                        {geofence.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  Selecione a área para monitorar entradas e saídas
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Configurar parâmetros</h3>
        <p className="text-sm text-muted-foreground">
          {typeConfig ? `Configure os limites para: ${typeConfig.label}` : 'Selecione um tipo primeiro'}
        </p>
      </div>

      {type ? renderParamFields() : (
        <div className="text-center py-8 text-muted-foreground">
          Selecione um tipo de alerta no passo anterior
        </div>
      )}
    </div>
  );
}
