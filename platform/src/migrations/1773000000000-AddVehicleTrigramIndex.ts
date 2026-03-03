import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * MNY-132: Add trigram index for fuzzy search on vehicles
 * Enables efficient fuzzy search on plate, model, and color fields
 */
export class AddVehicleTrigramIndex1773000000000 implements MigrationInterface {
  name = 'AddVehicleTrigramIndex1773000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enable pg_trgm extension if not already enabled
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);

    // Create GIN indexes for fuzzy search on vehicle fields
    // Plate index
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicles_plate_trgm 
      ON vehicles USING GIN (plate gin_trgm_ops)
    `);

    // Model index
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicles_model_trgm 
      ON vehicles USING GIN (model gin_trgm_ops)
    `);

    // Color index
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicles_color_trgm 
      ON vehicles USING GIN (color gin_trgm_ops)
    `);

    // Composite index for combined search (plate, model, color)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicles_search_trgm 
      ON vehicles USING GIN ((plate || ' ' || COALESCE(model, '') || ' ' || COALESCE(color, '')) gin_trgm_ops)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX IF EXISTS idx_vehicles_plate_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_vehicles_model_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_vehicles_color_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_vehicles_search_trgm`);
  }
}
