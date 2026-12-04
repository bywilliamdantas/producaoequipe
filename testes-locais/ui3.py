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
    for login,senha,w in (('coord','Coord1234',1100),('supa','SupA1234',390),('ta1','Tec1A1234',390)):
        ctx=b.new_context(viewport={'width':w,'height':800}, service_workers='block'); pg=ctx.new_page()
        pg.on('pageerror', lambda e: erros.append(str(e))); pg.route('**/script.google.com/**', rota); pg.route('**/fonts.g*/**', lambda r: r.abort())
        pg.goto('http://localhost:8080/index.html'); pg.fill('#lgUser',login); pg.fill('#lgPass',senha); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row')
        pg.wait_for_selector('#dlgTour[open]', timeout=5000); t(login+': passeio abre no 1º acesso', True)
        pg.click('#tourPular'); pg.reload(); pg.wait_for_selector('#rows .row'); pg.wait_for_timeout(1800)
        t(login+': passeio não repete', not pg.evaluate("document.getElementById('dlgTour').open"))
        pg.click('#menuBtn') if pg.locator('#menuBtn').count() else None
        pg.evaluate("document.getElementById('gestBtn').click()"); pg.wait_for_selector('#gsCorpo .gs-kpi', timeout=8000)
        t(login+': histórico mostra KPIs e gráfico', pg.locator('.gs-kpi').count()==4 and pg.locator('.gs-svg rect').count()==30)
        t(login+': sem rolagem horizontal na página', pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
        pg.wait_for_timeout(600); pg.screenshot(path='shots/gest-%s.png'%login)
        pg.click('#gsAbas button:nth-child(2)'); pg.wait_for_selector('#gsCorpo .gs-tab')
        t(login+': ranking lista técnicos', pg.locator('#gsCorpo .gs-tab tbody tr').count()>=1)
        abas=pg.locator('#gsAbas button').count(); t(login+': abas conforme o perfil (%d)'%abas, abas=={'coord':4,'supa':3,'ta1':2}[login])
        if login=='coord':
            pg.click('#gsAbas button:nth-child(4)'); pg.wait_for_timeout(800); t('auditoria abre', pg.locator('#gsCorpo .perro').count()==0)
            pg.click('#gsAbas button:nth-child(3)'); pg.wait_for_selector('#gsCorpo .acrow, #gsCorpo .pvazio'); t('sessões abre', True)
        pg.click('#gsFechar'); pg.wait_for_function("!document.getElementById('dlgGestao').open")
        pg.evaluate("document.getElementById('exibBtn').click()"); pg.wait_for_selector('#dlgApar[open] [data-fs=g]'); pg.click('[data-fs=g]'); t(login+': texto grande aplicado', pg.evaluate("document.documentElement.classList.contains('fs-g')"))
        pg.click('[data-dens=comp]'); t(login+': densidade compacta', pg.evaluate("document.body.classList.contains('dens-comp')"))
        pg.screenshot(path='shots/apar-%s.png'%login); pg.click('#aparFechar')
        if login=='supa':
            pg.click('#bnav button[data-a=blk]'); pg.wait_for_selector('#bLista .os'); pg.locator('#bLista .os').first.click(); pg.wait_for_selector('#dlgOS[open]')
            pg.wait_for_timeout(800); n0=pg.locator('.gs-com').count()
            pg.fill('#oComTxt','Cliente pediu retorno à tarde'); pg.click('#oComEnv'); pg.wait_for_function('document.querySelectorAll(".gs-com").length==%d'%(n0+1), timeout=6000)
            t('comentário aparece na OS', pg.locator('.gs-com').count()==n0+1)
            pg.fill('#oComTxt','Trocar técnico'); pg.click('#oComReat'); pg.wait_for_function("document.querySelectorAll('.gs-com').length==%d"%(n0+2), timeout=6000)
            t('pedido de troca registrado', pg.locator('.gs-com.reat').count()>=1)
            pg.screenshot(path='shots/os-com.png')
        ctx.close()
    b.close()
print('ERROS DE JS:',erros); print('RESUMO: %d OK, %d FALHAS'%(len(OK),len(FAIL)))
