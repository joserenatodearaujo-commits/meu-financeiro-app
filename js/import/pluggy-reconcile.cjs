'use strict';
const PluggyDraft=(()=>{
 const plain=(x)=>String(x??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
 const humanDay=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Recife",year:"numeric",month:"2-digit",day:"2-digit"});
 function day(x){
  if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}(?:$|T.*(?:Z|[+-]\d\d:\d\d)$)/.test(x))return "";
  const y=x.slice(0,10), m=Date.parse(y+"T00:00:00Z");
  if(!Number.isFinite(m)||new Date(m).toISOString().slice(0,10)!==y)return "";
  if(x===y)return y;
  const n=Date.parse(x);return Number.isFinite(n)?humanDay.format(n):"";
 }
 function propose(preview,financial,mapping={}){
  if(preview?.mode!=="preview-only"||!Array.isArray(preview.transactions)||!Array.isArray(financial?.transactions)||!Array.isArray(financial?.accounts))
    throw Error("Abra o cofre e uma prévia validada antes de conciliar.");
  const accounts=new Map(financial.accounts.map(a=>[a.id,a])),dedup=new Set(),past=new Set();
  const existing=financial.transactions;
  const holddate=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
  const key=(account,type,cents,d,desc)=>JSON.stringify([account,type,cents,d,plain(desc)]);
  const batch=new Map();
  const mapped=new Map();
  for(const [external,local] of Object.entries(mapping)){
   if(mapped.has(local))throw Error("Duas origens não podem usar a mesma conta.");
   mapped.set(local,external);
  }
  for(const t of existing){
    if(typeof t.openFinanceKey==="string")past.add(t.openFinanceKey);
    const dt=day(t.purchaseDate||t.paymentDate);
    if(dt&&!t.recurring&&Number.isFinite(Number(t.amount)))for(const n of [-1,0,1])dedup.add(key(t.cardId||t.accountId,t.type,Math.round(Number(t.amount)*100),holddate(dt,n),t.description));
  }
  const out=[];
  for(const x of preview.transactions){
   const sourceKey=JSON.stringify(["pluggy",x?.accountId,x?.id]);
   const dt=day(x?.postedAt), value=x?.amountCents, desc=String(x?.description??"").trim();
   const result={sourceKey,date:dt,description:desc,amountCents:value,action:"revisar",record:null};
   out.push(result);
   if(!x?.id||!x?.accountId||!dt||dt<preview.from||dt>preview.to||!desc||!Number.isSafeInteger(value)||!value||!["bank","card"].includes(x.type)){result.action="dados_incompletos";continue;}
   if(past.has(sourceKey)){result.action="já_importado";continue;}
   const a=accounts.get(mapping[x.accountId]);
   if(!a||a.type!==x.type){result.action="vincular_conta";continue;}
   const s=plain(desc), op=plain(x.operationType);
   if(/pagamento fatura|pagamento de fatura|pgto fatura|pagamento recebido/.test(s)||op==="pagamento fatura"){result.action="conciliar_fatura";continue;}
   if(/saque|retirada em dinheiro/.test(s)||op==="saque"){result.action="transferir_para_carteira";continue;}
   if(x.type==="card"){result.action="conferir_compra_parcelas_fatura";continue;} // Não usar data de postagem como data de compra.
   if(/\bpix\b|\bted\b|\btransferencia\b/.test(s)||/\bpix\b|\bted\b|\btransferencia\b|\btef\b/.test(op)){
    result.action="classificar_transferência";continue;
   }
   const salary=op==="folha pagamento"&&value>0, tariff=/^pacote tarifa servicos$|^tarifa servicos avulsos$/.test(op)&&value<0;
   if(!salary&&!tariff){result.action="classificar_movimentação";continue;}
   const type=salary?"income":"expense",cents=Math.abs(value), k=key(a.id,type,cents,dt,desc);
   if(dedup.has(k)){result.action="possível_duplicata";continue;}
   const other=batch.get(k), repeat=out.find(y=>y!==result&&y.sourceKey===sourceKey);
   if(other||repeat){
    result.action="possível_duplicata";
    if(other?.record){other.action="possível_duplicata";other.record=null;}
    if(repeat?.record){repeat.action="possível_duplicata";repeat.record=null;}
    continue;
   }
   batch.set(k,result);
   result.action="prévia_para_conferir";
   result.record={type,accountId:a.id,cardId:"",description:desc,amount:cents/100,purchaseDate:dt,paymentDate:dt,
      recurring:false,installments:1,firstDue:"",macro:salary?"Outros":"Financeiro",micro:salary?"Diversos":"Tarifas",openFinanceKey:sourceKey};
  }
  return out;
 }
 return Object.freeze({propose});
})();
if(typeof module!=="undefined")module.exports=PluggyDraft;