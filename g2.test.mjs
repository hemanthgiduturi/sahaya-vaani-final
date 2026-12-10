import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDialogue, contextualTurn, acceptDocument, dialogueView, documentFollowUp } from './conversation.mjs';
import { assess, createElectricity, updateElectricity } from './electricity.mjs';
import { compareEvidence, billExtraction } from './electricity-evidence.mjs';
import { guideElectricity } from './electricity-guide.mjs';
import { knowledgeBase, retrieveElectricity } from './electricity-knowledge.mjs';
import { createDemoStore } from './demo-store.mjs';
import { formatForSpeech } from './voice-text.mjs';
import { vision } from './router.mjs';
import { voiceSettings } from './bulbul.mjs';

const previous = { provider: 'APEPDCL', periodStart: '2026-01-01', periodEnd: '2026-02-01',
  amount: 400, units: 70, days: 31, readingStart: 4230, readingEnd: 4300, energyCharge: 310,
  arrears: 0, fixedCharge: 60, otherCharges: 30 };
const current = { provider: 'APEPDCL', periodStart: '2026-02-01', periodEnd: '2026-03-01',
  amount: 1800, units: 220, days: 28, readingStart: 4300, readingEnd: 4520, energyCharge: 1190,
  arrears: 500, fixedCharge: 60, otherCharges: 50 };

test('knowledge retrieval is scoped to the AP jurisdiction and confirmed provider and withholds unverified procedures', () => {
  assert.deepEqual(retrieveElectricity({ jurisdiction: 'IN-TG', provider: 'APCPDCL', topics: ['complaint_route'] }), []);
  assert.deepEqual(retrieveElectricity({ topics: ['complaint_route'] }), []);
  const records = retrieveElectricity({ provider: 'APCPDCL', topics: ['complaint_route','tariff'] });
  assert.deepEqual(records.map(record => record.id), ['apcpdcl-complaint','aperc-tariff']);
  assert.deepEqual(records.map(record => record.status), ['unverified', 'secondary_supported']);
  assert.ok(records.every(record => !record.guidance));
  const fixture = structuredClone(knowledgeBase);
  const source = fixture.sources.find(item => item.id === 'APCPDCL');
  Object.assign(source, { status: 'retrieved', retrievedOn: '2026-12-09' });
  const entry = fixture.entries.find(item => item.id === 'apcpdcl-complaint');
  Object.assign(entry, { status: 'verified', guidance: { 'en-IN': 'Use the verified fixture channel.' } });
  assert.equal(retrieveElectricity({ provider: 'APCPDCL', topics: ['complaint_route'] }, fixture)[0].status, 'verified');
  assert.notEqual(retrieveElectricity({ provider: 'APSPDCL', topics: ['complaint_route'] }, fixture)[0].status, 'verified');
});

test('extraction keeps only bounded visible fields and discards identity data, invalid dates and blur', () => {
  const proposal = billExtraction({ clear: true, type: 'electricity_bill', bill: {
    ...current, periodEnd: '2026-02-30', days: 999, person: 'synthetic private name', meterNumber: '123456789'
  } });
  assert.equal(proposal.bill.amount, 1800);
  assert.equal(proposal.bill.readingEnd, 4520);
  assert.equal(proposal.bill.provider, 'APEPDCL');
  assert.deepEqual(proposal.rejected, ['days', 'periodEnd']);
  assert.equal(proposal.bill.person, undefined);
  assert.equal(proposal.bill.meterNumber, undefined);
  assert.ok(proposal.missing.includes('periodEnd'));
  assert.equal(billExtraction({ clear: false, type: 'electricity_bill', bill: current }), null);
  assert.equal(billExtraction({ clear: true, type: 'other', bill: current }), null);
});

