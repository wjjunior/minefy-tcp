import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveSeedAlertRules1773072018947 implements MigrationInterface {
  name = 'RemoveSeedAlertRules1773072018947';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Remove the 4 seed alert rules inserted by SeedAlertRules1740750000001.
    // We match on (type + params) to target exactly the seeded rows.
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

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // No rollback — we do not want to re-insert mock/demo data.
  }
}
