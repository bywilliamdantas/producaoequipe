#!/usr/bin/env python3
"""
Gera o MANUAL (imagens com bolinhas numeradas + js/manual-dados.js) a partir do painel de verdade.

Como usar (na pasta do projeto):
  node testes-locais/manual/servidor-manual.js &        # dados fictícios na porta 8788
  python3 -m http.server 8080 &                           # serve o painel
  python3 testes-locais/manual/gerar_manual.py [co su ct te] [--so tela1,tela2]

Cada passo do manual declara o seletor do elemento que ele explica. O gerador mede o elemento na tela,
desenha o contorno e o número, e numera o passo com o mesmo número. Passo cujo elemento não existe para o
perfil (ex.: "Quem está logado" para técnico) é descartado sozinho, então imagem e texto nunca se desencontram.
"""
import sys, json, io, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / 'manual' / 'img'
URL = 'http://localhost:8080/index.html'
API = 'http://localhost:8788'
LOGINS = {'co': ('coord', 'Coord1234'), 'su': ('supa', 'SupA1234'), 'ct': ('ctla', 'CtlA1234'), 'te': ('ta1', 'Tec1A1234')}
NOMES = {'co': 'coordenador', 'su': 'supervisor', 'ct': 'controlador', 'te': 'tecnico'}
TODOS = ['co', 'su', 'ct', 'te']
W, H = 390, 844

# ---------------------------------------------------------------- definição das telas
class St:
    def __init__(s, txt, sel=None, roles=None, idx=0, pad=None):
        s.txt, s.sel, s.roles, s.idx = txt, sel, (roles.split() if roles else None), idx
        s.pad = pad if pad is not None else (0 if sel and sel.startswith('#menuTopo ') else 3)
class Frame:
    def __init__(s, arq, leg, setup, steps, comum=False):
        s.arq, s.leg, s.setup, s.steps, s.comum = arq, leg, setup, steps, comum
class Tela:
    def __init__(s, key, grupo, titulo, roles, intro, frames, dica='', intro_por=None):
        s.key, s.grupo, s.titulo, s.roles, s.intro, s.frames, s.dica = key, grupo, titulo, roles.split(), intro, frames, dica

TELAS = []
def T(*a, **k): TELAS.append(Tela(*a, **k))

# ---------------------------------------------------------------- ações reutilizáveis
def nada(pg, r): pass
def menu(pg, r):
    pg.click('#menuBtn'); pg.wait_for_timeout(350)
def blk(pg, r):
    pg.click('#bnav button[data-a=blk]'); pg.wait_for_selector('#bOs .os'); pg.wait_for_timeout(700)
def blk_menu(pg, r):
    blk(pg, r); pg.click('#bMenuBtn'); pg.wait_for_timeout(350)
def filtros(pg, r):
    pg.click('#filtroBtn'); pg.wait_for_selector('#dlgFiltro[open]'); pg.wait_for_timeout(500)
def rolar_lista(pg, r):
    pg.evaluate("document.querySelector('.table').scrollIntoView({block:'start'})"); pg.evaluate("window.scrollBy(0,-70)"); pg.wait_for_timeout(300)
def rolar_para(sel, folga=80):
    def f(pg, r):
        pg.evaluate("(a)=>{const e=document.querySelector(a[0]); if(e){e.scrollIntoView({block:'start'}); window.scrollBy(0,-a[1]);}}", [sel, folga]); pg.wait_for_timeout(350)
    return f
def seq(*fs):
    def f(pg, r):
        for g in fs: g(pg, r)
    return f
def clicar(sel, esperar=None, ms=500):
    def f(pg, r):
        pg.locator(sel).first.click(); pg.wait_for_timeout(ms)
        if esperar: pg.wait_for_selector(esperar, timeout=6000)
    return f
def js(code):
    def f(pg, r): pg.evaluate(code); pg.wait_for_timeout(500)
    return f

# ============================================================ PRIMEIROS PASSOS
T('entrar', 'Primeiros passos', 'Entrar no sistema', 'co su ct te',
  'Cada pessoa tem seu usuário e sua senha. O que você vê depende do seu perfil.',
  [Frame('comum-login', 'Tela de entrada', js("document.getElementById('lgForgot').click()"), [
    St('Digite seu **usuário**.', '#lgUser'),
    St('Digite sua **senha**.', '#lgPass'),
    St('O **olho** mostra ou esconde o que foi digitado.', '#lgEye'),
    St('Marque **Manter conectado** apenas em aparelho seu.', '.ln-keep'),
    St('**Esqueceu a senha?** Toque aqui para ver como pedir uma nova.', '#lgForgot'),
    St('Peça ao seu supervisor (ou ao coordenador): ele gera uma **senha temporária**, mostrada uma única vez.', '#lgHelp'),
    St('Toque em **Entrar**.', '#lgBtn')], comum=True)],
  dica='Em computador ou celular de uso coletivo, não marque Manter conectado e use **Sair** ao terminar.')