test('the multimodal adapter forwards the actual image and discards temporary bytes on success or failure', async () => {
  const image = readFileSync(new URL('./public/demo/current-bill.png', import.meta.url));
  const bodyBytes = image.toString('base64');
  const out = await vision(image, 'image/png', { key: 'fixture', workflow: 'electricity', fetcher: async (_, request) => {
    const req = JSON.parse(request.body);
    assert.equal(req.contents[0].parts[1].inlineData.data, bodyBytes);
    assert.match(req.contents[0].parts[0].text, /periodStart/);
    assert.match(req.contents[0].parts[0].text, /readingEnd/);
    return Response.json({ candidates: [{ content: { parts: [
      { text: JSON.stringify({ clear: true, type: 'electricity_bill', bill: current }) }
    ] } }] });
  } });
  assert.equal(out.document.bill.energyCharge, 1190);
  assert.ok(image.every(byte => byte === 0));
  const retry = Buffer.from([1,2,3,4]);
  await assert.rejects(vision(retry, 'image/png', { key: 'fixture', workflow: 'electricity',
    fetcher: async () => { throw new TypeError('fixture network failure'); } }));
  assert.ok(retry.every(byte => byte === 0));
  const recovered = await vision(Buffer.from([1,2,3,4]), 'image/png', { key: 'fixture', workflow: 'electricity',
    fetcher: async () => Response.json({ candidates: [{ content: { parts: [
      { text: JSON.stringify({ clear: false, type: 'electricity_bill', bill: {} }) }
    ] } }] }) });
  assert.equal(recovered.clear, false);
});

test('the comparison distinguishes reconciled, unexplained, uncomparable and conflicting evidence', () => {
  const state = { ...createElectricity(), bills: { previous, current } };
  const comparison = compareEvidence(state, assess(state));
  assert.equal(comparison.status, 'components_reconcile');
  assert.equal(comparison.componentTotal, 1400);
  assert.equal(comparison.previousDaily, 2.26);
  assert.equal(comparison.currentDaily, 7.86);
  assert.ok(comparison.possible.includes('arrears'));
  const unknown = { ...state, bills: {
    previous: { amount: 400, units: 70 }, current: { amount: 1800, units: 70 }
  } };
  assert.equal(compareEvidence(unknown, assess(unknown)).status, 'unexplained_increase');
  const mismatch = { ...state, bills: { previous, current: { ...current, readingEnd: 4490,
    periodStart: '2026-01-15' } } };
  const warnings = compareEvidence(mismatch, assess(mismatch)).issues;
  assert.ok(warnings.includes('current_reading_check'));
  assert.ok(warnings.includes('check_period'));
  const conflict = { ...updateElectricity(state, { currentAmount: 1850 }), reportedProvider: 'APCPDCL' };
  const contradictory = compareEvidence(conflict, assess(conflict));
  assert.deepEqual(contradictory.mismatches, ['currentAmount','provider']);
  assert.equal(contradictory.provider, null);
  assert.match(guideElectricity('complaint_route', state, assess(state), 'en-IN').text, /contact printed on the bill/);
  assert.match(guideElectricity('tariff', state, assess(state), 'en-IN').text, /couldn’t verify/);
});

async function prepareCase(store, changes = {}) {
  const g2 = { store, sessionId: 'A'.repeat(32), vision: true };
  const seed = await contextualTurn(createDialogue(), { text: 'Electricity bill', g2 });
  const withPrevious = acceptDocument(seed.dialogue, { type: 'electricity_bill', bill: previous }, 'previous');
  const confirmed = acceptDocument(withPrevious, { type: 'electricity_bill', bill: current }, 'current');
  const result = await contextualTurn(confirmed, { text: 'Prepare the draft', g2, ...changes });
  if (result.dialogue.draft) return { g2, draft: result.dialogue };
  const reviewed = await contextualTurn(result.dialogue, { text: 'Prepare the draft', g2, ...changes });
  return { g2, draft: reviewed.dialogue };
}

