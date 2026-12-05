import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestTokenForOrder } from '../src/utils/guestOrder.js';

test('new order has no guest token even when storage is empty or malformed', () => {
  assert.equal(guestTokenForOrder(null, null), '');
  assert.equal(guestTokenForOrder(null, { orderId: 'old', token: 'old-token' }), '');
  assert.equal(guestTokenForOrder({}, {}), '');
  assert.equal(guestTokenForOrder({ orderId: 'one' }, null), '');
});

test('token is only recovered for its matching order', () => {
  assert.equal(guestTokenForOrder({ orderId: 'one' }, { orderId: 'one', token: 'token' }), 'token');
  assert.equal(guestTokenForOrder({ orderId: 'two' }, { orderId: 'one', token: 'token' }), '');
  assert.equal(guestTokenForOrder({ orderId: 'one', guestAccessToken: 'current' }, { orderId: 'one', token: 'old' }), 'current');
  assert.equal(guestTokenForOrder({ orderId: 'one' }, { orderId: 'one' }), '');
});
