import json, re, urllib.request
from playwright.sync_api import sync_playwright
OK=[];FAIL=[]
def t(nome, cond, extra=''):
    (OK if cond else FAIL).append(nome); print(('OK     ' if cond else 'FALHOU ')+nome+('' if cond else ' -> '+str(extra)))
reqs=[]; erros=[]
def rota(route):
    r=route.request
    reqs.append((r.method, r.url, r.post_data))
    if r.method!='POST': return route.fulfill(status=200, content_type='application/json', body='{"ok":false}')
    resp=urllib.request.urlopen(urllib.request.Request('http://localhost:8787', data=r.post_data.encode(), method='POST')).read()
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=resp)
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':800}, service_workers='block'); ctx.add_init_script("localStorage.setItem('dp_tour','1')")
    pg=ctx.new_page()
    pg.on('console', lambda m: erros.append(m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: erros.append('PAGEERROR '+str(e)))
    pg.route('**/script.google.com/**', rota)
    pg.route('**/fonts.g*/**', lambda r: r.abort())
    pg.goto('http://localhost:8080/index.html'); pg.wait_for_timeout(500)
    t('tela de login aparece', pg.is_visible('#lgForm'))
    t('botão Entrar sempre ativo', pg.is_enabled('#lgBtn'))
    pg.click('#lgBtn'); pg.wait_for_timeout(200)
    t('erro junto ao campo vazio (aria-invalid)', pg.get_attribute('#lgUser','aria-invalid')=='true' and pg.get_attribute('#lgUser','aria-describedby')=='lgUserErr')
    t('foco no primeiro campo com erro', pg.evaluate("document.activeElement.id")=='lgUser')
    t('mensagem geral com role=alert', pg.get_attribute('#lgMsg','role')=='alert' and 'Preencha' in pg.inner_text('#lgMsg'))
    pg.fill('#lgUser','coord'); pg.fill('#lgPass','errada'); pg.click('#lgBtn'); pg.wait_for_timeout(600)
    t('login inválido: mensagem genérica', 'inválidos' in pg.inner_text('#lgMsg'), pg.inner_text('#lgMsg'))
    pg.fill('#lgPass','Coord1234'); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row', timeout=8000)
    t('produção carrega após login', pg.locator('#rows .row').count()==3, pg.locator('#rows .row').count())
    st=pg.evaluate("JSON.stringify({s:Object.assign({},sessionStorage),l:Object.assign({},localStorage)})")
    t('nenhuma senha no aparelho', 'Coord1234' not in st and 'senha' not in st.lower().replace('dp_tok',''), st[:200])
    t('token guardado só na sessão (não marcou Manter conectado)', 'dp_tok' in json.loads(st)['s'] and 'dp_tok' not in json.loads(st)['l'])
    t('todas as chamadas ao servidor são POST', all(m=='POST' for m,u,_ in reqs if 'script.google.com' in u), [(m,u[:60]) for m,u,_ in reqs])
    t('senha nunca vai na URL', not any('senha=' in u or 'login=' in u for m,u,_ in reqs))
    pg.screenshot(path='shots/mobile-390.png', full_page=False)
    # tabela enxuta no celular
    disp=lambda sel: pg.evaluate("s=>getComputedStyle(document.querySelector(s)).display", sel)
    t('celular: colunas Reab/Inst/Pend escondidas', disp('#rows .row > [data-c=ri]')=='none' and disp('#rows .row > [data-c=pend]')=='none')
    t('celular: Meta/Gap visível', disp('#rows .row .c.mg')!='none')
    t('celular: botão de resumo recolhível >= 44px', pg.evaluate("(()=>{const r=document.querySelector('.rs-tg').getBoundingClientRect();return r.width>=44&&r.height>=44})()"))
    pg.click('#rows .row .rs-tg'); pg.wait_for_timeout(100)
    t('resumo abre ao tocar', pg.is_visible('#rows .row .rs') and pg.get_attribute('#rows .row .rs-tg','aria-expanded')=='true')
    # KPIs
    t('KPIs (novo visual): só Concluídos e Gap coloridos; os demais neutros', pg.evaluate("(()=>{const bg=s=>getComputedStyle(document.querySelector(s)).backgroundColor;const neutro=bg('.kpi.plk');return bg('.kpi.ok.dest')!==neutro&&bg('#kGapCard')!==neutro&&bg('.kpi.warn:not(.dest)')===neutro&&bg('.kpi.inst')===neutro})()"))
    # botão atualizar + menu
    t('botão atualizar fora do menu', pg.is_visible('#refBtn') and pg.get_attribute('#refBtn','aria-label')=='Atualizar dados')
    pg.click('#menuBtn'); pg.wait_for_timeout(150)
    secs=pg.locator('#menuTopo .msec').all_inner_texts()
    t('menu em seções Dados/Exibição/Conta', [x.title() for x in secs]==['Dados','Exibição','Conta'], secs)
    pg.screenshot(path='shots/mobile-menu.png')
    pg.keyboard.press('Escape')
    # aviso oficial
    t('aviso de dados não oficiais em 1 linha', pg.is_visible('.ofic-b') and not pg.is_visible('.ofic p'))
    pg.click('.ofic-b'); t('aviso expande', pg.is_visible('.ofic p'))
    # barra inferior
    t('barra inferior: rótulo Filtros na produção', pg.inner_text('#bnFiltroTxt')=='Filtros' and pg.get_attribute('#bnav button.on','aria-current')=='page')
    # filtros: visões
    pg.click('#bnFiltro'); pg.wait_for_selector('#dlgFiltro[open]')
    t('Exportar saiu do diálogo de Filtros', pg.locator('#dlgFiltro #fCsv').count()==0)
    t('fundo travado com diálogo aberto', pg.evaluate("document.body.classList.contains('dlg-trava')"))
    pg.fill('#vsNome','Mes'); pg.select_option('#fPeriodo','mes'); pg.click('#vsSalvar'); pg.wait_for_timeout(700)
    t('visão salva aparece na lista', pg.locator('#vsLista .vs-item').count()==1, pg.inner_text('#vsMsg'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    t('rolagem do fundo liberada ao fechar', not pg.evaluate("document.body.classList.contains('dlg-trava')"))
    t('chip da visão no topo da Produção', pg.is_visible('#vChips .chp'))
    # backlog
    pg.click('#bnav button[data-a=blk]'); pg.wait_for_selector('#blk:visible, body.v-blk', timeout=5000); pg.wait_for_timeout(900)
    t('Backlog: barra mostra Equipes', pg.inner_text('#bnFiltroTxt')=='Equipes')
    t('Backlog: chip Equipes visível na tela', pg.is_visible('#bEqBtn'))
    n0=len(reqs); pg.click('#bEqBtn'); pg.wait_for_selector('#dlgBFiltro[open]')
    pg.locator('#bfBox .mopt:not(.todos)').first.click(); pg.click('#bfForm button[type=submit]'); pg.wait_for_timeout(900)
    corpos=[json.loads(x[2]) for x in reqs[n0:] if x[2]]
    t('filtro de equipe vai ao servidor (sups no POST)', any(c.get('acao')=='backlog' and c.get('sups') for c in corpos), corpos)
    t('contador de equipes ativas', pg.inner_text('#bnCnt')=='1')
    pg.screenshot(path='shots/mobile-backlog.png')
    # modo TV
    pg.click('#bMenuBtn'); pg.click('#bTvBtn'); pg.wait_for_timeout(400)
    t('TV: dica visível nos primeiros segundos', pg.is_visible('#tvDica'))
    pg.keyboard.press('Space'); pg.wait_for_timeout(150)
    t('TV: Espaço pausa e mostra indicador', pg.is_visible('#tvPausa'))
    t('TV: indicador de próxima tela', 'próxima' in pg.inner_text('#tvProx') or pg.inner_text('#tvProx')=='' )
    pg.keyboard.press('Space'); pg.wait_for_timeout(100); t('TV: Espaço retoma', not pg.is_visible('#tvPausa'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); t('TV: Esc sai', not pg.evaluate("document.body.classList.contains('tv')"))
    # recarregar com token: valida com ping
    n1=len(reqs); pg.reload(); pg.wait_for_timeout(1500)
    acoes=[json.loads(x[2]).get('acao') for x in reqs[n1:] if x[2]]
    t('recarregar: valida token com ping e segue logado', acoes[:1]==['ping'] and not pg.is_visible('#lgForm'), acoes)
    # sair
    pg.click('#menuBtn') if not pg.evaluate("document.body.classList.contains('v-blk')") else pg.click('#bMenuBtn')
    pg.click('.hmenu:not([hidden]) .sairbtn'); pg.wait_for_timeout(500)
    t('sair volta ao login e apaga o token', pg.is_visible('#lgForm') and pg.evaluate("sessionStorage.getItem('dp_tok')")is None)
    # desktop
    pg.set_viewport_size({'width':1280,'height':800}); pg.fill('#lgUser','supa'); pg.fill('#lgPass','SupA1234'); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row')
    t('desktop: todas as colunas (Meta/Gap escondida)', pg.evaluate("getComputedStyle(document.querySelector('#rows .row > [data-c=ri]')).display")!='none' and pg.evaluate("getComputedStyle(document.querySelector('#rows .row .c.mg')).display")=='none')
    t('supervisor só vê a própria equipe (2 técnicos)', pg.locator('#rows .row').count()==2, pg.locator('#rows .row').count())
    pg.screenshot(path='shots/desktop-supervisor.png')
    b.close()
print('\nERROS DE CONSOLE:', [e for e in erros if 'fonts' not in e.lower() and 'ERR_FAILED' not in e][:8])
print('RESUMO: %d OK, %d FALHAS'%(len(OK),len(FAIL)))
