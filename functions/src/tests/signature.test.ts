import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { computeSignature, mapStatus } from '../lib/midtrans';

test('signature matches SHA512(order_id + status_code + gross_amount + serverKey)', () => {
  const orderId = 'DIPLABS-invoice-1-1700000000000';
  const statusCode = '200';
  const grossAmount = '25000.00';
  const serverKey = 'test-server-key';

  const expected = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

  assert.equal(computeSignature(orderId, statusCode, grossAmount, serverKey), expected);
  assert.equal(computeSignature(orderId, statusCode, grossAmount, serverKey).length, 128);
});

test('transaction status mapping', () => {
  assert.equal(mapStatus('settlement'), 'success');
  assert.equal(mapStatus('capture', 'accept'), 'success');
  assert.equal(mapStatus('capture', 'challenge'), 'pending');
  assert.equal(mapStatus('pending'), 'pending');
  assert.equal(mapStatus('expire'), 'failed');
  assert.equal(mapStatus('deny'), 'failed');
  assert.equal(mapStatus('cancel'), 'failed');
});
