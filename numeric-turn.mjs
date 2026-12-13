import { assess, billingFields } from './electricity.mjs';
import { spokenNumbers } from './spoken-numbers.mjs';

const correction = /\b(?:actually|correction|correct|instead|meant|change|not)\b|(?:^|[\s,])no(?:[\s,]|$)|కాదు|సరిచేయ|నేను చెప్పింది|నిజానికి|नहीं|सुधार|असल में|की जगह/u;
const negative = /^(?:[\s,.:;-]*)(?:not\b|కాదు|नहीं|की जगह)/u;
const additive = /\b(?:add|plus|increase by)\b|కలప|जोड़|और बढ़ा/u;
const alternatives = /\b(?:or|maybe|either|not sure)\b|లేదా|కావచ్చు|ఖచ్చితంగా తెలియదు|(?:^|[\s,])या(?:\s|$)|शायद|पक्का नहीं/u;
const hypothetical = /\b(?:if|suppose|hypothetically)\b|అనుకోండి|అయితే|मान लीजिए|अगर|यदि/u;
const previous = /\b(?:previous|last month|old bill)\b|గత\s*నెల|పోయిన\s*నెల|ముందు\s*నెల|కిందటి\s*నెల|पिछले?\s*(?:महीने|महीना|बिल)/u;
const current = /\b(?:current|this month|this bill)\b|ఈ\s*నెల|ఈసారి|ఈ\s*బిల్లు|इस\s*(?:महीने|महीना|बार|बिल)|मौजूदा/u;
const usual = /\b(?:usually|normally|every month|usual)\b|మామూ?లుగా|సాధారణంగా|నెలకు|आम तौर पर|हर महीने/u;
const money = /₹|\b(?:rupees?|inr|rs|paise|paisa)\b|రూపాయ|పైస|रुप[ये]|पैस/u;
const kinds = [
  ['Units', /\b(?:units?|kwh)\b|యూనిట్|यूनिट/u],
  ['Days', /\b(?:billing days?|days?)\b|రోజులు|दिन/u],
  ['Arrears', /\barrears\b|బకాయి|बकाया/u],
  ['OtherCharges', /\b(?:other charges?|charges?)\b|ఛార్జీ|शुल्क/u]
];
const sameAmount = /^(?:same amount|అదే మొత్తం|वही रकम)[.!?।\s]*$/iu;
const paymentReport = /\b(?:i|we) (?:already )?paid\b|(?:నేను|మేము).{0,65}(?:చెల్లించాను|చెల్లించాం|కట్టాను|కట్టాం)|(?:मैंने|हमने).{0,65}(?:भरे|भरा|भुगतान किया|दिए)/u;

export function checkPaymentReport(input) {
  const { text, numbers } = spokenNumbers(input);
  if (!paymentReport.test(text) || /\b(?:not|never)\b|చెల్లించలేదు|కట్టలేదు|नहीं/u.test(text) ||
      hypothetical.test(text) || !numbers.length) return null;
  const ambiguous = alternatives.test(text) || numbers.length !== 1 || !money.test(text);
  return { amount: ambiguous ? null : numbers[0].value };
}

export function normalizeSpokenNumbers(input) {
  const { text, numbers } = spokenNumbers(input);
  return numbers.reduceRight((value, span) => value.slice(0,span.start) + span.value + value.slice(span.end), text);
}

function fieldFor(before, after) {
  const previousLabel = previous.test(before), currentLabel = current.test(before), usualLabel = usual.test(before);
  if (Number(previousLabel) + Number(currentLabel) + Number(usualLabel) !== 1) return null;
  if (usualLabel) return 'usualAmount';
  const kind = kinds.find(([, pattern]) => pattern.test(before) || pattern.test(after))?.[0] || 'Amount';
  return (previousLabel ? 'previous' : 'current') + kind;
}

// Only bind both amounts when the transcript supplies the ordering and the measure.
// Dates, readings, usual estimates, payments and other charges are not bill totals.
function pairedAmounts(text, numbers) {
  if (numbers.length !== 2 || usual.test(text) || paymentReport.test(text) ||
      kinds.some(([, pattern]) => pattern.test(text)) ||
      /\b(?:meter|readings?|tariff|paid|discount|rate|percent|balance)\b|[%/]/u.test(text)) return null;
  const [first, second] = numbers;
  const lead = text.slice(0, first.start);
  const between = text.slice(first.end, second.start);
  const end = text.slice(second.end);
  const fromTo = /\bbill\b.*\bfrom\s*(?:₹|rs\.?)?\s*$/u.test(lead) &&
    /^\s*(?:rupees?)?\s*to\s*(?:₹|rs\.?)?\s*$/u.test(between) && !current.test(lead);
  const postLabels = !previous.test(lead) && !current.test(lead) && previous.test(between) &&
    !current.test(between) && current.test(end) && !previous.test(end);
  if (!fromTo && !postLabels) return null;
  return numbers.map((span, index) => ({
    ...span, field: index ? 'currentAmount' : 'previousAmount', currency: money.test(
      text.slice(Math.max(0,span.start-2),span.start) + text.slice(span.end,span.end+8))
  }));
}