T('trocar', 'Primeiros passos', 'Primeiro acesso e senha temporária', 'co su ct te',
  'Depois de uma redefinição, o sistema pede uma senha nova antes de mostrar qualquer dado.',
  [Frame('comum-trocar', 'Troca de senha', js("document.getElementById('dlgTrocar').showModal()"), [
    St('Digite a **senha atual** (a temporária que você recebeu).', '#tsAtual'),
    St('Escolha a **nova senha**: mínimo de 8 caracteres, com letras e números.', '#tsNova'),
    St('**Repita** a nova senha.', '#tsConf'),
    St('Toque em **Salvar nova senha**. Se preferir, **Sair** volta para a tela de entrada.', '#tsBtn')], comum=True)])

def menu_steps(co_su):
    return [
        St('**Quem está logado**: quem já entrou no sistema, o último acesso e a geração de senha temporária.', '#menuTopo #acessBtn', 'co su'),
        St('**Exportar CSV**: baixa a tabela da tela para abrir no Excel.', '#menuTopo #mCsv'),
        St('**Imprimir ou salvar PDF**: abre a impressão; escolha "Salvar como PDF" para gerar um arquivo.', '#menuTopo #mPrint'),
        St('**Histórico e ranking**: produção dos últimos dias, gráfico, ranking e taxa de reabertura.', '#menuTopo #gestBtn'),
        St('**Aparência**: tamanho do texto, lista compacta e o passeio inicial.', '#menuTopo #exibBtn'),
        St('**Modo TV**: tela cheia com rodízio automático, para deixar em um monitor.', '#menuTopo #tvBtn'),
        St('**Tema**: Automático, Claro ou Escuro.', '#menuTopo .tema-btn'),
        St('**Backlog**: OS abertas, atrasadas e prioridades.', '#menuTopo #blkBtn'),
        St('**Atualizar versão**: carrega a versão mais nova do aplicativo.', '#menuTopo .atualvbtn'),
        St('**Manual**: abre este manual.', '#menuTopo .manualbtn'),
        St('**Sobre**: mostra a versão do painel.', '#menuTopo .sobrebtn'),
        St('**Sair**: encerra o acesso neste aparelho.', '#menuTopo .sairbtn'),
    ]
T('menu', 'Primeiros passos', 'Menu: tudo o que o sistema oferece', 'co su ct te',
  'O menu fica no canto superior direito de cada tela.',
  [Frame('{p}-menu', 'Menu', menu, menu_steps(True))])

T('atualizar', 'Primeiros passos', 'Atualizar, instalar e tema', 'co su ct te', '',
  [Frame(None, '', nada, [
    St('**Atualizar os dados:** toque no botão de atualizar, no alto da tela. No celular, também dá para **puxar a tela para baixo** quando ela está no topo.'),
    St('**Atualização automática:** o painel se atualiza sozinho no intervalo definido pela empresa e para quando a aba está oculta.'),
    St('**Sem internet:** o sistema mostra os últimos dados guardados no aparelho, com o horário.'),
    St('**Instalar o aplicativo:** quando o navegador permite, aparece **Instalar aplicativo** no menu. Também dá para usar "Adicionar à tela inicial" do navegador.'),
    St('**Atualizar versão:** no menu, carrega a versão mais nova do aplicativo.'),
    St('**Tema:** no menu, escolha Automático, Claro ou Escuro.')])])

T('apar', 'Primeiros passos', 'Aparência e passeio inicial', 'co su ct te',
  'Ajustes que valem só para o seu aparelho.',
  [Frame('comum-apar', 'Aparência', js("document.getElementById('exibBtn').click()"), [
    St('**Tamanho do texto**: Normal, Grande ou Muito grande.', '#dlgApar .gsg >> nth=0'),
    St('**Densidade da lista**: Compacta mostra mais técnicos de uma vez.', '#dlgApar .gsg >> nth=1'),
    St('**Rever o passeio**: repete a apresentação rápida do primeiro acesso.', '#aparTour')], comum=True),
   Frame('comum-tour', 'Passeio inicial', js("document.getElementById('dlgTour').showModal(); document.getElementById('tourN').textContent='1 de 3'; document.getElementById('tourT').textContent='Produção'; document.getElementById('tourP').textContent='Cada linha é um técnico. Toque nela para ver as OS; a barra mostra o avanço até a meta.'"), [
    St('No primeiro acesso aparece um **passeio de 3 telas**. **Próximo** avança e **Pular** encerra. Ele não volta a aparecer sozinho.', '#tourProx')], comum=True)])

