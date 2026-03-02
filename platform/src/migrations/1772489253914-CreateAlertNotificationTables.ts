import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateAlertNotificationTables1772489253914 implements MigrationInterface {
  name = 'CreateAlertNotificationTables1772489253914';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create webhooks table
    await queryRunner.createTable(
      new Table({
        name: 'webhooks',
        columns: [
          {
            name: 'id',
            type: 'serial',
            isPrimary: true,
          },
          {
            name: 'operation_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'url',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'secret_key',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'events',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['active', 'inactive'],
            default: "'active'",
            isNullable: false,
          },
          {
            name: 'retry_count',
            type: 'int',
            default: 3,
            isNullable: false,
          },
          {
            name: 'last_used_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'failure_count',
            type: 'int',
            default: 0,
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Create webhook_deliveries table
    await queryRunner.createTable(
      new Table({
        name: 'webhook_deliveries',
        columns: [
          {
            name: 'id',
            type: 'serial',
            isPrimary: true,
          },
          {
            name: 'webhook_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'event_type',
            type: 'varchar',
            length: '50',
            isNullable: false,
          },
          {
            name: 'payload',
            type: 'jsonb',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['pending', 'success', 'failed', 'retrying'],
            default: "'pending'",
            isNullable: false,
          },
          {
            name: 'response_status',
            type: 'int',
            isNullable: true,
          },
          {
            name: 'response_body',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'error_message',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'attempt_count',
            type: 'int',
            default: 0,
            isNullable: false,
          },
          {
            name: 'next_retry_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'signature',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Create email_templates table
    await queryRunner.createTable(
      new Table({
        name: 'email_templates',
        columns: [
          {
            name: 'id',
            type: 'serial',
            isPrimary: true,
          },
          {
            name: 'operation_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'name',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'subject',
            type: 'varchar',
            length: '200',
            isNullable: false,
          },
          {
            name: 'html_content',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'text_content',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['active', 'inactive'],
            default: "'active'",
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Add indexes
    await queryRunner.createIndex(
      'webhooks',
      new TableIndex({
        name: 'IDX_WEBHOOKS_OPERATION_ID',
        columnNames: ['operation_id'],
      }),
    );

    await queryRunner.createIndex(
      'webhook_deliveries',
      new TableIndex({
        name: 'IDX_WEBHOOK_DELIVERIES_WEBHOOK_ID',
        columnNames: ['webhook_id'],
      }),
    );

    await queryRunner.createIndex(
      'webhook_deliveries',
      new TableIndex({
        name: 'IDX_WEBHOOK_DELIVERIES_CREATED_AT',
        columnNames: ['created_at'],
      }),
    );

    await queryRunner.createIndex(
      'webhook_deliveries',
      new TableIndex({
        name: 'IDX_WEBHOOK_DELIVERIES_STATUS',
        columnNames: ['status'],
      }),
    );

    await queryRunner.createIndex(
      'email_templates',
      new TableIndex({
        name: 'IDX_EMAIL_TEMPLATES_OPERATION_ID',
        columnNames: ['operation_id'],
      }),
    );

    // Add foreign keys
    await queryRunner.createForeignKey(
      'webhooks',
      new TableForeignKey({
        name: 'FK_WEBHOOKS_OPERATION',
        columnNames: ['operation_id'],
        referencedTableName: 'operations',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'webhook_deliveries',
      new TableForeignKey({
        name: 'FK_WEBHOOK_DELIVERIES_WEBHOOK',
        columnNames: ['webhook_id'],
        referencedTableName: 'webhooks',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'email_templates',
      new TableForeignKey({
        name: 'FK_EMAIL_TEMPLATES_OPERATION',
        columnNames: ['operation_id'],
        referencedTableName: 'operations',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey('email_templates', 'FK_EMAIL_TEMPLATES_OPERATION');
    await queryRunner.dropForeignKey('webhook_deliveries', 'FK_WEBHOOK_DELIVERIES_WEBHOOK');
    await queryRunner.dropForeignKey('webhooks', 'FK_WEBHOOKS_OPERATION');

    await queryRunner.dropIndex('email_templates', 'IDX_EMAIL_TEMPLATES_OPERATION_ID');
    await queryRunner.dropIndex('webhook_deliveries', 'IDX_WEBHOOK_DELIVERIES_STATUS');
    await queryRunner.dropIndex('webhook_deliveries', 'IDX_WEBHOOK_DELIVERIES_CREATED_AT');
    await queryRunner.dropIndex('webhook_deliveries', 'IDX_WEBHOOK_DELIVERIES_WEBHOOK_ID');
    await queryRunner.dropIndex('webhooks', 'IDX_WEBHOOKS_OPERATION_ID');

    await queryRunner.dropTable('email_templates');
    await queryRunner.dropTable('webhook_deliveries');
    await queryRunner.dropTable('webhooks');
  }
}