function bindings(text, numbers) {
  return numbers.map((number, index) => {
    const before = text.slice(numbers[index - 1]?.end || 0, number.start).split(/[;.!?।]/u).at(-1);
    const after = text.slice(number.end, numbers[index + 1]?.start ?? text.length);
    const firstClause = after.split(/[,;.!?।]|\b(?:and|but)\b/u, 1)[0];
    const nextLabel = previous.test(firstClause) || current.test(firstClause) || usual.test(firstClause);
    const tail = nextLabel ? '' : firstClause;
    return { ...number, field: fieldFor(before, tail) ?? (nextLabel ? fieldFor(firstClause, '') : null), currency: money.test(before.slice(-6) + tail),
      measurement: kinds.some(([, pattern]) => pattern.test(tail)) };
  });
}

function stored(state, field) {
  return field === 'usualAmount' ? state.usualAmount : assess(state).values[field];
}

function absolute(entry, span, old, afterClarification) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(entry.value) || Number(entry.value) !== span.value) return false;
  const abbreviated = old != null && String(Math.floor(old)).length > String(Math.floor(span.value)).length;
  const monetary = /(?:Amount|Arrears|Charges)$/.test(entry.field);
  return !abbreviated || (span.field && (!monetary || span.currency)) || (afterClarification && span.currency);
}

export function reviewBillUpdates({ input, state, proposals, pending, intake, mode, allowImplicit }) {
  const { text, numbers } = spokenNumbers(input);
  if (hypothetical.test(text)) return { updates: [] };
  const pair = pairedAmounts(text, numbers);
  const values = pair ?? bindings(text, numbers);
  const proposed = proposals.filter(entry => billingFields.includes(entry.field) || entry.field === 'usualAmount');
  if (sameAmount.test(text) && intake === 'previousAmount' && state.usualAmount != null) {
    return { updates: [{ field: intake, value: String(state.usualAmount) }], corrected: intake };
  }
  if (!numbers.length && (!correction.test(text) || proposed.some(entry => entry.value === 'unknown'))) {
    return { updates: proposed.filter(entry => entry.value === 'unknown') };
  }

  // English "X, not Y" negates Y. Telugu/Hindi may put the negation after X.
  const negated = values.find(span => /\bnot\s*(?:₹|rs\.?)?\s*$/u.test(text.slice(0,span.start))) ??
    values.find(span => negative.test(text.slice(span.end)) || /नहीं\s*$/u.test(text.slice(0,span.start)));
  const oldFields = negated ? billingFields.filter(field => stored(state, field) === negated.value) : [];
  const named = [...new Set(values.map(span => span.field).filter(Boolean))];
  const candidate = proposed.length === 1 ? proposed[0].field : null;
  const focused = pending?.revision === state.revision ? pending.field : null;
  const isCorrection = Boolean(negated) || correction.test(text) || additive.test(text) || !!focused;
  const target = named.length === 1 ? named[0] : oldFields.length === 1 ? oldFields[0] : named.length ? null : focused;
  const clarify = (field = target ?? (oldFields.length || named.length > 1 ? null : candidate)) => ({ updates: [], clarify: true, field });
  if (alternatives.test(text) && values.length) return clarify();
  if (pair && !isCorrection) {
    const updates = pair.map(({ field, value }) => ({ field, value: String(value) }));
    if (updates.some((entry,i) => !absolute(entry, pair[i], stored(state, entry.field), false)) ||
        (mode === 'contextual' && proposed.some(p => !updates.some(u => u.field === p.field && Number(u.value) === Number(p.value))))) {
      return clarify();
    }
    return { updates };
  }
  if (isCorrection) {
    const replacements = values.filter(span => span !== negated);
    if (!target || replacements.length !== 1 || (negated && named.length && oldFields.length &&
        !oldFields.includes(target))) return clarify();
    const span = replacements[0];
    const old = stored(state, target);
    const isAddition = additive.test(text);
    if (isAddition && (old == null || negated)) return clarify();
    const amount = isAddition ? Math.round((old + span.value) * 100) / 100 : span.value;
    if (amount > 1000000 || (!isAddition && !absolute({ field: target, value: String(amount) }, span, old, !!focused))) return clarify();
    if (mode === 'contextual' && proposed.some(entry => entry.field !== target || Number(entry.value) !== amount)) return clarify();
    return { updates: [{ field: target, value: String(amount) }], corrected: target };
  }

  if (values.length > 1 && proposed.length === 1 && named.length < 2 &&
      values.some(span => !span.field && span.value !== Number(proposed[0].value))) return clarify(proposed[0].field);
  const updates = [];
  for (const entry of proposed) {
    if (entry.value === 'unknown') continue;
    const old = stored(state, entry.field);
    const labeled = values.filter(span => span.field === entry.field);
    if (labeled.length > 1 && new Set(labeled.map(span => span.value)).size > 1) return clarify(entry.field);
    const span = labeled[0] ?? values.find(item => Number(entry.value) === item.value && !item.field);
    if (!span || !absolute(entry, span, old, false)) return clarify(entry.field);
    if (!span.field && (old != null || values.length !== 1 || entry.field !== intake ||
        (entry.field.endsWith('Amount') && span.measurement) || (entry.field.endsWith('Units') && span.currency))) {
      return clarify(entry.field);
    }
    updates.push(entry);
  }
  if (mode === 'limited' && allowImplicit) {
    for (const span of values) {
      const field = span.field;
      if (!field || updates.some(entry => entry.field === field)) continue;
      if (values.some(other => other !== span && other.field === field && other.value !== span.value)) return clarify(field);
      const entry = { field, value: String(span.value) };
      if (!absolute(entry, span, stored(state, field), false)) return clarify(field);
      updates.push(entry);
    }
  }
  return { updates, corrected: updates.length === 1 && stored(state, updates[0].field) != null ? updates[0].field : null };
}
