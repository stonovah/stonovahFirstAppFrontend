// Pure helpers for the admin invoice settlement-repair action.
export function repairSettlementAvailable(invoice) {
  return invoice?.status === 'PAID' && invoice?.settlementRepair?.eligible === true;
}

export function repairSettlementNeeds(invoice) {
  if (!repairSettlementAvailable(invoice)) return [];
  const repair = invoice.settlementRepair;
  const needs = [];
  if (repair.paymentMetadataMissing) needs.push('payment metadata');
  if (repair.bookingsMissing) {
    const count = Array.isArray(repair.missingTalentIds) ? repair.missingTalentIds.length : 0;
    needs.push(count ? `${count} missing booking${count === 1 ? '' : 's'}` : 'missing bookings');
  }
  return needs;
}

export function repairSettlementMessage(invoice) {
  const needs = repairSettlementNeeds(invoice);
  if (!needs.length) return '';
  return `This will restore ${needs.join(' and ')} for ${invoice.number}. It will not charge the customer or create a duplicate payment.`;
}
