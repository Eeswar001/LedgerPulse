import assert from 'node:assert/strict';
import test from 'node:test';
import { formatINR } from '../theme/theme.ts';
import { parseIndianBankSms } from '../utils/smsParser.ts';
import { parseUpiQrPayload } from '../utils/upiParser.ts';

test('parseUpiQrPayload extracts merchant and amount from valid UPI QR', () => {
  const parsed = parseUpiQrPayload(
    'upi://pay?pa=metrowholesale@okaxis&pn=Metro%20Wholesale&am=1850&tn=Restock'
  );
  assert.ok(parsed);
  assert.equal(parsed.merchant, 'Metro Wholesale');
  assert.equal(parsed.amount, 1850);
  assert.equal(parsed.upiId, 'metrowholesale@okaxis');
  assert.equal(parsed.note, 'Restock');
});

test('parseUpiQrPayload returns null for non-UPI QR strings', () => {
  assert.equal(parseUpiQrPayload('https://example.com'), null);
});

test('parseIndianBankSms parses debit UPI SMS accurately', () => {
  const parsed = parseIndianBankSms(
    'Rs.640.00 debited from A/c XX1234 to Swiggy Instamart via UPI'
  );
  assert.ok(parsed);
  assert.equal(parsed.amount, 640);
  assert.equal(parsed.type, 'expense');
  assert.equal(parsed.merchant, 'Swiggy Instamart');
  assert.equal(parsed.paymentMethod, 'UPI');
});

test('parseIndianBankSms parses credit SMS accurately', () => {
  const parsed = parseIndianBankSms(
    'INR 4,200.00 credited to A/c XX5678 from Walkin Customer via UPI'
  );
  assert.ok(parsed);
  assert.equal(parsed.amount, 4200);
  assert.equal(parsed.type, 'income');
  assert.equal(parsed.merchant, 'Walkin Customer');
});

test('formatINR formats Indian Rupee numbers with optional signs', () => {
  assert.equal(formatINR(35000), '₹35,000');
  assert.equal(formatINR(1250, true), '+₹1,250');
  assert.equal(formatINR(-640, true), '-₹640');
});

test('parseUpiQrPayload handles UPI QR without amount and parseIndianBankSms handles empty text', () => {
  const noAmt = parseUpiQrPayload('upi://pay?pa=shop@upi&pn=Kirana%20Mart');
  assert.ok(noAmt);
  assert.equal(noAmt.merchant, 'Kirana Mart');
  assert.equal(noAmt.amount, undefined);
  assert.equal(parseIndianBankSms(''), null);
});
