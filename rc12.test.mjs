import test from 'node:test';
import assert from 'node:assert/strict';
import { contextualTurn, createDialogue, dialogueView, acceptDocument, documentFollowUp } from './conversation.mjs';
import { createDemoStore } from './demo-store.mjs';

const older = { amount: 400, units: 110, days: 31, energyCharge: 349.5, arrears: 0, otherCharges: 15, readingStart: 4200, readingEnd: 4310 };
const newer = { amount: 2350, units: 315, days: 30, energyCharge: 1804.5, arrears: 500, otherCharges: 10, readingStart: 4310, readingEnd: 4625 };
const photo = bill => ({ type: 'electricity_bill', bill: { provider: 'APEPDCL', fixedCharge: 35.5, meterRef: 'DEMO-MTR-4412', ...bill } });
const plan = (topic, updates = [], intent = 'question') => ({ language: 'en-IN', route: 'electricity', intent, topic, updates });

function session() {
  const g2 = { vision: true, sessionId: 'a'.repeat(32), store: createDemoStore() };
  let state = createDialogue();
  return {
    get raw() { return state; },
    get view() { return dialogueView(state); },
    async say(text, model, now) {
      const result = await contextualTurn(state, { g2, text, model, now });
      state = result.dialogue;
      return result;
    },
    attach(bill, slot) {
      state = acceptDocument(state, photo(bill), slot);
      return documentFollowUp(state);
    }
  };
}

async function compared() {
  const c = session();
  await c.say('My electricity bill went up');
  c.attach(older, 'previous');
  c.attach(newer, 'current');
  return c;
}

test('an opening why question offers the camera without demanding that the citizen read the bill', async () => {
  const c = session();
  assert.match((await c.say('Why is my electricity bill so high?')).reply, /take a photo.*previous bill/);
  assert.match((await c.say("I can't read it.")).reply, /read it aloud/);
  c.attach(older, 'previous');
  assert.match((await c.say('Help with this page', async () => plan('capture'))).reply, /this month’s bill/);
  const offline = await contextualTurn(c.raw, { text: 'Can you read the bill for me?', g2: { vision: false } });
  assert.match(offline.reply, /unavailable/);
  assert.doesNotMatch(offline.reply, /take a photo/);
});

test('an unavailable previous bill skips that period, keeps the next amount on the right bill and allows review', async () => {
  for (const text of ['I do not have the previous bill', "I don't have last month's bill", 'గత బిల్లు లేదు', 'पिछला बिल नहीं है']) {
    const c = session();
    await c.say('My electricity bill went up');
    await c.say(text);
    assert.equal(c.raw.numericPending, null);
    assert.deepEqual(c.raw.caseState.skipped, ['previousAmount', 'previousUnits']);
    await c.say('It is 2470');
    assert.deepEqual(c.view.facts, { currentAmount: 2470 });
    assert.match((await c.say('I do not know')).reply, /still request a review/);
    assert.equal(c.view.assessment.amountDelta, null);
  }
});

test('two spoken amounts bind by demonstrated order, not by a memorized bill example', async () => {
  for (const text of ['My electricity bill went from ₹675 to ₹2210', 'My electricity bill was 675 last month and 2210 this month. Why?',
    'My electricity bill went from six hundred and seventy five to two thousand two hundred and ten']) {
    const c = session();
    assert.match((await c.say(text)).reply, /1535/, text);
    assert.deepEqual(c.view.facts, { previousAmount: 675, currentAmount: 2210 });
  }
  for (const text of ['What if my electricity bill went from 510 to 601?', 'My electricity bill went from 61 to 101 units',
    'My electricity bill readings went from 4000 to 4270', 'My electricity bill usually goes from 300 to 400']) {
    const c = session();
    await c.say(text);
    assert.equal(c.view.assessment.amountDelta, null, text);
  }
});

test('contextual classification sees bounded reviewed numbers separately from citizen claims, without meter ID', async () => {
  const c = await compared();
  let captured;
  const result = await c.say('Could that explain the difference?', async input => { captured = input; return plan('usage'); });
  assert.equal(result.mode, 'contextual');
  assert.deepEqual(captured.facts, {});
  assert.deepEqual(captured.civic.reviewedSlots, ['previous','current']);
  assert.equal(captured.civic.billValues.currentAmount, 2350);
  assert.equal(captured.civic.differences.energy, 1455);
  assert.equal(captured.civic.differences.units, 205);
  assert.equal(captured.civic.draftOffered, true);
  assert.doesNotMatch(JSON.stringify(captured), /4412|meterRef|inlineData/);
  assert.match(result.reply, /205 more units/);
});

