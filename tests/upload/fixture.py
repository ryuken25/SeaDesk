"""Offline DOM fixture, not an authenticated transfer. Requires Playwright + Chrome."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = '''<div class="upload-page-wrap"><div class="head-box"><button class="tab-item active">Apps</button><button class="tab-item" onclick="this.previousElementSibling.classList.remove('active');this.classList.add('active')">Files</button></div><input type=file><div class="file-list-box"></div></div><script>let hits=0;document.querySelector('input').onchange=e=>{let row=document.createElement('div');row.className='file-item';row.innerHTML='<span class="name"></span><button class="status-icon">Send</button>';row.firstChild.textContent=e.target.files[0].name;row.lastChild.onclick=()=>hits++;document.querySelector('.file-list-box').append(row)}</script>'''
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    page.route('**/*', lambda route: route.fulfill(body=HTML,content_type='text/html'))
    page.add_init_script(path=ROOT/'src/files-drop.js')
    page.goto('https://cloud.seaphone.net/upload?key=mobileSn_123_test')
    page.evaluate("sessionStorage.setItem('mobileSn_123_test', JSON.stringify(['mock']))")
    def drop(name):
        page.evaluate('name=>{let dt=new DataTransfer();dt.items.add(new File(["test"],name));document.dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer:dt}));}',name)
    drop('fixture.txt'); page.wait_for_function('hits===1'); assert page.locator('.active').inner_text()=='Files'
    drop('fixture.txt'); page.wait_for_timeout(250); assert page.evaluate('hits')==1
    page.evaluate("sessionStorage.setItem('mobileSn_123_test', JSON.stringify(['a','b']))")
    drop('second.txt'); page.wait_for_timeout(250); assert page.locator('.file-item').count()==1
    browser.close()
print('PASS: Files selected, exactly one start; duplicate name and multiple devices blocked (offline).')
