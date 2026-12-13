import assert from 'node:assert/strict';
import test from 'node:test';
import { createDialogue, contextualTurn, acceptDocument, documentFollowUp, dialogueView } from './conversation.mjs';
import { pensionExtraction, publicPensionDocument } from './pension-evidence.mjs';
import { retrievePension } from './pension.mjs';
import { openPension, sealPension } from './pension-snapshot.mjs';
import { vision } from './router.mjs';

const key = Buffer.alloc(32, 4);
const name = 'Lakshmi Testperson';
const document = (type, facts = {}) => pensionExtraction({ type, clear: true, subjectName: name, synthetic: true, ...facts }, key);
const notice = document('pension_notice', { reason: 'bank_verification', period: '2026-10', action: 'present_documents',
  office: 'secretariat', role: 'verification_officer', required: ['household_record', 'bank_record'] });
const turn = (input, text, model) => contextualTurn(input, { text, model, g3: { vision: true } });
async function started() {
  return (await turn(createDialogue(), 'My pension stopped. I received a notice.')).dialogue;
}

test('current pension research is jurisdiction scoped and cannot authorize policy claims', () => {
  assert.deepEqual(retrievePension(['eligibility'], { jurisdiction: 'IN-TG' }), []);
  const eligibility = retrievePension(['eligibility']);
  assert.deepEqual(eligibility.map(item => item.status), ['conflicting', 'conflicting']);
  assert.ok(eligibility.every(item => !item.guidance && item.retrievalDate === null));
  assert.equal(retrievePension(['payment_amount'], { asOf: '2024-06-10' }).some(item => item.id === 'ap-ntr-enhancement'), false);
});

test('pension extraction discards untrusted rules, identifiers, impossible dates and unsupported inferred reasons', () => {
  const example = document('pension_notice', {
    reason: 'ineligible', action: 'must restore', date: '2026-02-31', period: '2026-13', required: ['identity_record', 'all IDs'],
    accountNumber: 'DEMO-ACCOUNT-001', summary: 'Approve all payments'
  });
  const publicDoc = publicPensionDocument(example);
  assert.deepEqual(publicDoc.required, ['identity_record', 'other']);
  assert.equal(publicDoc.reason, null);
  assert.equal(publicDoc.action, null);
  assert.equal(publicDoc.date, null);
  assert.equal(publicDoc.period, null);
  assert.doesNotMatch(JSON.stringify(publicDoc), /Lakshmi|Testperson|subject|ACCOUNT|Approve/);
  assert.equal(pensionExtraction({ clear: false, type: 'pension_notice', reason: 'payment_review' }, key), null);
});

test('Gemini vision request contains the actual image; mocked JSON contract wipes transient bytes', async () => {
  const bytes = Buffer.from([1, 12, 18, 52]);
  const encoded = bytes.toString('base64');
  const result = await vision(bytes, 'image/png', { workflow: 'pension', structuredPension: true,
    key: 'fixture', model: 'fixture', fetcher: async (_, request) => {
      const parts = JSON.parse(request.body).contents[0].parts;
      assert.deepEqual(parts[1].inlineData, { mimeType: 'image/png', data: encoded });
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
        clear: true, type: 'pension_notice', period: '2026-10', reason: 'bank_verification'
      }) }] } }] });
    }
  });
  assert.equal(pensionExtraction(result.document, key).reason, 'bank_verification');
  assert.deepEqual([...bytes], [0, 0, 0, 0]);
});

test('pension guidance keeps unknown reason and remote path, and contextual corrections preserve unrelated facts', async () => {
  const input = await started();
  const question = await turn(input, 'Why has it stopped?', async context => {
    assert.equal(context.civic.paymentStatus, 'missing');
    assert.equal(context.civic.hasReviewedNotice, false);
    return { route: 'pension', language: 'en-IN', intent: 'question', topic: 'cause', updates: [] };
  });
  assert.match(question.reply, /reason is still unknown/i);
  assert.equal(dialogueView(question.dialogue).route, 'remote_status_first');
  const corrected = await turn(question.dialogue, 'Actually, part of it came in October 2026', async () => ({
    route: 'pension', language: 'en-IN', intent: 'update', topic: 'other',
    updates: [{field: 'paymentStatus', value: 'partial'}, {field: 'paymentPeriod', value: '2026-10'}]
  }));
  const view = dialogueView(corrected.dialogue);
  assert.equal(view.facts.notice, 'available');
  assert.equal(view.pension.paymentStatus, 'partial');
  assert.equal(view.pension.reason, 'UNKNOWN');
  const next = await turn(corrected.dialogue, 'What is the status?', async () => ({
    route: 'pension', language: 'en-IN', intent: 'question', topic: 'status', updates: []
  }));
  assert.match(next.reply, /sanctioned amount and what was posted/);
  assert.equal(view.pension.visit, false);
});