test('comparison explains independent charge and usage changes without certifying correctness', async () => {
  const c = await compared();
  const explanation = (await c.say('Why did this happen?')).reply;
  for (const part of ['₹1950','205 more units','energy charges rose by ₹1455','arrears rose by ₹500',
    'other charges fell by ₹5','rates still need verification']) assert.ok(explanation.includes(part), part);
  assert.equal(c.view.analysis.components.fixed, 0);
  assert.equal(c.view.analysis.status, 'components_reconcile');
  assert.match((await c.say('What are arrears?')).reply, /older balance.*₹500/);
  assert.match((await c.say('Was this a longer billing period?')).reply, /31 days.*30.*shorter/);
  assert.match((await c.say('Did they charge me twice?')).reply, /can’t confirm.*receipt/);
  assert.match((await c.say('What if I already paid 500 rupees?')).reply, /receipt/);
  assert.equal(c.view.reportedPayment, null);
  assert.match((await c.say('Is the bill correct?')).reply, /doesn’t prove.*₹500/);
  assert.equal(c.view.revision, 2);
});

test('a question quoting an amount, or containing correct or actually, cannot silently edit a reviewed case', async () => {
  const c = await compared();
  await c.say('prepare the draft');
  await c.say('review demo submission');
  const before = c.view;
  for (const text of ['Is this correct?', 'How much did it actually go up?', 'Is my current bill 900 rupees?',
    'Are you sure this is correct?', 'What was the previous bill amount?', 'Will this reach the government?']) {
    await c.say(text);
    assert.equal(c.raw.numericPending, null, text);
    assert.deepEqual(c.view.draft, before.draft);
    assert.equal(c.view.demoReview, true);
  }
  await c.say('Is the current bill 900?', async () => plan('summary', [{ field: 'currentAmount', value: '900' }], 'update'));
  assert.deepEqual(c.view.facts, {});
  assert.equal(c.view.demoReview, true);
  assert.match((await c.say('What exactly are you sending?')).reply, /no photos.*government/);
});

test('amount conflict speaks both values, accepts a direct answer to the conflict and requires fresh review', async () => {
  const c = await compared();
  await c.say('prepare the draft');
  await c.say('review demo submission');
  const conflict = await c.say('Actually it is 2300, not 2350');
  assert.match(conflict.reply, /2300 rupees.*2350 rupees/);
  assert.equal(c.view.demoReview, false);
  assert.equal(c.view.draft, null);
  assert.equal(c.view.billEvidence.current.amount, 2350);
  assert.equal(c.view.facts.currentAmount, 2300);
  assert.match((await c.say('2350 rupees')).reply, /prepare the draft/);
  assert.deepEqual(c.view.analysis.mismatches, []);
  assert.equal(c.view.assessment.amountDelta, 1950);
  await c.say('submit to demo service');
  assert.equal(c.view.demoReceipt, null);
});

test('first conflicting photo is explained immediately, before asking for another page', async () => {
  const c = session();
  await c.say('My previous electricity bill was 475 rupees');
  assert.match(c.attach(older, 'previous'), /475 rupees.*400 rupees/);
  assert.match((await c.say('what is the difference?')).reply, /475 rupees.*400 rupees/);
  assert.equal(c.raw.offeredDraft, null);
});

test('Hindi and Telugu topical follow-ups use the same confirmed evidence', async () => {
  const c = await compared();
  for (const [query, pattern] of [
    ['బకాయిలు అంటే ఏమిటి?', /బకాయి.*500/], ['ఎన్ని యూనిట్లు ఎక్కువ?', /205 యూనిట్లు/],
    ['कितनी यूनिट बढ़ीं?', /205 यूनिट/], ['बकाया क्या है?', /500 रुपये/], ['कितना बढ़ा', /1950 रुपये/]
  ]) assert.match((await c.say(query)).reply, pattern);
  assert.equal(c.view.revision, 2);
});