# ============================================================ PRODUÇÃO
T('prod', 'Produção', 'Produção: visão geral', 'co su ct te',
  'A primeira tela mostra o resultado do dia e a situação de cada técnico.',
  [Frame('{p}-prod', 'Tela principal', nada, [
    St('**Atualizar** os dados agora.', '#refBtn'),
    St('**Menu**: exportar, histórico, aparência, Modo TV, Backlog e mais.', '#menuBtn'),
    St('**Pesquisar** um técnico pelo nome.', '.tools .search', 'co su ct'),
    St('**Filtros**: período, equipes, ordem e visões salvas.', '#filtroBtn', 'co su ct'),
    St('**Atalhos**: Todos, Abaixo da meta, Em play e Pendências, com a contagem de cada um.', '#seg', 'co su ct'),
    St('**Concluídos** do período contra a meta, com a barra de avanço e quanto falta.', '.kpi.hero'),
    St('**Gap**: quanto falta (vermelho) ou sobra (verde) em relação à meta.', '#kGapCard'),
    St('**Ativos**, **Pendências**, **Instalações** e **Play**: os demais números do período.', '.kpis .kpi >> nth=2'),
    St('Faixa **Produção de hoje**: se os dados são ao vivo e a hora da última atualização.', '#modo')])],
  dica='O verde significa meta batida, o amarelo atenção e o vermelho abaixo da meta. A cor nunca vem sozinha: sempre há um texto junto.')

T('lista', 'Produção', 'A lista de técnicos', 'co su ct te',
  'Cada linha é um técnico. Os grupos mostram o total da equipe.',
  [Frame('{p}-lista', 'Lista de técnicos', rolar_lista, [
    St('**Cabeçalho da equipe**: ativos, concluídos, meta e gap do grupo. Toque para recolher ou abrir.', '.grp >> nth=0', 'co su ct'),
    St('**Técnico**: toque no nome para ver o detalhe. Os selos mostram OS em atraso e prioridades na agenda.', '.row .tec-btn >> nth=0'),
    St('**Meta e Gap** do técnico.', '.row .mg >> nth=0'),
    St('**Progresso da meta**: a barra mostra quanto do dia já foi cumprido.', '.row .r-prog >> nth=0'),
    St('**Seta**: toque para expandir o resumo de reaberturas, instalações e pendências.', '.row .rs-tg >> nth=0'),
    St('**Play**: situação do técnico agora (em execução, agendado, agenda concluída ou sem atividade). Toque para ver as OS.', '.row .pl-btn >> nth=0'),
    St('**Concluídos**: toque no número para ver as OS que o técnico finalizou.', '.row [data-c=concl] >> nth=0'),])],
  dica='A linha ganha uma faixa colorida na esquerda: verde (meta batida), amarelo (atenção) ou vermelho (abaixo).')

def f_filtros(pg, r): filtros(pg, r)
T('filtros', 'Produção', 'Filtros e visões salvas', 'co su ct',
  'Escolha o período, as equipes e a ordem da lista.',
  [Frame('{p}-filtros', 'Filtros', f_filtros, [
    St('**Período**: hoje (ao vivo), ontem, último dia com dados, 7 dias, mês atual, personalizado ou produção mensal (calendário).', '#fPeriodo'),
    St('**Supervisores**: marque uma, várias ou todas as equipes.', '#fSupWrap', 'co'),
    St('**Ordenar por**: supervisor, mais concluídos, atenção primeiro, reaberturas, nome, Play etc.', '#fOrd'),
    St('**Visões salvas**: digite um nome e toque em Salvar filtros atuais para voltar a esse filtro com um toque depois.', '#vsLbl'),
    St('**Aplicar** atualiza a tela, **Limpar** volta ao padrão e **Fechar** sai sem mudar.', '#fLimpar')])])

T('calend', 'Produção', 'Produção mensal (calendário)', 'co su ct',
  'Some a produção de vários dias, meses ou do ano inteiro.',
  [Frame('{p}-calend', 'Calendário', seq(filtros, js("document.getElementById('fPeriodo').value='cal'; document.getElementById('fPeriodo').dispatchEvent(new Event('change',{bubbles:true}))")), [
    St('Em **Período**, escolha Produção mensal (calendário).', '#fPeriodo'),
    St('**Abrir calendário** / **Fechar**: mostra ou esconde o calendário.', '#calToggle'),
    St('Marque os **dias**, os **meses** ou o **ano inteiro** que quer somar. O resumo logo acima mostra o que foi escolhido.', '#calBody'),
    St('Depois de marcar, toque em **Aplicar**.')])])

