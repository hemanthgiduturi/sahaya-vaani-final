import {readFileSync} from 'node:fs';
export const knowledge=JSON.parse(readFileSync(new URL('./knowledge.json',import.meta.url),'utf8'));
const phone=knowledge.sources.find(s=>s.status==='routing_allowed'&&s.channel);
const portal=knowledge.sources.find(s=>s.status==='routing_allowed'&&s.portal);
if(!phone||!portal) throw new Error('Missing approved routing sources');
// Redact numeric identifiers, email, account-like strings and long digit sequences.
export function redact(value){return String(value).normalize('NFKC').replace(/[౦-౯०-९]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xC66?0xC66:0x966))).replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi,'[redacted]').replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,'[redacted]').replace(/(?:\d[\s.\-–]*){6,}/g,'[redacted]').replace(/[^\s@]+@[^\s@]+/g,'[redacted]').replace(/\b(?=[A-Z0-9]{8,}\b)(?=[A-Z0-9]*\d)[A-Z0-9]+\b/gi,'[redacted]');}
const optionalText={locality:120,beneficiaryRelation:60,documentSummary:600};
// Pure reference engine. No speech, OCR, network, persistence or government integration.
// All inputs are bounded structured values; upstream adapters must validate and redact.
const values = Object.freeze({
  pensionType: ['old_age','widow','disability','other','unknown'],
  missedMonths: [1,2,3,4,5,6,7,8,9,10,11,12,'over_12','unknown'],
  previousPayment: ['received','not_received','unknown'],
  notice: ['available','unavailable','unknown'],
  noticeInstruction: ['contact_office','request_clarification','none','unknown'],
  instructionOffice: ['secretariat','bank','other','unknown'],
  evidence: ['none','citizen_report','document_readback_confirmed'],
  preference: ['remote','visit','unknown'],
  documentType:['official_notice','electricity_bill','bank_passbook','other']
});
const defaults = Object.freeze({pensionType:null,missedMonths:null,previousPayment:null,notice:null,noticeInstruction:null,instructionOffice:null,evidence:'none',preference:null,locality:null,beneficiaryRelation:null,documentType:null,documentSummary:null});
export function createCase(){return {revision:0,confirmedRevision:null,fields:{...defaults}};}
export function updateCase(state, patch){
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('Invalid patch');
  const clean={};
  for(const [k,v] of Object.entries(patch)){
    if(Object.hasOwn(optionalText,k)){if(v===null){clean[k]=null;continue;} if(typeof v!=='string'||v.length>optionalText[k]) throw new Error('Invalid text');clean[k]=redact(v).trim()||null;}
    else {if(!Object.hasOwn(values,k)|| !values[k].includes(v)) throw new Error('Unsupported field or value');clean[k]=v;}
  }
  const fields={...state.fields,...clean};
  // A changed document or instruction invalidates earlier document confirmation.
  if (['notice','noticeInstruction','instructionOffice','documentType','documentSummary'].some(k=>Object.hasOwn(patch,k)&&fields[k]!==state.fields[k]) && !Object.hasOwn(patch,'evidence')) fields.evidence='none';
  if(clean.evidence==='document_readback_confirmed' && (fields.notice!=='available'||!fields.noticeInstruction||['none','unknown'].includes(fields.noticeInstruction))) throw new Error('No confirmed instruction');
  if(fields.notice!=='available'){
    fields.noticeInstruction=null; fields.instructionOffice=null;
    if(fields.evidence==='document_readback_confirmed') fields.evidence='none';
  }
  if(fields.noticeInstruction!=='contact_office') fields.instructionOffice=null;
  if(fields.evidence==='document_readback_confirmed' && (!fields.noticeInstruction||['unknown','none'].includes(fields.noticeInstruction))) throw new Error('No confirmed instruction');
  if(Object.keys(fields).every(k=>fields[k]===state.fields[k])) return state;
  return {revision:state.revision+1,confirmedRevision:null,fields};
}
export function nextQuestion(state){
  const f=state.fields;
  for(const key of ['pensionType','missedMonths','previousPayment','notice']) if(f[key]===null) return key;
  if(f.notice==='available' && f.noticeInstruction===null) return 'noticeInstruction';
  if(f.notice==='available' && f.noticeInstruction==='contact_office' && f.instructionOffice===null) return 'instructionOffice';
  if(isPrepared(f)) return null;
  if(f.preference===null) return 'preference';
  return null;
}
const isPrepared=f=>f.notice==='available' && f.noticeInstruction==='contact_office' && f.evidence==='document_readback_confirmed' && ['secretariat','bank'].includes(f.instructionOffice);
export function recommend(state){
  const f=state.fields;
  const base={causeStatus:'unknown',governmentSubmission:'not_submitted',sources:[phone.id,portal.id],channel:phone.channel,officialPortal:portal.portal};
  if(nextQuestion(state)!==null) return {...base,route:'collect_information'};
  // A citizen-confirmed readback is evidence of what a document says, not verification of authenticity or actual cause.
  if(f.notice==='available' && f.noticeInstruction==='contact_office' && f.evidence==='document_readback_confirmed' && ['secretariat','bank'].includes(f.instructionOffice)){
    return {...base,route:'prepared_visit_candidate',office:f.instructionOffice,qualifier:'Confirm current instruction and office before travelling; necessity and resolution are not guaranteed.'};
  }
  if(f.notice==='available' && f.noticeInstruction==='contact_office') return {...base,route:'verify_first',qualifier:'Office instruction is incomplete or unverified.'};
  if(f.notice==='available' && f.noticeInstruction==='unknown') return {...base,route:'verify_first',qualifier:'The notice could not be understood; seek official clarification.'};
  if(f.preference==='unknown') return {...base,route:'verify_first',qualifier:'Explain remote and in-person options before choosing.'};
  if(f.preference==='visit') return {...base,route:'verify_first',qualifier:'Confirm the correct office and requirements before travelling.'};
  if(f.missedMonths==='unknown' || f.previousPayment==='unknown' || f.pensionType==='unknown' || f.notice==='unknown') return {...base,route:'verify_first',qualifier:'Request official clarification; do not infer the reason.'};
  return {...base,route:'remote_grievance_assistance',qualifier:'Remote registration or clarification can be attempted; resolution and absence of a visit are not guaranteed.'};
}
export function confirmCase(state){
  if(nextQuestion(state)!==null) throw new Error('Collect missing information before confirmation');
  return {...state,confirmedRevision:state.revision};
}
export function prepareDraft(state){
  if(state.confirmedRevision!==state.revision||nextQuestion(state)!==null) throw new Error('Current details require citizen confirmation');
  const f=state.fields;
  const route=recommend(state);
  const duration=f.missedMonths==='unknown'?'unknown':f.missedMonths==='over_12'?'over 12':String(f.missedMonths);
  const telType={old_age:'వృద్ధాప్య',widow:'వితంతు',disability:'దివ్యాంగ',other:'ఇతర',unknown:'రకం తెలియని'}[f.pensionType];
  const telDuration=f.missedMonths==='unknown'?'ఎన్ని నెలలు రాలేదో నిర్ధారించాలి':`${f.missedMonths==='over_12'?'12 కంటే ఎక్కువ':duration} నెలలుగా పెన్షన్ అందలేదని చెబుతున్నారు`;
  const labels={remote_grievance_assistance:['Remote grievance assistance','దూరం నుంచే ఫిర్యాదు సహాయం'],prepared_visit_candidate:['Prepared visit candidate','కార్యాలయ సందర్శనకు సిద్ధం'],verify_first:['Verify first','ముందుగా వివరాలు నిర్ధారించండి']};
  const check={remote_grievance_assistance:[["Call the official grievance channel or use the portal; authenticate yourself.","అధికారిక ఫిర్యాదు నంబరుకు కాల్ చేయండి లేదా పోర్టల్ వాడండి. మీరే ధృవీకరణ చేయండి."],["Ask for an acknowledgement and keep it.","ఫిర్యాదు రసీదు అడిగి భద్రపరచండి."]],prepared_visit_candidate:[["Confirm the named office and current requirements before travel.","వెళ్లే ముందు కార్యాలయం, అవసరమైన పత్రాలు నిర్ధారించండి."],["Carry the relevant notice if available; ask the official to explain the status.","ఉంటే సంబంధిత నోటీసు తీసుకెళ్లి అధికారిని వివరాలు అడగండి."]],verify_first:[["Ask the official channel to verify the payment status and reason.","చెల్లింపు స్థితి, కారణం అధికారికంగా తెలుసుకోండి."],["Do not assume eligibility, cause or a required visit.","అర్హత, కారణం లేదా తప్పనిసరి సందర్శన అని ఊహించవద్దు."]]};
  const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short',hour12:false}).format(new Date())+' IST';
  const details=[`Previous payment / గత చెల్లింపు: ${f.previousPayment==='received'?'Received / వచ్చింది':f.previousPayment==='not_received'?'Not received / రాలేదు':'Unknown / తెలియదు'}`,`Notice / నోటీసు: ${f.notice==='available'?'Available / ఉంది':f.notice==='unavailable'?'Unavailable / లేదు':'Unknown / తెలియదు'}`,route.office&&`Office mentioned / కార్యాలయం: ${route.office==='bank'?'Bank / బ్యాంకు':'Secretariat / సచివాలయం'}`,f.locality&&`Locality / ప్రాంతం: ${f.locality}`,f.beneficiaryRelation&&`Relation / సంబంధం: ${f.beneficiaryRelation}`,f.documentSummary&&`Citizen-approved readback / పత్ర సారాంశం: ${f.documentSummary}`].filter(Boolean).join('\n');
  const common=`Citizen reports an interrupted ${f.pensionType.replaceAll('_',' ')} pension. Reported missed months: ${duration}. No cause has been confirmed.`;
  const tel=`లబ్ధిదారు ${telType} పెన్షన్ గురించి సమస్య తెలిపారు. ${telDuration}. కారణం ఇంకా నిర్ధారణ కాలేదు. ఇది ముసాయిదా మాత్రమే; నమోదు కాలేదు.`;
  const ask={remote_grievance_assistance:'Please register or guide a grievance and verify payment status.',prepared_visit_candidate:`Please clarify the notice and verify whether a visit to the ${route.office} is required.`,verify_first:'Please verify the reason and advise the appropriate next step.'}[route.route];
  const qualifierTe={remote_grievance_assistance:'దూరం నుంచే సహాయం ప్రయత్నించవచ్చు. సమస్య పరిష్కారం లేదా సందర్శన అవసరం ఉండదని హామీ లేదు.',prepared_visit_candidate:'వెళ్లే ముందు అధికారిక సూచన, కార్యాలయం నిర్ధారించండి. సందర్శన తప్పనిసరి అని నిర్ధారణ కాలేదు.',verify_first:'కారణం తెలియకపోతే అధికారిక నిర్ధారణ పొందండి.'}[route.route];
  const askTe={remote_grievance_assistance:'ఫిర్యాదు నమోదు చేయడానికి సహాయం చేసి చెల్లింపు వివరాలు పరిశీలించండి.',prepared_visit_candidate:'నోటీసు వివరాలు, కార్యాలయానికి రావాల్సిన అవసరం నిర్ధారించండి.',verify_first:'కారణం నిర్ధారించి తదుపరి చర్య తెలియజేయండి.'}[route.route];
  return {status:'draft_not_submitted',revision:state.revision,route:route.route,date,title:labels[route.route],english:`${common} ${ask} Draft only; not submitted.`,telugu:`${tel} ${askTe}`,details,checklist:check[route.route],operatorSlip:`${date} | ${labels[route.route].join(' / ')}\n${common}\n${tel}\n${ask}\n${askTe}\nPrepared · Not Submitted`,sourceIds:route.sources,channel:route.channel,officialPortal:route.officialPortal,qualifier:route.qualifier,qualifierTe};
}
