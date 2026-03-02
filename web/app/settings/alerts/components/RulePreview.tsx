'use client';

import { AlertRuleType, ALERT_TYPE_CONFIG, AlertVehicleScope, CHANNELS_CONFIG } from '../types/alert-rules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Gauge,
  WifiOff,
  BatteryWarning,
  Fuel,
  Thermometer,
  MapPin,
  Car,
  Users,
  Bell,
  Mail,
  Webhook,
  Clock,
} from 'lucide-react';

const ICON_MAP = {
  Gauge: Gauge,
  WifiOff: WifiOff,
  BatteryWarning: BatteryWarning,
  Fuel: Fuel,
  Thermometer: Thermometer,
  MapPin: MapPin,
};

const CHANNEL_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'in-app': Bell,
  email: Mail,
  webhook: Webhook,
};

interface RulePreviewProps {
  data: {
    type: AlertRuleType;
    params: Record<string, unknown>;
    vehicleScope: AlertVehicleScope;
    vehicleIds?: string[] | null;
    channels: string[];
    activeHours?: { enabled: boolean; startTime?: string | null; endTime?: string | null } | null;
    cooldownMin: number;
  };
  vehicles?: { id: string; name: string }[];
}

export function RulePreview({ data, vehicles = [] }: RulePreviewProps) {
  const typeConfig = ALERT_TYPE_CONFIG[data.type];
  const Icon = ICON_MAP[typeConfig.icon as keyof typeof ICON_MAP] || Gauge;

  const getConditionText = () => {
    switch (data.type) {
      case AlertRuleType.SPEED:
        return `velocidade exceder ${data.params.maxSpeed} km/h`;
      case AlertRuleType.OFFLINE:
        return `veículo ficar offline por mais de ${data.params.timeoutMinutes} minutos`;
      case AlertRuleType.BATTERY:
        return `tensão da bateria cair abaixo de ${data.params.minVoltage}V`;
      case AlertRuleType.FUEL_DROP:
        return `houver queda de ${data.params.maxDropPercent}% no combustível em ${data.params.timeWindowMinutes} minutos`;
      case AlertRuleType.COOLANT:
        return `temperatura do motor exceder ${data.params.maxTemp}°C`;
      case AlertRuleType.RPM:
        return `RPM exceder ${data.params.maxRpm}`;
      case AlertRuleType.GEOFENCE:
        return `veículo entrar ou sair da geocerca selecionada`;
      default:
        return 'condição configurada for atingida';
    }
  };

  const getScopeText = () => {
    if (data.vehicleScope === AlertVehicleScope.ALL) {
      return 'todos os veículos';
    }
    if (data.vehicleIds && data.vehicleIds.length > 0) {
      const selectedVehicles = vehicles.filter((v) => data.vehicleIds?.includes(v.id));
      if (selectedVehicles.length <= 3) {
        return selectedVehicles.map((v) => v.name).join(', ');
      }
      return `${selectedVehicles.length} veículos selecionados`;
    }
    return 'veículos específicos (nenhum selecionado)';
  };

  const getChannelsText = () => {
    if (data.channels.length === 0) return 'nenhum canal';
    return data.channels
      .map((c) => CHANNELS_CONFIG.find((config) => config.id === c)?.label || c)
      .join(', ');
  };

  const getActiveHoursText = () => {
    if (!data.activeHours?.enabled) {
      return '24 horas por dia, 7 dias por semana';
    }
    if (data.activeHours.startTime && data.activeHours.endTime) {
      return `${data.activeHours.startTime} às ${data.activeHours.endTime}`;
    }
    return 'horário personalizado';
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Prévia da regra</h3>
        <p className="text-sm text-muted-foreground">
          Revise as configurações antes de salvar
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary text-primary-foreground rounded-lg">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-lg">{typeConfig.label}</CardTitle>
              <p className="text-sm text-muted-foreground">{typeConfig.description}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Natural language summary */}
          <div className="bg-muted rounded-lg p-4 text-center">
            <p className="text-sm leading-relaxed">
              <strong>Quando</strong> {getConditionText()},{' '}
              <strong>alertar</strong> {getScopeText()} <strong>via</strong>{' '}
              {getChannelsText()}.
            </p>
          </div>

          {/* Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="flex items-start gap-2">
              <div className="p-2 bg-muted rounded">
                {data.vehicleScope === AlertVehicleScope.ALL ? (
                  <Users className="h-4 w-4" />
                ) : (
                  <Car className="h-4 w-4" />
                )}
              </div>
              <div>
                <p className="font-medium">Escopo</p>
                <p className="text-muted-foreground">{getScopeText()}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="p-2 bg-muted rounded">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium">Horário ativo</p>
                <p className="text-muted-foreground">{getActiveHoursText()}</p>
              </div>
            </div>

            <div className="flex items-start gap-2 md:col-span-2">
              <div className="p-2 bg-muted rounded">
                <div className="flex -space-x-1">
                  {data.channels.map((channel) => {
                    const ChannelIcon = CHANNEL_ICON_MAP[channel] || Bell;
                    return (
                      <div
                        key={channel}
                        className="h-4 w-4 rounded-full bg-background border flex items-center justify-center"
                      >
                        <ChannelIcon className="h-3 w-3" />
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="font-medium">Canais</p>
                <p className="text-muted-foreground">{getChannelsText()}</p>
              </div>
            </div>

            {data.cooldownMin > 0 && (
              <div className="flex items-start gap-2 md:col-span-2">
                <div className="p-2 bg-muted rounded">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">Cooldown</p>
                  <p className="text-muted-foreground">
                    Mínimo de {data.cooldownMin} minutos entre alertas consecutivos
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
