import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHasCanAndCycleColumns1773400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add has_can flag to devices
    await queryRunner.query(`
      ALTER TABLE devices
      ADD COLUMN IF NOT EXISTS has_can BOOLEAN NOT NULL DEFAULT false
    `);

    // Add mining cycle columns to telemetry
    await queryRunner.query(`
      ALTER TABLE telemetry
      ADD COLUMN IF NOT EXISTS geofence_id INTEGER,
      ADD COLUMN IF NOT EXISTS cycle_start_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS queue_time_secs INTEGER,
      ADD COLUMN IF NOT EXISTS loading_time_secs INTEGER,
      ADD COLUMN IF NOT EXISTS cycle_end_at TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE telemetry
      DROP COLUMN IF EXISTS geofence_id,
      DROP COLUMN IF EXISTS cycle_start_at,
      DROP COLUMN IF EXISTS queue_time_secs,
      DROP COLUMN IF EXISTS loading_time_secs,
      DROP COLUMN IF EXISTS cycle_end_at
    `);

    await queryRunner.query(`
      ALTER TABLE devices
      DROP COLUMN IF EXISTS has_can
    `);
  }
}
