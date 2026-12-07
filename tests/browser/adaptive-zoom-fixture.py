"""Isolated Chromium QA: production zoom controller, markup and relevant CSS.
Run from a checkout with Playwright installed:
  python tests/browser/adaptive-zoom-fixture.py
No HTTP server or network access; this is not a full application E2E test.
"""
from pathlib import Path
import json
import os
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2] / 'gallery-v4'
css = (root / 'gallery.css').read_text()
base = css[css.index('.gallery-controls{position:fixed'):css.index('/* The guide is a compact, single demonstration')]
base += '\n' + '\n'.join(line for line in css.splitlines() if line.startswith('@media(max-width:400px) and (hover:hover){.gallery-controls{top:'))
dock = (root / 'components/dock.css').read_text()
base += '\n' + '\n'.join(line for line in dock.splitlines() if line.startswith(('#language.language-switch{position:fixed', '#language.language-switch button{position:relative')))
source = (root / 'index.html').read_text()
markup = source[source.index('<div id="gallery-controls"'):source.index('<dialog id="gallery-guide"')].replace(' hidden>', '>', 1)
module = (root / 'components/adaptive-zoom.mjs').read_text()
style = (root / 'components/adaptive-zoom.css').read_text()
harness = """
const $=s=>document.querySelector(s),galleryControls=$('#gallery-controls'),zoomOpen=$('#zoom-pill-open'),zoomTrack=$('#zoom-pill-content'),zoomItems=zoomTrack.querySelector('.zoom-pill-items');
let time=0,id=0,zoomClicks=0,held=false,quiet=false;const jobs=new Map();
function renderZoomPill(state){const compact=state==='compact';galleryControls.dataset.zoomState=state;zoomTrack.inert=compact;zoomOpen.setAttribute('aria-expanded',String(!compact));}
const zoomPill=createAdaptiveZoom({onState:renderZoomPill,now:()=>time,setTimer:(fn,ms)=>{jobs.set(++id,{fn,time:time+ms});return id;},clearTimer:k=>jobs.delete(k)});renderZoomPill(zoomPill.state());zoomOpen.hidden=false;
function syncZoomPill(){zoomPill.setContext({active:true,visible:!quiet,blocked:held||galleryControls.contains(document.activeElement)});}
function measureZoomTrack(){const w=zoomItems.getBoundingClientRect().width;if(w>0)galleryControls.style.setProperty('--zoom-track-width',Math.ceil(w)+'px');}
new ResizeObserver(measureZoomTrack).observe(zoomItems);
zoomOpen.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!e.buttons)zoomPill.hover();});zoomOpen.addEventListener('pointerleave',()=>zoomPill.cancelHover());
zoomOpen.addEventListener('click',()=>{zoomPill.intent();const first=[...zoomItems.querySelectorAll('button')].find(b=>!b.disabled&&b.getClientRects().length);first?.focus({preventScroll:true});syncZoomPill();});
galleryControls.addEventListener('focusin',e=>{if(e.target===zoomOpen&&zoomOpen.matches(':focus-visible'))zoomPill.intent();syncZoomPill();});galleryControls.addEventListener('focusout',()=>queueMicrotask(syncZoomPill));
for(const el of zoomItems.querySelectorAll('button'))el.addEventListener('click',()=>zoomClicks++);
function advance(ms){const end=time+ms;for(;;){const next=[...jobs].sort((a,b)=>a[1].time-b[1].time)[0];if(!next||next[1].time>end)break;time=next[1].time;jobs.delete(next[0]);next[1].fn();}time=end;}
window.qa={advance,explore:()=>zoomPill.explore({distance:48}),state:zoomPill.state,clicks:()=>zoomClicks,hold:b=>{held=b;syncZoomPill()},stage:()=>$('#stage').focus(),quiet:b=>{quiet=b;galleryControls.inert=b;syncZoomPill()}};syncZoomPill();
"""
html = ('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'
        '*{box-sizing:border-box}:root{--ink:#292724;--sans:Arial,sans-serif;--motion-ease:cubic-bezier(.58,0,.22,1);--motion-selector:560ms}'
        'body{margin:0;background:#e9e5dd}button{cursor:pointer}[hidden]{display:none!important}'
        + base + '#stage{position:fixed;bottom:0;left:0;right:0;height:70vh}' + style
        + '</style></head><body>' + markup
        + '<div id="language" class="language-switch"><button>DE</button><button>EN</button></div><div id="stage" tabindex="0"></div>'
        + '<script type="module">' + module + harness + '</script></body></html>')
