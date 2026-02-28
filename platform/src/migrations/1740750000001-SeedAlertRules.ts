import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedAlertRules1740750000001 implements MigrationInterface {
  name = 'SeedAlertRules1740750000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Get the first operation to associate with alert rules
    const operations = await queryRunner.query('SELECT id FROM operations LIMIT 1');
    if (operations.length === 0) {
      console.log('No operations found, skipping seed data');
      return;
    }
    
    const operationId = operations[0].id;

    // Seed alert rule: Speed limit
    await queryRunner.query(`
      INSERT INTO alert_rules (
        operation_id, type, params, vehicle_scope, vehicle_ids, channels, 
        active_hours, cooldown_min, status, created_at, updated_at
      ) VALUES (
        $1, 'speed', '{"max_speed": 80, "unit": "km/h"}'::jsonb, 'all', NULL,
        ARRAY['in_app', 'email'], '{"start": "06:00", "end": "22:00"}'::jsonb,
        30, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `, [operationId]);

    // Seed alert rule: Vehicle offline
    await queryRunner.query(`
      INSERT INTO alert_rules (
        operation_id, type, params, vehicle_scope, vehicle_ids, channels, 
        active_hours, cooldown_min, status, created_at, updated_at
      ) VALUES (
        $1, 'offline', '{"timeout_minutes": 15}'::jsonb, 'all', NULL,
        ARRAY['in_app', 'webhook'], NULL,
        60, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `, [operationId]);

    // Seed alert rule: Geofence entry
    await queryRunner.query(`
      INSERT INTO alert_rules (
        operation_id, type, params, vehicle_scope, vehicle_ids, channels, 
        active_hours, cooldown_min, status, created_at, updated_at
      ) VALUES (
        $1, 'geofence', '{"geofence_id": 1, "trigger": "entry"}'::jsonb, 'specific', ARRAY[1, 2, 3],
        ARRAY['in_app', 'email', 'webhook'], '{"start": "00:00", "end": "23:59"}'::jsonb,
        15, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `, [operationId]);

    // Seed alert rule: Battery low (paused)
    await queryRunner.query(`
      INSERT INTO alert_rules (
        operation_id, type, params, vehicle_scope, vehicle_ids, channels, 
        active_hours, cooldown_min, status, created_at, updated_at
      ) VALUES (
        $1, 'battery', '{"threshold": 20, "unit": "percent"}'::jsonb, 'all', NULL,
        ARRAY['in_app'], NULL,
        120, 'paused', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `, [operationId]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Delete seeded alert rules
    await queryRunner.query(`
      DELETE FROM alert_rules 
      WHERE type IN ('speed', 'offline', 'geofence', 'battery')
      AND params::text IN (
        '{"max_speed": 80, "unit": "km/h"}',
        '{"timeout_minutes": 15}',
        '{"geofence_id": 1, "trigger": "entry"}',
        '{"threshold": 20, "unit": "percent"}'
      )
    `);
  }
}