test('a natural draft request can make only a local preview, never review or submission', async () => {
  const c = await compared();
  const out = await c.say('Can you write the complaint for me?');
  assert.match(out.reply, /draft is ready.*review demo submission/);
  assert.match(c.view.draft.english, /APEPDCL/);
  assert.match(c.view.draft.telugu, /అధికారికి.*పరిశీలించి.*1950/u);
  await c.say('please submit');
  assert.equal(c.view.demoReview, false);
  assert.equal(c.view.demoReceipt, null);
  await c.say('submit to demo service');
  assert.equal(c.view.demoReceipt, null);
});

test('generic approval never sends, natural refusal revokes review, retry reuses the DEMO reference', async () => {
  const c = await compared();
  await c.say('Prepare the draft');
  await c.say('Review demo submission');
  assert.match((await c.say('yes')).reply, /Nothing new was sent.*submit to demo service/);
  assert.equal(c.view.demoReceipt, null);
  assert.match((await c.say("No, don't send anything.")).reply, /No new demo request was sent/);
  assert.equal(c.view.demoReview, false);
  assert.ok(c.view.draft);
  await c.say('submit to demo service');
  assert.equal(c.view.demoReceipt, null);
  await c.say('review demo submission');
  await c.say('submit to demo service');
  const receipt = c.view.demoReceipt;
  assert.match(receipt.reference, /^DEMO-/);
  assert.equal(receipt.officialSubmission, false);
  assert.equal(c.view.receiptRevision, c.view.revision);
  await c.say('submit to demo service');
  assert.deepEqual(c.view.demoReceipt, receipt);
  assert.match((await c.say('check demo status')).reply, /Nothing was sent to the government/);
});

test('provider interruption falls back to reviewed facts and cannot invent a result', async () => {
  const c = await compared();
  const down = async () => { throw new Error('private fixture error'); };
  const answer = await c.say('What are arrears?', down);
  assert.equal(answer.mode, 'limited');
  assert.equal(answer.degraded, true);
  assert.match(answer.reply, /₹500/);
  assert.doesNotMatch(answer.reply, /private fixture/);
  assert.equal(c.view.demoReceipt, null);
  const resumed = await c.say('What went up?', async () => plan('billing_breakdown'));
  assert.equal(resumed.mode, 'contextual');
  assert.match(resumed.reply, /₹1950/);
});

test('different meter references pause the comparison and drafting until the pair is corrected', async () => {
  const c = await compared();
  const reply = c.attach({ ...newer, meterRef: 'DEMO-MTR-SECOND' }, 'current');
  assert.match(reply, /meter references differ/);
  assert.doesNotMatch(reply, /1950/);
  assert.deepEqual(c.view.analysis.mismatches, ['meter_identity']);
  await c.say('prepare the draft');
  assert.equal(c.view.draft, null);
  assert.match(c.attach(newer, 'current'), /1950/);
});

test('model uncertainty about a number cannot leave the previous submission review active', async () => {
  const c = await compared();
  await c.say('prepare the draft');
  await c.say('review demo submission');
  await c.say('Actually 50', async () => plan('other', [], 'clarify'));
  assert.equal(c.view.demoReview, false);
  assert.equal(c.view.draft, null);
  assert.equal(c.view.assessment.values.currentAmount, 2350);
  await c.say('submit to demo service');
  assert.equal(c.view.demoReceipt, null);
});

test('expired review closes the send control and requires a fresh explicit review', async () => {
  const c = await compared();
  await c.say('prepare the draft');
  const now = new Date();
  await c.say('review demo submission', null, now);
  const out = await c.say('submit to demo service', null, new Date(+now + 301000));
  assert.match(out.reply, /review demo submission/);
  assert.equal(c.view.demoReceipt, null);
  assert.equal(c.view.demoReview, false);
});

test('the receipt remains attributable only to the submitted revision after a correction', async () => {
  const c = await compared();
  const count = c.raw.history.length;
  await c.say('Can you write the complaint for me?');
  assert.equal(c.raw.history.length, count + 1);
  await c.say('review demo submission');
  let calls = 0;
  await c.say('yes', async () => { calls++; return plan('status'); });
  assert.equal(calls, 0);
  assert.equal(c.view.demoReceipt, null);
  await c.say('submit to demo service');
  const receipt = c.view.demoReceipt;
  c.attach({ ...newer, amount: 2460 }, 'current');
  assert.notEqual(c.view.revision, c.view.receiptRevision);
  const status = await c.say('check demo status');
  assert.match(status.reply, /earlier details.*not been sent/);
  assert.deepEqual(c.view.demoReceipt, receipt);
  assert.equal(c.view.demoReview, false);
});
