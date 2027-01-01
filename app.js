const instruments = [
  { name: "XAUUSD", desc: "الذهب مقابل الدولار", vol: 72, move: "مرتفع نسبياً" },
  { name: "GBPJPY", desc: "الإسترليني مقابل الين", vol: 88, move: "مرتفع نسبياً" },
  { name: "GBPUSD", desc: "الإسترليني مقابل الدولار", vol: 64, move: "متوسط" },
  { name: "EURJPY", desc: "اليورو مقابل الين", vol: 76, move: "مرتفع نسبياً" },
  { name: "GBPAUD", desc: "الإسترليني مقابل الأسترالي", vol: 82, move: "مرتفع نسبياً" },
  { name: "EURUSD", desc: "اليورو مقابل الدولار", vol: 48, move: "متوسط" },
  { name: "USDJPY", desc: "الدولار مقابل الين", vol: 57, move: "متوسط" }
];

const marketList = document.querySelector("#marketList");
const scannerList = document.querySelector("#scannerList");

const STATUS_LABELS = {
  live: "سعر حي",
  cached: "محفوظ مؤقتاً",
  demo: "بيانات افتراضية"
};

function formatPrice(symbol, price) {
  if (typeof price !== "number" || Number.isNaN(price)) return "—";
  if (symbol === "XAUUSD") return price.toFixed(2);
  if (symbol === "USDJPY" || symbol === "EURJPY" || symbol === "GBPJPY") return price.toFixed(3);
  return price.toFixed(5);
}

function renderMarketSkeleton() {
  marketList.innerHTML = instruments
    .map(
      (x) =>
        `<article class="market" data-symbol="${x.name}"><div><b>${x.name}</b><small>${x.desc}</small></div><span class="price-badge">جاري التحديث...</span></article>`
    )
    .join("");
}

async function refreshMarketPrices() {
  if (!window.MarketDataService || typeof window.MarketDataService.fetchQuote !== "function") {
    marketList.innerHTML = instruments
      .map(
        (x) =>
          `<article class="market"><div><b>${x.name}</b><small>${x.desc}</small></div><span>بيانات افتراضية</span></article>`
      )
      .join("");
    return;
  }

  renderMarketSkeleton();

  await Promise.all(
    instruments.map(async (item) => {
      const card = marketList.querySelector(`[data-symbol="${item.name}"]`);
      if (!card) return;
      try {
        const quote = await window.MarketDataService.fetchQuote(item.name);
        const label = STATUS_LABELS[quote.status] || "بيانات افتراضية";
        const priceText = formatPrice(item.name, quote.price);
        card.innerHTML = `<div><b>${item.name}</b><small>${item.desc} · ${quote.source}</small></div><span><b>${priceText}</b> · ${label}</span>`;
      } catch (_) {
        card.innerHTML = `<div><b>${item.name}</b><small>${item.desc}</small></div><span>بيانات افتراضية</span>`;
      }
    })
  );
}

scannerList.innerHTML = [...instruments]
  .sort((a, b) => b.vol - a.vol)
  .map(
    (x) =>
      `<article class="scan"><div class="scan-head"><b>${x.name}</b><span>${x.move}</span></div><div class="bar"><i style="width:${x.vol}%"></i></div><small class="muted">مؤشر توضيحي افتراضي: ${x.vol}/100</small></article>`
  )
  .join("");

document.querySelectorAll(".tab").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll(".tab,.panel").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    document.getElementById(b.dataset.tab).classList.add("active");
  })
);

document.querySelector("#analyze").addEventListener("click", async () => {
  const symSelect = document.querySelector("#symbol").value;
  const symCode = symSelect.split(" ")[0].trim();
  const tf = document.querySelector("#timeframe").value;
  const resultEl = document.querySelector("#analysisResult");

  resultEl.innerHTML = `<b>جاري جلب البيانات لـ ${symSelect} · ${tf}...</b>`;

  let quoteInfo = "";
  if (window.MarketDataService && typeof window.MarketDataService.fetchQuote === "function") {
    const quote = await window.MarketDataService.fetchQuote(symCode);
    const label = STATUS_LABELS[quote.status] || "بيانات افتراضية";
    quoteInfo = `<p><b>السعر المرجعي:</b> ${formatPrice(symCode, quote.price)} (${label} — ${quote.source})</p>`;
  }

  resultEl.innerHTML = `<b>شرح تدريبي: ${symSelect} · ${tf}</b>${quoteInfo}<p>في التطبيق المتصل بالبيانات، تتم مقارنة EMA 20 مع EMA 50 لفهم الاتجاه، ويُقرأ RSI لقياس الزخم، بينما يوضح ATR مدى الحركة المعتاد. لا يمكن استنتاج اتجاه حالي من هذه النسخة لأنها لا تستقبل شموعاً حقيقية.</p><p><b>النتيجة:</b> لا تتوفر بيانات كافية لتقييم السوق.</p>`;
});

refreshMarketPrices();
setInterval(refreshMarketPrices, 60 * 1000);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
