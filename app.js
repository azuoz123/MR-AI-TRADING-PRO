const instruments = [
  { name: "XAUUSD", desc: "الذهب مقابل الدولار", vol: 72, move: "مرتفع نسبياً", baseSpread: 0.35 },
  { name: "GBPJPY", desc: "الإسترليني مقابل الين", vol: 88, move: "مرتفع نسبياً", baseSpread: 2.2 },
  { name: "GBPUSD", desc: "الإسترليني مقابل الدولار", vol: 64, move: "متوسط", baseSpread: 1.2 },
  { name: "EURJPY", desc: "اليورو مقابل الين", vol: 76, move: "مرتفع نسبياً", baseSpread: 1.6 },
  { name: "GBPAUD", desc: "الإسترليني مقابل الأسترالي", vol: 82, move: "مرتفع نسبياً", baseSpread: 2.8 },
  { name: "EURUSD", desc: "اليورو مقابل الدولار", vol: 48, move: "متوسط", baseSpread: 0.8 },
  { name: "USDJPY", desc: "الدولار مقابل الين", vol: 57, move: "متوسط", baseSpread: 1.0 }
];

const marketList = document.querySelector("#marketList");
const scannerList = document.querySelector("#scannerList");

const STATUS_LABELS = {
  live: "سعر حي",
  cached: "محفوظ مؤقتاً",
  closed: "السوق مغلق",
  demo: "بيانات افتراضية"
};

function formatPrice(symbol, price) {
  if (typeof price !== "number" || Number.isNaN(price)) return "—";
  if (symbol === "XAUUSD") return price.toFixed(2);
  if (symbol === "USDJPY" || symbol === "EURJPY" || symbol === "GBPJPY") return price.toFixed(3);
  return price.toFixed(5);
}

// تقدير تعليمي للسبريد لأن Frankfurter يوفّر سعراً مرجعياً واحداً وليس Bid/Ask
function estimateSpread(symbol, status, marketOpen) {
  const item = instruments.find((x) => x.name === symbol);
  const base = item ? item.baseSpread : 1.0;

  let multiplier = 1.0;
  if (!marketOpen || status === "closed") multiplier = 2.8; // اتساع نموذجي عند الإغلاق/ضعف السيولة
  else if (status === "cached") multiplier = 1.3;
  else if (status === "demo") multiplier = 1.5;

  const value = base * multiplier;
  if (symbol === "XAUUSD") {
    return `${value.toFixed(2)} $`;
  }
  return `${value.toFixed(1)} pip`;
}

function getMarketSessionLabel(quote) {
  const isOpen =
    typeof quote.marketOpen === "boolean"
      ? quote.marketOpen
      : window.MarketDataService?.isForexMarketOpen?.() ?? false;

  if (quote.symbol === "XAUUSD") return "مرجع مغلق/غير متصل";
  if (quote.status === "closed" || !isOpen) return "السوق مغلق";
  return "السوق مفتوح";
}

function calcEMA(values, period) {
  if (!Array.isArray(values) || values.length < period) return null;
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(values, period = 14) {
  if (!Array.isArray(values) || values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcATR(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length <= period) return null;
  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trs.push(tr);
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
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
        const sessionText = getMarketSessionLabel({ ...quote, symbol: item.name });
        const spreadText = estimateSpread(item.name, quote.status, quote.marketOpen);

        card.innerHTML = `
          <div>
            <b>${item.name}</b>
            <small>${item.desc} · ${quote.source}</small>
            <small class="muted">${sessionText} · سبريد تقديري: ${spreadText}</small>
          </div>
          <span><b>${priceText}</b> · ${label}</span>
        `;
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

  resultEl.innerHTML = `<b>جاري حساب المؤشرات لـ ${symSelect} · ${tf}...</b>`;

  if (!window.MarketDataService || typeof window.MarketDataService.fetchHistory !== "function") {
    resultEl.innerHTML = `<b>تعذر الوصول إلى خدمة البيانات.</b>`;
    return;
  }

  const history = await window.MarketDataService.fetchHistory(symCode, tf);
  const closes = history.candles.map((c) => c.close);
  const ema20 = calcEMA(closes, 20);
  const ema50 = calcEMA(closes, 50);
  const rsi14 = calcRSI(closes, 14);
  const atr14 = calcATR(history.candles, 14);

  const label = STATUS_LABELS[history.status] || "بيانات افتراضية";
  const sessionText = getMarketSessionLabel({ ...history, symbol: symCode });
  const spreadText = estimateSpread(symCode, history.status, history.marketOpen);

  const trendText =
    ema20 !== null && ema50 !== null
      ? ema20 > ema50
        ? "صاعد تعليمياً (EMA 20 أعلى من EMA 50)"
        : "هابط تعليمياً (EMA 20 أدنى من EMA 50)"
      : "غير كافٍ";

  const rsiText =
    rsi14 === null
      ? "—"
      : `${rsi14.toFixed(1)} (${rsi14 >= 70 ? "تشبع شرائي" : rsi14 <= 30 ? "تشبع بيعي" : "منطقة متوازنة"})`;

  resultEl.innerHTML = `
    <b>قراءة تدريبية: ${symSelect} · ${tf}</b>
    <p><b>السعر المرجعي:</b> ${formatPrice(symCode, history.price)} (${label} — ${history.source})</p>
    <p><b>حالة السوق والسبريد التقديري:</b> ${sessionText} · ${spreadText}</p>
    <p><b>EMA 20 / EMA 50:</b> ${formatPrice(symCode, ema20)} / ${formatPrice(symCode, ema50)} — <i>${trendText}</i></p>
    <p><b>RSI (14):</b> ${rsiText}</p>
    <p><b>ATR (14):</b> ${formatPrice(symCode, atr14)}</p>
    <p class="muted">تنبيه: السبريد تقديري تعليمي (لا يتوفر Bid/Ask مباشر من Frankfurter)، والحسابات مبنية على سلسلة شموع تدريبية وليست توصية.</p>
  `;
});

refreshMarketPrices();
setInterval(refreshMarketPrices, 60 * 1000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshMarketPrices();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