results = []
with sync_playwright() as p:
    executable = os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=executable, headless=True, args=['--no-sandbox'])
    for w,h,touch,reduced in [(320,568,False,False),(390,844,False,False),(521,750,False,False),(1440,900,False,False),(2560,1080,False,True),(320,568,True,True),(390,844,True,False),(401,844,True,False),(844,390,True,False)]:
        ctx = browser.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,reduced_motion='reduce' if reduced else 'no-preference')
        page = ctx.new_page()
        page.set_content(html)
        page.wait_for_function('window.qa')
        page.wait_for_timeout(50)
        if not touch:
            page.mouse.move(w-10,h-10)
        def geom():
            return page.evaluate("""()=>{let p=document.querySelector('#gallery-controls'),l=document.querySelector('#language'),t=document.querySelector('#zoom-pill-content'),a=p.getBoundingClientRect(),b=l.getBoundingClientRect(),r=t.getBoundingClientRect();return {x:a.x,y:a.y,w:a.width,right:a.right,overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,track:r.width,content:document.querySelector('.zoom-pill-items').getBoundingClientRect().width,buttons:[...p.querySelectorAll('button')].filter(e=>e.getClientRects().length).map(e=>({id:e.id,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,right:e.getBoundingClientRect().right}))}}""")
        expanded = geom()
        assert not expanded['overlap'] and expanded['right']<=w+.5 and expanded['track']+1>=expanded['content'], (w,touch,expanded)
        if touch:
            assert all(x['w']>=48 and x['h']>=48 for x in expanded['buttons']), expanded
        page.evaluate('qa.explore();qa.advance(11999)')
        assert page.evaluate('qa.state()')=='expanded-active'
        page.evaluate('qa.hold(true);qa.advance(1)')
        assert page.evaluate('qa.state()')=='expanded-active'
        page.evaluate('qa.hold(false)')
        assert page.evaluate('qa.state()')=='compact'
        if not reduced:
            page.wait_for_timeout(230)
            mid=geom()['w']
            assert 98<mid<expanded['w'], (w,touch,mid,expanded)
        page.wait_for_timeout(760 if not reduced else 20)
        compact=geom()
        assert abs(compact['w']-98)<1.5 and abs(compact['x']-expanded['x'])<.5, (w,touch,compact)
        assert page.locator('#zoom-pill-content').evaluate('(e)=>e.inert')
        if touch:
            page.locator('#zoom-pill-open').tap()
        else:
            page.locator('#zoom-pill-open').hover()
            page.evaluate('qa.advance(179)')
            assert page.evaluate('qa.state()')=='compact'
            page.evaluate('qa.advance(1)')
        assert page.evaluate('qa.state()')=='expanded-active' and page.evaluate('qa.clicks()')==0
        page.wait_for_timeout(760 if not reduced else 20)
        reopened=geom()
        assert abs(reopened['w']-expanded['w'])<1.5, (w,touch,expanded,reopened)
        page.evaluate('qa.stage()')
        page.evaluate('qa.advance(12000)')
        page.wait_for_timeout(760 if not reduced else 20)
        assert page.evaluate('qa.state()')=='compact'
        if not touch:
            page.keyboard.press('Shift+Tab')
            for _ in range(5):
                if page.evaluate('document.activeElement.id')=='zoom-pill-open':
                    break
                page.keyboard.press('Shift+Tab')
            assert page.evaluate('document.activeElement.id')=='zoom-pill-open'
            assert page.evaluate('qa.state()')=='expanded-active'
        results.append({'viewport':[w,h],'touch':touch,'reduced':reduced,'expanded':round(expanded['w'],1),'compact':round(compact['w'],1),'anchor':round(compact['x'],1),'result':'pass'})
        ctx.close()
    browser.close()
print(json.dumps(results,indent=2))
