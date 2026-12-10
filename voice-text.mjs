const units = ['సున్నా','ఒకటి','రెండు','మూడు','నాలుగు','ఐదు','ఆరు','ఏడు','ఎనిమిది','తొమ్మిది','పది',
  'పదకొండు','పన్నెండు','పదమూడు','పద్నాలుగు','పదిహేను','పదహారు','పదిహేడు','పద్దెనిమిది','పంతొమ్మిది'];
const tens = ['','','ఇరవై','ముప్పై','నలభై','యాభై','అరవై','డెబ్బై','ఎనభై','తొంభై'];

function teluguNumber(amount) {
  if (amount < 20) return units[amount];
  if (amount < 100) {
    const tail = amount % 10;
    return tens[Math.floor(amount / 10)] + (tail ? ' ' + units[tail] : '');
  }
  const [power, single, many] = amount >= 100000 ? [100000,'లక్ష','లక్షల']
    : amount >= 1000 ? [1000,'వెయ్యి','వేల'] : [100,'వంద','వందల'];
  const count = Math.floor(amount / power);
  const rest = amount % power;
  const head = count === 1 ? (power === 100 && rest ? 'నూట' : single) : teluguNumber(count) + ' ' + many;
  return head + (rest ? ' ' + teluguNumber(rest) : '');
}

const englishUnits = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const englishTens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

function englishNumber(amount) {
  if (amount < 20) return englishUnits[amount];
  if (amount < 100) return englishTens[Math.floor(amount / 10) - 2] +
    (amount % 10 ? '-' + englishUnits[amount % 10] : '');
  const [size, name] = amount >= 100000 ? [100000, 'lakh'] : amount >= 1000 ? [1000, 'thousand'] : [100, 'hundred'];
  const remainder = amount % size;
  return englishNumber(Math.floor(amount / size)) + ' ' + name +
    (remainder ? (remainder < 100 ? ' and ' : ' ') + englishNumber(remainder) : '');
}

function currency(raw, language) {
  const value = raw.replaceAll(',', '');
  const amount = Number(value);
  if (amount < 0 || amount > 1000000) return value;
  const minor = Math.round(amount * 100) % 100;
  const whole = Math.floor(Math.round(amount * 100) / 100);
  if (language === 'te-IN') return teluguNumber(whole) + ' రూపాయలు' + (minor ? ' ' + teluguNumber(minor) + ' పైసలు' : '');
  if (language === 'hi-IN') return whole + (whole === 1 ? ' रुपया' : ' रुपये') +
    (minor ? ' और ' + minor + (minor === 1 ? ' पैसा' : ' पैसे') : '');
  return englishNumber(whole) + (whole === 1 ? ' rupee' : ' rupees') +
    (minor ? ' and ' + englishNumber(minor) + (minor === 1 ? ' paisa' : ' paise') : '');
}

export function formatForSpeech(text, language) {
  let spoken = text.replace(/₹\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)/gu, (_, amount) => currency(amount, language));
  const moneyWords = language === 'te-IN' ? 'రూపాయలు' : language === 'hi-IN' ? 'रुपये|रुपया' : 'rupees?';
  spoken = spoken.replace(new RegExp('(?<![\\d,.])(\\d+(?:,\\d{2,3})*(?:\\.\\d{1,2})?)\\s+(?:' + moneyWords + ')(?![\\p{L}\\p{M}])', 'giu'),
    (_, amount) => currency(amount, language));
  return spoken.replace(/[“”]/gu, "'").replace(/[—·]/gu, ',');
}
