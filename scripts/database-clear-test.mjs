import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { clearApplicationDatabase } from '../server/store.js';
import { OrderModel } from '../server/models/Order.js';
import { TelegramUserModel } from '../server/models/User.js';

test('clear refuses invalid confirmation and disconnected database', async () => {
  await assert.rejects(clearApplicationDatabase('yes'), /Confirmation/);
  await assert.rejects(clearApplicationDatabase('DELETE ALL APP DATA'), /not connected/);
});

test('clear touches only app models and reports partial failures', async () => {
  const oldState = mongoose.connection.readyState;
  const oldOrders = OrderModel.deleteMany;
  const oldUsers = TelegramUserModel.deleteMany;
  const calls = [];
  try {
    mongoose.connection.readyState = 1;
    mongoose.connection.emit('connected');
    OrderModel.deleteMany = async (filter) => { calls.push(['orders', filter]); return { deletedCount: 2 }; };
    TelegramUserModel.deleteMany = async (filter) => { calls.push(['users', filter]); return { deletedCount: 3 }; };
    assert.deepEqual(await clearApplicationDatabase('DELETE ALL APP DATA'), { orders: 2, users: 3 });
    assert.deepEqual(calls, [['orders', {}], ['users', {}]]);
    TelegramUserModel.deleteMany = async () => { throw new Error('test failure'); };
    await assert.rejects(clearApplicationDatabase('DELETE ALL APP DATA'), /partially completed/);
  } finally {
    OrderModel.deleteMany = oldOrders;
    TelegramUserModel.deleteMany = oldUsers;
    mongoose.connection.readyState = oldState;
    mongoose.connection.emit('disconnected');
  }
});
