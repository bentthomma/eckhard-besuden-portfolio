"""Isolated browser reproduction, not an end-to-end test of the deployed site.
Dependencies: Playwright, Pillow, installed Chromium. Set CHROMIUM_PATH if needed.
"""
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
from pathlib import Path
import os
html=Path(__file__).with_name('motion-fixture.html').read_text(encoding='utf8')
checks=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in [(320,568),(390,844),(844,390),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h})
        page.set_content(html)
        page.evaluate("() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime=0; } }")
        im=Image.open(BytesIO(page.screenshot())).convert('RGB')
        for x,y in [(1,1),(w-2,1),(1,h-2),(w-2,h-2)]: assert max(im.getpixel((x,y)))<30,(w,h,x,y,im.getpixel((x,y)))
        page.evaluate("() => { for(const a of document.getAnimations()) {a.currentTime=950;} }")
        im=Image.open(BytesIO(page.screenshot())).convert('RGB')
        for x,y in [(1,1),(w-2,1),(1,h-2),(w-2,h-2)]: assert min(im.getpixel((x,y)))>230,(w,h,x,y,im.getpixel((x,y)))
        checks.append(f'{w}x{h}: dark corners at 0 ms, canvas covers corners at 950 ms')
        page.close()
    page=browser.new_page(viewport={'width':390,'height':844})
    page.set_content(html)
    page.wait_for_function('performance.now()-window.start >= 1100')
    v0=float(page.locator('.preview-wordmark').evaluate('(e)=>getComputedStyle(e).opacity'))
    page.evaluate('window.adopt()');page.wait_for_timeout(25)
    v1=float(page.locator('.preview-wordmark').evaluate('(e)=>getComputedStyle(e).opacity'))
    assert .1<v0<.9 and v1>=v0-.05 and v1-v0<.3,(v0,v1)
    checks.append(f'WAAPI reparenting: opacity {v0:.3f} -> {v1:.3f}, no reset')
    page.mouse.click(195,422)
    assert page.locator('#canvas-veil').count()==0
    assert page.locator('.preview-wordmark').evaluate('(e)=>getComputedStyle(e).opacity')=='1'
    assert page.locator('.dock-pill').evaluate('(e)=>getComputedStyle(e).opacity')=='1'
    checks.append('Pointer input cancels reveal; identity and dock visible immediately')
    page.close()
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    page.set_content(html)
    assert page.locator('#canvas-veil').count()==0
    assert page.locator('.preview-wordmark').evaluate('(e)=>getComputedStyle(e).opacity')=='1'
    checks.append('Reduced Motion immediately renders final state')
    browser.close()
print('\n'.join(checks)); print(f'{len(checks)}/{len(checks)} fixture checks passed')