T('tec', 'Produção', 'Detalhe do técnico', 'co su ct te',
  'Toque no nome do técnico para ver os números dele no período.',
  [Frame('{p}-tec', 'Detalhe do técnico', seq(rolar_lista, clicar('.row .tec-btn', '#dlgTec[open]')), [
    St('**Situação** do técnico em relação à meta.', '#tChip'),
    St('**Números do período**: concluídos, instalações, pendências, reaberturas, na agenda, em Play e prioridades.', '#tDet'),
    St('**Fechar** (canto superior direito).', '#dlgTec .dlg-x')])])

T('play', 'Produção', 'Play: OS em andamento', 'co su ct te',
  'Mostra o que o técnico está atendendo agora e o que tem agendado.',
  [Frame('{p}-play', 'OS do técnico', seq(rolar_lista, clicar('.row .pl-btn.play', '#dlgPlay[open]')), [
    St('**Encaminhar**: abre o WhatsApp do técnico com a lista pronta para enviar.', '#dlgPlay .dlg-enc', 'co su ct'),
    St('**Fechar**.', '#dlgPlay .dlg-x'),
    St('Cada cartão é uma **OS em aberto do técnico**: situação, tipo, protocolo, cliente, cidade e bairro. As marcações Em execução, Agendado, Em atraso e Priorizado aparecem no topo do cartão.', '#pLista > * >> nth=0')])])

T('concl', 'Produção', 'OS concluídas do técnico', 'co su ct te',
  'Lista as OS que o técnico finalizou no período.',
  [Frame('{p}-concl', 'OS concluídas', seq(rolar_lista, clicar('.row [data-c=concl] button', '#dlgConcl[open], dialog[open]')), [
    St('**Fechar**.', 'dialog[open] .dlg-x'),
    St('Cada cartão é uma **OS concluída** pelo técnico, com cliente, cidade e bairro.', 'dialog[open] .pcard >> nth=0')])])

T('mais', 'Produção', 'Mais detalhes', 'co su ct te',
  'Abaixo da lista de técnicos há o botão **Mais detalhes**, com o resumo da equipe e as comparações.',
  [Frame('{p}-mais', 'Mais detalhes', seq(clicar('#maisBtn', None, 700), rolar_para('#maisBtn', 60)), [
    St('**Mais detalhes**: resultado da equipe, técnicos por meta e situação do dia.', '#maisBtn')])])

T('alerta', 'Produção', 'Alerta de meta', 'co su ct',
  'Quando o dia está em andamento, o sistema calcula uma projeção com base no que já foi concluído.',
  [Frame('{p}-alerta', 'Alerta de meta', seq(js("alertaMetaDesenhar()"), rolar_para('#alertaMeta', 200)), [
    St('Se a projeção de um técnico ficar abaixo do percentual definido da **Meta I**, aparece um aviso sob o resumo, com os nomes. Se o navegador permitir, aparece também um botão para ativar notificações enquanto o painel estiver aberto.', '#alertaMeta'),
    St('O aviso só aparece **depois do horário mínimo** configurado e no período **Hoje**.'),
    St('Os valores (percentual e horário) são definidos pela empresa na aba **Config**.')])])

T('exportar', 'Produção', 'Exportar e imprimir', 'co su ct te', '',
  [Frame(None, '', nada, [
    St('No **menu**, toque em **Exportar CSV** para baixar a tabela que está na tela. O arquivo abre direto no Excel, em português.'),
    St('Toque em **Imprimir ou salvar PDF** para imprimir ou gerar um PDF do painel.'),
    St('No Backlog, o botão **Exportar CSV** da lista baixa as OS filtradas. Em **Histórico e ranking** há outro CSV, com a série diária e o ranking.')])])

T('hist', 'Produção', 'Histórico e ranking', 'co su ct te',
  'Veja como a produção evoluiu nos últimos dias e quem está na frente.',
  [Frame('{p}-hist', 'Histórico', seq(menu, clicar('#gestBtn', '#gsCorpo .gs-kpi', 900)), [
    St('Abas: **Histórico** e **Ranking**; supervisor e coordenador também têm **Sessões**, e o coordenador, **Auditoria**.', '#gsAbas'),
    St('**Período**: 14, 30, 60 ou 90 dias.', '#gsPer'),
    St('**Exportar CSV**: série diária e ranking, para abrir no Excel.', '#gsCsv'),
    St('**Resumo**: total concluído, média por dia útil (fim de semana e feriados ficam de fora), taxa de reabertura e a tendência da segunda metade do período contra a primeira.', '.gs-kpis'),
    St('**Gráfico diário**: cada barra é um dia; as cinzas são fim de semana ou feriado. A tabela logo abaixo traz os mesmos números.', '.gs-svg')]),
   Frame('{p}-rank', 'Ranking', seq(menu, clicar('#gestBtn', '#gsCorpo .gs-kpi', 700), clicar('#gsAbas button >> nth=1', '#gsCorpo .gs-tab', 500)), [
    St('**Equipes**: concluídos, técnicos, média por técnico por dia e reaberturas (aparece quando você vê mais de uma equipe).', '#gsCorpo .gs-scroll >> nth=0', 'co'),
    St('**Técnicos**: ranking do período, com média por dia trabalhado e reaberturas.', '#gsCorpo .gs-scroll >> nth=-1')])],
  dica='O técnico vê só o próprio histórico; supervisor e controlador, a equipe; o coordenador, todas as equipes.')

