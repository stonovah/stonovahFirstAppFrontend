export const initials = (s = '') => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const settle = (payout = {}, settings = {}) => {
  const gross = Number(payout.gross || 0);
  const feeRate = Number(settings.feeRate || 0);
  const advanceRate = Number(settings.advancePct || 0);
  const fee = payout.feeModel === 'organizer' ? Math.round((gross * feeRate) / 100) : 0;
  const afterFee = gross - fee;
  const advance = Math.round((afterFee * advanceRate) / 100);
  return { gross, fee, advance, final: afterFee - advance };
};