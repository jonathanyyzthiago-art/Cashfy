const $ = (s) => document.querySelector(s);
let introFinished=false;
const state = { revenueHidden:false, dashboardFilters:{type:"all",product:"all",period:"all"}, chartRange: "7d", page: "overview", productEditor:null, products: JSON.parse(localStorage.getItem("cashfy_products") || "[]"), sales: JSON.parse(localStorage.getItem("cashfy_sales") || "[]"), customers: JSON.parse(localStorage.getItem("cashfy_customers") || "[]") };
const money = value => Number(value || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const save = () => { localStorage.setItem("cashfy_products",JSON.stringify(state.products)); localStorage.setItem("cashfy_sales",JSON.stringify(state.sales)); localStorage.setItem("cashfy_customers",JSON.stringify(state.customers)); };
/* Base de faturamento do gráfico: valores registrados no Cashfy. */
const cashfyStartDate=new Date(2026,10,23,0,0,0,0);
function saleAmount(s){
 const raw=s.amount??s.total??s.price??s.value??0;
 if(typeof raw==="number")return Number.isFinite(raw)?raw:0;
 let value=String(raw).trim().replace(/R\$|\s/g,"");
 if(value.includes(","))value=value.replace(/\./g,"").replace(",",".");
 const parsed=Number(value);return Number.isFinite(parsed)?parsed:0;
}
const demoSale=state.sales.find(s=>String(s.id)==="cashfy-demo-sale-8000");
if(!demoSale){
 state.sales.unshift({id:"cashfy-demo-sale-8000",amount:8000,type:"venda",status:"Aprovada",productName:"Venda demonstrativa",dateISO:cashfyStartDate.toISOString()});
 save();
}else{
 let changed=false;
 if(saleAmount(demoSale)!==8000){demoSale.amount=8000;changed=true;}
 if(!parseSaleDate(demoSale)||parseSaleDate(demoSale)<cashfyStartDate){demoSale.dateISO=cashfyStartDate.toISOString();changed=true;}
 if(changed)save();
}
const revenueSale=s=>!/(reembolso|estorno|refund|cancelad|cancelled)/i.test(String(s.type||"")+" "+String(s.status||""));
const totalRevenue=()=>state.sales.filter(s=>revenueSale(s)&&parseSaleDate(s)&&parseSaleDate(s)>=cashfyStartDate).reduce((n,s)=>n+saleAmount(s),0);
const titles = {
 overview:["Dashboard","Acompanhe suas vendas e resultados em um só lugar."],
 assistant:["Cashfy Assist","Seu espaço de conversa e ajuda dentro do Cashfy."],
 profile:["Meu perfil","Seus dados de acesso e sua coleção de cards Cashfy."],
 goals:["Metas","Acompanhe suas conquistas e a evolução do faturamento automaticamente."],
 products:["Produtos","Cadastre e organize os produtos que você vende."],
 sales:["Vendas","Acompanhe os pedidos registrados na sua operação."],
 customers:["Clientes","Consulte os clientes cadastrados na sua base."],
 subscriptions:["Assinaturas","Gerencie cobranças recorrentes e planos."],
 refunds:["Reembolsos","Acompanhe solicitações e status de reembolso."],
 affiliates:["Afiliados","Organize parceiros e comissões de divulgação."],
 coupons:["Cupons","Crie e acompanhe cupons de desconto."],
 checkout:["Checkout","Configure a experiência de pagamento dos seus clientes."],
 balance:["Saldo e saques","Consulte saldo disponível e solicitações de saque."],
 transactions:["Transações","Consulte movimentações financeiras da operação."],
 reports:["Relatórios","Acompanhe indicadores e resultados da sua operação."],
 integrations:["Integrações","Conecte serviços usados pela sua operação."],
 paymentLinks:["Links de pagamento","Crie links de cobrança para vender por qualquer canal."],
 coproductions:["Coproduções","Gerencie parceiros, divisão de receita e comissões."],
 members:["Área de membros","Organize cursos, conteúdos, alunos e acessos."],
 disputes:["Disputas e chargebacks","Acompanhe contestações e prazos de resposta."],
 settings:["Configurações","Gerencie as informações básicas do seu espaço."],
 terms:["Termos e condições","Leia as regras de uso e as condições da plataforma Cashfy."]
};
function moduleStore(key, fallback=[]){
 try{return JSON.parse(localStorage.getItem("cashfy_"+key)||"null")??fallback;}catch{return fallback;}
}
const moduleData={
 refunds:moduleStore("refunds"),subscriptions:moduleStore("subscriptions"),affiliates:moduleStore("affiliates"),
 coupons:moduleStore("coupons"),withdrawals:moduleStore("withdrawals"),integrations:moduleStore("integrations",{}),
 paymentLinks:moduleStore("paymentLinks"),coproductions:moduleStore("coproductions"),members:moduleStore("members"),disputes:moduleStore("disputes"), refunds:moduleStore("refunds"),subscriptions:moduleStore("subscriptions"),affiliates:moduleStore("affiliates"),
 coupons:moduleStore("coupons"),withdrawals:moduleStore("withdrawals"),integrations:moduleStore("integrations",{}),
 checkout:moduleStore("checkout",{title:"Finalize sua compra",button:"Pagar agora",color:"#8b5cf6",pix:true,card:true,boleto:false}),
};
function persistModule(key){localStorage.setItem("cashfy_"+key,JSON.stringify(moduleData[key]));}
function moduleField(label,name,type="text",placeholder=""){
 return '<label class="module-field"><span>'+label+'</span><input name="'+name+'" type="'+type+'" '+(type==="color"?'value="'+escapeHtml(placeholder||"#8b5cf6")+'"':'placeholder="'+escapeHtml(placeholder)+'"')+' '+(name==="amount"||name==="price"?"min=\"0.01\" step=\"0.01\"":"")+' required></label>';
}
function moduleSelect(label,name,options){
 return '<label class="module-field"><span>'+label+'</span><select name="'+name+'">'+options.map(o=>'<option value="'+o[0]+'">'+o[1]+'</option>').join("")+'</select></label>';
}
function moduleButton(label,action,kind="secondary-btn"){return '<button type="button" class="'+kind+'" data-module-action="'+action+'">'+label+'</button>';}
function moduleTable(headers,rows,empty){
 return '<div class="module-table-wrap"><table class="module-table"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.join(""):'<tr><td colspan="'+headers.length+'" class="module-empty">'+empty+'</td></tr>')+'</tbody></table></div>';
}
function modulePage(page){
 const data=moduleData;
 const dateNow=()=>new Date().toLocaleString("pt-BR");
 const card=(title,desc,body)=>body?'<section class="panel module-panel"><div class="module-panel-head"><div><h3>'+title+'</h3><p>'+desc+'</p></div></div>'+body+'</section>':"";
 const form=(id,fields,button)=>"";
 if(page==="assistant"){
  let history=[];try{history=JSON.parse(localStorage.getItem("cashfy_assist_history")||"[]");}catch{}
  const messages=history.length?history.map(m=>'<div class="assist-message-row '+(m.role==="user"?"is-user":"is-bot")+'"><div class="assist-avatar">'+(m.role==="user"?"CT":"✦")+'</div><div class="assist-bubble"><span class="assist-sender">'+(m.role==="user"?"Você":"Cashfy Assist")+'</span><p>'+escapeHtml(m.text)+'</p><small>'+escapeHtml(m.time||"")+'</small></div></div>').join(""):'<div class="assist-welcome"><div class="assist-orb"><span>✦</span></div><span class="assist-kicker">CASHFY INTELLIGENCE</span><h2>Como posso ajudar?</h2><p>Converse comigo sobre sua operação e encontre caminhos para usar melhor o Cashfy.</p><div class="assist-suggestions"><button type="button" data-assist-prompt="Como cadastrar um produto?">＋ Como cadastrar um produto?</button><button type="button" data-assist-prompt="Como acompanhar minhas vendas?">↗ Como acompanhar minhas vendas?</button><button type="button" data-assist-prompt="Como criar um link de pagamento?">⌁ Como criar um link de pagamento?</button><button type="button" data-assist-prompt="Quais áreas existem no Cashfy?">▦ Conhecer as áreas do Cashfy</button></div></div>';
  return '<section class="assist-shell"><div class="assist-topline"><div class="assist-identity"><div class="assist-brand-icon">✦</div><div><strong>Cashfy Assist</strong><span><i></i> Assistente automatizado</span></div></div><span class="assist-mode">MODO GUIADO</span></div><div class="assist-chat" id="assistChat">'+messages+'</div><form class="assist-composer" id="assistChatForm"><div class="assist-input-wrap"><textarea id="assistChatInput" name="message" rows="1" maxlength="1200" placeholder="Pergunte algo sobre o Cashfy..." required></textarea><button type="submit" aria-label="Enviar mensagem">➤</button></div><div class="assist-composer-foot"><span>Cashfy Assist • Respostas automatizadas</span><button type="button" id="assistClear">Limpar conversa</button></div></form></section>';
 }
 if(page==="goals"){
  const total=totalRevenue();
  const tiers=[
   {id:"silver",name:"Prata",start:0,end:10000,range:"0–10k",color:"#c8d0dc",desc:"Sua primeira conquista no Cashfy.",rewards:[{at:10000,text:"Cupom de 20% de desconto na assinatura"}]},
   {id:"gold",name:"Ouro",start:10000,end:100000,range:"10k–100k",color:"#f2bd54",desc:"Seu primeiro período de acesso VIP.",rewards:[{at:100000,text:"VIP por 2 meses extras"}]},
   {id:"diamond",name:"Diamante",start:100000,end:1000000,range:"100k–1mi",color:"#66c9ff",desc:"Uma conquista de alto nível com benefícios VIP ampliados.",rewards:[{at:1000000,text:"VIP por 5 meses extras"}]},
   {id:"red",name:"Elite",start:1000000,end:5000000,range:"1mi–5mi",color:"#ff5369",desc:"Três anos inteiros de acesso VIP.",rewards:[{at:5000000,text:"VIP por 3 anos inteiros"}]},
   {id:"pink",name:"Honra",start:5000000,end:15000000,range:"5mi–15mi",color:"#ff65d4",desc:"O nível máximo de reconhecimento no Cashfy.",rewards:[{at:15000000,text:"VIP permanente + 5 microSaaS gratuitos à sua escolha"}]}
  ];
  const currentTier=tiers.find(t=>total<t.end)||tiers[tiers.length-1];
  const currentPct=Math.max(0,Math.min(100,Math.round((total-currentTier.start)/(currentTier.end-currentTier.start)*100)));
  const tierCards=tiers.map(t=>{
   const reached=total>=t.end,active=total>=t.start&&total<t.end;
   const pct=Math.max(0,Math.min(100,Math.round((total-t.start)/(t.end-t.start)*100)));
   const status=reached?"Conquistada":active?"Em progresso":"Próxima conquista";
   const message=reached?"Faixa concluída!":active?"Você está nessa faixa. Faltam "+money(t.end-total)+" para concluir.": "Esta faixa começa ao alcançar "+money(t.start)+".";
   const rewardHtml=t.rewards.map(r=>'<div class="milestone-reward-row"><span>'+money(r.at)+'</span><span>'+r.text+'</span><b class="milestone-reward-status">'+(total>=r.at?"Liberado":"Bloqueado")+'</b></div>').join("");
   return '<article class="milestone-card tier-'+t.id+' '+(reached?"is-reached":active?"is-active":"is-locked")+'"><div class="milestone-shine"></div><span class="milestone-card-tag">CARD</span><div class="milestone-plaque"><span class="plaque-gem">'+(t.id==="diamond"?"◆":t.id==="silver"?"✦":t.id==="gold"?"✧":t.id==="red"?"⬟":"✿")+'</span><strong>'+t.name+'</strong><small>'+t.range+'</small><span class="plaque-laurel">✦　✧　✦</span></div><div class="milestone-details"><div class="milestone-top"><span class="milestone-status">'+status+'</span><span class="milestone-index">CASHFY • CARD '+String(tiers.indexOf(t)+1).padStart(2,"0")+'</span></div><p class="milestone-description">'+t.desc+'</p><div class="milestone-rewards"><strong>Recompensas desta faixa</strong>'+rewardHtml+'</div><div class="milestone-amount"><strong>'+money(Math.min(total,t.end))+'</strong><span> / '+money(t.end)+'</span></div><div class="milestone-progress"><span style="width:'+pct+'%"></span></div><div class="milestone-foot"><strong>'+pct+'%</strong><span>'+message+'</span></div></div></article>';
  }).join("");
  const overall=Math.min(100,Math.round(total/15000000*100));
  return '<div class="milestones-heading"><div><span class="milestone-eyebrow">COLEÇÃO DE CONQUISTAS</span><h3>Cards da sua jornada</h3></div><span>5 cards exclusivos • R$ 15 milhões</span></div><div class="milestone-profile-info"><span class="milestone-profile-icon">✦</span><p><strong>Suas conquistas e seu acesso VIP.</strong> Ao conquistar o VIP, sua conta terá acesso às premiações que o Cashfy disponibilizar, incluindo microSaaS lançados pelo proprietário e outros benefícios especiais. Cada card conquistado será adicionado ao seu perfil, e cada recompensa será liberada ao alcançar o faturamento indicado.</p></div><section class="milestones-grid">'+tierCards+'</section><div class="milestone-footer-note"><span>✦</span><div><strong>Cada conquista conta.</strong><small>Seu progresso é calculado automaticamente com base no faturamento registrado no Cashfy.</small></div></div>';
 }
 if(page==="refunds"){
  const rows=data.refunds.map((r,i)=>'<tr><td>#'+escapeHtml(r.id)+'</td><td>'+escapeHtml(r.customer)+'</td><td>'+escapeHtml(r.reason)+'</td><td>'+money(r.amount)+'</td><td><span class="module-pill">'+r.status+'</span></td><td><div class="module-row-actions">'+(r.status==="Solicitado"?'<button data-refund="approve" data-id="'+i+'">Aprovar reembolso</button><button data-refund="cancel" data-id="'+i+'">Comprador desistiu</button>':'—')+'</div></td></tr>');
  return '<div class="module-kpis"><div class="panel"><small>Solicitações</small><strong>'+data.refunds.length+'</strong></div><div class="panel"><small>Aguardando análise</small><strong>'+data.refunds.filter(x=>x.status==="Solicitado").length+'</strong></div><div class="panel"><small>Valor solicitado</small><strong>'+money(data.refunds.filter(x=>x.status==="Solicitado").reduce((s,x)=>s+x.amount,0))+'</strong></div></div>'+card("Nova solicitação de reembolso","Registre a solicitação recebida e acompanhe a janela de análise de 24 horas.",form("refundForm",[moduleField("ID da venda","sale"),moduleField("Cliente","customer"),moduleField("Contato do comprador","contact"),moduleField("Valor (R$)","amount","number"),moduleSelect("Motivo","reason",[["Arrependimento","Arrependimento"],["Produto não recebido","Produto não recebido"],["Cobrança duplicada","Cobrança duplicada"],["Outro","Outro"]])],"Registrar solicitação"))+card("Solicitações de reembolso","Analise, aprove ou recuse os pedidos.",moduleTable(["Pedido","Cliente","Motivo","Valor","Status","Ações"],rows,"Nenhuma solicitação registrada.")+'<p class="module-hint">Na referência Cakto, o pedido dentro da garantia fica em janela de 24 horas; o produtor pode processar antes, e o comprador pode desistir. O estorno real exige integração com o processador.</p>');
 }
 if(page==="subscriptions"){
  const rows=data.subscriptions.map((s,i)=>'<tr><td>'+escapeHtml(s.name)+'</td><td>'+escapeHtml(s.customer)+'</td><td>'+money(s.amount)+'</td><td>'+s.cycle+'</td><td>'+s.status+'</td><td><button data-subscription="'+i+'">'+(s.status==="Ativa"?"Cancelar":"Reativar")+'</button></td></tr>');
  const plans='<section class="subscription-offers"><div class="subscription-offers-heading"><div><span class="subscription-eyebrow">PLANOS CASHFY</span><h3>Escolha sua assinatura</h3><p>Selecione o formato de acesso que combina com sua operação.</p></div></div><div class="subscription-plan-grid"><article class="subscription-plan subscription-plan-monthly"><div class="subscription-plan-top"><span class="subscription-plan-symbol">◷</span><span class="subscription-plan-tag">FLEXÍVEL</span></div><h4>Mensal</h4><p class="subscription-plan-desc">Acesso ao Cashfy com cobrança mensal.</p><div class="subscription-price"><strong>R$ 90</strong><span>/ mês</span></div><div class="subscription-plan-divider"></div><ul><li>Pagamento recorrente mensal</li><li>Sem compromisso de pagamento anual</li><li>Renovação mês a mês</li></ul><div class="subscription-plan-foot">R$ 90,00 a cada mês</div><button class="subscription-subscribe-btn" type="button">Assinar</button></article><article class="subscription-plan subscription-plan-lifetime"><div class="subscription-plan-glow"></div><div class="subscription-plan-top"><span class="subscription-plan-symbol">✦</span><span class="subscription-plan-tag subscription-plan-tag-popular">★ MAIS COMPRADO</span></div><h4>Vitalício</h4><p class="subscription-plan-desc">Um único pagamento para manter seu acesso permanentemente.</p><div class="subscription-price subscription-price-featured"><strong>12x R$ 24,17*</strong><span>por mês no cartão</span></div><div class="subscription-installments subscription-cash-price"><strong>ou R$ 290,00 à vista</strong><span>pagamento único</span></div><div class="subscription-plan-divider"></div><ul><li>Acesso permanente ao Cashfy</li><li>Sem mensalidade ou renovação</li><li>Pagamento único ou parcelado</li></ul><div class="subscription-plan-foot">R$ 290,00 no total</div><small class="subscription-installment-note">*Para fechar o total de R$ 290,00, a última parcela pode ter ajuste de centavos conforme o meio de pagamento.</small><button class="subscription-subscribe-btn" type="button">Assinar</button></article></div></section>';
  return plans+card("Criar plano/assinatura","Cadastre uma recorrência para controle da operação.",form("subscriptionForm",[moduleField("Nome do plano","name"),moduleField("Cliente","customer"),moduleField("Valor recorrente (R$)","amount","number"),moduleSelect("Periodicidade","cycle",[["Mensal","Mensal"],["Anual","Anual"],["Semanal","Semanal"]])],"Criar assinatura"));
 }
 if(page==="affiliates"){
  const rows=data.affiliates.map((a,i)=>'<tr><td>'+escapeHtml(a.name)+'</td><td>'+escapeHtml(a.email)+'</td><td>'+a.commission+'%</td><td>'+a.code+'</td><td>'+a.status+'</td><td><button data-affiliate="'+i+'">Alternar status</button></td></tr>');
  return card("Adicionar afiliado","Cadastre parceiros e defina a comissão.",form("affiliateForm",[moduleField("Nome","name"),moduleField("E-mail","email","email"),moduleField("Comissão (%)","commission","number"),moduleField("Código/link de divulgação","code")],"Adicionar afiliado"))+card("Seus afiliados","Gerencie os parceiros cadastrados.",moduleTable(["Nome","E-mail","Comissão","Código","Status","Ação"],rows,"Nenhum afiliado cadastrado."));
 }
 if(page==="coupons"){
  const rows=data.coupons.map((c,i)=>'<tr><td><b>'+escapeHtml(c.code)+'</b></td><td>'+c.discount+(c.kind==="percent"?"%":" R$")+'</td><td>'+c.uses+'</td><td>'+c.expires+'</td><td>'+c.status+'</td><td><button data-coupon="'+i+'">Ativar/desativar</button> <button data-coupon-delete="'+i+'">Excluir</button></td></tr>');
  return card("Criar cupom","Defina desconto, limite de uso e validade.",form("couponForm",[moduleField("Código do cupom","code"),moduleSelect("Tipo de desconto","kind",[["percent","Porcentagem (%)"],["fixed","Valor fixo (R$)"]]),moduleField("Desconto","discount","number"),moduleField("Limite de utilizações","uses","number"),moduleField("Validade","expires","date")],"Criar cupom"))+card("Cupons cadastrados","Ative, pause ou remova campanhas.",moduleTable(["Código","Desconto","Limite","Validade","Status","Ações"],rows,"Nenhum cupom criado."));
 }
 if(page==="checkout"){
  const s=data.checkout;
  return card("Personalização do checkout","Configure a aparência e os métodos exibidos na página.",'<form id="checkoutForm" class="module-form">'+moduleField("Título do checkout","title","text",s.title)+moduleField("Texto do botão","button","text",s.button)+moduleField("Cor principal","color","color",s.color)+'<label class="module-check"><input type="checkbox" name="pix" '+(s.pix?"checked":"")+'> Aceitar Pix</label><label class="module-check"><input type="checkbox" name="card" '+(s.card?"checked":"")+'> Aceitar cartão</label><label class="module-check"><input type="checkbox" name="boleto" '+(s.boleto?"checked":"")+'> Aceitar boleto</label><button class="primary-btn">Salvar checkout</button></form>')+card("Prévia da página","Visualização local das opções configuradas.",'<div class="checkout-preview" style="--checkout-color:'+escapeHtml(s.color)+'"><h3>'+escapeHtml(s.title)+'</h3><p>Produto selecionado</p><strong>R$ 97,00</strong><div class="checkout-methods">'+(s.pix?"Pix ":"")+(s.card?"Cartão ":"")+(s.boleto?"Boleto":"")+'</div><button type="button">'+escapeHtml(s.button)+'</button></div><p class="module-hint">Prévia visual. A captura e o processamento de pagamentos ainda não estão conectados.</p>');
 }
 if(page==="balance"){
  const total=state.sales.reduce((n,x)=>n+Number(x.amount||x.total||x.price||0),0);
  const requested=data.withdrawals.reduce((n,x)=>n+x.amount,0);
  const rows=data.withdrawals.map(w=>'<tr><td>'+w.date+'</td><td>'+money(w.amount)+'</td><td>'+w.destination+'</td><td>'+w.status+'</td></tr>');
  return '<div class="module-kpis"><div class="panel"><small>Saldo bruto demonstrativo</small><strong>'+money(total)+'</strong></div><div class="panel"><small>Saques solicitados</small><strong>'+money(requested)+'</strong></div><div class="panel"><small>Saldo estimado</small><strong>'+money(Math.max(0,total-requested))+'</strong></div></div>'+card("Solicitar saque","Registre uma solicitação demonstrativa de retirada.",form("withdrawForm",[moduleField("Valor do saque (R$)","amount","number"),moduleField("Chave Pix / destino","destination")],"Solicitar saque"))+card("Histórico de saques","Acompanhe as solicitações registradas.",moduleTable(["Data","Valor","Destino","Status"],rows,"Nenhum saque solicitado.")+'<p class="module-hint">Valores são simulados a partir dos registros locais. Nenhuma transferência bancária é realizada.</p>');
 }
 if(page==="transactions"){
  const rows=state.sales.map(s=>'<tr><td>'+escapeHtml(s.id||"Venda")+'</td><td>'+escapeHtml(s.productName||s.product_name||"Venda")+'</td><td>'+money(s.amount||s.total||s.price)+'</td><td>'+escapeHtml(s.status||"Registrada")+'</td><td>'+escapeHtml(s.dateISO?new Date(s.dateISO).toLocaleDateString("pt-BR"):(s.date||"—"))+'</td></tr>');
  return card("Extrato de transações","Movimentações registradas neste navegador.",'<div class="module-toolbar"><input id="transactionSearch" placeholder="Buscar por produto, ID ou status"><button class="secondary-btn" id="exportTransactions" type="button">Exportar CSV</button></div>'+moduleTable(["ID","Descrição","Valor","Status","Data"],rows,"Nenhuma transação registrada.")+'<p class="module-hint">Este extrato reúne registros locais de vendas. Para conciliação real, conecte o provedor de pagamentos.</p>');
 }
 if(page==="reports"){
  const total=state.sales.reduce((n,s)=>n+Number(s.amount||s.total||s.price||0),0);
  const count=state.sales.length;const average=count?total/count:0;
  const rows=state.products.map(p=>'<tr><td>'+escapeHtml(p.name)+'</td><td>'+money(p.price)+'</td><td>'+state.sales.filter(s=>String(s.productId||s.productName)===String(p.id)||s.productName===p.name).length+'</td></tr>');
  return '<div class="module-kpis"><div class="panel"><small>Faturamento registrado</small><strong>'+money(total)+'</strong></div><div class="panel"><small>Vendas registradas</small><strong>'+count+'</strong></div><div class="panel"><small>Ticket médio</small><strong>'+money(average)+'</strong></div></div>'+card("Desempenho por produto","Resumo dos produtos cadastrados.",moduleTable(["Produto","Preço cadastrado","Vendas relacionadas"],rows,"Cadastre produtos para visualizar o relatório.")+'<div class="module-toolbar"><button class="secondary-btn" id="exportReport" type="button">Baixar relatório CSV</button></div><p class="module-hint">Indicadores calculados sobre os dados disponíveis neste navegador, não sobre transações do gateway.</p>');
 }
 if(page==="paymentLinks"){
  const rows=data.paymentLinks.map((p,i)=>'<tr><td><b>'+escapeHtml(p.name)+'</b></td><td>'+money(p.amount)+'</td><td>'+p.method+'</td><td>'+p.created+'</td><td><span class="module-pill">'+p.status+'</span></td><td><button data-link-copy="'+i+'">Copiar link</button> <button data-link-toggle="'+i+'">'+(p.status==="Ativo"?"Pausar":"Ativar")+'</button></td></tr>');
  return card("Criar link de pagamento","Gere uma cobrança compartilhável para WhatsApp, redes sociais ou atendimento.",form("paymentLinkForm",[moduleField("Nome da cobrança","name"),moduleField("Valor (R$)","amount","number"),moduleSelect("Forma de pagamento","method",[["Todos","Pix, cartão e boleto"],["Pix","Somente Pix"],["Cartão","Cartão de crédito"],["Pix e cartão","Pix e cartão"]]),moduleSelect("Tipo de cobrança","type",[["unica","Pagamento único"],["recorrente","Assinatura recorrente"]])],"Gerar link"))+card("Links criados","Gerencie links e copie para compartilhar.",moduleTable(["Oferta","Valor","Métodos","Criado em","Status","Ações"],rows,"Nenhum link criado.")+'<p class="module-hint">O link é demonstrativo nesta versão. Para receber pagamentos, é necessário publicar o checkout e integrar um provedor.</p>');
 }
 if(page==="coproductions"){
  const rows=data.coproductions.map((p,i)=>'<tr><td>'+escapeHtml(p.name)+'</td><td>'+escapeHtml(p.email)+'</td><td>'+p.share+'%</td><td>'+p.role+'</td><td>'+p.status+'</td><td><button data-coproduction="'+i+'">Alterar status</button></td></tr>');
  return card("Adicionar coprodutor","Cadastre parceiros e defina a participação na receita líquida.",form("coproductionForm",[moduleField("Nome do parceiro","name"),moduleField("E-mail","email","email"),moduleField("Participação (%)","share","number"),moduleSelect("Permissão","role",[["Gestor","Gestor"],["Editor","Editor"],["Financeiro","Financeiro"]])],"Adicionar coprodutor"))+card("Equipe do produto","A soma das participações não deve ultrapassar 100%.",moduleTable(["Parceiro","E-mail","Participação","Permissão","Status","Ação"],rows,"Nenhum coprodutor cadastrado."));
 }
 if(page==="members"){
  const rows=data.members.map((m,i)=>'<tr><td>'+escapeHtml(m.name)+'</td><td>'+escapeHtml(m.email)+'</td><td>'+escapeHtml(m.product)+'</td><td>'+m.access+'</td><td>'+m.status+'</td><td><button data-member="'+i+'">'+(m.status==="Ativo"?"Suspender":"Liberar acesso")+'</button></td></tr>');
  return card("Adicionar aluno","Registre um aluno e vincule o acesso a um produto ou curso.",form("memberForm",[moduleField("Nome do aluno","name"),moduleField("E-mail do aluno","email","email"),moduleField("Produto / curso","product"),moduleSelect("Duração do acesso","access",[["Vitalício","Vitalício"],["30 dias","30 dias"],["90 dias","90 dias"],["1 ano","1 ano"]])],"Adicionar aluno"))+card("Alunos e acessos","Controle a lista de alunos e o estado do acesso.",moduleTable(["Aluno","E-mail","Produto","Duração","Status","Ação"],rows,"Nenhum aluno cadastrado.")+'<p class="module-hint">O controle de login e entrega de aulas exige uma área de membros com autenticação e armazenamento no servidor.</p>');
 }
 if(page==="disputes"){
  const rows=data.disputes.map((d,i)=>'<tr><td>'+escapeHtml(d.sale)+'</td><td>'+escapeHtml(d.customer)+'</td><td>'+money(d.amount)+'</td><td>'+escapeHtml(d.reason)+'</td><td>'+escapeHtml(d.deadline)+'</td><td><span class="module-pill">'+d.status+'</span></td><td><button data-dispute="'+i+'">Marcar como respondida</button></td></tr>');
  return card("Registrar contestação","Organize prazos, evidências e o acompanhamento de chargebacks.",form("disputeForm",[moduleField("ID da venda","sale"),moduleField("Cliente","customer"),moduleField("Valor contestado (R$)","amount","number"),moduleSelect("Motivo","reason",[["Não reconhece a compra","Não reconhece a compra"],["Produto não recebido","Produto não recebido"],["Produto diferente","Produto diferente"],["Outro","Outro"]]),moduleField("Prazo de resposta","deadline","date")],"Registrar contestação"))+card("Contestações abertas","Acompanhe o status e registre quando a documentação for enviada.",moduleTable(["Venda","Cliente","Valor","Motivo","Prazo","Status","Ação"],rows,"Nenhuma contestação registrada.")+'<p class="module-hint">A resposta ao banco/adquirente e a reversão do chargeback dependem do processador de pagamentos.</p>');
 }
 if(page==="integrations"){
  const items=[["Google Analytics","analytics"],["Meta Pixel","pixel"],["Webhook de eventos","webhook"],["API externa","api"]];
  return card("Conexões e integrações","Ative os conectores que deseja preparar e informe seus identificadores.",'<form id="integrationsForm">'+items.map(([label,key])=>'<div class="integration-row"><label><input type="checkbox" name="'+key+'" '+(data.integrations[key]&&data.integrations[key].enabled?"checked":"")+'> <b>'+label+'</b></label><input name="'+key+'_value" placeholder="'+(key==="webhook"?"https://seu-dominio.com/webhook":"ID ou URL de integração")+'" value="'+escapeHtml(data.integrations[key]?.value||"")+'"></div>').join("")+'<button class="primary-btn" type="submit">Salvar integrações</button></form><p class="module-hint">Apenas as preferências ficam salvas localmente. Para conectar de verdade, configure credenciais e endpoints seguros no backend. Nunca cole chaves secretas aqui.</p>');
 }
 return '<section class="panel module-card"><h3>'+escapeHtml(titles[page][0])+'</h3><p class="muted">Módulo em construção.</p></section>';
}

function updateSidebarRevenueGoal(){
 const total=state.sales.reduce((n,s)=>n+Number(s.amount||s.total||s.price||0),0);
 const pct=Math.min(100,Math.round(total/10000*100));
 const amount=$("#sidebarGoalAmount"),bar=$("#sidebarGoalProgress"),label=$("#sidebarGoalPercent");
 const tiers=[{name:"Prata",start:0,end:10000},{name:"Ouro",start:10000,end:100000},{name:"Diamante",start:100000,end:1000000},{name:"Vermelho",start:1000000,end:5000000},{name:"Rosa",start:5000000,end:15000000}];
 const tier=tiers.find(t=>total<t.end)||tiers[tiers.length-1];
 const stagePct=Math.max(0,Math.min(100,Math.round((total-tier.start)/(tier.end-tier.start)*100)));
 const compactGoalValue=value=>value>=1000000?(value/1000000).toLocaleString("pt-BR",{maximumFractionDigits:1})+" Mi":value>=1000?(value/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+" Mil":money(value);
 const compactGoalTarget=value=>value>=1000000?(value/1000000).toLocaleString("pt-BR",{maximumFractionDigits:1})+"M":(value/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+"K";
 const tierLabel=$("#sidebarGoalTier"),nextLabel=$("#sidebarGoalNext");
 if(amount)amount.textContent=compactGoalValue(total)+" / "+compactGoalTarget(tier.end);
 if(bar){bar.style.width=stagePct+"%";bar.setAttribute("aria-valuenow",String(stagePct));}
 if(label)label.textContent=stagePct+"%";
 if(tierLabel)tierLabel.textContent=tier.name.toUpperCase();
 if(nextLabel)nextLabel.textContent=stagePct>=100?"Faixa concluída":"Faltam "+money(Math.max(0,tier.end-total));
}
function termsPage(){
 return '<article class="cashfy-terms-page"><div class="cashfy-terms-kicker">CASHFY • DOCUMENTO LEGAL</div><h2>Termos e condições de uso</h2><p class="cashfy-terms-updated">Última atualização: 21 de novembro de 2026</p><p>Estes Termos e Condições estabelecem as regras de acesso e utilização do Cashfy. Ao criar uma conta ou utilizar a plataforma, você declara que leu e aceita estas condições. Caso não concorde, não utilize o serviço.</p><section><h3>1. Sobre a plataforma</h3><p>O Cashfy oferece ferramentas digitais para organização e acompanhamento de operações, vendas, produtos, clientes, metas, indicadores e demais recursos disponibilizados na plataforma. Cada funcionalidade deve ser utilizada conforme sua finalidade e as instruções apresentadas no próprio sistema.</p></section><section><h3>2. Conta e segurança</h3><p>O usuário é responsável pela veracidade das informações fornecidas, pela proteção de suas credenciais e pelas atividades realizadas em sua conta. Mantenha seus dados atualizados e comunique qualquer acesso suspeito ou não autorizado.</p></section><section><h3>3. Dados e informações</h3><p>O usuário deve inserir informações corretas e manter registros e comprovantes necessários à sua operação. Indicadores, relatórios e resultados são calculados a partir dos dados disponíveis e das integrações utilizadas. Confira as informações relevantes antes de tomar decisões comerciais, financeiras ou fiscais.</p></section><section><h3>4. Vendas e pagamentos</h3><p>As funções de vendas e pagamentos operam conforme os recursos e integrações efetivamente disponibilizados na conta. Quando houver participação de bancos, gateways ou outros fornecedores, a autorização, o processamento, a liquidação e eventuais estornos também estarão sujeitos às regras desses prestadores. O Cashfy não substitui os comprovantes emitidos por eles.</p></section><section><h3>5. Metas, cards e recompensas</h3><p>As metas e os cards acompanham os critérios de desempenho apresentados no Cashfy. As recompensas anunciadas — incluindo cupons, períodos VIP, acesso permanente e benefícios relacionados a outros produtos — serão concedidas quando os critérios aplicáveis forem atingidos e validados. A apuração considera os registros elegíveis e poderá exigir conferência para prevenir erros, duplicidades ou fraude. Condições específicas de cada campanha, prazo de resgate e disponibilidade serão informados junto à respectiva recompensa.</p></section><section><h3>6. Uso permitido</h3><p>É proibido utilizar o Cashfy para atividades ilegais, fraudar informações, manipular resultados, violar direitos de terceiros, tentar acessar áreas sem autorização, comprometer a segurança ou prejudicar o funcionamento da plataforma. O descumprimento poderá resultar em bloqueio ou encerramento do acesso, respeitada a legislação aplicável.</p></section><section><h3>7. Disponibilidade e atualizações</h3><p>O Cashfy poderá receber melhorias, correções e alterações. Poderão ocorrer interrupções temporárias para manutenção ou por fatores técnicos e externos. Quando uma mudança afetar de forma relevante o uso do serviço, as informações pertinentes serão comunicadas pelos canais disponíveis, sempre respeitando os direitos legais dos usuários.</p></section><section><h3>8. Propriedade intelectual</h3><p>O nome Cashfy, sua identidade visual, layout, textos, códigos e demais elementos próprios pertencem aos respectivos titulares e são protegidos pela legislação. A utilização da plataforma não transfere ao usuário direitos de propriedade intelectual. É proibida a reprodução ou exploração não autorizada, salvo nas hipóteses permitidas por lei.</p></section><section><h3>9. Privacidade e dados pessoais</h3><p>Os dados pessoais serão tratados para disponibilizar e manter os serviços, proteger contas, atender solicitações e cumprir obrigações legais. O tratamento deverá observar a legislação brasileira de proteção de dados, incluindo a LGPD. O usuário poderá exercer os direitos previstos em lei pelos canais de atendimento disponibilizados pelo Cashfy.</p></section><section><h3>10. Responsabilidades</h3><p>O usuário é responsável pelas informações que insere e pelas decisões tomadas com base nos dados da sua operação. O Cashfy buscará manter seus recursos funcionando corretamente e proteger a plataforma, mas não responde por falhas de serviços externos, uso indevido da conta ou danos decorrentes de informações incorretas fornecidas pelo usuário, nos limites permitidos pela lei. Nenhuma disposição destes termos elimina direitos garantidos ao consumidor.</p></section><section><h3>11. Alterações dos termos</h3><p>Estes termos poderão ser atualizados para refletir mudanças no serviço ou na legislação. A versão vigente ficará disponível nesta página, acompanhada da data de atualização. O uso continuado após a entrada em vigor das alterações representa ciência das novas condições, sem prejuízo dos direitos previstos em lei.</p></section><section><h3>12. Legislação e contato</h3><p>Estes termos são regidos pelas leis da República Federativa do Brasil. Dúvidas, solicitações ou reclamações poderão ser encaminhadas pelos canais oficiais de atendimento do Cashfy.</p></section><p class="cashfy-terms-end">Ao utilizar o Cashfy, você confirma que leu e compreendeu estes Termos e Condições.</p><button type="button" class="secondary-btn cashfy-terms-back" data-page="overview">Voltar ao início</button></article>';
}

function profilePage(){
 const rawName=String(cashfySettings.accountName||"Conta de teste");
 const name=escapeHtml(rawName);
 const email=escapeHtml(cashfySettings.accountEmail||"E-mail não informado");
 const initials=escapeHtml(rawName.trim().split(/\\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase()||"CT");
 const tiers=[
  {id:"silver",name:"Prata",symbol:"✦",range:"0–10k"},
  {id:"gold",name:"Ouro",symbol:"✧",range:"10k–100k"},
  {id:"diamond",name:"Diamante",symbol:"◆",range:"100k–1mi"},
  {id:"red",name:"Elite",symbol:"⬟",range:"1mi–5mi"},
  {id:"pink",name:"Honra",symbol:"✿",range:"5mi–15mi"}
 ];
 const total=state.sales.reduce((n,s)=>n+Number(s.amount||s.total||s.price||0),0);
 const cards=tiers.map((t,i)=>'<article class="profile-mini-card tier-'+t.id+' '+(total>=([0,10000,100000,1000000,5000000][i])?"is-unlocked":"is-locked")+'"><div class="milestone-plaque profile-mini-plaque"><span class="plaque-gem">'+t.symbol+'</span><strong>'+t.name+'</strong><small>'+t.range+'</small><span class="plaque-laurel">✦　✧　✦</span></div></article>').join("");
 return '<section class="profile-dashboard-panel"><section class="profile-clean"><div class="profile-clean-heading"><div class="profile-clean-avatar">'+initials+'</div><div class="profile-clean-title"><span class="profile-kicker">MINHA CONTA</span><h2>Meu perfil</h2><p>Suas informações pessoais</p></div><button type="button" class="profile-edit-btn" data-page="settings">Editar dados <span aria-hidden="true">↗</span></button></div><div class="profile-clean-info"><div class="profile-clean-field"><span>Nome</span><strong>'+name+'</strong></div><div class="profile-clean-field"><span>E-mail</span><strong>'+email+'</strong></div><div class="profile-clean-field"><span>Senha</span><strong class="profile-clean-password">••••••••••••</strong><small>Protegida</small></div></div></section></section><section class="profile-cards-panel"><h3>Cards conquistados</h3><section class="profile-minis-panel" aria-label="Coleção de cards"><div class="profile-minis profile-achievement-row">'+cards+'</div></section></section>';
}

function render(){
 const staleDashboardFilters=$(".content > .dashboard-filters");
 if(staleDashboardFilters)staleDashboardFilters.remove();
 const current=titles[state.page]?state.page:"overview";
 document.body.classList.toggle("profile-view",current==="profile");
 document.body.classList.toggle("dashboard-view",current==="overview");
 if(current!==state.page)state.page="overview";
 const [title,subtitle]=titles[current]; $("#crumb").textContent=title; $("#pageTitle").textContent=title; $("#pageSubtitle").textContent=subtitle;
 $("#pageContent").innerHTML=current==="terms"?termsPage():current==="profile"?profilePage():current==="overview"?overview():current==="products"?productsPage():current==="sales"?salesPage():current==="customers"?customersPage():current==="settings"?settingsPage():modulePage(current); if(current==="products")hydrateProductAssets();
 if(current==="overview"){
  const filters=$("#pageContent .dashboard-filters");
  const banner=$(".content > .cashfy-hero");
  const heading=$(".content > .page-heading");
  if(heading){
   heading.hidden=true;
   heading.setAttribute("aria-hidden","true");
   heading.style.setProperty("display","none","important");
   heading.style.setProperty("height","0","important");
   heading.style.setProperty("min-height","0","important");
   heading.style.setProperty("margin","0","important");
   heading.style.setProperty("padding","0","important");
   heading.style.setProperty("border","0","important");
  }
  if(filters&&banner){
   banner.insertAdjacentElement("afterend",filters);
   filters.style.setProperty("display","grid","important");
   filters.style.setProperty("width","100%","important");
   filters.style.setProperty("box-sizing","border-box","important");
   filters.style.setProperty("margin","0 0 16px","important");
   filters.style.setProperty("padding","0","important");
   filters.style.setProperty("row-gap","0","important");
   filters.style.setProperty("column-gap","5px","important");
   filters.style.setProperty("margin-bottom","5px","important");
   filters.querySelectorAll(".filter-field").forEach(field=>{
    field.style.setProperty("margin","0","important");
    field.style.setProperty("gap","0","important");
   });
   const update=filters.querySelector(".dashboard-update");
   if(update)update.style.setProperty("margin-top","1px","important");
   const summary=$("#pageContent .dashboard-summary");
   if(summary){
    summary.style.setProperty("margin-top","0","important");
    summary.style.setProperty("margin-bottom","8px","important");
   }
  }
  bindRevenueChart();
 }
 updateSidebarRevenueGoal();
 if(introFinished)startRevealSequence();
}

function startRevealSequence(){
 const groups=[
  ...Array.from(document.querySelectorAll(".sidebar > *")),
  ...Array.from(document.querySelectorAll(".topbar > *")),
  ...Array.from(document.querySelectorAll(".content > .cashfy-hero, .content > .dashboard-filters, .content > .page-heading, #pageContent > *, .content > footer"))
 ];
 groups.forEach((el,i)=>{
  el.classList.remove("cashfy-reveal");
  el.style.setProperty("--reveal-delay",(i*85)+"ms");
  void el.offsetWidth;
  el.classList.add("cashfy-reveal");
 });
}

function parseSaleDate(s){
 const raw=s.dateISO||s.createdAt||s.timestamp||s.date||s.created_at;if(!raw)return null;
 if(typeof raw==="number"){const d=new Date(raw);return isNaN(d)?null:d;}
 const br=String(raw).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 const d=br?new Date(Number(br[3]),Number(br[2])-1,Number(br[1])):new Date(raw);return isNaN(d)?null:d;
}
function chartBuckets(range){
 const step=range==="12m"?"month":range==="90d"?"week":"day";
 const count=range==="7d"?7:range==="30d"?30:12,buckets=[];
 for(let i=0;i<count;i++){
  const from=new Date(cashfyStartDate);
  if(step==="day")from.setDate(cashfyStartDate.getDate()+i);
  if(step==="week")from.setDate(cashfyStartDate.getDate()+i*7);
  if(step==="month")from.setMonth(cashfyStartDate.getMonth()+i);
  const to=new Date(from);
  if(step==="day")to.setHours(23,59,59,999);
  if(step==="week"){to.setDate(to.getDate()+6);to.setHours(23,59,59,999);}
  if(step==="month"){to.setMonth(to.getMonth()+1);to.setDate(0);to.setHours(23,59,59,999);}
  const matching=state.sales.filter(s=>{const d=parseSaleDate(s);return revenueSale(s)&&d&&d>=cashfyStartDate&&d<=to;});
  const amount=matching.reduce((sum,s)=>sum+saleAmount(s),0);
  buckets.push({from,to,amount,count:matching.length,label:step==="month"?from.toLocaleDateString("pt-BR",{month:"short"}):step==="week"?"Sem "+from.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"}):from.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})});
 }
 return buckets;
}
function chartScale(values){
 const maxValue=Math.max(0,...values);
 // Escala por faixas de faturamento: 0–10 mil, 0–100 mil,
 // 0–1 milhão e assim sucessivamente. A curva e os rótulos
 // laterais usam exatamente o mesmo limite.
 let max=10000;
 while(maxValue>max)max*=10;
 return {max,step:max/5};
}
function chartGeometry(values,maxScale=chartScale(values).max){
 let pts=values.map((v,i)=>({x:74+i*716/Math.max(1,values.length-1),y:198-(v/maxScale)*176}));
 // Com uma única venda acumulada, os valores dos períodos ficam constantes.
 // Exibe a evolução suavemente desde zero até o faturamento registrado.
 const positive=values.filter(v=>v>0),flat=positive.length>0&&positive.length===values.length&&Math.max(...values)-Math.min(...values)<0.01;
 if(flat){
  const total=values[values.length-1],endY=198-(total/maxScale)*176;
  pts=values.map((_,i)=>{
   const t=i/Math.max(1,values.length-1),progress=t*t*(3-2*t);
   return {x:74+i*716/Math.max(1,values.length-1),y:198-(198-endY)*progress};
  });
 }
 let line="M "+pts[0].x+" "+pts[0].y;
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],mid=(a.x+b.x)/2;
  line+=" C "+mid+" "+a.y+" "+mid+" "+b.y+" "+b.x+" "+b.y;
 }
 return {pts,line,area:line+" L "+pts[pts.length-1].x+" 198 L "+pts[0].x+" 198 Z"};
}
function filteredDashboardSales(){
 const f=state.dashboardFilters||{type:"all",product:"all",period:"today"};
 const now=new Date();now.setHours(0,0,0,0);
 const start=new Date(now);
 if(f.period==="7d")start.setDate(start.getDate()-6);
 else if(f.period==="30d")start.setDate(start.getDate()-29);
 else if(f.period==="month")start.setDate(1);
 return state.sales.filter(s=>{
  if(f.product!=="all"){
   const product=String(s.productId||s.product_id||s.productName||s.product_name||s.product||"");
   if(product!==String(f.product))return false;
  }
  if(f.type!=="all"){
   const type=String(s.type||s.status||"venda").toLowerCase();
   if(f.type==="sale"&&!/(venda|sale|paid|aprov)/.test(type))return false;
   if(f.type==="refund"&&!/(reembolso|estorno|refund)/.test(type))return false;
  }
  if(f.period!=="all"){
   const d=parseSaleDate(s);if(!d)return false;d.setHours(0,0,0,0);
   if(d<start||d>now)return false;
  }
  return true;
 });
}
function overview(){
 const sales=state.sales.filter(revenueSale);
 const total=totalRevenue();
 const range=state.chartRange||"7d",buckets=chartBuckets(range),values=buckets.map(b=>b.amount),scale=chartScale(values),chartMax=scale.max,geo=chartGeometry(values,chartMax),hasSales=values.some(v=>v>0);
 const rangeLabel={"7d":"Últimos 7 dias","30d":"Últimos 30 dias","90d":"Últimas 12 semanas","12m":"Últimos 12 meses"}[range];
 const ticks=Array.from({length:11},(_,i)=>{const y=22+i*17.6;return '<line x1="74" y1="'+y+'" x2="790" y2="'+y+'" stroke="#29243a" stroke-dasharray="3 6"/>';}).join("");
 const axisLabels=Array.from({length:6},(_,i)=>{const n=chartMax*(1-i/5);const label=n>=1000000?(n/1000000).toLocaleString("pt-BR",{maximumFractionDigits:1})+"mi":n>=1000?(n/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+"k":String(Math.round(n));return '<span>'+label+'</span>';}).join("");
 const inds=[0,Math.floor((buckets.length-1)/3),Math.floor(2*(buckets.length-1)/3),buckets.length-1].filter((v,i,a)=>a.indexOf(v)===i);
 const labels=inds.map(i=>'<span>'+buckets[i].label+'</span>').join("");
 const px=geo.pts[geo.pts.length-1].x,py=geo.pts[geo.pts.length-1].y,chartSaleCount=buckets.reduce((n,b)=>n+b.count,0);
 const f=state.dashboardFilters;
 const productOptions=[["all","Todos os produtos"],...state.products.map(p=>[String(p.id),p.name])];
 const typeOptions=[["all","Todos"],["sale","Vendas"],["refund","Reembolsos"]];
 const periodOptions=[["today","Hoje"],["7d","Últimos 7 dias"],["30d","Últimos 30 dias"],["month","Este mês"],["all","Todo o período"]];
 const dropdown=(label,key,options)=>'<div class="filter-field"><span class="filter-label">'+label+'</span><div class="custom-select" data-custom-select="'+key+'"><button class="custom-select-trigger" type="button" aria-expanded="false"><span>'+escapeHtml((options.find(o=>o[0]===String(f[key]))||options[0])[1])+'</span><i></i></button><div class="custom-select-menu" hidden>'+options.map(o=>'<button type="button" class="custom-select-option '+(String(f[key])===o[0]?"selected":"")+'" data-filter-key="'+key+'" data-filter-value="'+escapeHtml(o[0])+'">'+escapeHtml(o[1])+(String(f[key])===o[0]?'<span>✓</span>':'')+'</button>').join("")+'</div></div></div>';
 return '<section class="dashboard-filters">'+dropdown("Tipo","type",typeOptions)+dropdown("Produtos","product",productOptions)+dropdown("Período","period",periodOptions)+'<button class="dashboard-update" id="updateDashboard" type="button"><span>Atualizar</span><i>↻</i></button></section><div class="stats dashboard-summary"><article class="stat-card stat-card-primary"><div class="stat-top">Vendas realizadas <button class="visibility-btn '+(state.revenueHidden?"is-hidden":"")+'" id="toggleRevenueVisibility" type="button" aria-label="'+(state.revenueHidden?"Mostrar vendas realizadas":"Ocultar vendas realizadas")+'" aria-pressed="'+(state.revenueHidden?"true":"false")+'" title="'+(state.revenueHidden?"Mostrar valor":"Ocultar valor")+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.8"/><path class="eye-slash" d="M3 3 21 21"/></svg></button></div><div class="stat-value revenue-private '+(state.revenueHidden?"blurred":"")+'">'+money(total)+'</div><div class="stat-note">Faturamento total acumulado</div></article><article class="stat-card quantity-card"><div class="stat-top">Quantidade de vendas <span class="stat-icon">▤</span></div><div class="stat-value">'+sales.length+'</div><div class="stat-note">Vendas registradas no total</div></article></div><section class="panel revenue-panel"><div class="panel-head revenue-head"><div><p class="eyebrow">DESEMPENHO</p><h3>Faturamento</h3><div class="revenue-total" id="chartRevenue">'+money(totalRevenue())+'</div><span class="muted" id="chartDate">'+rangeLabel+'</span><span class="muted" id="chartSalesCount">'+chartSaleCount+' venda(s) no período</span></div><div class="range-tabs" role="group" aria-label="Período do gráfico">'+[["7d","7 dias"],["30d","30 dias"],["90d","12 semanas"],["12m","12 meses"]].map(([v,t])=>'<button class="range-btn '+(range===v?"active":"")+'" data-range="'+v+'">'+t+'</button>').join("")+'</div></div><div class="revenue-chart-wrap" id="revenueChartWrap"><div class="chart-ylabels" aria-hidden="true">'+axisLabels+'</div><svg class="revenue-chart" id="revenueChart" viewBox="0 0 800 220" preserveAspectRatio="none" role="img" aria-label="Gráfico de faturamento por período"><defs><linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#a879ff" stop-opacity=".42"/><stop offset="100%" stop-color="#8d5aff" stop-opacity=".015"/></linearGradient><linearGradient id="revenueStroke" x1="0" x2="1"><stop stop-color="#8e5cff"/><stop offset="100%" stop-color="#c2a3ff"/></linearGradient></defs>'+ticks+'<path class="revenue-area" d="'+geo.area+'" fill="url(#revenueFill)" stroke="none"/><path class="revenue-line" d="'+geo.line+'" fill="none" stroke="#b993ff" stroke-opacity="1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle class="revenue-line-end" cx="'+px+'" cy="'+py+'" r="4.5" fill="#e0caff" stroke="#9b6cff" stroke-width="2"/><line id="chartCrosshair" x1="'+px+'" x2="'+px+'" y1="15" y2="200" stroke="#c6a8ff" stroke-width="1" stroke-dasharray="4 5" opacity="0"/><circle id="chartDot" cx="'+px+'" cy="'+py+'" r="5" fill="#c19aff" stroke="#171024" stroke-width="3" opacity="0"/></svg><div class="chart-tooltip" id="chartTooltip" hidden></div></div><div class="chart-xlabels">'+labels+'</div><div class="chart-foot"><span><i class="legend-dot"></i> Faturamento por período</span><span>'+(hasSales?"Arraste no gráfico para consultar":"Suas vendas registradas aparecerão aqui")+'</span></div></section>';
}
function bindRevenueChart(){
 const svg=$("#revenueChart");if(!svg)return;
 const buckets=chartBuckets(state.chartRange||"7d"),values=buckets.map(b=>b.amount),scale=chartScale(values),max=scale.max,geometry=chartGeometry(values,max);
 const cross=$("#chartCrosshair"),dot=$("#chartDot"),tip=$("#chartTooltip"),revenue=$("#chartRevenue"),date=$("#chartDate"),salesCount=$("#chartSalesCount");let active=false;
 const clearSelection=()=>{
  active=false;cross.setAttribute("opacity","0");dot.setAttribute("opacity","0");tip.hidden=true;
  revenue.textContent=money(totalRevenue());
  date.textContent="Faturamento total";salesCount.textContent=state.sales.filter(revenueSale).length+" venda(s) registradas no total";
 };
 const selectAt=e=>{
  const rect=svg.getBoundingClientRect(),x=Math.max(0,Math.min(800,(e.clientX-rect.left)/rect.width*800)),plotX=Math.max(0,Math.min(716,x-74)),idx=Math.max(0,Math.min(buckets.length-1,Math.round(plotX/716*(buckets.length-1))));
  const px=geometry.pts[idx].x,py=geometry.pts[idx].y,b=buckets[idx];
  cross.setAttribute("x1",px);cross.setAttribute("x2",px);cross.setAttribute("opacity","1");dot.setAttribute("cx",px);dot.setAttribute("cy",py);dot.setAttribute("opacity","1");
  revenue.textContent=money(b.amount);date.textContent=b.from.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"})+(b.to.getDate()!==b.from.getDate()?" — "+b.to.toLocaleDateString("pt-BR",{day:"2-digit",month:"long"}):"");
  salesCount.textContent=b.count+" venda(s) neste período";tip.hidden=false;tip.textContent=money(b.amount)+" · "+b.count+" venda(s)";tip.style.left=Math.max(3,Math.min(95,px/800*100))+"%";
 };
 svg.addEventListener("pointerdown",e=>{active=true;svg.setPointerCapture(e.pointerId);selectAt(e);});
 svg.addEventListener("pointermove",e=>{if(active||e.pointerType==="mouse")selectAt(e);});
 svg.addEventListener("pointerup",clearSelection);svg.addEventListener("pointercancel",clearSelection);svg.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"&&!active)clearSelection();});
}


const productAssetUrls=new Map();
let productFilesDatabase=null;
function openProductFilesDB(){
 if(productFilesDatabase)return productFilesDatabase;
 productFilesDatabase=new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("Armazenamento de arquivos indisponível neste navegador."));return;}
  const request=indexedDB.open("cashfy_product_library",1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("files"))db.createObjectStore("files");};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error("Não foi possível abrir a biblioteca de arquivos."));
 });
 return productFilesDatabase;
}
async function putProductFile(id,file){
 const db=await openProductFilesDB();
 return new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").put(file,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
}
async function getProductFile(id){
 const db=await openProductFilesDB();
 return new Promise((resolve,reject)=>{const tx=db.transaction("files","readonly");const req=tx.objectStore("files").get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
}
async function removeProductFile(id){
 if(!id)return;
 const db=await openProductFilesDB();
 return new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
}
function makeProductId(){return (crypto.randomUUID?crypto.randomUUID():"p"+Date.now()+Math.random().toString(16).slice(2));}
function productFileSize(bytes){
 if(bytes<1024)return bytes+" B";
 if(bytes<1048576)return (bytes/1024).toLocaleString("pt-BR",{maximumFractionDigits:0})+" KB";
 return (bytes/1048576).toLocaleString("pt-BR",{maximumFractionDigits:1})+" MB";
}
function productFileIcon(type,name){
 if(type&&type.includes("pdf")||/\.pdf$/i.test(name))return "PDF";
 if(type&&type.startsWith("video/"))return "VID";
 if(type&&type.startsWith("image/"))return "IMG";
 if(type&&type.includes("zip")||/\.(zip|rar|7z)$/i.test(name))return "ZIP";
 if(type&&type.includes("audio"))return "ÁUD";
 return "ARQ";
}
function productsPage(){
 const editing=state.productEditor!==null;
 const product=editing&&state.productEditor!=="new"?state.products.find(p=>p.id===state.productEditor):null;
 if(editing){
  const p=product||{};
  const currentFiles=(p.assets||[]).map(a=>'<div class="product-existing-file"><span class="product-file-type">'+productFileIcon(a.type,a.name)+'</span><span class="product-file-name"><b>'+escapeHtml(a.name)+'</b><small>'+productFileSize(a.size||0)+'</small></span><a class="product-file-open" data-product-file-id="'+escapeHtml(a.id)+'" data-file-name="'+escapeHtml(a.name)+'" target="_blank" rel="noopener">Abrir</a><button type="button" class="product-file-remove" data-remove-product-asset="'+escapeHtml(a.id)+'" data-product-id="'+escapeHtml(p.id||"")+'" aria-label="Remover arquivo">×</button></div>').join("");
  return '<section class="product-editor-shell"><div class="product-editor-heading"><button type="button" class="product-back-link" data-cancel-product>← Voltar ao catálogo</button><span class="product-editor-overline">GESTÃO DE CATÁLOGO / '+(product?"EDIÇÃO":"NOVO ITEM")+'</span><h2>'+(product?"Editar produto":"Cadastrar produto")+'</h2><p>Configure a apresentação e os materiais que serão entregues ao comprador.</p></div><form id="productManagerForm" class="product-editor-form"><div class="product-editor-main"><section class="product-editor-panel"><div class="product-section-heading"><span class="product-section-index">01</span><div><h3>Informações do produto</h3><p>Os dados que aparecem na vitrine e no checkout.</p></div></div><div class="product-form-grid"><label class="product-field product-field-wide"><span>Nome do produto <i>*</i></span><input name="name" required maxlength="90" value="'+escapeHtml(p.name||"")+'" placeholder="Ex.: Biblioteca de templates premium"></label><label class="product-field"><span>Preço de venda <i>*</i></span><div class="product-price-input"><span>R$</span><input name="price" type="number" min="0" step="0.01" required value="'+(p.price??"")+'" placeholder="0,00"></div></label><label class="product-field"><span>Status</span><select name="status"><option value="Ativo" '+(p.status!=="Rascunho"?"selected":"")+'>Publicado</option><option value="Rascunho" '+(p.status==="Rascunho"?"selected":"")+'>Rascunho</option></select></label><label class="product-field product-field-wide"><span>Descrição</span><textarea name="description" rows="5" maxlength="1200" placeholder="Apresente o conteúdo, os benefícios e o que o cliente vai receber...">'+escapeHtml(p.description||"")+'</textarea><small>Uma descrição clara ajuda o comprador a entender o valor do produto.</small></label></div></section><section class="product-editor-panel"><div class="product-section-heading"><span class="product-section-index">02</span><div><h3>Configurações da oferta</h3><p>Defina como o produto será vendido e entregue.</p></div></div><div class="product-form-grid"><label class="product-field"><span>Categoria</span><select name="category"><option value="Curso" '+(p.category==="Curso"?"selected":"")+' >Curso</option><option value="E-book" '+(p.category==="E-book"?"selected":"")+' >E-book</option><option value="Mentoria" '+(p.category==="Mentoria"?"selected":"")+' >Mentoria</option><option value="Assinatura" '+(p.category==="Assinatura"?"selected":"")+' >Assinatura</option><option value="Comunidade" '+(p.category==="Comunidade"?"selected":"")+' >Comunidade</option><option value="Software" '+(p.category==="Software"?"selected":"")+' >Software</option><option value="Outro" '+(p.category==="Outro"?"selected":"")+' >Outro</option></select></label><label class="product-field"><span>Formato do produto</span><select name="format"><option value="Digital" '+(p.format==="Digital"?"selected":"")+' >Produto digital</option><option value="Serviço" '+(p.format==="Serviço"?"selected":"")+' >Serviço</option><option value="Físico" '+(p.format==="Físico"?"selected":"")+' >Produto físico</option></select></label><label class="product-field"><span>Tipo de entrega</span><select name="deliveryType"><option value="files" '+(p.deliveryType!=="members"?"selected":"")+' >Arquivos para download</option><option value="members" '+(p.deliveryType==="members"?"selected":"")+' >Área de membros</option><option value="external" '+(p.deliveryType==="external"?"selected":"")+' >Link externo / acesso</option><option value="manual" '+(p.deliveryType==="manual"?"selected":"")+' >Entrega manual</option></select></label><label class="product-field"><span>Identificador / SKU</span><input name="sku" maxlength="40" value="'+escapeHtml(p.sku||"")+'" placeholder="Ex.: CURSO-001"></label><label class="product-field"><span>Preço promocional (R$)</span><input name="salePrice" type="number" min="0" step="0.01" value="'+(p.salePrice??"")+'" placeholder="Opcional"></label><label class="product-field"><span>Limite de vendas</span><input name="stock" type="number" min="0" step="1" value="'+(p.stock??"")+'" placeholder="Vazio = ilimitado"></label><label class="product-field"><span>Garantia / reembolso</span><select name="warranty"><option value="7" '+(String(p.warranty||"7")==="7"?"selected":"")+' >7 dias</option><option value="14" '+(String(p.warranty)==="14"?"selected":"")+' >14 dias</option><option value="30" '+(String(p.warranty)==="30"?"selected":"")+' >30 dias</option><option value="none" '+(p.warranty==="none"?"selected":"")+' >Sem garantia configurada</option></select></label><label class="product-field"><span>Modelo de cobrança</span><select name="billingType"><option value="one_time" '+(p.billingType!=="subscription"?"selected":"")+' >Pagamento único</option><option value="subscription" '+(p.billingType==="subscription"?"selected":"")+' >Assinatura recorrente</option></select></label><label class="product-field"><span>Recorrência</span><select name="billingCycle"><option value="monthly" '+(p.billingCycle==="monthly"?"selected":"")+' >Mensal</option><option value="quarterly" '+(p.billingCycle==="quarterly"?"selected":"")+' >Trimestral</option><option value="semiannual" '+(p.billingCycle==="semiannual"?"selected":"")+' >Semestral</option><option value="annual" '+(p.billingCycle==="annual"?"selected":"")+' >Anual</option></select></label><label class="product-field"><span>Parcelamento máximo</span><select name="installments">'+Array.from({length:12},(_,i)=>i+1).map(n=>'<option value="'+n+'" '+(Number(p.installments||12)===n?"selected":"")+'>'+n+'x</option>').join("")+'</select></label><label class="product-field"><span>Comissão de afiliado (%)</span><input name="affiliateCommission" type="number" min="0" max="100" step="0.5" value="'+(p.affiliateCommission??0)+'" placeholder="0"></label><label class="product-field product-field-wide"><span>URL de redirecionamento após a compra</span><input name="thankYouUrl" type="url" value="'+escapeHtml(p.thankYouUrl||"")+'" placeholder="https://seudominio.com/obrigado"></label><div class="product-field product-field-wide product-option-group"><span>Meios de pagamento que deseja oferecer</span><div class="product-option-checks"><label><input type="checkbox" name="payPix" '+(p.payPix!==false?"checked":"")+'> Pix</label><label><input type="checkbox" name="payCard" '+(p.payCard!==false?"checked":"")+'> Cartão de crédito</label><label><input type="checkbox" name="payBoleto" '+(p.payBoleto?"checked":"")+'> Boleto</label></div></div><div class="product-field product-field-wide product-option-group"><span>Informações solicitadas no checkout</span><div class="product-option-checks"><label><input type="checkbox" name="buyerCpf" '+(p.buyerCpf?"checked":"")+'> CPF</label><label><input type="checkbox" name="buyerPhone" '+(p.buyerPhone!==false?"checked":"")+'> Telefone</label><label><input type="checkbox" name="buyerAddress" '+(p.buyerAddress?"checked":"")+'> Endereço</label><label><input type="checkbox" name="allowCoupon" '+(p.allowCoupon!==false?"checked":"")+'> Permitir cupom de desconto</label></div></div><label class="product-field"><span>E-mail de suporte</span><input name="supportEmail" type="email" value="'+escapeHtml(p.supportEmail||"")+'" placeholder="suporte@seudominio.com"></label><label class="product-field product-field-wide"><span>Instruções após a compra</span><textarea name="deliveryInstructions" rows="3" maxlength="1000" placeholder="Explique como o comprador receberá o produto...">'+escapeHtml(p.deliveryInstructions||"")+'</textarea></label><label class="product-field product-field-wide"><span>URL de entrega externa (se aplicável)</span><input name="deliveryUrl" type="url" value="'+escapeHtml(p.deliveryUrl||"")+'" placeholder="https://..."><small>Use quando o conteúdo estiver hospedado em outra plataforma.</small></label></div></section><section class="product-editor-panel"><div class="product-section-heading"><span class="product-section-index">03</span></div><div><h3>Identidade visual</h3><p>Uma capa consistente valoriza a apresentação do produto.</p></div></div><label class="product-cover-upload"><input type="file" name="cover" accept="image/png,image/jpeg,image/webp,image/gif"><span class="product-cover-preview" id="productCoverPreview">'+(p.imageAssetId?'<img data-product-image="'+escapeHtml(p.imageAssetId)+'" alt="Capa do produto">':'<span class="product-cover-placeholder">＋<small>Prévia da capa</small></span>')+'</span><span class="product-cover-copy"><b>Imagem de capa</b><small>PNG, JPG ou WEBP. Selecione uma imagem do dispositivo.</small><em>Escolher imagem</em></span></label></section><section class="product-editor-panel"><div class="product-section-heading"><span class="product-section-index">04</span><div><h3>Conteúdo e arquivos</h3><p>Adicione os materiais que fazem parte da entrega digital.</p></div></div><label class="product-assets-upload"><input type="file" name="assets" multiple accept=".pdf,.mp4,.mov,.webm,.mp3,.wav,.png,.jpg,.jpeg,.webp,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"><span class="product-assets-symbol">↥</span><b>Adicionar arquivos à entrega</b><small>PDF, vídeos, imagens, áudios, documentos, ZIP e outros formatos.</small><em>Selecionar arquivos</em></label><div class="product-existing-assets"><div class="product-assets-label">MATERIAIS JÁ ADICIONADOS <span>'+(p.assets||[]).length+'</span></div>'+(currentFiles||'<p class="product-no-assets">Nenhum arquivo anexado a este produto ainda.</p>')+'</div><p class="product-storage-note">Os arquivos ficam guardados no armazenamento deste navegador e dispositivo. A disponibilidade em outros aparelhos exige uma conexão futura com armazenamento em nuvem.</p></section></div><aside class="product-editor-aside"><div class="product-publish-card"><span class="product-publish-kicker">RESUMO</span><div class="product-publish-mark">✦</div><h3>'+(product?"Atualize seu produto":"Pronto para cadastrar?")+'</h3><p>Revise as informações e salve para organizar este item no seu catálogo.</p><p class="product-storage-note">A publicação fica salva neste navegador. Checkout público, link compartilhável e confirmação de pagamentos exigem servidor e gateway conectados.</p><div class="product-publish-line"><span>Campos obrigatórios</span><b>Nome e preço</b></div><div class="product-publish-line"><span>Entrega digital</span><b>Arquivos anexados</b></div><button class="product-save-button" type="submit">'+(product?"Salvar alterações":"Criar produto")+' <span>↗</span></button><button class="product-cancel-button" type="button" data-cancel-product>Cancelar</button></div></aside></div></form></section>';
 }
 const active=state.products.filter(p=>p.status!=="Rascunho").length;
 const cards=state.products.map(p=>{
  const assets=p.assets||[];
  return '<article class="product-catalog-card"><div class="product-card-visual">'+(p.imageAssetId?'<img data-product-image="'+escapeHtml(p.id)+'" alt="'+escapeHtml(p.name)+'">':'<div class="product-card-no-image"><span>✦</span><small>SEM CAPA</small></div>')+'<span class="product-card-status '+(p.status==="Rascunho"?"is-draft":"")+'">'+(p.status==="Rascunho"?"Rascunho":"Publicado")+'</span></div><div class="product-card-body"><div class="product-card-category">'+escapeHtml(p.category||"PRODUTO DIGITAL")+'</div><h3>'+escapeHtml(p.name)+'</h3><p>'+(escapeHtml(p.description||"Sem descrição cadastrada"))+'</p><div class="product-card-meta"><strong>'+money(p.price)+'</strong><span>'+assets.length+' arquivo(s)</span></div><div class="product-card-files">'+assets.slice(0,3).map(a=>'<span>'+productFileIcon(a.type,a.name)+' '+escapeHtml(a.name)+'</span>').join("")+(assets.length>3?'<span>+'+(assets.length-3)+' outros</span>':"")+'</div><div class="product-card-actions"><button type="button" data-edit-product="'+escapeHtml(p.id)+'">Editar produto <span>↗</span></button><button type="button" class="product-delete-action" data-delete-product="'+escapeHtml(p.id)+'" aria-label="Excluir produto">Excluir</button></div></div></article>';
 }).join("");
 return '<section class="product-hub"><div class="product-hub-top"><div><span class="product-hub-kicker">CENTRAL DE PRODUTOS</span><h2>Seu catálogo digital</h2><p>Gerencie produtos, apresentações e arquivos de entrega em um só lugar.</p></div><button type="button" class="product-create-button" data-action="new-product"><span>＋</span> Novo produto</button></div><div class="product-overview-strip"><div><span class="product-overview-icon">▤</span><span><small>NO CATÁLOGO</small><b>'+state.products.length.toString().padStart(2,"0")+'</b></span></div><div><span class="product-overview-icon">◈</span><span><small>PUBLICADOS</small><b>'+active.toString().padStart(2,"0")+'</b></span></div><div><span class="product-overview-icon">↥</span><span><small>ARQUIVOS ANEXADOS</small><b>'+state.products.reduce((n,p)=>n+(p.assets||[]).length,0).toString().padStart(2,"0")+'</b></span></div></div>'+(state.products.length?'<div class="product-catalog-heading"><div><h3>Produtos cadastrados</h3><span>'+state.products.length+' item(ns) na sua biblioteca</span></div><span class="product-catalog-sort">CATÁLOGO ATUALIZADO</span></div><div class="product-catalog-grid">'+cards+'</div>':'<div class="product-empty-catalog"><div class="product-empty-art"><span>✦</span><i></i><b></b></div><span class="product-hub-kicker">COMECE PELO PRIMEIRO ITEM</span><h3>Seu catálogo começa aqui.</h3><p>Cadastre um produto, adicione uma capa e organize os arquivos que farão parte da entrega digital.</p><button type="button" class="product-create-button" data-action="new-product">＋ Cadastrar primeiro produto</button></div>')+'<p class="product-local-note"><span>●</span> Biblioteca salva neste dispositivo · Arquivos mantidos no armazenamento local do navegador</p></section>';
}
async function hydrateProductAssets(){
 const targets=[...document.querySelectorAll("[data-product-image],[data-product-file-id]")];
 for(const el of targets){
  const id=el.dataset.productImage||el.dataset.productFileId;
  if(!id)continue;
  try{
   let url=productAssetUrls.get(id);
   if(!url){const blob=await getProductFile(id);if(!blob)continue;url=URL.createObjectURL(blob);productAssetUrls.set(id,url);}
   if(el.dataset.productImage){el.src=url;}
   else{el.href=url;el.download=el.dataset.fileName||"arquivo";}
  }catch(err){console.warn("Falha ao carregar arquivo do produto",err);}
 }
}
async function readProductUpload(file){
 const id=makeProductId();
 await putProductFile(id,file);
 return {id,name:file.name,type:file.type||"application/octet-stream",size:file.size};
}
async function saveProductManager(form){
 const data=new FormData(form),name=String(data.get("name")||"").trim(),price=Number(data.get("price"));
 if(!name||!Number.isFinite(price)||price<0){alert("Informe um nome e um preço válido.");return;}
 const editingId=state.productEditor&&state.productEditor!=="new"?state.productEditor:null;
 const old=editingId?state.products.find(p=>p.id===editingId):null;
 const addedIds=[];
 try{
  let imageAssetId=old?.imageAssetId||null;
  const cover=form.elements.cover.files[0];
  if(cover){const saved=await readProductUpload(cover);addedIds.push(saved.id);imageAssetId=saved.id;}
  const newAssets=[];
  for(const file of form.elements.assets.files){const saved=await readProductUpload(file);addedIds.push(saved.id);newAssets.push(saved);}
  const product={...(old||{}),id:old?.id||makeProductId(),name,price,description:String(data.get("description")||"").trim(),category:String(data.get("category")||"Outro"),format:String(data.get("format")||"Digital"),deliveryType:String(data.get("deliveryType")||"files"),sku:String(data.get("sku")||"").trim(),salePrice:data.get("salePrice")===""?null:Number(data.get("salePrice")),stock:data.get("stock")===""?null:Number(data.get("stock")),warranty:String(data.get("warranty")||"7"),billingType:String(data.get("billingType")||"one_time"),billingCycle:String(data.get("billingCycle")||"monthly"),installments:Number(data.get("installments")||12),affiliateCommission:Number(data.get("affiliateCommission")||0),thankYouUrl:String(data.get("thankYouUrl")||"").trim(),payPix:data.has("payPix"),payCard:data.has("payCard"),payBoleto:data.has("payBoleto"),buyerCpf:data.has("buyerCpf"),buyerPhone:data.has("buyerPhone"),buyerAddress:data.has("buyerAddress"),allowCoupon:data.has("allowCoupon"),supportEmail:String(data.get("supportEmail")||"").trim(),deliveryInstructions:String(data.get("deliveryInstructions")||"").trim(),deliveryUrl:String(data.get("deliveryUrl")||"").trim(),status:String(data.get("status")||"Ativo"),imageAssetId,assets:[...(old?.assets||[]),...newAssets],date:old?.date||new Date().toLocaleDateString("pt-BR"),updatedAt:new Date().toISOString()};
  if(old?.imageAssetId&&cover)await removeProductFile(old.imageAssetId);
  if(old)state.products=state.products.map(p=>p.id===old.id?product:p);else state.products.unshift(product);
  save();state.productEditor=null;render();
 }catch(err){
  for(const id of addedIds){try{await removeProductFile(id);}catch{}}
  console.error(err);alert("Não foi possível salvar os arquivos. Verifique o espaço disponível no navegador e tente novamente.");
 }
}

function salesPage(){return `<section class="panel table-panel"><div class="panel-head"><h3>Histórico de vendas</h3><span class="muted">${state.sales.length} registro(s)</span></div>${state.sales.length?`<div class="table-wrap"><table><thead><tr><th>REGISTRO</th><th>VALOR</th><th>STATUS</th><th>DATA</th></tr></thead><tbody>${state.sales.map(s=>{const d=parseSaleDate(s);return `<tr><td><span class="product-title">${escapeHtml(s.productName||s.product_name||"Venda")}</span></td><td>${money(s.amount||s.total||s.price||0)}</td><td><span class="pill">${escapeHtml(s.status||"Registrada")}</span></td><td>${d?d.toLocaleString("pt-BR"):"—"}</td></tr>`}).join("")}</tbody></table></div>`:`<div class="empty-state"><div class="empty-icon">↗</div><strong>Nenhuma venda registrada</strong><p>Os registros de venda aparecerão aqui quando o checkout for integrado.</p></div>`}</section>`}
function customersPage(){return `<section class="panel"><div class="panel-head"><h3>Base de clientes</h3><span class="muted">${state.customers.length} cliente(s)</span></div><div class="empty-state"><div class="empty-icon">♙</div><strong>Nenhum cliente cadastrado</strong><p>Os clientes serão adicionados quando o cadastro e o checkout estiverem conectados.</p></div></section>`}
const settingsDefaults={
 accountName:"Conta de teste",accountEmail:"",accountPhone:"",accountPhoto:"",accountLanguage:"pt-BR",
 companyName:"",tradeName:"",documentType:"CPF",documentNumber:"",birthDate:"",companyEmail:"",companyPhone:"",companyWebsite:"",companySegment:"",companyAddress:"",companyNumber:"",companyComplement:"",companyDistrict:"",companyCity:"",companyState:"SP",companyZip:"",
 bankName:"",bankCode:"",bankAgency:"",bankAccount:"",bankAccountType:"corrente",pixKey:"",payoutSchedule:"manual",payoutMinimum:"10",autoPayout:false,
 pixEnabled:true,cardEnabled:true,boletoEnabled:false,installmentsEnabled:true,applePayEnabled:false,googlePayEnabled:false,picPayEnabled:false,pixAutomaticEnabled:false,pixInstallmentEnabled:false,threeDsEnabled:true,maxInstallments:"12",minPayment:"5",maxPayment:"50000",acceptInternational:false,saveCard:false,
 pixFee:"0.99",cardFee:"4.99",boletoFee:"3.49",installmentFee:"2.99",refundFee:"0",chargebackFee:"0",settlementDays:"D+30",anticipationEnabled:false,
 checkoutName:"Checkout Cashfy",checkoutHeadline:"Finalize sua compra com segurança",checkoutDescription:"",checkoutLogo:"",checkoutColor:"#9565ff",checkoutBackground:"#0d0a16",checkoutButtonText:"Finalizar compra",checkoutRedirect:"",checkoutCancelRedirect:"",checkoutPhoneRequired:true,checkoutAddressRequired:false,checkoutCpfRequired:true,checkoutTermsRequired:true,checkoutCouponEnabled:true,checkoutBump:false,checkoutOnePage:true,
 fraudEnabled:true,fraudReview:"medium",blockVpn:false,blockPrepaid:false,maxAttempts:"5",refundWindow:"7",
 notifyEmail:"",notifyWhatsapp:"",notifyApproved:true,notifyRefused:true,notifyPending:true,notifyRefund:true,notifyChargeback:true,notifyWithdraw:true,notifyNewCustomer:false,notifyDailyReport:false,
 twoFactor:false,sessionAlerts:true,loginAlerts:true,apiEnvironment:"sandbox",webhookUrl:"",webhookEvents:"payment.approved,payment.refused,refund.created",apiKeyLabel:"",googleAnalytics:"",metaPixel:"",
 theme:"dark",currency:"BRL",timezone:"America/Sao_Paulo",dateFormat:"DD/MM/YYYY",compactNumbers:false,
 taxDocumentEnabled:false,taxBusinessName:"",taxDocumentNumber:"",taxMunicipalRegistration:"",taxServiceCode:"",taxEmail:"",
 supportEmail:"",supportWhatsapp:"",supportHours:"",termsUrl:"",privacyUrl:"",refundPolicyUrl:"",dataExportRequested:false
};
let cashfySettings={...settingsDefaults,...JSON.parse(localStorage.getItem("cashfy_settings")||"{}")};
const settingOptions={
 accountLanguage:[["pt-BR","Português (Brasil)"]],
 documentType:[["CPF","CPF"],["CNPJ","CNPJ"]],
 companySegment:[["digital","Produtos digitais"],["physical","Produtos físicos"],["services","Serviços"],["education","Educação e cursos"],["other","Outro"]],
 bankAccountType:[["corrente","Conta corrente"],["poupanca","Conta poupança"]],
 payoutSchedule:[["manual","Solicitação manual"],["daily","Diariamente (quando disponível)"],["weekly","Semanalmente"]],
 settlementDays:[["D+1","D+1"],["D+7","D+7"],["D+14","D+14"],["D+30","D+30"]],
 maxInstallments:[["1","À vista"],["2","2x"],["3","3x"],["6","6x"],["10","10x"],["12","12x"],["18","18x"]],
 fraudReview:[["low","Mais flexível"],["medium","Equilibrado"],["high","Mais rigoroso"]],
 refundWindow:[["7","7 dias"],["14","14 dias"],["30","30 dias"],["custom","Definido pela política"]],
 apiEnvironment:[["sandbox","Sandbox (testes)"],["production","Produção"]],
 theme:[["dark","Escuro"],["light","Claro"],["system","Seguir dispositivo"]],
 currency:[["BRL","Real brasileiro (BRL)"]],
 timezone:[["America/Sao_Paulo","Brasília (GMT-3)"],["America/Manaus","Manaus (GMT-4)"],["America/Rio_Branco","Rio Branco (GMT-5)"]],
 dateFormat:[["DD/MM/YYYY","DD/MM/AAAA"],["YYYY-MM-DD","AAAA-MM-DD"]],
 companyState:["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map(v=>[v,v])
};
function settingField(label,key,type,placeholder,note){
 type=type||"text";const value=cashfySettings[key]??"";let control="";
 if(type==="select"){
  const options=settingOptions[key]||[];
  control='<select class="settings-input" name="'+key+'" data-setting="'+key+'">'+options.map(o=>'<option value="'+o[0]+'" '+(String(value)===o[0]?"selected":"")+'>'+o[1]+'</option>').join("")+'</select>';
 }else if(type==="textarea"){
  control='<textarea class="settings-input" rows="3" name="'+key+'" data-setting="'+key+'" placeholder="'+escapeHtml(placeholder||"")+'">'+escapeHtml(value)+'</textarea>';
 }else{
  control='<input class="settings-input" type="'+type+'" name="'+key+'" data-setting="'+key+'" value="'+escapeHtml(value)+'" placeholder="'+escapeHtml(placeholder||"")+'">';
 }
 return '<label class="settings-field"><span>'+label+'</span>'+control+(note?'<small>'+note+'</small>':"")+'</label>';
}
function settingToggle(label,key,note){
 return '<label class="settings-toggle"><span><strong>'+label+'</strong>'+(note?'<small>'+note+'</small>':"")+'</span><input type="checkbox" name="'+key+'" data-setting="'+key+'" '+(cashfySettings[key]?"checked":"")+'><i></i></label>';
}
function settingsCard(icon,title,description,content){
 return '<section class="panel settings-card"><div class="settings-card-head"><span class="settings-icon">'+icon+'</span><div><h3>'+title+'</h3><p>'+description+'</p></div></div>'+content+'</section>';
}
function settingsPage(){
 const cards=[
 settingsCard("♙","Minha conta e acesso","Identificação, contato e idioma da sua conta.",'<div class="settings-fields">'+settingField("Nome de exibição","accountName")+settingField("E-mail principal","accountEmail","email","seu@email.com")+settingField("Telefone","accountPhone","tel","(11) 99999-9999")+settingField("Idioma","accountLanguage","select")+'</div><p class="settings-note">Alteração de e-mail, senha e recuperação de acesso exigem autenticação no servidor.</p>'),
 settingsCard("▣","Empresa e verificação cadastral","Dados do titular, endereço e informações comerciais.",'<div class="settings-fields">'+settingField("Razão social / nome completo","companyName")+settingField("Nome fantasia","tradeName")+settingField("Tipo de documento","documentType","select")+settingField("CPF ou CNPJ","documentNumber")+settingField("Data de nascimento / abertura","birthDate","date")+settingField("Segmento","companySegment","select")+settingField("E-mail comercial","companyEmail","email")+settingField("Telefone comercial","companyPhone","tel")+settingField("Site da empresa","companyWebsite","url","https://")+settingField("CEP","companyZip")+settingField("Endereço","companyAddress")+settingField("Número","companyNumber")+settingField("Complemento","companyComplement")+settingField("Bairro","companyDistrict")+settingField("Cidade","companyCity")+settingField("Estado","companyState","select")+'</div><div class="settings-status"><b>●</b> Verificação de identidade pendente de integração KYC</div><p class="settings-note">Documentos pessoais e comprovantes devem ser enviados por fluxo seguro do backend, nunca armazenados neste navegador.</p>'),
 settingsCard("▤","Conta bancária, recebimentos e saques","Dados de destino e preferências de repasse.",'<div class="settings-fields">'+settingField("Banco","bankName","text","Nome da instituição")+settingField("Código do banco","bankCode")+settingField("Agência","bankAgency")+settingField("Conta e dígito","bankAccount")+settingField("Tipo de conta","bankAccountType","select")+settingField("Chave Pix","pixKey")+settingField("Forma de repasse","payoutSchedule","select")+settingField("Valor mínimo para saque (R$)","payoutMinimum","number","10")+'</div>'+settingToggle("Solicitar repasse automático","autoPayout","Disponível somente após integração bancária e aprovação da conta.")+'<div class="settings-status"><b>●</b> Conta bancária não verificada — saques desativados</div>'),
 settingsCard("＄","Meios de pagamento","Métodos que poderão ser oferecidos ao comprador.",settingToggle("Pix","pixEnabled","Confirmação automática depende da API Pix do provedor.")+settingToggle("Cartão de crédito","cardEnabled","Depende de adquirente, tokenização e antifraude.")+settingToggle("Boleto bancário","boletoEnabled","Depende de emissão e conciliação bancária.")+settingToggle("Permitir parcelamento","installmentsEnabled")+settingToggle("Pix Automático para assinaturas","pixAutomaticEnabled","Requer integração bancária.")+settingToggle("Pix parcelado","pixInstallmentEnabled","Requer parceiro financeiro.")+settingToggle("Apple Pay","applePayEnabled","Depende do adquirente.")+settingToggle("Google Pay","googlePayEnabled","Depende do adquirente.")+settingToggle("PicPay","picPayEnabled","Depende do provedor.")+settingToggle("Autenticação 3DS","threeDsEnabled","Depende do adquirente.")+settingToggle("Aceitar cartões internacionais","acceptInternational","Sujeito ao contrato e às regras do adquirente.")+settingToggle("Permitir salvar cartão","saveCard","Exige tokenização PCI; nunca armazene número ou CVV no Cashfy.")+'<div class="settings-fields">'+settingField("Máximo de parcelas","maxInstallments","select")+settingField("Valor mínimo por cobrança (R$)","minPayment","number")+settingField("Valor máximo por cobrança (R$)","maxPayment","number")+'</div>'),
 settingsCard("%","Taxas, tarifas e prazos","Tabela de referência para simulação. Não representa taxas contratadas.",'<div class="settings-fields">'+settingField("Taxa Pix (%)","pixFee","number")+settingField("Taxa cartão (%)","cardFee","number")+settingField("Taxa boleto (R$)","boletoFee","number")+settingField("Adicional por parcela (%)","installmentFee","number")+settingField("Tarifa de reembolso (R$)","refundFee","number")+settingField("Tarifa de contestação (R$)","chargebackFee","number")+settingField("Prazo estimado de recebimento","settlementDays","select")+'</div>'+settingToggle("Habilitar antecipação de recebíveis","anticipationEnabled","Requer contrato, análise de risco e cálculo real pelo provedor.")+'<p class="settings-note">As tarifas oficiais, retenções, reservas e datas de liquidação devem vir do contrato e da API do processador.</p>'),
 settingsCard("▣","Checkout e experiência de compra","Personalização da página de pagamento e dados do comprador.",'<div class="settings-fields">'+settingField("Nome no checkout","checkoutName")+settingField("Título da página","checkoutHeadline")+settingField("Descrição / instruções","checkoutDescription","textarea","Informações para o comprador")+settingField("URL da logo","checkoutLogo","url","https://")+settingField("Cor dos botões","checkoutColor","color")+settingField("Cor de fundo","checkoutBackground","color")+settingField("Texto do botão","checkoutButtonText")+settingField("Redirecionamento após aprovação","checkoutRedirect","url","https://")+settingField("Redirecionamento após cancelamento","checkoutCancelRedirect","url","https://")+'</div>'+settingToggle("Solicitar telefone","checkoutPhoneRequired")+settingToggle("Solicitar endereço","checkoutAddressRequired")+settingToggle("Solicitar CPF","checkoutCpfRequired")+settingToggle("Exigir aceite dos termos","checkoutTermsRequired")+settingToggle("Exibir campo de cupom","checkoutCouponEnabled")+settingToggle("Checkout em uma página","checkoutOnePage")+settingToggle("Oferecer order bump","checkoutBump","Oferta adicional; precisa de implementação de checkout e cobrança.") ),
 settingsCard("↗","Pós-venda e recuperação","Regras de comunicação e recursos comerciais.",'<div class="settings-fields">'+settingField("Prazo de referência para reembolso","refundWindow","select")+'</div><p class="settings-note">Upsell, recuperação de carrinho, recuperação de Pix e assinaturas precisam de fluxos próprios conectados ao checkout e ao provedor.</p><div class="settings-status"><b>●</b> Automações ainda não conectadas</div>'),
 settingsCard("⬡","Antifraude e prevenção a riscos","Preferências iniciais de análise e revisão de transações.",settingToggle("Habilitar análise antifraude","fraudEnabled","A análise efetiva depende de serviço antifraude integrado.")+'<div class="settings-fields">'+settingField("Nível de revisão","fraudReview","select")+settingField("Máximo de tentativas","maxAttempts","number")+'</div>'+settingToggle("Bloquear conexões via VPN","blockVpn","Sinal de risco; não garante prevenção isoladamente.")+settingToggle("Bloquear cartões pré-pagos","blockPrepaid","Aplicação depende do retorno do adquirente.")+'<p class="settings-note">Regras não substituem monitoramento, análise de chargeback e políticas do provedor.</p>'),
 settingsCard("♧","Notificações e relatórios","Escolha alertas e endereço de recebimento.",'<div class="settings-fields">'+settingField("E-mail de notificações","notifyEmail","email","alertas@empresa.com")+settingField("WhatsApp para alertas","notifyWhatsapp","tel","(11) 99999-9999")+'</div>'+settingToggle("Pagamento aprovado","notifyApproved")+settingToggle("Pagamento recusado","notifyRefused")+settingToggle("Pagamento pendente","notifyPending")+settingToggle("Reembolso","notifyRefund")+settingToggle("Contestação / chargeback","notifyChargeback")+settingToggle("Saque e repasse","notifyWithdraw")+settingToggle("Novo cliente","notifyNewCustomer")+settingToggle("Resumo diário de vendas","notifyDailyReport")),
 settingsCard("♢","Segurança da conta","Controles que serão ativados com autenticação real.",settingToggle("Autenticação em duas etapas","twoFactor","Requer provedor de autenticação e códigos de recuperação.")+settingToggle("Avisar sobre novo dispositivo","sessionAlerts")+settingToggle("Alertas de tentativas de acesso","loginAlerts")+'<div class="settings-status"><b>●</b> Senhas, sessões ativas, dispositivos confiáveis e recuperação de conta exigem backend de autenticação.</div><p class="settings-note">Não informe senhas, códigos de autenticação ou dados completos de cartão nesta página.</p>'),
 settingsCard("⌘","API, webhooks e integrações","Preparação de conexões com sistemas externos.",'<div class="settings-fields">'+settingField("Ambiente","apiEnvironment","select")+settingField("Nome da chave (identificação)","apiKeyLabel")+settingField("URL de webhook","webhookUrl","url","https://seu-dominio.com/webhook")+settingField("Eventos de webhook","webhookEvents","textarea","payment.approved, refund.created")+settingField("Google Analytics ID","googleAnalytics")+settingField("Meta Pixel ID","metaPixel")+'</div><div class="settings-status"><b>●</b> API, assinaturas de webhook e integrações não conectadas</div><p class="settings-note">Chaves secretas devem ser geradas e guardadas exclusivamente no servidor. Webhooks precisam de assinatura, repetição segura e registro de entregas.</p>'),
 settingsCard("◐","Preferências da plataforma","Idioma, moeda, fuso e aparência do painel.",'<div class="settings-fields">'+settingField("Tema","theme","select")+settingField("Moeda","currency","select")+settingField("Fuso horário","timezone","select")+settingField("Formato de data","dateFormat","select")+'</div>'+settingToggle("Números compactos nos relatórios","compactNumbers")),
 settingsCard("▧","Dados fiscais e documentos","Informações fiscais para futura emissão de documentos.",settingToggle("Habilitar emissão fiscal","taxDocumentEnabled","Exige integração fiscal e validação contábil.")+'<div class="settings-fields">'+settingField("Nome / razão social fiscal","taxBusinessName")+settingField("CPF / CNPJ fiscal","taxDocumentNumber")+settingField("Inscrição municipal","taxMunicipalRegistration")+settingField("Código de serviço","taxServiceCode")+settingField("E-mail para documentos","taxEmail","email")+'</div><p class="settings-note">O Cashfy não emite notas fiscais nesta versão. Consulte a contabilidade sobre as obrigações aplicáveis.</p>'),
 settingsCard("§","Suporte, políticas e privacidade","Canais de atendimento, documentos legais e dados.",'<div class="settings-fields">'+settingField("E-mail de suporte","supportEmail","email","suporte@cashfy.com")+settingField("WhatsApp de suporte","supportWhatsapp","tel")+settingField("Horário de atendimento","supportHours")+settingField("Termos de uso (URL)","termsUrl","url","https://")+settingField("Política de privacidade (URL)","privacyUrl","url","https://")+settingField("Política de reembolso (URL)","refundPolicyUrl","url","https://")+'</div>'+settingToggle("Solicitar exportação dos meus dados","dataExportRequested","A exportação real precisa ser processada pelo backend.")+'<p class="settings-note">Exclusão de conta, portabilidade e solicitações LGPD devem ter fluxo autenticado, registro e confirmação.</p>')
 ];
 return '<div class="settings-intro"><div><span class="settings-live-dot"></span><strong>Central de configurações</strong><p>Gerencie cadastro, pagamentos, checkout, segurança e operação.</p></div><span class="settings-demo-badge">AMBIENTE DEMONSTRATIVO</span></div><div class="settings-warning"><strong>Importante:</strong> os campos e preferências são salvos somente neste navegador. O Cashfy ainda não está conectado a um processador de pagamentos, banco, serviço antifraude ou autenticação. Nenhuma cobrança, validação, emissão fiscal ou transferência real é executada.</div><form id="settingsForm"><div class="settings-grid">'+cards.join("")+'</div><div class="settings-actions"><span id="settingsSaved" class="settings-saved">Revise e salve suas preferências.</span><button class="primary-btn" type="submit">Salvar configurações</button></div></form>';
}function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function openModal(){$("#modal").hidden=false;$("#productForm").reset();$("#productForm").elements.name.focus();}
function closeModal(){$("#modal").hidden=true;}
const topSearchToggle=$("#topSearchToggle"),topSearchPanel=$("#topSearchPanel"),topSearchInput=$("#topSearchInput"),topSearchResults=$("#topSearchResults");
function closeTopSearch(){if(!topSearchPanel)return;topSearchPanel.hidden=true;topSearchToggle.setAttribute("aria-expanded","false");topSearchToggle.classList.remove("is-active");}
function renderTopSearch(query=""){
 if(!topSearchResults)return;
 const q=query.trim().toLocaleLowerCase("pt-BR");
 const items=Array.from(document.querySelectorAll(".sidebar [data-page]")).map(el=>({page:el.dataset.page,label:el.textContent.replace(/\\s+/g," ").trim()}));
 const unique=items.filter((item,index)=>items.findIndex(other=>other.page===item.page)===index);
 const matches=unique.filter(item=>!q||(item.label+" "+(titles[item.page]||[]).join(" ")).toLocaleLowerCase("pt-BR").includes(q));
 topSearchResults.innerHTML=matches.length?matches.map(item=>'<button type="button" class="top-search-result" data-page="'+item.page+'"><span class="top-search-result-icon">⌕</span><span><strong>'+escapeHtml(item.label)+'</strong><small>'+escapeHtml((titles[item.page]||[])[1]||"Abrir área")+'</small></span><span class="top-search-arrow">↗</span></button>').join(""):'<p class="top-search-empty">Nenhuma área encontrada.</p>';
}
topSearchToggle?.addEventListener("click",()=>{const open=topSearchPanel.hidden;topSearchPanel.hidden=!open;topSearchToggle.setAttribute("aria-expanded",String(open));topSearchToggle.classList.toggle("is-active",open);if(open){renderTopSearch("");topSearchInput.focus();}});
topSearchInput?.addEventListener("input",()=>renderTopSearch(topSearchInput.value));
$("#topSearchClose")?.addEventListener("click",closeTopSearch);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&topSearchPanel&&!topSearchPanel.hidden){closeTopSearch();topSearchToggle.focus();}});
document.addEventListener("click",e=>{if(topSearchPanel&&!topSearchPanel.hidden&&!e.target.closest("#topSearchPanel")&&!e.target.closest("#topSearchToggle"))closeTopSearch();});
function closePeriodMenu(){
 document.querySelectorAll(".dashboard-filters .custom-select-menu").forEach(menu=>{
  menu.hidden=true;
  menu.style.removeProperty("position");
  menu.style.removeProperty("top");
  menu.style.removeProperty("left");
  menu.style.removeProperty("right");
  menu.style.removeProperty("width");
  menu.style.removeProperty("max-height");
 });
 document.querySelectorAll(".custom-select-trigger").forEach(b=>b.setAttribute("aria-expanded","false"));
}

