/**
 * Script to create the first super_admin user.
 * Run inside the platform container:
 *   docker compose exec platform node /app/scripts/create-admin.js
 *
 * Environment variables DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
 * are automatically available inside the container.
 */

const { Client } = require('pg');
const bcrypt = require('bcrypt');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'wagner.junior30@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123456';
const ADMIN_NAME = process.env.ADMIN_NAME || 'Super Admin';
const BCRYPT_ROUNDS = 12;

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'minefy_tcp',
    user: process.env.DB_USER || 'minefy',
    password: process.env.DB_PASSWORD || 'minefy_secret',
  });

  try {
    await client.connect();
    console.log('Connected to database.');

    // Check if user already exists
    const existing = await client.query('SELECT id, email, role, status FROM users WHERE email = $1', [ADMIN_EMAIL]);
    if (existing.rows.length > 0) {
      console.log(`User already exists: ${existing.rows[0].email} (role: ${existing.rows[0].role}, status: ${existing.rows[0].status})`);
      process.exit(0);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_ROUNDS);

    // Insert super_admin user
    const result = await client.query(
      `INSERT INTO users (tenant_id, name, email, password_hash, role, status, created_at, updated_at)
       VALUES (NULL, $1, $2, $3, 'super_admin', 'active', NOW(), NOW())
       RETURNING id, name, email, role, status`,
      [ADMIN_NAME, ADMIN_EMAIL, passwordHash]
    );

    const user = result.rows[0];
    console.log('\n=== Super Admin Created ===');
    console.log(`  ID:     ${user.id}`);
    console.log(`  Name:   ${user.name}`);
    console.log(`  Email:  ${user.email}`);
    console.log(`  Role:   ${user.role}`);
    console.log(`  Status: ${user.status}`);
    console.log(`\n  Password: ${ADMIN_PASSWORD}`);
    console.log('\n  ⚠️  Change the password after first login!\n');
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
