# Teste de tela rápido (Playwright), usado também na verificação automática do GitHub:
#   node testes-locais/server.js  &  python3 -m http.server 8080  &  python3 testes-locais/ui-smoke.py
import json, sys, urllib.request
from playwright.sync_api import sync_playwright
OK, FAIL, erros = [], [], []
def t(n, c, e=''):
    (OK if c else FAIL).append(n); print(('OK     ' if c else 'FALHOU ') + n + ('' if c else ' -> ' + str(e)))
def rota(route):
    r = route.request
    resp = urllib.request.urlopen(urllib.request.Request('http://localhost:8787', data=r.post_data.encode(), method='POST')).read()
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=resp)
with sync_playwright() as p:
    b = p.chromium.launch()
    for login, senha, w in (('coord', 'Coord1234', 1366), ('supa', 'SupA1234', 390), ('ta1', 'Tec1A1234', 390)):
        for esq in ('light', 'dark'):
            tag = '%s %dpx %s' % (login, w, esq)
            ctx = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block', color_scheme=esq); pg = ctx.new_page()
            pg.on('pageerror', lambda e, tg=tag: erros.append(tg + ': ' + str(e)))
            pg.route('**/script.google.com/**', rota); pg.route('**/fonts.g*/**', lambda r: r.abort())
            pg.goto('http://localhost:8080/index.html'); pg.evaluate("localStorage.setItem('dp_tour','1')")
            fundo = pg.evaluate("getComputedStyle(document.querySelector('#login .ln-card')).backgroundColor")
            t(tag + ': login segue o tema', (fundo in ('rgb(255, 255, 255)',)) == (esq == 'light'), fundo)
            pg.fill('#lgUser', login); pg.fill('#lgPass', senha); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row', state='attached'); pg.wait_for_timeout(1500)
            t(tag + ': sem rolagem lateral', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            t(tag + ': nenhum minigráfico inventado', pg.evaluate("document.querySelectorAll('.spark[data-seed]').length") == 0)
            if login == 'ta1':
                pg.wait_for_selector('#proxOS:not([hidden])', timeout=8000)
                t(tag + ': cartão Próxima OS com protocolo e rota', pg.locator('#proxOS .px-prot').count() == 1 and pg.locator('#proxOS .px-rota').count() == 1)
            else:
                t(tag + ': minigráfico real aparece (OS concluídas)', pg.evaluate("!document.querySelector('#kpisV .spark.serie[data-serie=c]').hidden && document.querySelectorAll('#kpisV .spark.serie[data-serie=c] rect').length === 7"))
                pg.evaluate("document.querySelector('[data-tab=det]').click()"); pg.wait_for_selector('#curvaBox svg', timeout=8000)
                t(tag + ': curva do dia na aba Detalhes', pg.locator('#curvaBox polyline.chj').count() == 1)
                pg.evaluate("document.querySelector('[data-tab=geral]').click()")
                if w < 700:
                    top_tec = pg.evaluate("document.getElementById('tecPanel').getBoundingClientRect().top")
                    t(tag + ': lista de técnicos começa na 1ª tela', top_tec < 600, top_tec)
                    cortados = pg.evaluate("[...document.querySelectorAll('#kpisV .kv-tt')].filter(e => e.scrollWidth > e.clientWidth + 1).length")
                    t(tag + ': nomes dos cards inteiros (sem corte lateral)', cortados == 0, cortados)
            if login != 'ta1':
                pg.evaluate("abrirEscala()"); pg.wait_for_timeout(500)
                t(tag + ': Escala abre como página (sem janela por cima)', pg.evaluate("document.body.classList.contains('v-pg') && !document.querySelector('dialog:modal') && telaAtual() === 'esc'"))
            pg.evaluate("abrirBacklog()"); pg.wait_for_selector('#bOs .os', timeout=10000); pg.wait_for_timeout(500)
            if w < 700 and login != 'ta1':
                yl = pg.evaluate("document.getElementById('bLista').getBoundingClientRect().top"); ya = pg.evaluate("document.getElementById('bAnTog').getBoundingClientRect().top")
                t(tag + ': Backlog com a lista antes da análise', yl < ya, (yl, ya))
                t(tag + ': análise recolhida', pg.evaluate("getComputedStyle(document.querySelector('.bsec.an')).display") == 'none')
                pg.click('#bAnTog'); pg.wait_for_timeout(300)
                t(tag + ': análise abre no botão', pg.evaluate("getComputedStyle(document.querySelector('.bsec.an')).display") != 'none')
            zeros = pg.evaluate("Array.from(document.querySelectorAll('#bTipo .brow, #bTipo [class*=row]')).filter(r => /\\b0$/.test(r.textContent.trim())).length")
            t(tag + ': Por tipo sem linhas zeradas', zeros == 0, zeros)
            ctx.close()
    b.close()
t('nenhum erro de JavaScript', not erros, erros)
print('RESUMO: %d OK, %d FALHAS' % (len(OK), len(FAIL)))
sys.exit(1 if FAIL else 0)
