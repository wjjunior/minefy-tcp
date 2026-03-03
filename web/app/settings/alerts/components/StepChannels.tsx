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
import { Checkbox } from '@/components/ui/checkbox';
import { CHANNELS_CONFIG } from '../types/alert-rules';
import { Bell, Mail, Webhook } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICON_MAP = {
  'in-app': Bell,
  email: Mail,
  webhook: Webhook,
};

interface StepChannelsProps {
  form: UseFormReturn<{ channels: string[] }>;
}

export function StepChannels({ form }: StepChannelsProps) {
  const selectedChannels = form.watch('channels') || [];

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Canais de notificação</h3>
        <p className="text-sm text-muted-foreground">
          Escolha como deseja ser notificado quando o alerta for disparado
        </p>
      </div>

      <FormField
        control={form.control}
        name="channels"
        render={() => (
          <FormItem>
            <div className="space-y-4">
              {CHANNELS_CONFIG.map((channel) => {
                const Icon = ICON_MAP[channel.id];
                const isSelected = selectedChannels.includes(channel.id);

                return (
                  <FormField
                    key={channel.id}
                    control={form.control}
                    name="channels"
                    render={({ field }) => (
                      <FormItem
                        className={cn(
                          'flex items-start space-x-4 border rounded-lg p-4 cursor-pointer transition-all',
                          isSelected
                            ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                            : 'hover:border-primary/50'
                        )}
                        onClick={() => {
                          const current = field.value || [];
                          if (isSelected) {
                            field.onChange(current.filter((c: string) => c !== channel.id));
                          } else {
                            field.onChange([...current, channel.id]);
                          }
                        }}
                      >
                        <FormControl>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              const current = field.value || [];
                              if (checked) {
                                field.onChange([...current, channel.id]);
                              } else {
                                field.onChange(
                                  current.filter((c: string) => c !== channel.id)
                                );
                              }
                            }}
                          />
                        </FormControl>
                        <div className="flex items-start gap-3 flex-1">
                          <div
                            className={cn(
                              'p-2 rounded-lg transition-colors',
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted'
                            )}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1">
                            <FormLabel className="font-medium cursor-pointer">
                              {channel.label}
                            </FormLabel>
                            <FormDescription className="text-sm mt-1">
                              {channel.description}
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
