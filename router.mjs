import { billExtraction, billVisionPrompt, meterExtraction } from './electricity-evidence.mjs';
import { pensionVisionPrompt } from './pension-evidence.mjs';
import {converse as pension,gemini,vision as pensionVision} from './adapters.mjs';
import {createElectricity,electricityConverse} from './electricity.mjs';
import {redact} from './engine.mjs';
const electric=/(?:కరెంట్|విద్యుత్|electricity|power|current).{0,30}(?:బిల్లు|bill|మీటర్|meter)|(?:బిల్లు|bill).{0,30}(?:కరెంట్|విద్యుత్|electricity|power)/i;
const pensionIntent=/పెన్షన్|పింఛన్|పించన్|పింఛను|పింఛను|pension|pinchan|old.age|widow/i;
export async function converse(input,opts={}){const t=String(input.text||'');let workflow=input.state?.workflow||(input.state?.fields?'pension':null);if(!workflow){if(electric.test(t)&&!pensionIntent.test(t))workflow='electricity';else if(pensionIntent.test(t))workflow='pension';else if(opts.key||process.env.GEMINI_API_KEY){try{const r=await gemini([{text:'Classify citizen civic request into electricity (high bill), pension (interrupted pension), or unsupported. Return JSON {workflow}. Do not infer. Citizen: '+JSON.stringify(redact(t))}],opts);if(['electricity','pension'].includes(r.workflow))workflow=r.workflow;}catch{}}}if(!workflow)return {state:null,reply:'మీ సమస్యను కొంచెం వివరంగా చెప్పండి. ప్రస్తుతం కరెంట్ బిల్లు, ఆగిన పెన్షన్ సమస్యలకు సహాయం చేయగలను.',english:'Please describe the problem. This prototype supports high electricity bills and interrupted pensions.',mode:'fallback'};
if(workflow==='electricity'){return electricityConverse({...input,state:input.state||createElectricity()},opts.key||process.env.GEMINI_API_KEY?async(t,k,s)=>{const o=await gemini([{text:'Extract only explicitly reported numeric fields, never infer. Allowed: previousAmount,currentAmount,previousUnits,currentUnits,previousDays,currentDays,previousArrears,currentArrears,previousOtherCharges,currentOtherCharges. Return {patch:{}}. Current question: '+k+'; existing reported values: '+JSON.stringify(s.fields)+'; citizen: '+JSON.stringify(t)}],opts);return o.patch;}:null);}
const out=await pension(input,opts);out.state.workflow='pension';out.english=out.draft?.english||'Pension case — collecting or confirming information. See structured case fields below.';return out;}
export async function vision(buffer, mime, opts = {}) {
  if (opts.workflow === 'pension' && opts.structuredPension) {
    try {
      if (!opts.key && !process.env.GEMINI_API_KEY) return { available: false };
      const raw = await gemini([{ text: pensionVisionPrompt },
        { inlineData: { mimeType: mime, data: buffer.toString('base64') } }], opts);
      return { available: true, clear: raw?.clear === true, document: raw };
    } finally { buffer.fill(0); }
  }
  if (opts.workflow !== 'electricity') return pensionVision(buffer, mime, opts);
  try {
    if (!opts.key && !process.env.GEMINI_API_KEY) {
      return { available: false, reply: 'పత్రం చదివే సేవ అందుబాటులో లేదు.' };
    }
    const output = await gemini([{ text: billVisionPrompt },
      { inlineData: { mimeType: mime, data: buffer.toString('base64') } }], opts);
    const document = billExtraction(output) ?? meterExtraction(output);
    if (!document) return { available: true, clear: false,
      reply: 'ఈ బిల్లు స్పష్టంగా కనిపించలేదు. పేజీ మొత్తాన్ని వెలుతురులో మరోసారి ఫోటో తీయండి.' };
    return { available: true, clear: true, document, reply: 'బిల్లులో కనిపించిన వివరాలను ఒకసారి చూసుకుందాం.' };
  } finally { buffer.fill(0); }
}
