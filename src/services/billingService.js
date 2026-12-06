// The calls that hand a teacher over to Stripe's own pages and keep an organisation's billing details (Phase 1.53, SOT-6.4, SOT-8).
// There is no buying inside MST this phase: card, receipts and cancelling happen on Stripe's page, which one portal call opens.
// Area: settings

import api from './api';

/** The server's code beside `detail` ('PAYMENTS_OFF', 'NOT_ADMIN' and the like); '' if none. */
export const codeOf = (error) => error?.response?.data?.code || '';

// The portal's own flows: the card update, and Stripe's cancel page at once. Anything else opens the portal's home, where
// Stripe lists what the plan allows.
const FLOWS = { card: 'payment_method_update', cancel: 'subscription_cancel' };

const orgPath = (organizationId) => `/api/organizations/${encodeURIComponent(organizationId)}/billing`;

/**
 * A one-time link to Stripe's customer portal, for the teacher's own plan or (with `organizationId`, admins only) an
 * organisation's. `flow` is 'card' for the card update, 'cancel' for Stripe's cancel page, or null for the portal's home.
 * Resolves the link's address.
 */
export async function openPortal({ organizationId = null, flow = null } = {}) {
  const path = organizationId ? `${orgPath(organizationId)}/portal` : '/api/billing/portal';
  const { data } = await api.post(path, FLOWS[flow] ? { flow: FLOWS[flow] } : {});
  return String(data?.url ?? '');
}

/** An organisation's billing contact, PO and VAT numbers (admins only); they are kept for the invoices (design §0, DA8). */
export const saveBillingDetails = (organizationId, { contactEmail, po, vat }) =>
  api.put(`${orgPath(organizationId)}/details`, {
    billing_contact_email: contactEmail || null,
    po_number: po || null,
    vat_number: vat || null,
  });
