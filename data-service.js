(() => {
  const CACHE_PREFIX = "mr_ai_market_v4_";
  const CACHE_TTL_MS = 60 * 1000;

  const DEMO_QUOTES = {
    XAUUSD: 2640.5,
    GBPJPY: 198.45,
    GBPUSD: 1.272,
    EURJPY: 169.8,
    GBPAUD: 2.045,
    EURUSD: 1.085,
    USDJPY: 156.4
  };

  const CURRENCY_PAIRS = {
    EURUSD: { from: "EUR", to: "USD" },
    GBPUSD: { from: "GBP", to: "USD" },
    USDJPY: { from: "USD", to: "JPY" },
    EURJPY: { from: "EUR", to: "JPY" },
    GBPJPY: { from: "GBP", to: "JPY" },
    GBPAUD: { from: "GBP", to: "AUD" }
  };

  const VOLATILITY_STEP = {
    XAUUSD: 6.5,
    GBPJPY: 0.42,
    GBPUSD: 0.0024,
    EURJPY: 0.36,
    GBPAUD: 0.0045,
    EURUSD: 0.002,
    USDJPY: 0.32
  };

  function isForexMarketOpen(date = new Date()) {
    const day = date.getUTCDay();
    const hour = date.getUTCHours();
    if (day === 6) return false;
    if (day === 0 && hour < 22) return false;
    if (day === 5 && hour >= 22) return false;
    return true;
  }

  function readCache(key, allowExpired = false) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.ts !== "number") return null;
      const expired = Date.now() - parsed.ts > CACHE_TTL_MS;
      if (expired && !allowExpired) return null;
      return { data: parsed.data, expired };
    } catch (_) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
    } catch (_) {}
  }

  function buildDemoCandles(symbol, basePrice, count = 80) {
    const step = VOLATILITY_STEP[symbol] || basePrice * 0.002;
    let seed = symbol.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 17;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const candles = [];
    let current = basePrice * (1 - (nextRand() - 0.5) * 0.015);

    for (let i = 0; i < count; i++) {
      const open = current;
      const drift = (nextRand() - 0.48) * step;
      const close = Math.max(0.0001, open + drift);
      const wickUp = nextRand() * step * 0.65;
      const wickDown = nextRand() * step * 0.65;
      const high = Math.max(open, close) + wickUp;
      const low = Math.max(0.0001, Math.min(open, close) - wickDown);
      candles.push({ open, high, low, close });
      current = close;
    }

    const last = candles[candles.length - 1];
    const diff = basePrice - last.close;
    last.close = basePrice;
    last.high = Math.max(last.high + diff, last.open, last.close);
    last.low = Math.max(0.0001, Math.min(last.low + diff, last.open, last.close));
    return candles;
  }

  async function fetchFromFrankfurter(from, to) {
    const endpoints = [
      `https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`,
      `https://api.frankfurter.dev/latest?from=${from}&to=${to}`,
      `https://api.frankfurter.app/latest?from=${from}&to=${to}`
    ];

    for (const url of endpoints) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) continue;
        const json = await res.json();
        const rate = json && json.rates && Number(json.rates[to]);
        if (typeof rate === "number" && !Number.isNaN(rate) && rate > 0) {
          return { rate, date: json.date || null };
        }
      } catch (_) {
        // جرّب الرابط الاحتياطي التالي
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  }

  async function fetchQuote(symbol, { force = false } = {}) {
    const cleanSym = String(symbol || "").toUpperCase().trim();
    const marketOpen = isForexMarketOpen();

    if (cleanSym === "XAUUSD") {
      return {
        symbol: cleanSym,
        price: DEMO_QUOTES.XAUUSD,
        source: "مرجع تدريبي (غير متصل)",
        marketOpen,
        status: "demo"
      };
    }

    if (!force) {
      const cached = readCache("quote_" + cleanSym, false);
      if (cached) {
        return {
          ...cached.data,
          marketOpen,
          status: marketOpen ? "cached" : "closed"
        };
      }
    }

    if (CURRENCY_PAIRS[cleanSym]) {
      const { from, to } = CURRENCY_PAIRS[cleanSym];
      const result = await fetchFromFrankfurter(from, to);
      if (result) {
        const payload = {
          symbol: cleanSym,
          price: result.rate,
          date: result.date,
          source: result.date ? `Frankfurter (${result.date})` : "Frankfurter API"
        };
        writeCache("quote_" + cleanSym, payload);
        return {
          ...payload,
          marketOpen,
          status: marketOpen ? "live" : "closed"
        };
      }
    }

    const stale = readCache("quote_" + cleanSym, true);
    if (stale) {
      return {
        ...stale.data,
        marketOpen,
        status: marketOpen ? "cached" : "closed"
      };
    }

    return {
      symbol: cleanSym,
      price: DEMO_QUOTES[cleanSym] ?? 1.0,
      source: "بيانات تجريبية محلية",
      marketOpen,
      status: marketOpen ? "demo" : "closed"
    };
  }

  async function fetchHistory(symbol, timeframe = "H1") {
    const cleanSym = String(symbol || "").toUpperCase().trim();
    const quote = await fetchQuote(cleanSym);
    const tfFactor = { M15: 0.65, H1: 1, H4: 1.45, D1: 2.1 }[timeframe] || 1;
    const candles = buildDemoCandles(cleanSym, quote.price, 80).map((c) => ({
      ...c,
      high: c.open + (c.high - c.open) * tfFactor,
      low: Math.max(0.0001, c.open - (c.open - c.low) * tfFactor)
    }));

    return {
      symbol: cleanSym,
      timeframe,
      price: quote.price,
      source: quote.source,
      status: quote.status,
      marketOpen: quote.marketOpen,
      candles
    };
  }

  window.MarketDataService = {
    DEMO_QUOTES,
    isForexMarketOpen,
    fetchQuote,
    fetchHistory
  };
})();