/* Ao rolar a página, fecha filtros abertos para impedir que qualquer menu fique flutuando. */
window.addEventListener("scroll",()=>{
 const open=document.querySelector(".dashboard-filters .custom-select-menu:not([hidden])");
 if(open)closePeriodMenu();
},true);
document.addEventListener("click",e=>{
 const range=e.target.closest("[data-range]");if(range){closePeriodMenu();state.chartRange=range.dataset.range;render();return;}
 const trigger=e.target.closest(".custom-select-trigger");
 const inSelect=e.target.closest(".custom-select");
 if(!inSelect&&!trigger){closePeriodMenu();document.querySelectorAll(".custom-select-menu").forEach(m=>m.hidden=true);}
 if(trigger){
  const wrap=trigger.closest(".custom-select"),menu=wrap.querySelector(".custom-select-menu"),wasOpen=trigger.getAttribute("aria-expanded")==="true";
  closePeriodMenu();
  if(!wasOpen){menu.hidden=false;trigger.setAttribute("aria-expanded","true");}
  return;
 }
 const option=e.target.closest(".custom-select-option");
 if(option){
  const menu=option.closest(".custom-select-menu"),wrap=option.closest(".custom-select");if(!wrap)return;
  const key=option.dataset.filterKey;state.dashboardFilters[key]=option.dataset.filterValue;
  wrap.querySelector(".custom-select-trigger span").textContent=option.textContent.replace("✓","").trim();
  wrap.querySelectorAll(".custom-select-option").forEach(b=>{b.classList.toggle("selected",b===option);const mark=b.querySelector("span");if(mark)mark.remove();if(b===option)b.insertAdjacentHTML("beforeend","<span>✓</span>");});
  if(menu)menu.hidden=true;
  wrap.querySelector(".custom-select-trigger").setAttribute("aria-expanded","false");return;
 }
 const update=e.target.closest("#updateDashboard");if(update){render();return;}
 const nav=e.target.closest("[data-page]");if(nav){closeTopSearch();state.page=nav.dataset.page;document.querySelectorAll(".nav-link").forEach(n=>n.classList.toggle("active",n.dataset.page===state.page));render();$("#sidebar").classList.remove("open");}
 const visibility=e.target.closest("#toggleRevenueVisibility");if(visibility){state.revenueHidden=!state.revenueHidden;const value=$(".revenue-private");value.classList.toggle("blurred",state.revenueHidden);visibility.classList.toggle("is-hidden",state.revenueHidden);visibility.setAttribute("aria-pressed",String(state.revenueHidden));visibility.setAttribute("aria-label",state.revenueHidden?"Mostrar faturamento":"Ocultar faturamento");visibility.title=state.revenueHidden?"Mostrar faturamento":"Ocultar faturamento";return;}
 if(e.target.closest('[data-action="new-product"]')){state.productEditor="new";render();return;} const editProduct=e.target.closest("[data-edit-product]");if(editProduct){state.productEditor=editProduct.dataset.editProduct;render();return;} if(e.target.closest("[data-cancel-product]")){state.productEditor=null;render();return;} const removeAsset=e.target.closest("[data-remove-product-asset]");if(removeAsset){const p=state.products.find(x=>x.id===removeAsset.dataset.productId);if(p){const asset=p.assets.find(x=>x.id===removeAsset.dataset.removeProductAsset);p.assets=p.assets.filter(x=>x.id!==removeAsset.dataset.removeProductAsset);if(asset)removeProductFile(asset.id).catch(()=>{});save();render();}return;} const deleteProduct=e.target.closest("[data-delete-product]");if(deleteProduct&&confirm("Excluir este produto e seus arquivos anexados?")){const p=state.products.find(x=>x.id===deleteProduct.dataset.deleteProduct);if(p){if(p.imageAssetId)removeProductFile(p.imageAssetId).catch(()=>{});(p.assets||[]).forEach(a=>removeProductFile(a.id).catch(()=>{}));}state.products=state.products.filter(x=>x.id!==deleteProduct.dataset.deleteProduct);save();render();return;}
 const del=e.target.closest("[data-delete]");if(del&&confirm("Excluir este produto?")){state.products=state.products.filter(p=>p.id!==del.dataset.delete);save();render();}
});
document.addEventListener("submit",e=>{if(e.target.id==="settingsForm"){e.preventDefault();const next={...cashfySettings};e.target.querySelectorAll("[data-setting]").forEach(el=>{next[el.dataset.setting]=el.type==="checkbox"?el.checked:el.value;});cashfySettings=next;localStorage.setItem("cashfy_settings",JSON.stringify(cashfySettings));const saved=$("#settingsSaved");if(saved)saved.textContent="Configurações salvas neste navegador.";}});
document.addEventListener("change",e=>{if(e.target.matches('#productManagerForm input[name="cover"]')){const file=e.target.files[0],preview=$("#productCoverPreview");if(file&&preview){const url=URL.createObjectURL(file);preview.innerHTML='<img src="'+url+'" alt="Prévia da capa selecionada">';}}}); document.addEventListener("submit",e=>{if(e.target.id==="productManagerForm"){e.preventDefault();saveProductManager(e.target);}}); $("#productForm").addEventListener("submit",e=>{e.preventDefault();const data=new FormData(e.currentTarget);state.products.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:data.get("name").trim(),price:Number(data.get("price")),description:data.get("description").trim(),date:new Date().toLocaleDateString("pt-BR")});save();closeModal();state.page="products";document.querySelectorAll(".nav-link").forEach(n=>n.classList.toggle("active",n.dataset.page==="products"));render();});
$("#closeModal").addEventListener("click",closeModal);$("#cancelModal").addEventListener("click",closeModal);$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")closeModal();});$("#mobileMenu").addEventListener("click",()=>{const sidebar=$("#sidebar");const opening=!sidebar.classList.contains("open");sidebar.classList.toggle("open");});$("#sidebarToggle").addEventListener("click",()=>{const sidebar=$("#sidebar");if(window.matchMedia("(max-width: 650px)").matches){sidebar.classList.remove("open");}else{const collapsed=sidebar.classList.toggle("collapsed");const button=$("#sidebarToggle");button.setAttribute("aria-label",collapsed?"Expandir barra lateral":"Recolher barra lateral");button.title=collapsed?"Expandir barra lateral":"Recolher barra lateral";}});
render();
const loadingScreen=$("#loadingScreen");
$("#appShell").hidden=true;
if(loadingScreen){window.setTimeout(()=>{loadingScreen.classList.add("is-hidden");loadingScreen.setAttribute("aria-hidden","true");window.setTimeout(()=>{introFinished=true;$("#appShell").hidden=false;startRevealSequence();},650);} ,4400);}else{$("#appShell").hidden=false;startRevealSequence();}



