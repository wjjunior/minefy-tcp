'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  AlertRule,
  AlertRuleType,
  ALERT_TYPE_CONFIG,
  AlertRuleStatus,
  AlertVehicleScope,
} from '../types/alert-rules';
import { Edit, Trash2, Gauge, WifiOff, BatteryWarning, Fuel, Thermometer, MapPin, Car, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Gauge: Gauge,
  WifiOff: WifiOff,
  BatteryWarning: BatteryWarning,
  Fuel: Fuel,
  Thermometer: Thermometer,
  MapPin: MapPin,
};

interface AlertRulesListProps {
  rules: AlertRule[];
  loading?: boolean;
  onEdit: (rule: AlertRule) => void;
  onDelete: (rule: AlertRule) => void;
  onToggle: (rule: AlertRule, active: boolean) => void;
  togglingIds?: string[];
}

export function AlertRulesList({
  rules,
  loading,
  onEdit,
  onDelete,
  onToggle,
  togglingIds = [],
}: AlertRulesListProps) {
  const [isMobile, setIsMobile] = useState(false);

  // Simple mobile detection
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', () => {
      setIsMobile(window.innerWidth < 768);
    });
  }

  const getTypeIcon = (type: AlertRuleType) => {
    const config = ALERT_TYPE_CONFIG[type];
    const Icon = ICON_MAP[config.icon] || Gauge;
    return <Icon className="h-4 w-4" />;
  };

  const getTypeLabel = (type: AlertRuleType) => {
    return ALERT_TYPE_CONFIG[type]?.label || type;
  };

  const getScopeLabel = (rule: AlertRule) => {
    if (rule.vehicleScope === AlertVehicleScope.ALL) {
      return (
        <div className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          <span>Todos</span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1">
        <Car className="h-3 w-3" />
        <span>{rule.vehicleIds?.length || 0} veículos</span>
      </div>
    );
  };

  const getChannelsLabel = (channels: string[]) => {
    if (channels.length === 0) return '-';
    if (channels.length === 1) return channels[0];
    return `${channels.length} canais`;
  };

  if (loading) {
    return (
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tipo</TableHead>
              <TableHead>Escopo</TableHead>
              <TableHead>Canais</TableHead>
              <TableHead>Cooldown</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(3)].map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={6}>
                  <div className="h-8 bg-muted animate-pulse rounded" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (rules.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg bg-muted/50">
        <div className="mx-auto h-12 w-12 text-muted-foreground mb-4">
          <Gauge className="h-12 w-12" />
        </div>
        <h3 className="text-lg font-medium text-gray-900">Nenhuma regra configurada</h3>
        <p className="text-sm text-muted-foreground mt-2">
          Clique em &quot;Nova Regra&quot; para criar sua primeira regra de alerta.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tipo</TableHead>
            <TableHead>Escopo</TableHead>
            <TableHead className="hidden sm:table-cell">Canais</TableHead>
            <TableHead className="hidden md:table-cell">Cooldown</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules.map((rule) => (
            <TableRow key={rule.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'p-1.5 rounded',
                      rule.status === AlertRuleStatus.ACTIVE
                        ? 'bg-primary/10 text-primary'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {getTypeIcon(rule.type)}
                  </div>
                  <div>
                    <div className="font-medium">{getTypeLabel(rule.type)}</div>
                    <div className="text-xs text-muted-foreground sm:hidden">
                      {getChannelsLabel(rule.channels)}
                    </div>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm text-muted-foreground">{getScopeLabel(rule)}</div>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <div className="flex flex-wrap gap-1">
                  {rule.channels.map((channel) => (
                    <Badge key={channel} variant="secondary" className="text-xs">
                      {channel}
                    </Badge>
                  ))}
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <span className="text-sm text-muted-foreground">{rule.cooldownMin} min</span>
              </TableCell>
              <TableCell>
                <Switch
                  checked={rule.status === AlertRuleStatus.ACTIVE}
                  onCheckedChange={(checked) => onToggle(rule, checked)}
                  disabled={togglingIds.includes(rule.id)}
                />
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(rule)}
                    disabled={togglingIds.includes(rule.id)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDelete(rule)}
                    disabled={togglingIds.includes(rule.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