T('tv', 'Produção', 'Modo TV', 'co su ct te',
  'Para deixar o painel em um monitor, sem mexer.',
  [Frame('comum-tv', 'Modo TV', seq(menu, clicar('#tvBtn', None, 1200)), [
    St('Abra **Menu › Modo TV**. A tela fica cheia e passa sozinha de um painel para o outro.'),
    St('Para sair: tecla **Esc**, toque longo no canto superior direito ou o botão de sair.'),
    St('Para pausar ou retomar: **Espaço**, **Enter** ou toque na tela.')], comum=True)])

# ============================================================ BACKLOG
T('btop', 'Backlog', 'Backlog: visão geral', 'co su ct te',
  'O Backlog mostra as OS abertas, atrasadas e prioritárias. Abra por **Backlog** no menu ou na barra inferior.',
  [Frame('{p}-btop', 'Backlog', blk, [
    St('**Atualizar** o backlog.', '#bRef'),
    St('**Quando os dados foram atualizados** e a visão atual.', '#bModo'),
    St('**Empresas**: toque em uma para ver só as OS dela; Geral mostra todas. Cada empresa tem a sua cor.', '#bEmps', 'co su ct')])])

T('bkpis', 'Backlog', 'Resumo, pesquisa e filtros', 'co su ct te', '',
  [Frame('{p}-bkpis', 'Resumo e filtros', seq(blk, rolar_para('#bKpis', 90)), [
    St('**Em atraso**, **Em play**, **Sem técnico** e **OS abertas**: toque para filtrar a lista só por essa situação.', '#bKpis'),
    St('**Pesquisar** por protocolo, cliente, status ou tipo. Para um campo só: status:atrasada, tipo:instalação.', '.tools .search >> nth=-1'),
    St('**Ordenar**: mais atrasadas, prazo mais próximo, mais antigas, mais recentes, cidade ou técnico.', '#bOrdem'),
    St('**Situação**: atalhos para filtrar a lista.', '#bChips')])])

T('bprios', 'Backlog', 'Prioridades', 'co su ct te',
  'As OS que a operação pediu para tratar primeiro aparecem na seção **Prioridades**.',
  [Frame('{p}-bprios', 'Prioridades', seq(blk, rolar_para('#bPrioSec', 70)), [
    St('**Prioridades**: OS que a operação pediu para tratar primeiro.', '#bPrioSec .lhead h2'),
    St('**Ver lista**: abre a lista só das OS prioritárias.', '#bPrioVer'),
    St('Os quadros mostram quantas estão **Pendentes**, **Atendidas** ou **Sem registro**.', '#bPrioKpi')])])

T('blista', 'Backlog', 'Lista de OS', 'co su ct te', '',
  [Frame('{p}-blista', 'Lista de OS', seq(blk, rolar_para('#bLista', 40)), [
    St('**Encaminhar**: envia, pelo WhatsApp de cada técnico, todas as OS que estão com ele na lista.', '#bEnc', 'co su ct'),
    St('**Enviar prioridades**: envia só as OS prioritárias, por técnico.', '#bEncP', 'co su ct'),
    St('**Exportar CSV** da lista.', '#bCsv'),
    St('Cada cartão é uma **OS**: protocolo, tipo, cliente, cidade, prazo e a cor da empresa. Toque nele para abrir o detalhe.', '#bOs .os >> nth=0'),
    St('**Copiar**: copia o texto padrão da OS (se ela estiver em atraso, o texto leva o aviso OS EM ATRASO, PRIORIZAR!).', '#bOs .os-cp >> nth=0'),
    St('**Ícone de avião**: encaminha só essa OS ao WhatsApp do técnico responsável.', '#bOs .os-env >> nth=0', 'co su ct')])],
  dica='O contato do técnico vem da coluna **Contato** da aba Técnicos. Sem contato, o botão avisa que o técnico não tem número cadastrado.')