function cashfyAssistReply(input){
 const q=input.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"");
 const answers=[
  [/^(oi|ola|e ai|bom dia|boa tarde|boa noite|tudo bem)[!?. ]*$/,"Olá! Sou o Cashfy Assist. Posso orientar você pelas áreas e funções disponíveis no Cashfy. O que você gostaria de fazer?"],
  [/(produto|cadastrar produto|criar produto|publicar produto)/,"Para organizar seus produtos, abra **Produtos** na barra lateral. Lá você encontra as opções de cadastro, edição e gerenciamento do catálogo."],
  [/(venda|vendas|pedido|pedidos|faturamento)/,"A área **Vendas** reúne os pedidos registrados. No **Dashboard**, você acompanha os indicadores e o gráfico de desempenho. Os dados exibidos dependem dos registros existentes no aplicativo."],
  [/(link de pagamento|cobranca|cobrar)/,"Abra **Links de pagamento** na seção Sistema. Você pode preencher os dados da cobrança e gerar um link demonstrativo. O processamento real depende de uma integração de pagamentos."],
  [/(cliente|clientes)/,"A área **Clientes** permite consultar a base de clientes registrada no Cashfy."],
  [/(meta|metas|objetivo)/,"Acesse **Metas** para acompanhar seu progresso e as faixas de conquistas. O painel calcula o avanço com base nos registros de faturamento."],
  [/(assinatura|assinaturas|recorrente)/,"Em **Minhas assinaturas**, você pode organizar planos e recorrências cadastradas no ambiente do Cashfy."],
  [/(cupom|desconto)/,"Acesse **Cupons** para criar códigos promocionais, definir descontos, limite de uso e validade."],
  [/(afiliado|afiliados|comissao)/,"Na área **Afiliados**, você pode registrar parceiros, definir comissões e acompanhar o status."],
  [/(relatorio|relatorios|indicador)/,"Abra **Relatórios** para consultar os indicadores disponíveis para sua operação."],
  [/(saldo|saque|saques|transacao|transacoes)/,"As áreas **Saldo e saques** e **Transações** organizam as movimentações demonstrativas registradas no Cashfy."],
  [/(checkout|pagamento|pix|cartao)/,"Em **Checkout**, você pode personalizar a apresentação da página e selecionar os meios de pagamento exibidos. A captura de pagamentos reais ainda exige integração com um processador."],
  [/(area de membros|membros|aluno|curso)/,"Acesse **Área de membros** para organizar produtos, alunos e permissões de acesso."],
  [/(ajuda|o que voce faz|como funciona|opcoes|areas)/,"Posso orientar você sobre Produtos, Vendas, Clientes, Assinaturas, Reembolsos, Afiliados, Cupons, Checkout, Saldo, Relatórios, Metas, Links de pagamento e Área de membros. Diga o que deseja fazer."],
  [/(contraditorio|contradicao|contradiz|verdade ou mentira)/,"Quando uma pergunta parece contraditória, eu separo as afirmações e verifico se elas podem ser verdadeiras ao mesmo tempo. Se faltar contexto, vou pedir que você especifique o que quis dizer."],
  [/(obrigado|obrigada|valeu)/,"Por nada! Se precisar de orientação sobre alguma área do Cashfy, é só perguntar."]
 ];
 for(const [pattern,answer] of answers){if(pattern.test(q))return answer;}
 if(q.includes("?"))return "Entendi sua pergunta. Ainda não tenho uma resposta cadastrada para esse assunto. Posso orientar sobre as funções e áreas do Cashfy; tente explicar o que deseja fazer dentro da plataforma.";
 return "Entendi. Posso ajudar com orientações sobre as ferramentas do Cashfy. Você pode reformular sua solicitação como uma pergunta ou dizer qual área deseja acessar.";
}
function cashfyAssistSend(value){
 const text=String(value||"").trim();if(!text)return;
 let history=[];try{history=JSON.parse(localStorage.getItem("cashfy_assist_history")||"[]");}catch{}
 const stamp=()=>new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
 history.push({role:"user",text,time:stamp()});
 history.push({role:"bot",text:cashfyAssistReply(text),time:stamp()});
 history=history.slice(-80);localStorage.setItem("cashfy_assist_history",JSON.stringify(history));
 render();
 const chat=$("#assistChat");if(chat)chat.scrollTop=chat.scrollHeight;
 const input=$("#assistChatInput");if(input)input.focus();
}
document.addEventListener("submit",e=>{if(e.target.id==="assistChatForm"){e.preventDefault();const input=$("#assistChatInput");cashfyAssistSend(input?.value||"");}});
document.addEventListener("click",e=>{
 const prompt=e.target.closest("[data-assist-prompt]");if(prompt){cashfyAssistSend(prompt.dataset.assistPrompt);return;}
 if(e.target.closest("#assistClear")){localStorage.removeItem("cashfy_assist_history");render();return;}
});

