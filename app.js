const instruments=[
{name:"XAUUSD",desc:"الذهب مقابل الدولار",vol:72,move:"مرتفع نسبياً"},
{name:"GBPJPY",desc:"الإسترليني مقابل الين",vol:88,move:"مرتفع نسبياً"},
{name:"GBPUSD",desc:"الإسترليني مقابل الدولار",vol:64,move:"متوسط"},
{name:"EURJPY",desc:"اليورو مقابل الين",vol:76,move:"مرتفع نسبياً"},
{name:"GBPAUD",desc:"الإسترليني مقابل الأسترالي",vol:82,move:"مرتفع نسبياً"},
{name:"EURUSD",desc:"اليورو مقابل الدولار",vol:48,move:"متوسط"},
{name:"USDJPY",desc:"الدولار مقابل الين",vol:57,move:"متوسط"}
];
const marketList=document.querySelector("#marketList"),scannerList=document.querySelector("#scannerList");
marketList.innerHTML=instruments.map(x=>`<article class="market"><div><b>${x.name}</b><small>${x.desc}</small></div><span>بيانات افتراضية</span></article>`).join("");
scannerList.innerHTML=[...instruments].sort((a,b)=>b.vol-a.vol).map(x=>`<article class="scan"><div class="scan-head"><b>${x.name}</b><span>${x.move}</span></div><div class="bar"><i style="width:${x.vol}%"></i></div><small class="muted">مؤشر توضيحي افتراضي: ${x.vol}/100</small></article>`).join("");
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab,.panel").forEach(x=>x.classList.remove("active"));b.classList.add("active");document.getElementById(b.dataset.tab).classList.add("active")}));
document.querySelector("#analyze").addEventListener("click",()=>{const sym=document.querySelector("#symbol").value,tf=document.querySelector("#timeframe").value;document.querySelector("#analysisResult").innerHTML=`<b>شرح تدريبي: ${sym} · ${tf}</b><p>في التطبيق المتصل بالبيانات، تتم مقارنة EMA 20 مع EMA 50 لفهم الاتجاه، ويُقرأ RSI لقياس الزخم، بينما يوضح ATR مدى الحركة المعتاد. لا يمكن استنتاج اتجاه حالي من هذه النسخة لأنها لا تستقبل شموعاً حقيقية.</p><p><b>النتيجة:</b> لا تتوفر بيانات كافية لتقييم السوق.</p>`});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