test('confirmed OCR produces a bilingual grievance but generic consent and refusal never submit it', async () => {
  const store = createDemoStore();
  const { draft, g2 } = await prepareCase(store);
  assert.match(draft.draft.english, /APEPDCL/);
  assert.match(draft.draft.english, /1400|increase/);
  assert.match(draft.draft.telugu, /అధికారికి|పరిశీలన/);
  assert.equal(draft.evidence.bill_previous.source, 'document_readback_confirmed');
  const beforeReview = await contextualTurn(draft, { text: 'submit to demo service', g2 });
  assert.match(beforeReview.reply, /review/i);
  assert.equal(beforeReview.dialogue.demoReceipt, undefined);
  const review = await contextualTurn(draft, { text: 'review demo submission', g2 });
  assert.match(review.reply, /demo service only/);
  const yes = await contextualTurn(review.dialogue, { text: 'yes', g2 });
  assert.equal(yes.dialogue.demoReceipt, undefined);
  const no = await contextualTurn(yes.dialogue, { text: 'no', g2 });
  assert.equal(no.dialogue.demoReview, null);
  const withoutReview = await contextualTurn(no.dialogue, { text: 'submit to demo service', g2 });
  assert.equal(withoutReview.dialogue.demoReceipt, undefined);
  const renewed = await contextualTurn(no.dialogue, { text: 'review demo submission', g2 });
  const corrected = await contextualTurn(renewed.dialogue, { text: '1800 కాదు 1850', g2 });
  assert.equal(corrected.dialogue.demoReview, null);
  assert.equal(corrected.dialogue.draft, null);
  assert.equal(corrected.dialogue.caseState.fields.currentAmount, 1850);
  assert.equal(corrected.dialogue.caseState.bills.current.amount, 1800);
});

test('approved demo writes one durable, minimal receipt, and retries recover the same reference and timestamp', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'sahaya-rc8-demo-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clock = () => new Date('2026-12-09T10:30:00.000Z');
  const store = createDemoStore(dir, { clock });
  const { draft, g2 } = await prepareCase(store);
  const review = await contextualTurn(draft, { text: 'review demo submission', g2, now: clock() });
  const stale = await contextualTurn(review.dialogue, { text: 'submit to demo service', g2, now: new Date(+clock() + 300001) });
  assert.equal(stale.dialogue.demoReceipt, undefined);
  const accepted = await contextualTurn(review.dialogue, { text: 'submit to demo service', g2, now: clock() });
  const receipt = dialogueView(accepted.dialogue).demoReceipt;
  assert.match(receipt.reference, /^DEMO-[A-F0-9]{32}$/);
  assert.equal(receipt.receivedAt, clock().toISOString());
  assert.equal(receipt.officialSubmission, false);
  assert.match(accepted.reply, /Nothing was sent to the government/);
  const afterRestart = createDemoStore(dir);
  const retry = await contextualTurn(review.dialogue, { text: 'submit to demo service',
    g2: { ...g2, store: afterRestart }, now: clock() });
  assert.deepEqual(retry.dialogue.demoReceipt, receipt);
  assert.deepEqual(afterRestart.status(receipt.reference.toLowerCase()), receipt);
  assert.equal(afterRestart.status('../private-data'), null);
  assert.deepEqual(readdirSync(dir), [receipt.reference]);
  const saved = JSON.parse(readFileSync(join(dir, receipt.reference, 'receipt.json'), 'utf8'));
  assert.equal(saved.request.amountDelta, 1400);
  for (const field of ['speech','bill','draft','upload','chat','sessionId','name','consumerNumber']) {
    assert.equal(Object.hasOwn(saved.request, field), false, field);
  }
});

test('store outage keeps approval safe for retry and never returns an invented acknowledgement', async () => {
  const { draft, g2 } = await prepareCase(createDemoStore());
  const reviewed = await contextualTurn(draft, { text: 'review demo submission', g2 });
  const outage = await contextualTurn(reviewed.dialogue, { text: 'submit to demo service',
    g2: { ...g2, store: { submit() { throw new Error('disk full'); } } } });
  assert.match(outage.reply, /unavailable/);
  assert.equal(outage.dialogue.demoReceipt, undefined);
  const recovered = await contextualTurn(outage.dialogue, { text: 'submit to demo service', g2 });
  assert.equal(recovered.dialogue.demoReceipt.mode, 'DEMO');
});

