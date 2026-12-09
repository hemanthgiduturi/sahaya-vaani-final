import test from 'node:test';
import assert from 'node:assert/strict';
import {createCase,updateCase,nextQuestion,recommend,confirmCase,prepareDraft} from './engine.mjs';
const base={pensionType:'old_age',missedMonths:1,previousPayment:'received',notice:'unavailable',preference:'remote'};
const ready=(extra={})=>updateCase(createCase(),{...base,...extra});
const notice={notice:'available',noticeInstruction:'contact_office',instructionOffice:'bank',evidence:'document_readback_confirmed'};
const tests=[
['fresh case asks pension type',()=>assert.equal(nextQuestion(createCase()),'pensionType')],
['multi-field patch skips answered questions',()=>assert.equal(nextQuestion(updateCase(createCase(),{pensionType:'old_age',missedMonths:2})),'previousPayment')],
['all required fields complete',()=>assert.equal(nextQuestion(ready()),null)],
['remote route is assistance only',()=>assert.equal(recommend(ready()).route,'remote_grievance_assistance')],
['never claims registration',()=>assert.equal(recommend(ready()).governmentSubmission,'not_submitted')],
['never infers confirmed cause',()=>assert.equal(recommend(ready()).causeStatus,'unknown')],
['unknown duration requests verification',()=>assert.equal(recommend(ready({missedMonths:'unknown'})).route,'verify_first')],
['unknown prior payment requests verification',()=>assert.equal(recommend(ready({previousPayment:'unknown'})).route,'verify_first')],
['unknown pension type requests verification',()=>assert.equal(recommend(ready({pensionType:'unknown'})).route,'verify_first')],
['document available asks instruction',()=>assert.equal(nextQuestion(ready({notice:'available'})),'noticeInstruction')],
['office notice asks office when absent',()=>assert.equal(nextQuestion(ready({notice:'available',noticeInstruction:'contact_office'})),'instructionOffice')],
['confirmed readback produces candidate, not obligation',()=>{let r=recommend(ready(notice));assert.equal(r.route,'prepared_visit_candidate');assert.match(r.qualifier,/not guaranteed/);}],
['citizen-reported office instruction requires verification',()=>assert.equal(recommend(ready({...notice,evidence:'citizen_report'})).route,'verify_first')],
['unsupported office cannot produce specific visit route',()=>assert.equal(recommend(ready({...notice,instructionOffice:'other'})).route,'verify_first')],
['unclear notice requires verification',()=>assert.equal(recommend(ready({notice:'available',noticeInstruction:'unknown'})).route,'verify_first')],
['unknown preference requires clarification',()=>assert.equal(recommend(ready({preference:'unknown'})).route,'verify_first')],
['visit preference alone does not establish office',()=>assert.equal(recommend(ready({preference:'visit'})).route,'verify_first')],
['document correction invalidates evidence',()=>assert.equal(updateCase(ready(notice),{instructionOffice:'secretariat'}).fields.evidence,'none')],
['removing notice clears obsolete instruction',()=>assert.equal(updateCase(ready(notice),{notice:'unavailable'}).fields.noticeInstruction,null)],
['reject unsupported sensitive fields',()=>assert.throws(()=>updateCase(createCase(),{aadhaar:'123456789012'}))],
['reject unbounded duration',()=>assert.throws(()=>ready({missedMonths:999}))],
['reject arbitrary unsupported stop code',()=>assert.throws(()=>updateCase(createCase(),{stopCode:'NPCI'}))],
['no draft before confirmation',()=>assert.throws(()=>prepareDraft(ready()))],
['confirmed draft is bilingual and unsubmitted',()=>{let d=prepareDraft(confirmCase(ready()));assert.equal(d.status,'draft_not_submitted');assert.match(d.telugu,/నమోదు కాలేదు/);assert.match(d.english,/No cause has been confirmed/);}],
['correction invalidates prior confirmation',()=>assert.throws(()=>prepareDraft(updateCase(confirmCase(ready()),{missedMonths:2})))],
['cannot confirm incomplete case',()=>assert.throws(()=>confirmCase(createCase()))],
['no-op patch preserves revision',()=>{let s=ready();assert.equal(updateCase(s,{missedMonths:1}),s);}],
['serialization restores pure case state',()=>assert.deepEqual(JSON.parse(JSON.stringify(ready(notice))),ready(notice))]
];
for(const [name,fn] of tests)test(name,fn);
