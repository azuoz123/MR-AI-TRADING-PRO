/**
 * data-service.js
 * طبقة جلب بيانات السوق لـ MR AI TRADING PRO
 * - تحاول جلب أسعار حقيقية عبر مصدر عام يدعم CORS
 * - إذا فشل الاتصال أو لم يتوفر رمز الذهب، تعود تلقائياً لوضع تجريبي واضح
 */

(function (global) {
  const CACHE_KEY = "mr_ai_market_cache_v1";
  const CACHE_TTL_MS = 60 * 1000; // دقيقة واحدة

  // قيم احتياطية تجريبية فقط عند تعذر الوصول للشبكة
  const DEMO_QUOTES = {
    XAUUSD: { symbol: "XAUUSD", price: 2640.5, changePct: 0.35 },
    EURUSD: { symbol: "EURUSD", price: 1.085, changePct: -0.12 },
    GBPUSD: { symbol: "GBPUSD", price: 1.272, changePct: 0.18 },
    USDJPY: { symbol: "USDJPY", price: 156.4, changePct: 0.22 }
  };

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (_) {
      // تجاهل أخطاء التخزين في المتصفح
    }
  }

  function buildPayload(symbol, price, source, status, changePct = null) {
    return {
      symbol,
      price: Number(price),
      changePct,
      source,
      status, // 'live' | 'cached' | 'demo'
      updatedAt: new Date().toISOString()
    };
  }

  async function fetchQuote(symbol = "XAUUSD") {
    const cleanSymbol = String(symbol || "XAUUSD").toUpperCase();
    const cache = readCache();
    const now = Date.now();

    // 1) استخدام الكاش إذا كان حديثاً (أقل من دقيقة)
    if (cache && cache[cleanSymbol] && now - cache[cleanSymbol].savedAt < CACHE_TTL_MS) {
      return {
        ...cache[cleanSymbol].payload,
        status: "cached"
      };
    }

    // 2) محاولة جلب أسعار العملات عبر Frankfurter (مجاني ولا يحتاج مفتاح)
    try {
      if (cleanSymbol !== "XAUUSD") {
        const base = cleanSymbol.slice(0, 3);
        const quote = cleanSymbol.slice(3, 6);
        const res = await fetch(`https://api.frankfurter.app/latest?from=${base}&to=${quote}`, {
          cache: "no-store"
        });
        if (res.ok) {
          const json = await res.json();
          const rate = json && json.rates ? json.rates[quote] : null;
          if (typeof rate === "number") {
            const payload = buildPayload(cleanSymbol, rate, "Frankfurter API", "live");
            const nextCache = cache || {};
            nextCache[cleanSymbol] = { savedAt: now, payload };
            writeCache(nextCache);
            return payload;
          }
        }
      }
    } catch (_) {
      // الانتقال للخيارات الاحتياطية
    }

    // 3) العودة لآخر سعر محفوظ في الجهاز إن وجد
    if (cache && cache[cleanSymbol] && cache[cleanSymbol].payload) {
      return {
        ...cache[cleanSymbol].payload,
        status: "cached"
      };
    }

    // 4) وضع تجريبي واضح للذهب أو عند انقطاع الشبكة
    const demo = DEMO_QUOTES[cleanSymbol] || { symbol: cleanSymbol, price: 1.0, changePct: 0 };
    return buildPayload(cleanSymbol, demo.price, "بيانات تجريبية محلية", "demo", demo.changePct);
  }

  global.MarketDataService = {
    fetchQuote
  };
})(window);
