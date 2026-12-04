export interface ParsedUpiQr {
  merchant: string;
  amount?: number;
  upiId?: string;
  note?: string;
}

/**
 * Parses standard NPCI UPI QR payloads:
 * upi://pay?pa=merchant@okaxis&pn=Metro%20Wholesale&am=1850&tn=Restock
 */
export const parseUpiQrPayload = (rawData: string): ParsedUpiQr | null => {
  const trimmed = (rawData || '').trim();
  if (!trimmed.toLowerCase().startsWith('upi://')) {
    return null;
  }

  const queryPart = trimmed.split('?')[1] ?? '';
  const params = new URLSearchParams(queryPart);

  const pa = params.get('pa')?.trim() || undefined;
  const pn = params.get('pn')?.trim();
  const amRaw = params.get('am')?.trim();
  const tn = params.get('tn')?.trim() || undefined;

  const merchant =
    pn && pn.length > 0
      ? pn
      : pa
      ? pa.split('@')[0].replace(/[._-]+/g, ' ')
      : 'UPI Merchant';

  const parsedAmount = amRaw ? parseFloat(amRaw) : undefined;
  return {
    merchant,
    amount:
      parsedAmount !== undefined && !isNaN(parsedAmount) && parsedAmount > 0
        ? parsedAmount
        : undefined,
    upiId: pa,
    note: tn,
  };
};