T('bos', 'Backlog', 'Detalhe da OS', 'co su ct te', '',
  [Frame('{p}-bos', 'Detalhe da OS', seq(blk, clicar('#bOs .os >> nth=0', '#dlgOS[open]', 700)), [
    St('**Situação** da OS: atraso, agendamento, prioridade, play.', '#oChips'),
    St('**Ligar**, **Mapa** (abre o endereço), **WhatsApp** do cliente, **Copiar resumo** e **Encaminhar** (envia o mesmo texto ao técnico).', '#oActs'),
    St('**Dados da OS**: cliente, endereço, abertura, prazo, responsável e equipe.', '#oDet'),
    St('**Fechar**.', '#dlgOS .dlg-x')])])

T('bcom', 'Backlog', 'Comentários e pedido de troca', 'co su ct te',
  'Cada OS tem um espaço para anotações da equipe.',
  [Frame('{p}-bcom', 'Comentários', seq(blk, clicar('#bOs .os >> nth=0', '#dlgOS[open]', 600), js("document.getElementById('oComTxt').value='Cliente pediu retorno depois das 14h'; document.getElementById('oComBox').scrollIntoView({block:'center'})")), [
    St('Os **comentários** anteriores aparecem aqui, com quem escreveu e quando.', '#oComLista', None, 0, 6),
    St('Escreva a **observação** (até 400 caracteres).', '#oComTxt'),
    St('**Comentar** grava o texto. **Pedir troca de técnico** grava o pedido para a coordenação.', '.gs-com-acts')])],
  dica='É só um registro na planilha: a troca de técnico em si continua sendo feita no sistema de origem das OS.')

T('benc', 'Backlog', 'Encaminhar para o técnico (WhatsApp)', 'co su ct',
  'Quando a lista tem OS de mais de um técnico, o sistema pergunta para quem enviar. Cada um recebe só as OS dele.',
  [Frame('{p}-benc', 'Escolha do técnico', seq(blk, rolar_para('#bLista', 40), clicar('#bEnc', '#dlgEnc[open]', 600)), [
    St('Cada linha é um **técnico** com a quantidade de OS dele.', '#encLista > * >> nth=0'),
    St('**WhatsApp**: abre a conversa com o técnico com o texto pronto.', '#encLista a, #encLista button >> nth=0'),
    St('**Fechar**.', '#dlgEnc .dlg-x')])],
  dica='A OS em atraso vai com a linha **OS EM ATRASO, PRIORIZAR!** logo abaixo do número.')

T('bprio', 'Backlog', 'Ver só as prioridades', 'co su ct te', '',
  [Frame('{p}-bprio', 'Só prioridades', seq(blk, clicar('#bPrioVer', '#bPrioBar:not([hidden])', 700)), [
    St('Faixa que mostra que você está vendo **só as prioridades**.', '#bPrioBar'),
    St('**Enviar prioridades**: envia as OS prioritárias aos técnicos.', '#bPrioBtns button >> nth=0', 'co su ct'),
    St('**Pendentes**, **Atendidas** e **Sem registro**: a situação de cada pedido de prioridade.', '#bPrChips')])])

T('bencp', 'Backlog', 'Enviar prioridades por técnico', 'co su ct',
  'Se o técnico tem mais de uma prioridade, escolha todas ou só algumas.',
  [Frame('{p}-bencp', 'Prioridades por técnico', seq(blk, rolar_para('#bLista', 40), clicar('#bEncP', '#dlgEnc[open]', 600)), [
    St('Cada técnico aparece com as **prioridades** dele.', '#encLista > * >> nth=0'),
    St('**Fechar**.', '#dlgEnc .dlg-x')])],
  dica='Se nenhuma OS estiver marcada, o sistema avisa antes de enviar.')

T('beq', 'Backlog', 'Filtrar por equipe', 'co su',
  '',
  [Frame('{p}-beq', 'Equipes', seq(blk, clicar('#bEqBtn', '#dlgBFiltro[open]', 500)), [
    St('Marque as **equipes** que quer ver.', '#bfBox'),
    St('**Aplicar** filtra o backlog; **Limpar** volta a todas.', '#bfLimpar')])])

T('bconcl', 'Backlog', 'Concluídas hoje', 'co su ct te', '',
  [Frame('{p}-bconcl', 'Concluídas hoje', seq(blk, clicar('#bKpis .kpi >> nth=-1', None, 900)), [
    St('Faixa que mostra que a tela está com as **OS concluídas hoje**.', '#bConclBar'),
    St('**Voltar às abertas**.', '#bConclVoltar')])])

