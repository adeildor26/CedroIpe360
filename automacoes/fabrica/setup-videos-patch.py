import json,sys
f=json.load(open('agora.json')); w=f[0]; d={n['name']:n['parameters'] for n in w['nodes']}
def tr(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:60]); return s.replace(a,b)
q=d['Pegar pedido da Central']; q['query']=tr(q['query'],'SELECT f.*,','SELECT f.*, private.ci360_video_config(f.imobiliaria_id) setup,')
v=d['Gerar narração']; v['jsonBody']=tr(v['jsonBody'],"voice: 'pt-BR-FranciscaNeural'","voice: $json.voz || 'pt-BR-FranciscaNeural'")
m=d['Montar cada vídeo']; m['jsCode']=tr(m['jsCode'],"duration_seconds: v.video.duracao","duration_seconds: v.segundos || v.video.duracao")
j=d['Roteiros do pedido']; s=j['jsCode']
s=tr(s,"const D = Number(","// V317: Setup dos Videos da empresa. Sem setup salvo, tudo igual ao padrao\nconst S = P.setup || null, HUMOR = !!S && S.estilo === 'humor', FALAR = (S && S.falar) || {}, quer = k => FALAR[k] !== false;\nconst sorteia = l => l[Math.floor(Math.random() * l.length)];\nconst D = Number(")
s=tr(s,"const gancho = (Array","const DELA = S && Array.isArray(S.frases) && S.frases.length ? S.frases : HUMOR ? ['O aluguel é igual visita chata: volta todo mês!','Quer furar a parede sem pedir licença?','Seu sofá merece um endereço só dele!','Cansou de mudar a geladeira de casa?'] : null;\nconst gancho = DELA ? sorteia(DELA).replace(/([^.!?])$/,'$1!') : (Array")
s=tr(s,"const pedeEnvio = Math.random() < 0.5;","const pedeEnvio = S && S.chamada === 'mandar' ? true : S && ['quero','whatsapp'].includes(S.chamada) ? false : Math.random() < 0.5;\nconst soWhats = !!S && S.chamada === 'whatsapp';\nconst H = (serio, humor) => HUMOR ? humor : serio;")
def fala(a,h,k=None):
    global s
    s=tr(s,"f: "+a+",", "f: "+(f"!quer('{k}') ? '' : " if k else '')+(f"H({a}, {h})" if h else a)+",")
