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

function currency(raw, language) {
  const value = raw.replaceAll(',','');
  const number = Number(value);
  if (language !== 'te-IN' || number < 0 || number > 1000000) {
    return `${value} ${language === 'hi-IN' ? 'रुपये' : language === 'te-IN' ? 'రూపాయలు' : 'rupees'}`;
  }
  const paise = Math.round(number * 100);
  const rupees = Math.floor(paise / 100);
  const fraction = paise % 100;
  return teluguNumber(rupees) + ' రూపాయలు' + (fraction ? ' ' + teluguNumber(fraction) + ' పైసలు' : '');
}

export function formatForSpeech(text, language) {
  let spoken = text.replace(/₹\s*(\d[\d,]*(?:\.\d{1,2})?)/gu, (_, amount) => currency(amount, language));
  if (language === 'te-IN') {
    spoken = spoken.replace(/(\d[\d,]*(?:\.\d{1,2})?)\s+రూపాయలు/gu,
      (_, amount) => currency(amount, language));
  }
  return spoken.replace(/[.“”]/gu, symbol => symbol === '.' ? symbol : "'").replace(/[—·]/gu, ',');
}
