import { humanize } from '../adminBits';

// Money, mono label and small helpers are the same as Production: one place for them.
export { mono, ngn, nairaStr, d10 } from '../production/prodAdmin';

// Unknown values (a status the backend adds later) still render, in grey, instead of breaking the page.
export const tag = (map, value) => map[value] || { label: humanize(value ?? '—'), tone: 'grey' };

export const SERVICE_LABEL = { GHOSTWRITING: 'Ghostwriting', IDEA_TO_BOOK: 'Idea to Book', EDITING: 'Editing', BOOK_DESIGN: 'Book Design', GENERAL: 'General enquiry' };
export const SERVICE_OPTIONS = Object.entries(SERVICE_LABEL).map(([value, label]) => ({ value, label }));

export const REQ_STATUS = {
  NEW: { label: 'New', tone: 'solid' }, IN_REVIEW: { label: 'In review', tone: 'amber' }, MEETING_SCHEDULED: { label: 'Meeting scheduled', tone: 'red' },
  QUOTE_SENT: { label: 'Quote sent', tone: 'amber' }, ACCEPTED: { label: 'Accepted', tone: 'green' }, DECLINED: { label: 'Declined', tone: 'grey' },
};
export const QUOTE_STATUS = {
  DRAFT: { label: 'Draft', tone: 'grey' }, SENT: { label: 'Sent', tone: 'amber' }, ACCEPTED: { label: 'Accepted', tone: 'green' },
  DECLINED: { label: 'Declined', tone: 'red' }, EXPIRED: { label: 'Expired', tone: 'grey' },
};
export const PROJECT_STAGE = { BRIEF: 'Brief & scoping', IN_PRODUCTION: 'In production', CLIENT_REVIEW: 'Client review', DELIVERED: 'Delivered' };
export const PROJECT_STAGES = Object.keys(PROJECT_STAGE);
export const PROJECT_STATUS = {
  ACTIVE: { label: 'Active', tone: 'green' }, ON_HOLD: { label: 'On hold', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'grey' }, CANCELLED: { label: 'Cancelled', tone: 'red' },
};
export const PAYMENT_STATUS = { PENDING: { label: 'Pending', tone: 'amber' }, PAID: { label: 'Received', tone: 'green' }, CANCELLED: { label: 'Cancelled', tone: 'grey' } };

export const SELLER_STATUS = { PENDING: { label: 'Pending', tone: 'amber' }, ACTIVE: { label: 'Active', tone: 'green' }, SUSPENDED: { label: 'Suspended', tone: 'red' } };
export const KYC_STATUS = {
  NOT_SUBMITTED: { label: 'Not submitted', tone: 'grey' }, PENDING: { label: 'KYC pending', tone: 'amber' },
  VERIFIED: { label: 'KYC verified', tone: 'green' }, REJECTED: { label: 'KYC rejected', tone: 'red' },
};
export const BOOK_STATUS = {
  DRAFT: { label: 'Draft', tone: 'grey' }, PENDING_REVIEW: { label: 'Pending review', tone: 'amber' }, NEEDS_CHANGES: { label: 'Needs changes', tone: 'red' },
  LIVE: { label: 'Live', tone: 'green' }, UNPUBLISHED: { label: 'Unpublished', tone: 'grey' }, REMOVED: { label: 'Removed', tone: 'red' },
};
export const ORDER_STATUS = {
  PENDING: { label: 'Awaiting payment', tone: 'amber' }, PAID: { label: 'Paid', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' }, REFUNDED: { label: 'Refunded', tone: 'grey' },
};
export const LINK_STATE = {
  UNOPENED: { label: 'Unopened', tone: 'grey' }, PARTIAL: { label: 'Partly downloaded', tone: 'amber' }, CLAIMED: { label: 'All used', tone: 'green' },
  EMAIL_NOT_SENT: { label: 'Email not sent', tone: 'red' }, EXPIRED: { label: 'Expired', tone: 'grey' }, REVOKED: { label: 'Revoked', tone: 'red' },
};
export const PAYOUT_STATUS = {
  PENDING: { label: 'Waiting to be paid', tone: 'amber' }, PAID: { label: 'Paid', tone: 'green' },
  ON_HOLD: { label: 'On hold', tone: 'red' }, CANCELLED: { label: 'Cancelled', tone: 'grey' },
};
export const STAFF_ROLE = {
  LEAD: { label: 'Lead Editor', note: 'Full access including payouts, settings and staff roles.' },
  EDITOR: { label: 'Editor', note: 'Requests, quotes, projects, catalogue, sellers and content. No money actions.' },
  FINANCE: { label: 'Finance', note: 'Payments, refunds, payouts and commission. Read-only elsewhere.' },
  VIEWER: { label: 'Viewer', note: 'Read-only.' },
};

// Rates are fractions in the API: 0.05 shows as 5%.
export const pct = (fraction) => (fraction == null ? '—' : `${Math.round(Number(fraction) * 10000) / 100}%`);