import json, urllib.request
from playwright.sync_api import sync_playwright
OK=[];FAIL=[]
def t(n,c,e=''):
    (OK if c else FAIL).append(n); print(('OK     ' if c else 'FALHOU ')+n+('' if c else ' -> '+str(e)))
def rota(route):
    r=route.request
    resp=urllib.request.urlopen(urllib.request.Request('http://localhost:8787', data=r.post_data.encode(), method='POST')).read()
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=resp)
erros=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (360,390,430,520):
        ctx=b.new_context(viewport={'width':w,'height':780}, service_workers='block'); ctx.add_init_script("localStorage.setItem('dp_tour','1')"); pg=ctx.new_page()
        pg.on('pageerror', lambda e: erros.append(str(e))); pg.route('**/script.google.com/**', rota); pg.route('**/fonts.g*/**', lambda r: r.abort())
        pg.goto('http://localhost:8080/index.html'); pg.fill('#lgUser','coord'); pg.fill('#lgPass','Coord1234'); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row')
        t('%dpx: sem rolagem horizontal'%w, pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"), pg.evaluate("document.documentElement.scrollWidth"))
        t('%dpx: 4 colunas no cabeçalho (Concl., Meta/Gap, Play, Técnico)'%w, pg.evaluate("[...document.querySelectorAll('.thead > div')].filter(d=>getComputedStyle(d).display!=='none').length")>=4)
        pg.screenshot(path='shots/prod-%d.png'%w)
        if w==390:
            pg.click('#bnav button[data-a=blk]'); pg.wait_for_timeout(1000)
            n_all=pg.locator('#bLista .os').count()
            pg.fill('#bBusca','status:atrasada'); pg.wait_for_timeout(300); n1=pg.locator('#bLista .os').count()
            t('busca status:atrasada filtra (todas=%d -> %d)'%(n_all,n1), n1==1 and n_all==3)
            pg.fill('#bBusca','tipo:pend'); pg.wait_for_timeout(300)
            t('busca tipo:pend casa o tipo e destaca com <mark>', pg.locator('#bLista .os').count()==3 and pg.locator('#bLista .os-tipo mark').count()>=1, pg.locator('#bLista .os').count())
            pg.fill('#bBusca','pendencia status:agendado'); pg.wait_for_timeout(300)
            t('texto livre + status: combinados', pg.locator('#bLista .os').count()==3)
            pg.fill('#bBusca','status:cancelado'); pg.wait_for_timeout(300)
            t('status inexistente: nenhuma OS', pg.locator('#bLista .os').count()==0)
            pg.fill('#bBusca','tec a1'); pg.wait_for_timeout(300)
            t('busca livre por técnico continua funcionando', pg.locator('#bLista .os').count()==1)
        ctx.close()
    b.close()
print('ERROS DE JS:',erros); print('RESUMO: %d OK, %d FALHAS'%(len(OK),len(FAIL)))
