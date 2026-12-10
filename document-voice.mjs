const confirm = /^(?:please )?confirm (?:the |this )?(?:document|photo|details|bill)$/iu;
const confirmTeHi = /^(?:పత్రాన్ని నిర్ధారించండి|వివరాలు నిర్ధారించండి|दस्तावेज़ की पुष्टि करें|जानकारी की पुष्टि करें)$/u;
const previous = /^(?:the )?(?:previous|last month(?:'s)?) bill$|^(?:గత నెల బిల్లు|పోయిన నెల బిల్లు|पिछला बिल|पिछले महीने का बिल)$/iu;
const current = /^(?:the )?(?:current|this month(?:'s)?) bill$|^(?:ఈ నెల బిల్లు|ప్రస్తుత బిల్లు|इस महीने का बिल|मौजूदा बिल)$/iu;

export function documentVoiceAction(text, needsSlot, selected) {
  if (typeof text !== 'string' || text.length > 120) return null;
  const command = text.trim().replace(/[.!?।]+$/u, '').trim().replaceAll('’', "'");
  if (confirm.test(command) || confirmTeHi.test(command)) {
    return !needsSlot || ['current', 'previous'].includes(selected) ? { confirm: true, slot: selected } : null;
  }
  if (!needsSlot) return null;
  const plain = command.replace(/^(?:please )?confirm (?:this is )?(?:the )?/iu, '')
    .replace(/\s+(?:అని నిర్ధారించండి|की पुष्टि करें)$/u, '');
  const slot = previous.test(plain) ? 'previous' : current.test(plain) ? 'current' : null;
  return slot ? { slot, confirm: plain !== command } : null;
}
