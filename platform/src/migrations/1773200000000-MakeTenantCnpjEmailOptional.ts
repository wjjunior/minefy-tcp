import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeTenantCnpjEmailOptional1773200000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE tenants ALTER COLUMN cnpj DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE tenants ALTER COLUMN email DROP NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE tenants ALTER COLUMN cnpj SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE tenants ALTER COLUMN email SET NOT NULL`);
  }
}
