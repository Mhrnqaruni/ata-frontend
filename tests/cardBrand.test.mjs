// A payment card's brand in words (Phase 1.54 E4, TODO #342e): the provider's codes read as names, in any case, and a
// brand it doesn't know, or none, reads "Card".
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { cardBrand } from '../src/utils/cardBrand.js';

test('each code the provider sends reads as its name, whatever the case', () => {
  const names = {
    visa: 'Visa',
    mastercard: 'Mastercard',
    amex: 'American Express',
    discover: 'Discover',
    diners: 'Diners Club',
    jcb: 'JCB',
    unionpay: 'UnionPay',
    eftpos_au: 'EFTPOS Australia',
  };
  for (const [code, name] of Object.entries(names)) {
    assert.equal(cardBrand(code), name);
    assert.equal(cardBrand(code.toUpperCase()), name);
  }
  assert.equal(cardBrand('Visa'), 'Visa'); // an older record, already in words
  assert.equal(cardBrand(' visa '), 'Visa');
});

test('a brand it does not know, or none, reads Card', () => {
  for (const brand of ['unknown', 'Unknown', 'constructor', '__proto__', '', '  ', undefined, null, 7]) {
    assert.equal(cardBrand(brand), 'Card');
  }
});
