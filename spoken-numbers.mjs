// Bounded number grammar for civic amounts. Token offsets keep the value tied to its utterance.
const english = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const hindi = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस ' +
  'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस ' +
  'चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ ' +
  'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी ' +
  'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split(' ');
const telugu = 'సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది'.split(' ');
const enTens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const teTens = 'ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై'.split(' ');
const words = new Map();
for (const series of [english, hindi, telugu]) series.forEach((word, value) => words.set(word.normalize('NFKC'), { value }));
for (const series of [enTens, teTens]) series.forEach((word, index) => words.set(word, { value: (index + 2) * 10, tens: true }));
for (const [word, value] of Object.entries({
  'ఒక': 1, 'ఒక్క': 1, 'నాల్గు': 4, 'పదునాలుగు': 14, 'పదనాలుగు': 14, 'పదెనిమిది': 18,
  'पांच': 5, 'छः': 6, 'पन्द्रह': 15, 'उन्निस': 19, 'सत्ताइस': 27, 'अट्ठाइस': 28,
  'सौ': 100, 'వంద': 100, 'వందలు': 100, 'వందల': 100, 'నూట': 100, hundred: 100,
  'हज़ार': 1000, 'हजार': 1000, 'వేలు': 1000, 'వేల': 1000, 'వెయ్యి': 1000, thousand: 1000,
  'लाख': 100000, 'లక్ష': 100000, 'లక్షలు': 100000, 'లక్షల': 100000, lakh: 100000, lakhs: 100000,
  million: 1000000
})) words.set(word, { value, scale: value >= 100 });

for (const [stem, factor] of Object.entries({
  'రెండ': 2, 'మూడ': 3, 'నాలుగ': 4, 'నాల్గ': 4, 'ఐద': 5, 'ఆర': 6, 'ఏడ': 7, 'ఎనిమిద': 8,
  'తొమ్మిద': 9, 'పదకొండ': 11, 'పన్నెండ': 12, 'పదమూడ': 13, 'పదిహేన': 15,
  'పదహార': 16, 'పదిహేడ': 17, 'పద్దెనిమిద': 18, 'పదెనిమిద': 18, 'పంతొమ్మిద': 19
})) {
  for (const ending of ['ొందలు', 'ొందల']) words.set(stem + ending, { value: factor * 100, fused: true });
}

function numericToken(word) {
  if (words.has(word)) return words.get(word);
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(word)) {
    return { value: Number(word.replaceAll(',', '')), digits: true };
  }
  return null;
}

function extend(parts) {
  let total = 0, current = 0, outer = Infinity, inner = Infinity;
  let prior = null;
  for (const part of parts) {
    if (part.scale && part.value > 100) {
      if (part.value >= outer || current >= part.value) return null;
      total += (current || 1) * part.value;
      current = 0;
      outer = part.value;
      inner = Infinity;
    } else if (part.scale || part.fused) {
      if (inner !== Infinity || current >= 100 || (part.fused && current)) return null;
      current = part.fused ? part.value : (current || 1) * 100;
      inner = 100;
    } else {
      if (prior && !prior.scale && !prior.fused && !(prior.tens && part.value > 0 && part.value < 10)) return null;
      if (part.value >= inner || (outer !== Infinity && current + part.value >= outer)) return null;
      current += part.value;
    }
    prior = part;
  }
  const value = total + current;
  return value <= 1000000 ? value : null;
}

export function spokenNumbers(input) {
  const text = input.normalize('NFKC').toLowerCase().replace(/[౦-౯०-९]/g,
    digit => String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0xc66 ? 0xc66 : 0x966)));
  const tokens = [...text.matchAll(/\d{1,2}(?:,\d{2})*,\d{3}(?:,\d{3})*(?:\.\d+)?(?![\d,])|\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\d,])|\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu)];
  const numbers = [];
  for (let i = 0; i < tokens.length; i++) {
    const first = numericToken(tokens[i][0]);
    if (!first) continue;
    const start = tokens[i].index;
    let end = start + tokens[i][0].length, best = first.value;
    const parts = [first];
    const limit = i + 10;
    for (let j = i + 1; j < tokens.length && j <= limit; j++) {
      let next = tokens[j];
      if (!/^[\s-]+$/.test(text.slice(end, next.index))) break;
      if (next[0] === 'and' && parts.some(part => part.scale || part.fused) &&
          tokens[j + 1] && /^\s+$/.test(text.slice(next.index + 3, tokens[j + 1].index))) {
        next = tokens[++j];
      }
      const part = numericToken(next[0]);
      if (!part) break;
      const value = extend([...parts, part]);
      if (value === null) break;
      parts.push(part);
      best = value;
      end = next.index + next[0].length;
      i = j;
    }
    numbers.push({ value: best, start, end });
  }
  const amounts = [];
  for (let index = 0; index < numbers.length; index++) {
    const major = numbers[index];
    const minor = numbers[index + 1];
    if (minor && Number.isInteger(major.value) && Number.isInteger(minor.value) && minor.value < 100 &&
        /^(?:\s*(?:rupees?|రూపాయలు|रुपये|रुपया))(?:\s+(?:and|మరియు|और))?\s+$/u.test(text.slice(major.end, minor.start)) &&
        /^\s+(?:paise|paisa|పైసలు|पैसे|पैसा)(?![\p{L}\p{M}])/u.test(text.slice(minor.end))) {
      amounts.push({ start: major.start, end: minor.end, value: (major.value * 100 + minor.value) / 100 });
      index++;
    } else amounts.push(major);
  }
  return { text, numbers: amounts };
}