document.addEventListener("submit",e=>{
 const f=e.target;
 const read=name=>f.elements[name]?.value?.trim()||"";
 if(f.id==="paymentLinkForm"){e.preventDefault();moduleData.paymentLinks.unshift({name:read("name"),amount:Number(read("amount")),method:read("method"),type:read("type"),created:new Date().toLocaleDateString("pt-BR"),status:"Ativo",url:location.origin+location.pathname+"#checkout-"+Date.now()});persistModule("paymentLinks");render();}
 if(f.id==="coproductionForm"){e.preventDefault();const share=Number(read("share"));const total=moduleData.coproductions.reduce((n,x)=>n+(x.status==="Ativo"?Number(x.share):0),0);if(share<=0||share+total>100){alert("A participação total dos coprodutores não pode ultrapassar 100%.");return;}moduleData.coproductions.unshift({name:read("name"),email:read("email"),share,role:read("role"),status:"Ativo"});persistModule("coproductions");render();}
 if(f.id==="memberForm"){e.preventDefault();moduleData.members.unshift({name:read("name"),email:read("email"),product:read("product"),access:read("access"),status:"Ativo"});persistModule("members");render();}
 if(f.id==="disputeForm"){e.preventDefault();moduleData.disputes.unshift({sale:read("sale"),customer:read("customer"),amount:Number(read("amount")),reason:read("reason"),deadline:read("deadline"),status:"Aberta"});persistModule("disputes");render();}
 if(f.id==="refundForm"){e.preventDefault();moduleData.refunds.unshift({id:Date.now().toString().slice(-7),sale:read("sale"),customer:read("customer"),contact:read("contact"),amount:Number(read("amount")),reason:read("reason"),status:"Solicitado",requestedAt:Date.now(),deadlineAt:Date.now()+24*60*60*1000});persistModule("refunds");render();}
 if(f.id==="subscriptionForm"){e.preventDefault();moduleData.subscriptions.unshift({name:read("name"),customer:read("customer"),amount:Number(read("amount")),cycle:read("cycle"),status:"Ativa"});persistModule("subscriptions");render();}
 if(f.id==="affiliateForm"){e.preventDefault();moduleData.affiliates.unshift({name:read("name"),email:read("email"),commission:Number(read("commission")),code:read("code"),status:"Ativo"});persistModule("affiliates");render();}
 if(f.id==="couponForm"){e.preventDefault();moduleData.coupons.unshift({code:read("code").toUpperCase(),kind:read("kind"),discount:Number(read("discount")),uses:Number(read("uses")),expires:read("expires"),status:"Ativo"});persistModule("coupons");render();}
 if(f.id==="checkoutForm"){e.preventDefault();moduleData.checkout={title:read("title"),button:read("button"),color:read("color"),pix:f.elements.pix.checked,card:f.elements.card.checked,boleto:f.elements.boleto.checked};persistModule("checkout");render();}
 if(f.id==="withdrawForm"){e.preventDefault();const amount=Number(read("amount"));if(!(amount>0)){alert("Informe um valor válido.");return;}moduleData.withdrawals.unshift({amount,destination:read("destination"),date:new Date().toLocaleString("pt-BR"),status:"Solicitado"});persistModule("withdrawals");render();}
 if(f.id==="integrationsForm"){e.preventDefault();moduleData.integrations={};["analytics","pixel","webhook","api"].forEach(k=>moduleData.integrations[k]={enabled:f.elements[k].checked,value:f.elements[k+"_value"].value.trim()});persistModule("integrations");render();}
});
document.addEventListener("click",e=>{
 const linkCopy=e.target.closest("[data-link-copy]");if(linkCopy){const item=moduleData.paymentLinks[Number(linkCopy.dataset.linkCopy)];if(item){navigator.clipboard?.writeText(item.url).then(()=>alert("Link copiado."),()=>alert(item.url));}return;}
 const linkToggle=e.target.closest("[data-link-toggle]");if(linkToggle){const item=moduleData.paymentLinks[Number(linkToggle.dataset.linkToggle)];if(item){item.status=item.status==="Ativo"?"Pausado":"Ativo";persistModule("paymentLinks");render();}return;}
 const copro=e.target.closest("[data-coproduction]");if(copro){const item=moduleData.coproductions[Number(copro.dataset.coproduction)];if(item){item.status=item.status==="Ativo"?"Pausado":"Ativo";persistModule("coproductions");render();}return;}
 const member=e.target.closest("[data-member]");if(member){const item=moduleData.members[Number(member.dataset.member)];if(item){item.status=item.status==="Ativo"?"Suspenso":"Ativo";persistModule("members");render();}return;}
 const dispute=e.target.closest("[data-dispute]");if(dispute){const item=moduleData.disputes[Number(dispute.dataset.dispute)];if(item){item.status="Documentação registrada";persistModule("disputes");render();}return;}
 const refund=e.target.closest("[data-refund]");if(refund){const r=moduleData.refunds[Number(refund.dataset.id)];if(r){r.status=refund.dataset.refund==="approve"?"Reembolso processado (simulação)":"Pedido cancelado pelo comprador";persistModule("refunds");render();}return;}
 const sub=e.target.closest("[data-subscription]");if(sub){const s=moduleData.subscriptions[Number(sub.dataset.subscription)];if(s){s.status=s.status==="Ativa"?"Cancelada":"Ativa";persistModule("subscriptions");render();}return;}
 const aff=e.target.closest("[data-affiliate]");if(aff){const a=moduleData.affiliates[Number(aff.dataset.affiliate)];if(a){a.status=a.status==="Ativo"?"Pausado":"Ativo";persistModule("affiliates");render();}return;}
 const coupon=e.target.closest("[data-coupon]");if(coupon){const a=moduleData.coupons[Number(coupon.dataset.coupon)];if(a){a.status=a.status==="Ativo"?"Pausado":"Ativo";persistModule("coupons");render();}return;}
 const couponDelete=e.target.closest("[data-coupon-delete]");if(couponDelete&&confirm("Excluir este cupom?")){moduleData.coupons.splice(Number(couponDelete.dataset.couponDelete),1);persistModule("coupons");render();return;}
 if(e.target.closest("#exportTransactions")||e.target.closest("#exportReport")){const rows=[["ID","Descrição","Valor","Status","Data"],...state.sales.map(s=>[s.id||"",s.productName||s.product_name||"Venda",s.amount||s.total||s.price||0,s.status||"Registrada",s.dateISO||s.date||""])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\n");const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="cashfy-relatorio.csv";a.click();URL.revokeObjectURL(url);}
});

document.addEventListener("input",e=>{if(e.target.id==="transactionSearch"){const q=e.target.value.toLowerCase();document.querySelectorAll(".module-table tbody tr").forEach(row=>{row.hidden=!row.textContent.toLowerCase().includes(q);});}});
