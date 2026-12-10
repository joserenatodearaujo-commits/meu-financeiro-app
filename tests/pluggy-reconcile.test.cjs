const assert=require('node:assert/strict'),p=require('../js/import/pluggy-reconcile.cjs');
const row=(id,desc,operationType,amountCents,more={})=>({id,accountId:'ext',type:'bank',description:desc,operationType,amountCents,postedAt:'2026-11-10',...more});
const b={mode:'preview-only',from:'2026-11-01',to:'2026-11-30',transactions:[
row('1','Salário','FOLHA_PAGAMENTO',250000),row('2','Tarifa','TARIFA_SERVIÇOS_AVULSOS',-889),
row('3','Pix recebido','PIX',5000),row('4','Pagamento de fatura','PAGAMENTO_FATURA',-12000),
row('5','Saque ATM','SAQUE',-5000),row('6','Compra','',3500,{accountId:'car',type:'card'}),
row('7','Tarifa repetida','TARIFA_SERVIÇOS_AVULSOS',-122),row('8','Tarifa repetida','TARIFA_SERVIÇOS_AVULSOS',-122)]};
const m={ext:'bank',car:'card'},f={accounts:[{id:'bank',type:'bank'},{id:'card',type:'card'}],transactions:[]};
const c=p.propose(b,f,m);
assert.deepEqual(c.map(x=>x.action),['prévia_para_conferir','prévia_para_conferir','classificar_transferência','conciliar_fatura','transferir_para_carteira','conferir_compra_parcelas_fatura','possível_duplicata','possível_duplicata']);
assert.equal(c[1].record.amount,8.89);assert.equal(c[0].record.type,'income');assert.equal(f.transactions.length,0);
assert.equal(p.propose(b,{...f,transactions:[c[0].record]},m)[0].action,'já_importado');
assert.equal(p.propose(b,{...f,transactions:[{...c[0].record,openFinanceKey:undefined,purchaseDate:'2026-11-11'}]},m)[0].action,'possível_duplicata');
assert.throws(()=>p.propose(b,f,{ext:'bank',car:'bank'}));
assert.equal(p.propose(b,f,{})[0].action,'vincular_conta');
console.log("OK: cofre inalterado, categorias conservadoras, pagamentos de fatura sem despesa, idempotência e duplicidades legadas.");
