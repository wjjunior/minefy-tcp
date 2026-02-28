import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateAlertTables1740750000000 implements MigrationInterface {
  name = 'CreateAlertTables1740750000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create enum types
    await queryRunner.query(`
      CREATE TYPE "alert_rule_type_enum" AS ENUM ('speed', 'geofence', 'offline', 'battery', 'fuel_drop', 'coolant', 'rpm')
    `);
    
    await queryRunner.query(`
      CREATE TYPE "alert_vehicle_scope_enum" AS ENUM ('all', 'specific')
    `);
    
    await queryRunner.query(`
      CREATE TYPE "alert_rule_status_enum" AS ENUM ('active', 'paused')
    `);
    
    await queryRunner.query(`
      CREATE TYPE "alert_event_status_enum" AS ENUM ('new', 'seen', 'acknowledged', 'resolved')
    `);

    // Create alert_rules table
    await queryRunner.createTable(
      new Table({
        name: 'alert_rules',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'operation_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'type',
            type: 'enum',
            enum: ['speed', 'geofence', 'offline', 'battery', 'fuel_drop', 'coolant', 'rpm'],
            isNullable: false,
          },
          {
            name: 'params',
            type: 'jsonb',
            isNullable: false,
          },
          {
            name: 'vehicle_scope',
            type: 'enum',
            enum: ['all', 'specific'],
            default: "'all'",
            isNullable: false,
          },
          {
            name: 'vehicle_ids',
            type: 'int',
            isArray: true,
            isNullable: true,
          },
          {
            name: 'channels',
            type: 'varchar',
            isArray: true,
            isNullable: false,
          },
          {
            name: 'active_hours',
            type: 'jsonb',
            isNullable: true,
          },
          {
            name: 'cooldown_min',
            type: 'int',
            default: 15,
            isNullable: false,
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['active', 'paused'],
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

    // Create alert_events table
    await queryRunner.createTable(
      new Table({
        name: 'alert_events',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'alert_rule_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'vehicle_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'device_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'position',
            type: 'geography',
            spatialFeatureType: 'Point',
            srid: 4326,
            isNullable: false,
          },
          {
            name: 'triggered_at',
            type: 'timestamptz',
            isNullable: false,
          },
          {
            name: 'trigger_value',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['new', 'seen', 'acknowledged', 'resolved'],
            default: "'new'",
            isNullable: false,
          },
          {
            name: 'resolved_by',
            type: 'int',
            isNullable: true,
          },
          {
            name: 'resolved_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'notes',
            type: 'text',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // Create indexes for alert_rules
    await queryRunner.createIndex(
      'alert_rules',
      new TableIndex({
        name: 'IDX_ALERT_RULES_OPERATION_ID',
        columnNames: ['operation_id'],
      }),
    );

    await queryRunner.createIndex(
      'alert_rules',
      new TableIndex({
        name: 'IDX_ALERT_RULES_STATUS',
        columnNames: ['status'],
      }),
    );

    await queryRunner.createIndex(
      'alert_rules',
      new TableIndex({
        name: 'IDX_ALERT_RULES_TYPE',
        columnNames: ['type'],
      }),
    );

    // Create indexes for alert_events
    await queryRunner.createIndex(
      'alert_events',
      new TableIndex({
        name: 'IDX_ALERT_EVENTS_ALERT_RULE_ID',
        columnNames: ['alert_rule_id'],
      }),
    );

    await queryRunner.createIndex(
      'alert_events',
      new TableIndex({
        name: 'IDX_ALERT_EVENTS_VEHICLE_ID',
        columnNames: ['vehicle_id'],
      }),
    );

    await queryRunner.createIndex(
      'alert_events',
      new TableIndex({
        name: 'IDX_ALERT_EVENTS_DEVICE_ID',
        columnNames: ['device_id'],
      }),
    );

    await queryRunner.createIndex(
      'alert_events',
      new TableIndex({
        name: 'IDX_ALERT_EVENTS_STATUS',
        columnNames: ['status'],
      }),
    );

    await queryRunner.createIndex(
      'alert_events',
      new TableIndex({
        name: 'IDX_ALERT_EVENTS_TRIGGERED_AT',
        columnNames: ['triggered_at'],
        isUnique: false,
      }),
    );

    // Create GIST index for position (PostGIS)
    await queryRunner.query(`
      CREATE INDEX "IDX_ALERT_EVENTS_POSITION" ON "alert_events" USING GIST ("position")
    `);

    // Create foreign keys for alert_rules
    await queryRunner.createForeignKey(
      'alert_rules',
      new TableForeignKey({
        name: 'FK_ALERT_RULES_OPERATION_ID',
        columnNames: ['operation_id'],
        referencedTableName: 'operations',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    // Create foreign keys for alert_events
    await queryRunner.createForeignKey(
      'alert_events',
      new TableForeignKey({
        name: 'FK_ALERT_EVENTS_ALERT_RULE_ID',
        columnNames: ['alert_rule_id'],
        referencedTableName: 'alert_rules',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'alert_events',
      new TableForeignKey({
        name: 'FK_ALERT_EVENTS_VEHICLE_ID',
        columnNames: ['vehicle_id'],
        referencedTableName: 'vehicles',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'alert_events',
      new TableForeignKey({
        name: 'FK_ALERT_EVENTS_DEVICE_ID',
        columnNames: ['device_id'],
        referencedTableName: 'devices',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'alert_events',
      new TableForeignKey({
        name: 'FK_ALERT_EVENTS_RESOLVED_BY',
        columnNames: ['resolved_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      }),
    );

    // Create join table for many-to-many relationship between alert_rules and vehicles
    await queryRunner.createTable(
      new Table({
        name: 'alert_rule_vehicles',
        columns: [
          {
            name: 'alert_rule_id',
            type: 'int',
            isPrimary: true,
          },
          {
            name: 'vehicle_id',
            type: 'int',
            isPrimary: true,
          },
        ],
      }),
      true,
    );

    // Create foreign keys for join table
    await queryRunner.createForeignKey(
      'alert_rule_vehicles',
      new TableForeignKey({
        name: 'FK_ALERT_RULE_VEHICLES_RULE_ID',
        columnNames: ['alert_rule_id'],
        referencedTableName: 'alert_rules',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'alert_rule_vehicles',
      new TableForeignKey({
        name: 'FK_ALERT_RULE_VEHICLES_VEHICLE_ID',
        columnNames: ['vehicle_id'],
        referencedTableName: 'vehicles',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );

    // Create index for join table
    await queryRunner.createIndex(
      'alert_rule_vehicles',
      new TableIndex({
        name: 'IDX_ALERT_RULE_VEHICLES_VEHICLE_ID',
        columnNames: ['vehicle_id'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign keys for join table
    await queryRunner.dropForeignKey('alert_rule_vehicles', 'FK_ALERT_RULE_VEHICLES_VEHICLE_ID');
    await queryRunner.dropForeignKey('alert_rule_vehicles', 'FK_ALERT_RULE_VEHICLES_RULE_ID');

    // Drop foreign keys
    await queryRunner.dropForeignKey('alert_events', 'FK_ALERT_EVENTS_RESOLVED_BY');
    await queryRunner.dropForeignKey('alert_events', 'FK_ALERT_EVENTS_DEVICE_ID');
    await queryRunner.dropForeignKey('alert_events', 'FK_ALERT_EVENTS_VEHICLE_ID');
    await queryRunner.dropForeignKey('alert_events', 'FK_ALERT_EVENTS_ALERT_RULE_ID');
    await queryRunner.dropForeignKey('alert_rules', 'FK_ALERT_RULES_OPERATION_ID');

    // Drop indexes
    await queryRunner.dropIndex('alert_rule_vehicles', 'IDX_ALERT_RULE_VEHICLES_VEHICLE_ID');
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ALERT_EVENTS_POSITION"`);
    await queryRunner.dropIndex('alert_events', 'IDX_ALERT_EVENTS_TRIGGERED_AT');
    await queryRunner.dropIndex('alert_events', 'IDX_ALERT_EVENTS_STATUS');
    await queryRunner.dropIndex('alert_events', 'IDX_ALERT_EVENTS_DEVICE_ID');
    await queryRunner.dropIndex('alert_events', 'IDX_ALERT_EVENTS_VEHICLE_ID');
    await queryRunner.dropIndex('alert_events', 'IDX_ALERT_EVENTS_ALERT_RULE_ID');
    await queryRunner.dropIndex('alert_rules', 'IDX_ALERT_RULES_TYPE');
    await queryRunner.dropIndex('alert_rules', 'IDX_ALERT_RULES_STATUS');
    await queryRunner.dropIndex('alert_rules', 'IDX_ALERT_RULES_OPERATION_ID');

    // Drop tables
    await queryRunner.dropTable('alert_rule_vehicles');
    await queryRunner.dropTable('alert_events');
    await queryRunner.dropTable('alert_rules');

    // Drop enum types
    await queryRunner.query(`DROP TYPE IF EXISTS "alert_event_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "alert_rule_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "alert_vehicle_scope_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "alert_rule_type_enum"`);
  }
}
