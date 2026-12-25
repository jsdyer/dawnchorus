"""CI-only Chromium flow at a project subpath; fixtures are clearly test-only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import io,json,shutil,tempfile,threading,wave
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass

def fixture():
 rows=[]
 for num,coast in [(1,'pacific'),(2,'atlantic'),(3,'pacific')]:
  rows.append({'id':f'XC{num}','species':'Turdus migratorius','common_name':'American Robin','coast':coast,'province':'British Columbia' if coast=='pacific' else 'Nova Scotia','location':'TEST FIXTURE <img src=x onerror=alert(1)>','recordist':'Test fixture recordist','recorded_at':'2024-05-17','recorded_time':'06:15','uploaded_at':'2024-06-01','quality':'A' if num==3 else 'B','sound_type':'call' if num==3 else 'song','length':'0:20','source_url':f'https://xeno-canto.org/{num}','licence_url':'https://creativecommons.org/licenses/by-nc-sa/4.0/','audio_url':f'https://xeno-canto.org/{num}/download','remarks':'TEST FIXTURE — not a published observation'})
 return {'schema':1,'tool':'dawnchorus','status':'ready','records':rows,'captured_at':'2026-01-01T00:00:00Z','checked_at':'2026-01-02T00:00:00Z','coverage':'CI TEST FIXTURE','sources':[],'warnings':[]}

def audio_fixture():
 # A generated 400 Hz tone, never sourced from a recording or bundled in the app.
 buffer=io.BytesIO()
 with wave.open(buffer,'wb') as wav:
  wav.setparams((1,1,8000,0,'NONE','uncompressed'))
  wav.writeframes((bytes([124])*10+bytes([132])*10)*400*12)
 return buffer.getvalue()

def check_players(page,requests):
 assert not requests, 'Rendering metadata must not fetch audio'
 players=page.locator('audio')
 for index,xc in [(0,'XC3'),(1,'XC2')]:
  player=players.nth(index)
  player.evaluate("a => {a.muted=true}")
  if index==0:player.evaluate("a => a.play()")
  else:page.locator('#play-atlantic').click()
  page.wait_for_function("i => document.querySelectorAll('audio')[i].currentTime > 0.1",arg=index,timeout=5000)
  assert 'Listening to '+xc in page.locator('.clip-status').nth(index).inner_text()
  assert players.nth(1-index).evaluate('a => a.paused')
  if index==0:
   assert set(requests)=={'https://xeno-canto.org/3/download'}
 assert 'Paused · XC3' in page.locator('.clip-status').first.inner_text()
 assert page.locator('#play-pacific').get_attribute('aria-label').startswith('Play Pacific')
 shortcut=page.locator('#play-atlantic')
 assert shortcut.get_attribute('aria-label').startswith('Pause Atlantic')
 shortcut.click()
 page.wait_for_function("document.querySelector('#play-atlantic').ariaLabel.startsWith('Play ')")
 assert players.last.evaluate('a => a.paused')
 shortcut.click()
 page.wait_for_function("!document.querySelectorAll('audio')[1].paused")
 page.get_by_label('Choose pacific recording').select_option('XC1')
 assert players.last.evaluate('a => a.paused')
 assert players.first.get_attribute('src')=='https://xeno-canto.org/1/download'
 assert 'XC1' in page.locator('#play-pacific').inner_text()
 # The third request is deliberately blocked. Check a genuine media error.
 players.first.evaluate("a => {a.muted=true; return a.play().catch(()=>{})}")
 page.wait_for_function("document.querySelector('audio').error && document.querySelector('.clip-status').textContent.includes('did not load')",timeout=5000)
 assert page.get_by_role('link',name='Listen on xeno-canto · XC1').get_attribute('href')=='https://xeno-canto.org/1'
 assert page.locator('#play-pacific').is_disabled()
 assert page.locator('#player-info a').get_attribute('href')=='https://xeno-canto.org/1'
 assert set(requests)=={f'https://xeno-canto.org/{n}/download' for n in (1,2,3)}

def main():
 shots=ROOT/'browser-checks';shots.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory() as temp:
  shutil.copytree(ROOT/'dist',Path(temp)/'example-tool')
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temp));threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
   with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_BIN'));page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/assets/tool-metrics.js',lambda route:route.fulfill(status=200,body=''))
    media_requests=[]
    tone=audio_fixture()
    def serve_media(route):
     media_requests.append(route.request.url)
     if route.request.url in ('https://xeno-canto.org/3/download','https://xeno-canto.org/2/download'):
      route.fulfill(status=200,content_type='audio/wav',body=tone)
     else:
      route.abort()
    page.route('https://xeno-canto.org/**',serve_media)
    page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/');page.wait_for_function("document.querySelector('#notice').textContent !== 'Loading the saved recording collection…'")
    base=page.url
    for w in (320,1100):
     page.set_viewport_size({'width':w,'height':870})
     page.goto(base+'?turn=BC.NS.BCCH.WTSP&period=long#opposites')
     page.locator('#turn-answer').wait_for()
     assert 'reverse' in page.inner_text('#turn-answer')
     assert page.locator('#turn-birds b').all_text_contents()==['−1.04%','+2.46%','+2.48%','−2.43%']
     page.locator('#turn-short').click()
     assert '3 of 4' in page.inner_text('#turn-answer')
     page.reload()
     page.locator('#turn-answer').wait_for()
     assert '3 of 4' in page.inner_text('#turn-answer')
     page.locator('#opposites summary').click()
     assert page.locator('#turn-proof li').count()==4 and '130 routes' in page.inner_text('#turn-proof')
     page.locator('#turn-next').click()
     assert 'BC.NS.BCCH.WTSP' not in page.url
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':1280,'height':1000})
    page.goto(base)
    page.wait_for_function("document.querySelector('#notice').textContent !== 'Loading the saved recording collection…'")
    if page.locator('#bird option').count()>1:
     chosen=page.locator('#bird option').last.get_attribute('value')
     page.select_option('#bird',chosen)
     assert page.inner_text('#selected-scientific')==chosen and 'bird=' in page.url
     from urllib.parse import urlsplit, parse_qs
     dest=urlsplit(page.locator('#reports').get_attribute('href'))
     assert dest.path=='/hotspotledger/' and parse_qs(dest.query)['bird']==[chosen]
     page.reload()
     page.wait_for_function("bird => document.querySelector('#bird').value === bird",arg=chosen)
     page.locator('#next-bird').click()
     assert page.input_value('#bird')==page.locator('#bird option').first.get_attribute('value')
     page.locator('#previous-bird').click()
     assert page.input_value('#bird')==chosen
    assert page.locator('h1').inner_text().replace('\n',' ').strip()=='Dawn Chorus.'
    page.locator('#import-file').set_input_files({'name':'ci-fixture.json','mimeType':'application/json','buffer':json.dumps(fixture()).encode()})
    page.wait_for_function("document.querySelector('#import-status').textContent.includes('Opened ci-fixture.json')")
    assert page.locator('#reports').is_hidden()
    assert page.input_value('#bird')=='Turdus migratorius'
    assert page.locator('#selected-name').inner_text()=='American Robin';assert page.locator('img').count()==0
    assert page.locator('audio').count()==2;assert page.locator('audio').first.get_attribute('preload')=='none'
    assert page.locator('audio').first.get_attribute('src')=='https://xeno-canto.org/3/download'
    assert page.locator('#previous-bird').is_disabled() and page.locator('#next-bird').is_disabled()
    assert page.locator('#bird-count').inner_text()=='2 Pacific · 1 Atlantic'
    page.wait_for_selector('#survey-ready')
    page.select_option('#survey-bird','Gavia immer')
    assert 'Direction uncertain' in page.inner_text('#east-trend')
    assert '2014–2024' in page.inner_text('#west-trend')
    page.select_option('#survey-period','Long-term')
    assert '1970–2024' in page.inner_text('#west-trend')
    page.select_option('#survey-period','Short-term')
    original=page.url
    detections=b'Scientific name,Confidence,File\nGavia sp.,0.66,secret.wav\nZonotrichia leucophrys,0.77,secret.wav\n<img src=x>,0.25,secret.wav'
    page.locator('#birdnet').set_input_files({'name':'private.csv','mimeType':'text/csv','buffer':detections})
    page.wait_for_selector('#detection')
    assert 'Unmatched' in page.inner_text('#detection-status') and '0.66' in page.inner_text('#detection-status')
    assert 'secret' not in page.inner_text('#trends')
    assert page.locator('.survey-cards').is_hidden() and page.locator('#survey-listen').is_disabled()
    page.select_option('#survey-bird','Turdus migratorius')
    page.select_option('#detection',index=1)
    assert 'No regional estimate' in page.inner_text('#east-trend')
    assert not page.locator('#east-trend .trend-dot').count()
    page.select_option('#detection',index=2)
    assert page.locator('img').count()==0
    page.select_option('#detection',index=0)
    assert page.input_value('#survey-bird')=='Turdus migratorius'
    assert page.url==original and not media_requests
    page.locator('#survey-listen').click()
    assert page.input_value('#bird')=='Turdus migratorius' and not media_requests
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('#birdnet-clear').click()
    assert page.locator('#detections').is_hidden()
    page.set_viewport_size({'width':1280,'height':1000})
    page.locator('#paired').check()
    check_players(page,media_requests)
    page.locator('#sound').select_option('call');assert page.locator('#empty').is_visible();assert page.locator('#duet').is_hidden()
    page.locator('#paired').uncheck();assert page.locator('#play-atlantic').is_disabled();assert page.locator('#play-pacific').is_enabled()
    assert page.locator('.recording-card').count()==2;assert 'No matching recording' in page.locator('.recording-card.atlantic').inner_text()
    page.locator('#reset').click();page.locator('#quality').select_option('a');assert page.locator('#empty').is_visible();page.locator('#reset').click();page.locator('#search').fill('not-a-bird');assert page.locator('#empty').is_visible();page.locator('#reset').click()
    with page.expect_download() as event:page.locator('#export-csv').click()
    assert event.value.suggested_filename=='dawnchorus-recordings.csv'
    with page.expect_download() as event:page.locator('#export-json').click()
    assert event.value.suggested_filename=='dawnchorus-snapshot.json'
    page.locator('#import-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"schema":2}'})
    page.wait_for_function("document.querySelector('#import-status').textContent.includes('Choose a Dawn Chorus')")
    assert 'Choose a Dawn Chorus' in page.locator('#import-status').inner_text();assert page.locator('#selected-name').inner_text()=='American Robin'
    page.screenshot(path=str(shots/'desktop.png'),full_page=True);page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');page.locator('#month').select_option('06');assert page.locator('#empty').is_visible();page.locator('#reset').click();page.screenshot(path=str(shots/'mobile.png'),full_page=True)
    page.locator('#restore').click();assert page.locator('#restore').is_hidden();assert not errors,errors;browser.close()
   print('Browser checks passed: local import, bird navigation, native and shortcut audio playback with synthetic media, source failure, pair selection, safe source text, filtering, export, reset and mobile layout')
  finally:server.shutdown()
if __name__=='__main__':main()
