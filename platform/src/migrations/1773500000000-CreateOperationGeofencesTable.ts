import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOperationGeofencesTable1773500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE operationgeofencestatus AS ENUM ('pending', 'active', 'inactive')
    `);

    await queryRunner.query(`
      CREATE TABLE operation_geofences (
        id SERIAL PRIMARY KEY,
        operation_id INTEGER NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
        device_geofence_id INTEGER NOT NULL,
        name VARCHAR(200),
        type VARCHAR(100),
        status operationgeofencestatus NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(operation_id, device_geofence_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX ix_operation_geofences_operation ON operation_geofences(operation_id)
    `);

    await queryRunner.query(`
      CREATE INDEX ix_operation_geofences_status ON operation_geofences(status)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS operation_geofences`);
    await queryRunner.query(`DROP TYPE IF EXISTS operationgeofencestatus`);
  }
}