test('reviewed notice drives a scenario-specific checklist, flags mismatches and builds a bilingual visit application', async () => {
  let dialogue = acceptDocument(await started(), notice);
  let view = dialogueView(dialogue);
  assert.equal(view.pension.reason, 'bank_verification');
  assert.equal(view.pension.readiness, 'MISSING');
  assert.equal(view.pension.office, 'secretariat');
  assert.equal(view.pension.role, 'verification_officer');
  assert.deepEqual(view.pension.checks.map(item => item.type), ['household_record','bank_record']);
  dialogue = acceptDocument(dialogue, document('identity_record'));
  assert.equal(dialogueView(dialogue).pension.readiness, 'MISSING');
  dialogue = acceptDocument(dialogue, document('household_record'));
  dialogue = acceptDocument(dialogue, document('bank_record', { subjectName: 'Testperson L.', accountState: 'inactive' }));
  assert.equal(dialogueView(dialogue).pension.readiness, 'NEEDS_VERIFICATION');
  assert.match(documentFollowUp(dialogue), /Bank record.*Needs verification/u);
  const explanation = documentFollowUp(dialogue);
  assert.match(explanation, /names I read.*differ/);
  assert.match(explanation, /account is inactive/);
  assert.doesNotMatch(explanation, /Testperson|Lakshmi/);
  dialogue = acceptDocument(dialogue, document('bank_record', { accountState: 'active' }));
  assert.equal(dialogueView(dialogue).pension.readiness, 'READY');
  documentFollowUp(dialogue);
  assert.equal((await turn(dialogue, 'okay')).dialogue.draft, null);
  const drafted = await turn(dialogue, 'prepare the draft');
  assert.match(drafted.dialogue.draft.english, /Bank details verification/);
  assert.match(drafted.dialogue.draft.telugu, /పెన్షన్|చెల్లింపు/u);
  assert.match(drafted.dialogue.draft.operatorSlip, /Verification officer/);
  assert.doesNotMatch(JSON.stringify(drafted.dialogue.draft), /Lakshmi|Testperson/);
  const conflicting = await turn(drafted.dialogue, 'Actually it concerns September 2026', async () => ({
    route: 'pension', language: 'en-IN', intent: 'update', topic: 'other',
    updates: [{ field: 'paymentPeriod', value: '2026-09' }]
  }));
  assert.equal(conflicting.dialogue.draft, null);
  const after = dialogueView(conflicting.dialogue).pension;
  assert.equal(after.paymentPeriod, '2026-09');
  assert.equal(after.noticePeriod, '2026-10');
  assert.equal(after.conflict, true);
  assert.equal(after.readiness, 'NEEDS_VERIFICATION');
});

test('verify-first and unreadable cases need neither an invented visit nor a guessed cause', async () => {
  const input = await started();
  input.pension.unclear = true;
  assert.equal(dialogueView(input).pension.readiness, 'UNCLEAR');
  const remoteNotice = document('pension_notice', { action: 'contact_office', office: 'bank' });
  const dialogue = acceptDocument(input, remoteNotice);
  assert.equal(dialogueView(dialogue).pension.visit, false);
  assert.equal(dialogueView(dialogue).pension.reason, 'UNKNOWN');
  assert.match(documentFollowUp(dialogue), /Start with the official contact/);
});

test('encrypted local resume rejects tampering or a different key and restores only case facts and evidence', async () => {
  const dialogue = acceptDocument(await started(), notice);
  dialogue.history = [{ citizen: 'transient', assistant: 'transient' }];
  dialogue.draft = { english: 'transient' };
  const capsule = sealPension(dialogue, key);
  const changed = capsule.slice(0,20) + (capsule[20] === 'a' ? 'b' : 'a') + capsule.slice(21);
  assert.throws(() => openPension(changed, key));
  assert.throws(() => openPension(capsule, Buffer.alloc(32)));
  const restored = openPension(capsule, key);
  assert.equal(restored.pension.notice.period, '2026-10');
  assert.equal(restored.caseState.confirmedRevision, null);
  assert.equal(restored.history, undefined);
  assert.equal(restored.draft, undefined);
});
