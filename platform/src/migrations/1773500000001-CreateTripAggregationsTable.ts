import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTripAggregationsTable1773500000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE trip_aggregations (
        id SERIAL PRIMARY KEY,
        operation_id INTEGER NOT NULL,
        origin_geofence_id INTEGER NOT NULL,
        destination_geofence_id INTEGER NOT NULL,
        trip_count INTEGER NOT NULL DEFAULT 0,
        avg_travel_time_secs INTEGER,
        period_start TIMESTAMPTZ NOT NULL,
        period_end TIMESTAMPTZ NOT NULL,
        computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(operation_id, origin_geofence_id, destination_geofence_id, period_start, period_end)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX ix_trip_aggregations_operation_period
      ON trip_aggregations(operation_id, period_start, period_end)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS trip_aggregations`);
  }
}
