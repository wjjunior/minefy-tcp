import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddAlertEventTimestamps1740760000000 implements MigrationInterface {
  name = 'AddAlertEventTimestamps1740760000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add created_at column
    await queryRunner.addColumn(
      'alert_events',
      new TableColumn({
        name: 'created_at',
        type: 'timestamptz',
        default: 'CURRENT_TIMESTAMP',
        isNullable: false,
      }),
    );

    // Add updated_at column
    await queryRunner.addColumn(
      'alert_events',
      new TableColumn({
        name: 'updated_at',
        type: 'timestamptz',
        default: 'CURRENT_TIMESTAMP',
        isNullable: false,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop columns in reverse order
    await queryRunner.dropColumn('alert_events', 'updated_at');
    await queryRunner.dropColumn('alert_events', 'created_at');
  }
}
