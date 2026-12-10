import { readFileSync } from 'node:fs';
import { retrieveKnowledge } from './civic-knowledge.mjs';

export const knowledgeBase = JSON.parse(readFileSync(new URL('./data/electricity-knowledge.v2.json', import.meta.url)));

export function retrieveElectricity(criteria, base = knowledgeBase) {
  return retrieveKnowledge(base, criteria);
}

export function referenceEnergyCharge(bill) {
  const tariff = knowledgeBase.entries.find(entry => entry.id === 'aperc-tariff');
  if (!bill || bill.tariffCategory !== tariff.category || !['APEPDCL', 'APCPDCL', 'APSPDCL'].includes(bill.provider) ||
      !bill.periodStart || !bill.periodEnd || bill.periodStart >= bill.periodEnd ||
      bill.periodStart < tariff.effectiveFrom || bill.periodEnd >= tariff.effectiveUntil ||
      !Number.isInteger(bill.units) || bill.units < 0 || bill.units > 1000000) return null;
  let remaining = bill.units;
  let paise = 0;
  for (const band of tariff.bands) {
    const units = Math.min(remaining, band.units ?? remaining);
    paise += units * band.paise;
    remaining -= units;
  }
  return { rupees: paise / 100, status: tariff.status, sourceId: tariff.id };
}
