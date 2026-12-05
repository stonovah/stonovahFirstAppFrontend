import test from 'node:test';
import assert from 'node:assert/strict';
import { repairSettlementAvailable, repairSettlementNeeds, repairSettlementMessage } from './talentInvoiceRepair.js';

const invoice = (status, repair) => ({ number: 'INV-1', status, settlementRepair: repair });

test('repair is only available for a paid invoice with incomplete settlement', () => {
  assert.equal(repairSettlementAvailable(null), false);
  assert.equal(repairSettlementAvailable(invoice('SENT', { eligible: true })), false);
  assert.equal(repairSettlementAvailable(invoice('PAID', { eligible: false })), false);
  assert.equal(repairSettlementAvailable(invoice('PAID', { eligible: true })), true);
});

test('repair needs describe missing metadata and bookings', () => {
  assert.deepEqual(repairSettlementNeeds(invoice('PAID', {
    eligible: true, paymentMetadataMissing: true, bookingsMissing: false, missingTalentIds: [],
  })), ['payment metadata']);
  assert.deepEqual(repairSettlementNeeds(invoice('PAID', {
    eligible: true, paymentMetadataMissing: false, bookingsMissing: true, missingTalentIds: ['t1', 't2'],
  })), ['2 missing bookings']);
  assert.deepEqual(repairSettlementNeeds(invoice('PAID', {
    eligible: true, paymentMetadataMissing: true, bookingsMissing: true, missingTalentIds: ['t1'],
  })), ['payment metadata', '1 missing booking']);
});

test('repair message mentions the restored items and no charge', () => {
  const message = repairSettlementMessage(invoice('PAID', {
    eligible: true, paymentMetadataMissing: true, bookingsMissing: true, missingTalentIds: ['t1'],
  }));
  assert.match(message, /payment metadata and 1 missing booking/);
  assert.match(message, /not charge the customer/);
  assert.equal(repairSettlementMessage(invoice('PAID', { eligible: false })), '');
});
