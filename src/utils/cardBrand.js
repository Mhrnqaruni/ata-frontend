// A payment card's brand in words: the provider's code ("visa", "amex", "eftpos_au") as "Visa", "American Express" or
// "EFTPOS Australia". A brand it doesn't know, or none, reads "Card". The teacher's plan page and the owner's both use it.
// Area: platform

const BRANDS = new Map([
  ['visa', 'Visa'],
  ['mastercard', 'Mastercard'],
  ['amex', 'American Express'],
  ['discover', 'Discover'],
  ['diners', 'Diners Club'],
  ['jcb', 'JCB'],
  ['unionpay', 'UnionPay'],
  ['eftpos_au', 'EFTPOS Australia'],
]);

// The provider sends the code in lower case ("visa"); lowering first means "Visa" from an older record reads the same.
export function cardBrand(brand) {
  const text = String(brand ?? '');
  return BRANDS.get(text.trim().toLowerCase()) ?? 'Card';
}