test('automatic Telugu defaults to founder-approved Kavitha and speech formatting keeps exact values', () => {
  assert.deepEqual(voiceSettings({}, 'te-IN'), { model: 'bulbul:v4-flash', speaker: 'kavitha_te_conversation',
    pace: 1, preprocess: true, fallback: { model: 'bulbul:v3', speaker: 'priya' } });
  assert.equal(voiceSettings({}, 'hi-IN').speaker, 'simran_hi_conversation');
  assert.equal(voiceSettings({}, 'en-IN').speaker, 'simran_en_conversation');
  assert.equal(formatForSpeech('₹1,850', 'te-IN'), 'వెయ్యి ఎనిమిది వందల యాభై రూపాయలు');
  assert.equal(formatForSpeech('₹1,850.75', 'en-IN'), 'one thousand eight hundred and fifty rupees and seventy-five paise');
  assert.equal(formatForSpeech('1850.75 రూపాయలు', 'te-IN'), 'వెయ్యి ఎనిమిది వందల యాభై రూపాయలు డెబ్బై ఐదు పైసలు');
});

test('confirmed flagship photos invite one explicit draft command, and conflicting sources invalidate the offer', async () => {
  const g2 = { store: createDemoStore(), sessionId: 'A'.repeat(32), vision: true };
  const seed = await contextualTurn(createDialogue(), { text: 'Electricity bill', g2 });
  const first = acceptDocument(seed.dialogue, { type: 'electricity_bill', bill: previous }, 'previous');
  assert.match(documentFollowUp(first), /this month’s bill/);
  assert.equal(first.offeredDraft, null);
  const reviewed = acceptDocument(first, { type: 'electricity_bill', bill: current }, 'current');
  assert.match(documentFollowUp(reviewed), /say “prepare the draft/);
  assert.equal(reviewed.draft, null);
  assert.equal(reviewed.offeredDraft, reviewed.caseState.revision);
  const draft = await contextualTurn(reviewed, { text: 'Prepare the draft', g2 });
  assert.match(draft.dialogue.draft.english, /APEPDCL/);

  const different = await contextualTurn(reviewed, { text: 'The current bill is 1850 rupees.', g2 });
  const view = dialogueView(different.dialogue);
  assert.equal(view.facts.currentAmount, 1850);
  assert.equal(view.billEvidence.current.amount, 1800);
  assert.ok(view.analysis.mismatches.includes('currentAmount'));
  assert.equal(different.dialogue.offeredDraft, null);
  const declined = await contextualTurn(different.dialogue, { text: 'Prepare the draft', g2 });
  assert.equal(declined.dialogue.draft, null);
  const corrected = await contextualTurn(different.dialogue, { text: 'The current bill is 1800 rupees.', g2 });
  assert.match(corrected.reply, /say “prepare the draft/);
  assert.equal(corrected.dialogue.offeredDraft, corrected.dialogue.caseState.revision);
});

test('regulatory compensation, deadlines and fees stay unverified for APEPDCL', async () => {
  const g2 = { store: createDemoStore(), sessionId: 'A'.repeat(32), vision: false };
  const seed = await contextualTurn(createDialogue(), { text: 'APEPDCL electricity bill', g2 });
  for (const [question, expected] of [
    ['What compensation can I claim?', /couldn’t verify.*compensation/i],
    ['What is the deadline?', /couldn’t verify.*deadline/i],
    ['What fees apply?', /couldn’t verify.*fee/i]
  ]) {
    const answer = await contextualTurn(seed.dialogue, { text: question, g2 });
    assert.match(answer.reply, expected);
    assert.doesNotMatch(answer.reply, /₹|[0-9]/);
    assert.ok(answer.dialogue.guidanceSources.every(source => ['unverified', 'conflicting'].includes(source.status) && !source.guidance));
  }
});
