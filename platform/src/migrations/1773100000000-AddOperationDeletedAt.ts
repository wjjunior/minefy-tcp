import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOperationDeletedAt1773100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE operations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE operations DROP COLUMN IF EXISTS deleted_at`,
    );
  }
}
