import assert from 'node:assert/strict';
import test from 'node:test';
import { knowledgeBase, referenceEnergyCharge, retrieveElectricity } from './electricity-knowledge.mjs';

const current = { provider: 'APEPDCL', periodStart: '2026-06-01', periodEnd: '2026-07-01', tariffCategory: 'LT-I(A)' };

test('FY 2026–27 reference rates calculate only the covered units and reject wrong periods and classes', () => {
  assert.equal(referenceEnergyCharge({ ...current, units: 110 }).rupees, 349.50);
  assert.equal(referenceEnergyCharge({ ...current, units: 315 }).rupees, 1804.50);
  assert.equal(referenceEnergyCharge({ ...current, units: 401 }).rupees, 2558);
  assert.equal(referenceEnergyCharge({ ...current, units: 315 }).status, 'secondary_supported');
  for (const variation of [{ periodStart: '2026-03-01' }, { periodEnd: '2027-04-01' },
    { tariffCategory: 'LT-II' }, { provider: 'unknown' }, { units: 110.5 }]) {
    assert.equal(referenceEnergyCharge({ ...current, units: 110, ...variation }), null);
  }
});

test('conflicting clocks survive source review without emitting a deadline', () => {
  const records = retrieveElectricity({ provider: 'APEPDCL', topics: ['timeline'] }).filter(record => record.status === 'conflicting');
  assert.deepEqual(records.map(record => record.clause), ['13.3', 'Rule 15(2)']);
  assert.ok(records.every(record => !record.guidance && !record.retrievalDate));
  assert.match(knowledgeBase.entries.find(entry => entry.id === 'aperc-cgrf-timeline').researchStatement, /admission/);
  assert.match(knowledgeBase.entries.find(entry => entry.id === 'central-cgrf-timeline').researchStatement, /receipt/);
  assert.deepEqual(retrieveElectricity({ topics: ['tariff'], asOf: '2026-03-01' }), []);
  assert.equal(retrieveElectricity({ provider: 'APSPDCL', topics: ['next_steps'] }).some(record => record.id.startsWith('eastern-')), false);
});

test('a smaller display is only a possible discrepancy when dates, register and meter identifiers align', async () => {
  const { compareMeter, meterExtraction } = await import('./electricity-evidence.mjs');
  const bill = { meterRef: 'DEMO-MTR-S01', readingEnd: 3200, periodEnd: '2026-07-01', register: 'total_kwh' };
  const raw = { clear: true, type: 'electricity_meter',
    meter: { meterRef: 'DEMO-MTR-S01', at: '2026-07-02', read: 3180, register: 'total_kwh', name: 'private' } };
  const { meter } = meterExtraction(raw);
  assert.equal(meter.name, undefined);
  assert.equal(compareMeter(meter, bill), 'possible_discrepancy');
  assert.equal(compareMeter({ ...meter, meterRef: 'DEMO-MTR-S02' }, bill), 'needs_verification');
  assert.equal(compareMeter({ ...meter, at: '2026-06-30' }, bill), 'needs_verification');
  assert.equal(compareMeter(meter, { ...bill, meterChanged: true }), 'needs_verification');
  assert.equal(compareMeter({ ...meter, register: 'other' }, bill), 'needs_verification');
});

test('Telugu speech keeps rupees and paise intact in the energy reference', async () => {
  const { formatForSpeech } = await import('./voice-text.mjs');
  assert.equal(formatForSpeech('₹349.50', 'te-IN'), 'మూడు వందల నలభై తొమ్మిది రూపాయలు యాభై పైసలు');
  assert.equal(formatForSpeech('₹1,804.00', 'te-IN'), 'వెయ్యి ఎనిమిది వందల నాలుగు రూపాయలు');
});

test('a reported payment is compared to a printed credit without changing bill amounts or equating transactions', async () => {
  const { createDialogue, contextualTurn, acceptDocument } = await import('./conversation.mjs');
  const g2 = {};
  let { dialogue } = await contextualTurn(createDialogue(), { text: 'My electricity bill. Last month 400. This month 1800.', g2 });
  dialogue = acceptDocument(dialogue, { type: 'electricity_bill', bill: { amount: 1800, paymentCredited: 250 } }, 'current');
  const compared = await contextualTurn(dialogue, { text: 'I paid four hundred rupees.', g2 });
  assert.equal(compared.dialogue.caseState.reportedPayment, 400);
  assert.equal(compared.dialogue.caseState.fields.currentAmount, 1800);
  assert.equal(compared.dialogue.evidence.reportedPayment.source, 'citizen_reported');
  assert.match(compared.reply, /reported paying ₹400.*₹250 credit.*same payment/);
  const ambiguous = await contextualTurn(compared.dialogue, { text: 'I paid either 200 or 300 rupees.', g2 });
  assert.equal(ambiguous.dialogue.caseState.reportedPayment, 400);
  assert.match(ambiguous.reply, /exact amount/);
  for (const text of ['నేను నాలుగు వందల రూపాయలు కట్టాను.', 'मैंने चार सौ रुपये दिए।']) {
    const report = await contextualTurn(compared.dialogue, { text, g2 });
    assert.equal(report.dialogue.caseState.reportedPayment, 400);
  }
});

test('an explicit question about another state does not apply AP guidance or change the current case', async () => {
  const { createDialogue, contextualTurn } = await import('./conversation.mjs');
  const g3 = { vision: true };
  const started = await contextualTurn(createDialogue(), { text: 'My pension stopped.', g3 });
  const other = await contextualTurn(started.dialogue, { g3, text: 'What about a pension case in Telangana?', model: async () => ({
    language: 'en-IN', route: 'pension', intent: 'question', topic: 'eligibility', jurisdiction: 'outside_IN-AP', updates: []
  }) });
  assert.match(other.reply, /covers Andhra Pradesh/);
  assert.deepEqual(other.dialogue.caseState, started.dialogue.caseState);
  assert.equal(other.dialogue.pension.paymentStatus, 'missing');
  assert.deepEqual(other.dialogue.guidanceSources, []);
});
