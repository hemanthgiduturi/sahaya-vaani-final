"""Optional Chromium smoke test; requires playwright Python and chromium. No provider calls.
Run from repo root: python eval/browser-smoke.py
Uses a local test harness, not Express; speech synthesis is stubbed, not assessed.
"""
import subprocess,time,urllib.request,os
from playwright.sync_api import sync_playwright
p=subprocess.Popen(['node','eval/smoke-server.mjs'])
try:
 for _ in range(30):
  try: urllib.request.urlopen('http://127.0.0.1:8091/',timeout=1);break
  except Exception:time.sleep(.1)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  context.add_init_script("""Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{},speak:u=>setTimeout(()=>u.onend?.(),10)}}); Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});""")
  page=context.new_page();page.on('pageerror',lambda e:print('PAGE ERROR:',e));page.goto('http://127.0.0.1:8091/');page.locator('#allow').click();page.locator('#handle').click();
  for i,t in enumerate(['old age','2 months','వచ్చింది','లేదు','phone','అవును']):
   page.locator('#typed').fill(t);page.locator('#assist button').click();page.wait_for_function(f"JSON.parse(document.querySelector('#fields').textContent).{['pensionType','missedMonths','previousPayment','notice','preference','preference'][i]} !== null");page.wait_for_timeout(150)
  page.wait_for_function("!document.querySelector('#print').disabled");print('PASS: real frontend + core fallback completes draft');
  page.wait_for_function("navigator.serviceWorker.controller !== null");page.wait_for_timeout(300)
  context.set_offline(True);page.wait_for_function("document.querySelector('#network').textContent.includes('offline')");page.reload(wait_until='domcontentloaded');page.wait_for_function("!document.querySelector('#print').disabled");assert 'Prepared' in page.locator('#route').text_content();print('PASS: cached shell and confirmed draft survive offline reload');
  context.set_offline(False);page.locator('#handle').click();page.locator('#erase').click();page.wait_for_function("document.querySelector('#print').disabled");page.reload(wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#consent').open");assert page.locator('#print').is_disabled();print('PASS: local case deletion survives reload');browser.close()
finally:
 p.terminate();p.wait()
