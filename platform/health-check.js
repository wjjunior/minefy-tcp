#!/usr/bin/env node
/**
 * Health check script for platform service
 * Replaces wget with native Node.js HTTP request
 */

const http = require('http');

const options = {
  hostname: 'localhost',
  port: process.env.PLATFORM_PORT || 3000,
  path: '/health',
  timeout: 5000,
  method: 'GET',
};

const req = http.request(options, (res) => {
  if (res.statusCode === 200) {
    process.exit(0); // Healthy
  } else {
    console.error(`Health check failed: HTTP ${res.statusCode}`);
    process.exit(1); // Unhealthy
  }
});

req.on('error', (err) => {
  console.error(`Health check failed: ${err.message}`);
  process.exit(1); // Unhealthy
});

req.on('timeout', () => {
  console.error('Health check timeout');
  req.destroy();
  process.exit(1); // Unhealthy
});

req.end();