T('acess', 'Administração', 'Quem está logado, sessões e senhas', 'co su',
  '',
  [Frame('{p}-acess', 'Quem está logado', seq(menu, clicar('#acessBtn', '#acLista .acrow', 900)), [
    St('**Filtros**: todos, online, offline ou por perfil.', '#acChips'),
    St('Cada linha mostra a pessoa, o perfil, a equipe e o **último acesso**.', '#acLista .acrow >> nth=0'),
    St('**Redefinir senha**: gera uma senha temporária para quem esqueceu a senha. O sistema pede confirmação: a senha antiga deixa de valer e a pessoa é desconectada.', '#acLista .ac-rd >> nth=0'),
    St('**Fechar**.', '#dlgAcess .dlg-x')]),
   Frame('comum-senhatemp', 'Senha temporária', js("document.getElementById('stSub').textContent='Senha temporária de Carlos Souza:'; document.getElementById('stSenha').textContent='K7m2-Qx9P'; document.getElementById('dlgSenhaTemp').showModal()"), [
    St('A senha temporária aparece **uma única vez**.', '#stSenha'),
    St('**Copiar** e passe à pessoa. No primeiro acesso, ela será obrigada a escolher uma senha nova.', '#stCopiar')], comum=True),
   Frame('{p}-sess', 'Sessões', seq(menu, clicar('#gestBtn', '#gsCorpo .gs-kpi', 600), clicar('#gsAbas button >> nth=2', '#gsCorpo', 700)), [
    St('Em **Histórico e ranking › Sessões** aparecem as pessoas conectadas agora e quantos aparelhos cada uma usa. **Desconectar** encerra todas as sessões da pessoa (ela entra de novo quando precisar).', '#gsCorpo')])],
  dica='Só dá para redefinir a senha e desconectar pessoas da sua própria equipe.')

T('audit', 'Administração', 'Auditoria', 'co',
  'O coordenador vê o registro de quem redefiniu senha e quem desconectou alguém.',
  [Frame('{p}-audit', 'Auditoria', seq(menu, clicar('#gestBtn', '#gsCorpo .gs-kpi', 600), clicar('#gsAbas button >> nth=3', '#gsCorpo', 700)), [
    St('Cada linha mostra **quando**, **quem**, a **ação** e o **alvo**. A senha nunca é gravada.', '#gsCorpo')])])

T('contatos', 'Administração', 'Cadastrar o contato do técnico', 'co su',
  'O botão **Encaminhar** usa o número da coluna **Contato** (coluna F) da aba **Técnicos**.',
  [Frame(None, '', nada, [
    St('Escreva só números: **DDD + número** (mínimo de 10 dígitos). Ex.: 85 99999-1234 ou 85999991234.'),
    St('O **55** do Brasil é acrescentado automaticamente.'),
    St('Um número por célula. O cabeçalho da coluna deve ser **Contato**.'),
    St('Técnico sem número aparece como Sem contato cadastrado na lista de encaminhamento.')])])

# ---------------------------------------------------------------- captura
JS_MEDIR = """(a)=>{
  const [sel, idx] = a; let l;
  try { l = [...document.querySelectorAll(sel)]; } catch (e) { return null; }
  if (!l.length) return null;
  const e = idx < 0 ? l[l.length + idx] : l[idx]; if (!e) return null;
  const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return null;
  const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return {fora: true};
  return {x: r.left, y: r.top, w: r.width, h: r.height};
}"""
JS_DESENHAR = """(caixas)=>{
  const raiz = document.querySelector('dialog[open]:last-of-type') || [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  const c = document.createElement('div'); c.id = 'mn-over'; c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  caixas.forEach(b => {
    const o = document.createElement('div'); o.style.cssText = `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;border:3px solid #e11d48;border-radius:10px;box-shadow:0 0 0 2px rgba(255,255,255,.85)`;
    const n = document.createElement('div'); n.textContent = b.n;
    const bx = Math.max(2, Math.min(b.x - 12, innerWidth - 28)), by = Math.max(2, b.y - 14);
    n.style.cssText = `position:fixed;left:${bx}px;top:${by}px;width:26px;height:26px;border-radius:50%;background:#e11d48;color:#fff;font:700 15px/26px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`;
    c.appendChild(o); c.appendChild(n);
  });
  raiz.appendChild(c);
}"""

def parse_sel(sel):
    idx = 0
    if ' >> nth=' in sel:
        sel, n = sel.rsplit(' >> nth=', 1); idx = int(n)
    return sel, idx

def novo_login(b, papel):
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, service_workers='block', locale='pt-BR', timezone_id='America/Fortaleza')
    ctx.add_init_script("localStorage.setItem('dp_tour','1')")
    pg = ctx.new_page()
    def rota(route):
        r = route.request
        resp = urllib.request.urlopen(urllib.request.Request(API, data=r.post_data.encode(), method='POST')).read()
        route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=resp)
    pg.route('**/script.google.com/**', rota); pg.route('**/fonts.g*/**', lambda r: r.abort())
    return ctx, pg

