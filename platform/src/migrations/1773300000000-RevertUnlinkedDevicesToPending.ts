import { MigrationInterface, QueryRunner } from 'typeorm';

export class RevertUnlinkedDevicesToPending1773300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Devices without a linked vehicle should be PENDING, not ACTIVE
    await queryRunner.query(`
      UPDATE devices d
      SET registration_status = 'pending'
      WHERE d.registration_status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM vehicles v WHERE v.current_device_id = d.id
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // No reliable way to know which devices were previously active,
    // so this migration is not reversible
  }
}