s=tr(s,"{ f: fr(M), c: gMetro }, { f: fr(S), c: gShop }, { f: K ? fr(K) : '', c: gParq },","{ f: quer('local') ? fr(M) : '', c: gMetro }, { f: quer('local') ? fr(Z) : '', c: gShop }, { f: K && quer('local') ? fr(K) : '', c: gParq },")
s=tr(s,"{ f: fr(M), c: gMetro }, { f: fr(S), c: gShop },\n","{ f: quer('local') ? fr(M) : '', c: gMetro }, { f: quer('local') ? fr(Z) : '', c: gShop },\n")
s=tr(s,"{ f: fr(S), c: gShop.concat(","{ f: fr(Z), c: gShop.concat(")
# S ja existia no roteiro (shopping): renomeado para Z
s=tr(s,"const S = fato('08-Ponto-shopping')","const Z = fato('08-Ponto-shopping')")
s=tr(s,"tit(S), /shopping/) || R('08-Ponto-shopping', tit(S))","tit(Z), /shopping/) || R('08-Ponto-shopping', tit(Z))")
s=tr(s,"const perto = [M, S, K]","const perto = [M, Z, K]")
fala("'O condomínio tem área de lazer para a família aproveitar, descansar e viver bons momentos perto de casa.'","'O condomínio tem área de lazer: chegou o fim de semana e você já está no passeio, de chinelo e sem pegar trânsito.'",'lazer')
fala("ap+' com ambientes bem aproveitados, conforto no dia a dia e tudo do seu jeito.'","ap+' para chamar de seu: escolha a cor da parede, o lugar do sofá e até quem lava a louça.'",'casa')
fala("'Use seu FGTS, consulte o subsídio do Minha Casa Minha Vida e as condições de entrada e financiamento.'","'Sabe aquele FGTS quietinho? Ele pode ajudar. Consulte também o subsídio, a entrada e o financiamento.'",'fgts')
fala("'Saia do aluguel e realize o sonho da casa própria.'","'O aluguel vai sentir saudade. Você, não.'")
s=tr(s,"{ f: 'Área de lazer no condomínio e ambientes bem aproveitados.', c: gLazer.slice(0,4).concat(gCasa.slice(0,3)) }","{ f: !quer('lazer') && !quer('casa') ? '' : !quer('lazer') ? H('Ambientes bem aproveitados e do seu jeito.','Aqui você fura a parede sem pedir licença.') : !quer('casa') ? H('Área de lazer no condomínio para a família.','Lazer no condomínio: passeio de chinelo e sem trânsito.') : H('Área de lazer no condomínio e ambientes bem aproveitados.','Lazer no condomínio: passeio de chinelo e sem trânsito.'), c: (quer('lazer') ? gLazer.slice(0,4) : []).concat(quer('casa') ? gCasa.slice(0,3) : []) }")
fala("'Use seu FGTS e consulte o subsídio do Minha Casa Minha Vida.'","'Sabe aquele FGTS quietinho? Ele pode ajudar. Consulte o subsídio.'",'fgts')
s=tr(s,": 'Comente QUERO ou chame no WhatsApp e agende sua visita!'",": soWhats ? 'Chame a gente no WhatsApp e agende sua visita!' : 'Comente QUERO ou chame no WhatsApp e agende sua visita!'")
s=tr(s,": 'Comente QUERO ou chame no WhatsApp!'",": soWhats ? 'Chame a gente no WhatsApp!' : 'Comente QUERO ou chame no WhatsApp!'")
s=tr(s,"{ f: 'Comente QUERO!', c","{ f: soWhats ? 'Chame no WhatsApp!' : 'Comente QUERO!', c")
s=tr(s,"const ALVO = D >= 30 ? 25 : D >= 20 ? 15 : 7;","const ALVO = Math.round((D >= 30 ? 25 : D >= 20 ? 15 : 7) * (S && S.ritmo === 'calmo' ? 0.7 : S && S.ritmo === 'dinamico' ? 1.3 : 1));")
s=tr(s,"/^Saia/, ' Dê o","/^(Saia|O aluguel vai)/, ' Dê o"); s=tr(s,"/^Use/, ' Faça","/^(Use|Sabe)/, ' Faça")
s=tr(s,"/^Saia/, ' Sua","/^(Saia|O aluguel vai)/, ' Sua"); s=tr(s,"/^Saia/, ' Estamos","/^(Saia|O aluguel vai)/, ' Estamos")
s=tr(s,"const canais = P.distribuicao","// assunto desligado deixa a fala menor: o video encurta junto, sem silencio no fim\nconst segundos = S ? Math.max(10, Math.min(D, Math.ceil(ct(fala) / 2.52 + 1.5))) : null;\nconst canais = P.distribuicao")
s=tr(s,"'\\n\\n✅ Use seu FGTS\\n✅ Consulte subsídio e condições de entrada\\n\\n","(quer('fgts') ? '\\n\\n✅ Use seu FGTS\\n✅ Consulte subsídio e condições de entrada' : '')+'\\n\\n")
s=tr(s,"rate: '+' + pct + '%',","rate: '+' + pct + '%', voz: S && S.voz === 'antonio' ? 'pt-BR-AntonioNeural' : 'pt-BR-FranciscaNeural', segundos,")
s=tr(s,"roteiro: 'imagens-v2'","roteiro: HUMOR ? 'humor-v1' : 'imagens-v2'")
s=tr(s,": /fgts|entrada/i.test(gancho) ?",": HUMOR && /parede|sof[aá]|geladeira|mudan[cç]a/i.test(gancho) ? F('decorados', gancho) || F('areas-de-lazer', gancho)\n  : /fgts|entrada/i.test(gancho) ?")
j['jsCode']=s
json.dump(f,open('depois.json','w'),ensure_ascii=False); print('PATCH OK',len(s))
