import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wish-settings-'));
process.env.RUNTIME_SETTINGS_FILE = path.join(dir, 'settings.json');
process.env.ADMIN_SECRET_KEY = 'test-encryption-seed';
process.env.MANUAL_UPI_ID = 'original@upi';
const settings = await import('../server/runtimeSettings.js');
settings.applyPersistedSettingsToEnv();

test('settings validate atomically, encrypt secrets, apply live and survive restart', async () => {
  try {
    await assert.rejects(settings.setRuntimeValues({ MANUAL_UPI_ID: 'new@upi', PORT: 'invalid' }));
    assert.equal(settings.getSettingsForAdmin().fields.MANUAL_UPI_ID.value, 'original@upi');
    await settings.setRuntimeValues({ MANUAL_UPI_ID: 'new@upi', MANUAL_UPI_ENABLED: true, RAZORPAY_KEY_SECRET: 'private-secret-12345', PORT: 4555 });
    assert.equal(process.env.MANUAL_UPI_ID, 'new@upi');
    assert.notEqual(process.env.PORT, '4555');
    assert(!fs.readFileSync(process.env.RUNTIME_SETTINGS_FILE, 'utf8').includes('private-secret-12345'));
    assert(!JSON.stringify(settings.getSettingsForAdmin()).includes('private-secret-12345'));
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', `
      import { PAYMENT_CONFIG } from './server/paymentConfig.js';
      import { APP_CONFIG } from './server/config.js';
      if (PAYMENT_CONFIG.manualUpi.upiId !== 'new@upi' || PAYMENT_CONFIG.razorpay.keySecret !== 'private-secret-12345' || APP_CONFIG.port !== 4555) process.exit(1);
    `], { env: process.env, cwd: process.cwd() });
    assert(output);
    await settings.setRuntimeValues({ MANUAL_UPI_ID: null, RAZORPAY_KEY_SECRET: '' });
    assert.equal(process.env.MANUAL_UPI_ID, 'original@upi');
    assert.equal(settings.getStoredValue('RAZORPAY_KEY_SECRET'), 'private-secret-12345');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
