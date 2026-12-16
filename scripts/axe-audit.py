import json,sys
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:3020';AX='/home/claude/ict-rtv/node_modules/axe-core/axe.min.js'
pages=['/en','/fr','/en/about','/en/radio','/en/tv-shows','/en/news','/en/news/test-article','/en/events','/en/events/demo-event','/en/podcasts','/en/music','/en/team','/en/media-services','/en/quote-request','/en/contact','/admin']
seen={}
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1280,'height':800})
    for u in pages:
        pg.goto(B+u,wait_until='networkidle')
        for y in range(0,3000,500):pg.evaluate(f'window.scrollTo(0,{y})');pg.wait_for_timeout(150)
        pg.evaluate('window.scrollTo(0,0)');pg.wait_for_timeout(1800)  # let reveals/count-ups settle
        pg.add_script_tag(path=AX)
        r=pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0].target.join(' '),h:v.nodes[0].html.slice(0,110),s:(v.nodes[0].any[0]||{}).message||''})))")
        print(u,'->',len(r),'violation types')
        for v in r:
            k=v['id']+'|'+v['t']
            if k in seen:continue
            seen[k]=1;print('   ',v['impact'],v['id'],'x%d'%v['n'],'|',v['t'],'|',v['h'],'|',v['s'][:90])
    b.close()