def abrir(pg, papel, logar=True):
    pg.goto(URL); pg.wait_for_selector('#lgUser')
    if logar:
        u, s = LOGINS[papel]
        pg.fill('#lgUser', u); pg.fill('#lgPass', s); pg.click('#lgBtn'); pg.wait_for_selector('#rows .row'); pg.wait_for_timeout(900)

def capturar(b, papel, tela, frame, avisos):
    ctx, pg = novo_login(b, papel)
    try:
        abrir(pg, papel, logar=frame.arq not in ('comum-login',))
        if 'alerta' in frame.arq:
            pg.clock.set_fixed_time('2026-12-03T17:30:00Z'); pg.wait_for_timeout(200)
        if frame.arq == 'comum-trocar': pass
        try: frame.setup(pg, papel)
        except Exception as e: avisos.append(f'  - {papel}/{tela.key}: setup falhou: ' + str(e).split(chr(10))[0][:120])
        pg.wait_for_timeout(750)
        manter, caixas, n_int = [], [], 0
        for st in frame.steps:
            if st.roles and papel not in st.roles: continue
            if st.sel is None:
                manter.append((st, None)); continue
            sel, idx = parse_sel(st.sel)
            m = pg.evaluate(JS_MEDIR, [sel, idx])
            if m is None:
                avisos.append(f'  - {papel}/{tela.key}: passo descartado (elemento ausente): {st.txt[:50]}'); continue
            manter.append((st, m))
        # numera pelo índice do passo mantido
        for i, (st, m) in enumerate(manter, 1):
            if m and 'x' in m:
                if m['y'] + 6 < H and m['y'] + m['h'] > 0 and m['x'] < W:
                    p = st.pad; y = max(1, m['y']); h = min(m['h'], H - y - 2)
                    caixas.append({'x': max(1, m['x'] - p), 'y': max(1, y - p), 'w': min(W - 2, m['w'] + 2 * p), 'h': h + 2 * p, 'n': i})
                else:
                    avisos.append(f'  - {papel}/{tela.key}: passo {i} fora da tela (sem bolinha): {st.txt[:50]}')
        pg.evaluate(JS_DESENHAR, caixas)
        pg.wait_for_timeout(200)
        png = pg.screenshot()
        arq = frame.arq.replace('{p}', papel)
        IMG.mkdir(parents=True, exist_ok=True)
        Image.open(io.BytesIO(png)).convert('RGB').save(IMG / (arq + '.webp'), 'WEBP', quality=82, method=6)
        return [st for st, _ in manter]
    finally:
        ctx.close()

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    so = None
    for a in sys.argv[1:]:
        if a.startswith('--so='): so = set(a[5:].split(','))
    perfis = [a for a in args if a in TODOS] or TODOS
    secoes, perfis_ids, avisos = {}, {k: [] for k in TODOS}, []
    feitos_comuns = set()
    with sync_playwright() as p:
        b = p.chromium.launch()
        for papel in perfis:
            for tela in TELAS:
                if papel not in tela.roles or (so and tela.key not in so): continue
                sid = f'{papel}-{tela.key}'
                imgs, passos = [], []
                for fr in tela.frames:
                    if fr.arq is None or (fr.comum and fr.arq in feitos_comuns):
                        kept = [st for st in fr.steps if not st.roles or papel in st.roles]
                    else:
                        kept = capturar(b, papel, tela, fr, avisos)
                        if fr.comum: feitos_comuns.add(fr.arq)
                    if fr.arq:
                        imgs.append({'f': fr.arq.replace('{p}', papel) + '.webp', 'leg': fr.leg, 'alt': fr.leg + ' (' + NOMES[papel] + ')'})
                    passos += [st.txt for st in kept]
                    print(f'{sid}: {len(kept)} passos', flush=True)
                s = {'grupo': tela.grupo, 't': tela.titulo}
                if tela.intro: s['intro'] = tela.intro
                if imgs: s['imgs'] = imgs
                s['passos'] = passos
                if tela.dica: s['dica'] = tela.dica
                secoes[sid] = s
                perfis_ids[papel].append(sid)
        b.close()
    saida = {'perfis': {NOMES[k]: v for k, v in perfis_ids.items() if v}, 'secoes': secoes}
    print('\n'.join(avisos) or 'sem avisos')
    Path(RAIZ / 'testes-locais' / 'manual' / 'saida.json').write_text(json.dumps(saida, ensure_ascii=False, indent=1))
    if len(perfis) == 4 and not so:
        (RAIZ / 'js' / 'manual-dados.js').write_text('/* Gerado por testes-locais/manual/gerar_manual.py: conteúdo do Manual (um passo = uma bolinha numerada na imagem). Não editar à mão. */\nconst MANUAL = ' + json.dumps(saida, ensure_ascii=False, indent=1) + ';\n')
        print('js/manual-dados.js gravado')

if __name__ == '__main__':
    main()
