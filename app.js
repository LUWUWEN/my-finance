/* ==========================================================================
   WealthNote - 個人資產與財務管理系統 (純 HTML / CSS / JS)
   安全原則：全面禁用 innerHTML 插入任何資料，統一使用安全 DOM / SVG API。
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'trip_wealthnote_v1';
  const LEGACY_STORAGE_KEY = 'wealthnote_v1';
  const USER_STORAGE_PREFIX = `${STORAGE_KEY}_user_`;
  const SCHEMA_VERSION = 1;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const CHART_COLORS = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
    'var(--chart-6)',
    'var(--chart-7)',
    'var(--chart-8)'
  ];

  const ASSET_TYPES = [
    { key: 'cash', label: '現金', group: '現金與存款', isLiability: false },
    { key: 'checking', label: '活存', group: '現金與存款', isLiability: false },
    { key: 'timeDeposit', label: '定存', group: '現金與存款', isLiability: false },
    { key: 'fxDeposit', label: '外幣存款', group: '現金與存款', isLiability: false },
    { key: 'stock', label: '股票', group: '股票與ETF', isLiability: false },
    { key: 'etf', label: 'ETF', group: '股票與ETF', isLiability: false },
    { key: 'fund', label: '基金', group: '基金', isLiability: false },
    { key: 'insurance', label: '儲蓄型保險', group: '儲蓄型保險', isLiability: false },
    { key: 'realEstate', label: '不動產', group: '不動產', isLiability: false },
    { key: 'otherAsset', label: '其他資產', group: '其他資產', isLiability: false }
  ];

  const LIABILITY_TYPES = [
    { key: 'creditCard', label: '信用卡', group: '負債', isLiability: true },
    { key: 'personalLoan', label: '信用貸款', group: '負債', isLiability: true },
    { key: 'mortgage', label: '房貸', group: '負債', isLiability: true },
    { key: 'otherLiability', label: '其他負債', group: '負債', isLiability: true }
  ];

  const ALL_ACCOUNT_TYPES = [...ASSET_TYPES, ...LIABILITY_TYPES];
  const ACCOUNT_TYPE_MAP = Object.fromEntries(ALL_ACCOUNT_TYPES.map((t) => [t.key, t]));

  const HORIZON_MAP = {
    short: '短期（1年內）',
    mid: '中期（1–5年）',
    long: '長期（5年以上）'
  };

  const MARKET_MAP = {
    TW: '台股／台幣',
    US: '美股／美元',
    OTHER: '其他'
  };

  const TX_TYPE_MAP = {
    expense: '支出',
    income: '收入',
    transfer: '轉帳',
    adjust: '餘額調整'
  };

  const TRADE_SIDE_MAP = {
    buy: '買進',
    sell: '賣出',
    cashDividend: '現金股利',
    stockDividend: '股票股利',
    split: '分割／合併'
  };

  const TRADE_SIDE_ORDER = {
    split: 1,
    stockDividend: 2,
    buy: 3,
    cashDividend: 4,
    sell: 5
  };

  const ALLOC_DIMENSIONS = [
    { key: 'assetClass', label: '資產類別' },
    { key: 'currency', label: '幣別' },
    { key: 'market', label: '市場' },
    { key: 'horizon', label: '短／中／長期' }
  ];

  const DEFAULT_CATEGORIES = [
    { id: 'cat_exp_food', name: '飲食', kind: 'expense', icon: '🍜', order: 1, archived: false },
    { id: 'cat_exp_transport', name: '交通', kind: 'expense', icon: '🚌', order: 2, archived: false },
    { id: 'cat_exp_housing', name: '居住', kind: 'expense', icon: '🏠', order: 3, archived: false },
    { id: 'cat_exp_daily', name: '日用', kind: 'expense', icon: '🧴', order: 4, archived: false },
    { id: 'cat_exp_fun', name: '娛樂', kind: 'expense', icon: '🎬', order: 5, archived: false },
    { id: 'cat_exp_health', name: '醫療', kind: 'expense', icon: '💊', order: 6, archived: false },
    { id: 'cat_exp_edu', name: '教育', kind: 'expense', icon: '📚', order: 7, archived: false },
    { id: 'cat_exp_ins', name: '保險', kind: 'expense', icon: '🛡', order: 8, archived: false },
    { id: 'cat_exp_other', name: '其他', kind: 'expense', icon: '📦', order: 9, archived: false },
    { id: 'cat_inc_salary', name: '薪資', kind: 'income', icon: '💼', order: 1, archived: false },
    { id: 'cat_inc_bonus', name: '獎金', kind: 'income', icon: '🎁', order: 2, archived: false },
    { id: 'cat_inc_invest', name: '投資收益', kind: 'income', icon: '📈', order: 3, archived: false },
    { id: 'cat_inc_other', name: '其他', kind: 'income', icon: '💰', order: 4, archived: false }
  ];

  /* ========================================================================
     1. 日期、金額與格式化工具
     ======================================================================== */

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function currentMonthStr() {
    return todayStr().slice(0, 7);
  }

  function dateKeyCompact(dateStr) {
    return String(dateStr || todayStr()).replaceAll('-', '');
  }

  function parseDateUTC(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return NaN;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function shiftMonth(monthStr, delta) {
    const [y, m] = monthStr.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function daysBetween(startStr, endStr) {
    const s = parseDateUTC(startStr);
    const e = parseDateUTC(endStr);
    if (Number.isNaN(s) || Number.isNaN(e)) return 0;
    return Math.round((e - s) / 86400000);
  }

  /**
   * 計算兩個日期之間的「交易日（週一至週五）」差值
   * 用於 N4：報價超過 1 個交易日未更新時顯示「價格可能過期」
   */
  function tradingDaysBetween(priceDateStr, refDateStr) {
    const start = parseDateUTC(priceDateStr);
    const end = parseDateUTC(refDateStr);
    if (Number.isNaN(start) || Number.isNaN(end)) return 999;
    if (start > end) return -1;
    let count = 0;
    let cursor = start + 86400000;
    while (cursor <= end) {
      const dow = new Date(cursor).getUTCDay();
      if (dow !== 0 && dow !== 6) count += 1;
      cursor += 86400000;
    }
    return count;
  }

  function isPriceStale(priceDateStr, refDateStr) {
    if (!priceDateStr) return { stale: true, reason: '缺少資料日期' };
    const diff = tradingDaysBetween(priceDateStr, refDateStr || todayStr());
    if (diff < 0) return { stale: true, reason: '日期異常（晚於今日）' };
    if (diff > 1) return { stale: true, reason: `價格可能過期（已 ${diff} 個交易日未更新）` };
    return { stale: false, reason: '' };
  }

  function currencyUnit(currency) {
    return currency === 'USD' ? 100 : 1;
  }

  function toMinorUnit(value, currency) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * currencyUnit(currency));
  }

  function fromMinorUnit(minor, currency) {
    return Number(minor || 0) / currencyUnit(currency);
  }

  function formatNumber(val, decimals = 0) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    return num.toLocaleString('zh-Hant-TW', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatMoneyMinor(minor, currency = 'TWD', showSign = false) {
    const major = fromMinorUnit(minor, currency);
    return formatMoneyMajor(major, currency, showSign);
  }

  function formatMoneyMajor(major, currency = 'TWD', showSign = false) {
    const num = Number(major);
    if (!Number.isFinite(num)) return '—';
    const isUSD = currency === 'USD';
    const decimals = isUSD ? 2 : 0;
    const absText = Math.abs(isUSD ? num : Math.round(num)).toLocaleString('zh-Hant-TW', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    const prefix = isUSD ? 'US$' : 'NT$';
    if (num < 0) return `-${prefix} ${absText}`;
    if (showSign && num > 0) return `+${prefix} ${absText}`;
    return `${prefix} ${absText}`;
  }

  function formatSignedPct(val, decimals = 2) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    const sign = num > 0 ? '+' : '';
    return `${sign}${num.toFixed(decimals)}%`;
  }

  function formatQty(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    if (Math.abs(num - Math.round(num)) < 1e-8) {
      return Math.round(num).toLocaleString('zh-Hant-TW');
    }
    return num.toLocaleString('zh-Hant-TW', { maximumFractionDigits: 6 });
  }

  function genId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function getFxRate(currency, fxRates) {
    if (!currency || currency === 'TWD') {
      return { rate: 1, rateDate: todayStr(), source: '基準幣別' };
    }
    const entry = fxRates && fxRates[`${currency}_TWD`];
    if (entry && Number(entry.rate) > 0) return entry;
    return { rate: 32.0, rateDate: '', source: '預設匯率（請至設定更新）' };
  }

  function convertToTWDMinor(minor, currency, fxRates) {
    if (currency === 'TWD') return Math.round(Number(minor || 0));
    const major = fromMinorUnit(minor, currency);
    const { rate } = getFxRate(currency, fxRates);
    return Math.round(major * rate);
  }

  function convertMajorToTWD(major, currency, fxRates) {
    if (currency === 'TWD') return Number(major || 0);
    const { rate } = getFxRate(currency, fxRates);
    return Number(major || 0) * rate;
  }

  /* ========================================================================
     2. 純函式計算核心（可由 Node.js 直接匯入驗算）
     ======================================================================== */

  function isLiabilityType(type) {
    return Boolean(ACCOUNT_TYPE_MAP[type] && ACCOUNT_TYPE_MAP[type].isLiability);
  }

  /**
   * 計算各帳戶帳面餘額（以該帳戶幣別的最小單位整數回傳）
   * 負債類帳戶內部為負值（欠款），還款轉入使餘額趨近於 0。
   */
  function computeAccountLedgerBalances(accounts, transactions, fxRates) {
    const map = {};
    const accById = {};
    for (const acc of accounts) {
      map[acc.id] = Number(acc.openingBalance || 0);
      accById[acc.id] = acc;
    }

    for (const tx of transactions) {
      const amt = Number(tx.amount || 0);
      if (tx.type === 'expense') {
        if (tx.accountId in map) map[tx.accountId] -= amt;
      } else if (tx.type === 'income') {
        if (tx.accountId in map) map[tx.accountId] += amt;
      } else if (tx.type === 'adjust') {
        if (tx.accountId in map) map[tx.accountId] += amt;
      } else if (tx.type === 'transfer') {
        if (tx.accountId in map) map[tx.accountId] -= amt;
        if (tx.toAccountId && tx.toAccountId in map) {
          if (tx.toAmount != null && Number.isFinite(Number(tx.toAmount))) {
            map[tx.toAccountId] += Number(tx.toAmount);
          } else {
            const fromAcc = accById[tx.accountId];
            const toAcc = accById[tx.toAccountId];
            if (fromAcc && toAcc && fromAcc.currency !== toAcc.currency) {
              const twdMinor = convertToTWDMinor(amt, fromAcc.currency, fxRates);
              const targetMinor = Math.round(twdMinor / getFxRate(toAcc.currency, fxRates).rate * currencyUnit(toAcc.currency));
              map[tx.toAccountId] += targetMinor;
            } else {
              map[tx.toAccountId] += amt;
            }
          }
        }
      }
    }
    return map;
  }

  /**
   * XIRR 數值求解（Newton-Raphson + 二分法 fallback）
   * cashflows: [{ date: 'YYYY-MM-DD', amount: number }]
   * 回傳年化報酬率（小數，例如 0.1234 代表 12.34%），無法收斂或條件不足回傳 null
   */
  function solveXIRR(cashflows) {
    if (!Array.isArray(cashflows) || cashflows.length < 2) return null;
    const valid = cashflows
      .map((cf) => ({ t: parseDateUTC(cf.date), amount: Number(cf.amount) }))
      .filter((cf) => !Number.isNaN(cf.t) && Number.isFinite(cf.amount) && Math.abs(cf.amount) > 1e-10)
      .sort((a, b) => a.t - b.t);

    if (valid.length < 2) return null;
    const hasPos = valid.some((c) => c.amount > 0);
    const hasNeg = valid.some((c) => c.amount < 0);
    if (!hasPos || !hasNeg) return null;

    const t0 = valid[0].t;
    const maxT = valid[valid.length - 1].t;
    if (maxT - t0 <= 0) return null;

    const flows = valid.map((c) => ({
      amount: c.amount,
      years: (c.t - t0) / (365 * 86400000)
    }));

    const scale = flows.reduce((s, c) => s + Math.abs(c.amount), 0) || 1;
    const tol = Math.max(1e-9, scale * 1e-9);

    function npv(r) {
      if (r <= -0.999999) return NaN;
      let sum = 0;
      for (const f of flows) {
        sum += f.amount / Math.pow(1 + r, f.years);
      }
      return sum;
    }

    function dnpv(r) {
      if (r <= -0.999999) return NaN;
      let sum = 0;
      for (const f of flows) {
        if (f.years === 0) continue;
        sum += (-f.years * f.amount) / Math.pow(1 + r, f.years + 1);
      }
      return sum;
    }

    // 1. Newton-Raphson with multiple starting points
    const guesses = [0.1, 0.0, 0.3, -0.2, 0.6, -0.5, 1.5, -0.8];
    for (const start of guesses) {
      let r = start;
      for (let i = 0; i < 80; i += 1) {
        const val = npv(r);
        if (!Number.isFinite(val)) break;
        if (Math.abs(val) < tol) return r;
        const deriv = dnpv(r);
        if (!Number.isFinite(deriv) || Math.abs(deriv) < 1e-12) break;
        let next = r - val / deriv;
        if (!Number.isFinite(next)) break;
        if (next <= -0.9999) next = (r - 0.9999) / 2;
        if (next > 100) next = 100;
        if (Math.abs(next - r) < 1e-11 && Math.abs(npv(next)) < tol * 10) {
          return next;
        }
        r = next;
      }
    }

    // 2. Bracket + Bisection fallback
    const grid = [-0.99, -0.95, -0.9, -0.8, -0.6, -0.4, -0.2, -0.05, 0, 0.05, 0.1, 0.2, 0.4, 0.7, 1, 2, 5, 10, 25, 50];
    let lo = null;
    let hi = null;
    let fLo = npv(grid[0]);
    for (let i = 1; i < grid.length; i += 1) {
      const fHi = npv(grid[i]);
      if (Number.isFinite(fLo) && Math.abs(fLo) < tol) return grid[i - 1];
      if (Number.isFinite(fLo) && Number.isFinite(fHi) && fLo * fHi < 0) {
        lo = grid[i - 1];
        hi = grid[i];
        break;
      }
      fLo = fHi;
    }

    if (lo !== null && hi !== null) {
      let valLo = npv(lo);
      for (let i = 0; i < 120; i += 1) {
        const mid = (lo + hi) / 2;
        const valMid = npv(mid);
        if (!Number.isFinite(valMid)) break;
        if (Math.abs(valMid) < tol || Math.abs(hi - lo) < 1e-11) return mid;
        if (valLo * valMid < 0) {
          hi = mid;
        } else {
          lo = mid;
          valLo = valMid;
        }
      }
    }

    return null;
  }

  /**
   * 投資績效計算（平均成本法）
   * 嚴格由 trades 與 marketPrices 推導，無可手動修改報酬率之處（N3）。
   */
  function calculatePortfolio(trades, marketPrices, fxRates, asOfDate) {
    const refDate = asOfDate || todayStr();
    const sorted = [...(trades || [])].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const oa = TRADE_SIDE_ORDER[a.side] || 99;
      const ob = TRADE_SIDE_ORDER[b.side] || 99;
      if (oa !== ob) return oa - ob;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });

    const bySymbol = {};
    const portfolioCashflowsTWD = [];
    const warnings = [];

    for (const tr of sorted) {
      const symbol = String(tr.symbol || '').trim().toUpperCase();
      if (!symbol) continue;
      const cur = tr.currency || 'TWD';
      const unit = currencyUnit(cur);
      const feeMajor = Number(tr.fee || 0) / unit;
      const taxMajor = Number(tr.tax || 0) / unit;
      const qty = Number(tr.quantity || 0);
      const price = Number(tr.price || 0);

      if (!bySymbol[symbol]) {
        bySymbol[symbol] = {
          symbol,
          name: tr.name || (marketPrices[symbol] && marketPrices[symbol].name) || symbol,
          market: tr.market || (marketPrices[symbol] && marketPrices[symbol].market) || (cur === 'USD' ? 'US' : 'TW'),
          currency: cur,
          accountIds: new Set(),
          shares: 0,
          costBasis: 0,
          realizedPnl: 0,
          dividendIncome: 0,
          totalInvested: 0,
          totalProceeds: 0,
          trades: [],
          cashflows: [],
          traceLines: []
        };
      }

      const h = bySymbol[symbol];
      if (tr.accountId) h.accountIds.add(tr.accountId);
      if (tr.name) h.name = tr.name;
      h.trades.push(tr);

      if (tr.side === 'buy') {
        const gross = qty * price;
        const outlay = gross + feeMajor + taxMajor;
        h.shares += qty;
        h.costBasis += outlay;
        h.totalInvested += outlay;
        h.cashflows.push({ date: tr.date, amount: -outlay, label: `買進 ${formatQty(qty)} 股 @ ${price}` });
        portfolioCashflowsTWD.push({
          date: tr.date,
          amount: -convertMajorToTWD(outlay, h.currency, fxRates),
          label: `${symbol} 買進`
        });
        h.traceLines.push(`${tr.date} 買進 ${formatQty(qty)} 股 × ${price} + 費用/稅 ${(feeMajor + taxMajor).toFixed(cur === 'USD' ? 2 : 0)} = 投入 ${outlay.toFixed(cur === 'USD' ? 2 : 0)}；累計 ${formatQty(h.shares)} 股，總成本 ${h.costBasis.toFixed(cur === 'USD' ? 2 : 0)}`);
      } else if (tr.side === 'sell') {
        if (h.shares <= 1e-10) {
          warnings.push(`${symbol} 於 ${tr.date} 賣出時無可用持股，已略過此筆賣出計算。`);
          h.traceLines.push(`${tr.date} ⚠ 賣出時持股為 0，已略過`);
          continue;
        }
        const sellQty = Math.min(qty, h.shares);
        if (qty > h.shares + 1e-8) {
          warnings.push(`${symbol} 於 ${tr.date} 賣出 ${formatQty(qty)} 股大於當時持有 ${formatQty(h.shares)} 股，已依持有數上限計算。`);
        }
        const avgCost = h.costBasis / h.shares;
        const costRemoved = avgCost * sellQty;
        const proceeds = sellQty * price - feeMajor - taxMajor;
        const pnl = proceeds - costRemoved;
        h.realizedPnl += pnl;
        h.totalProceeds += proceeds;
        h.shares -= sellQty;
        h.costBasis = Math.max(0, h.costBasis - costRemoved);
        if (h.shares < 1e-10) {
          h.shares = 0;
          h.costBasis = 0;
        }
        h.cashflows.push({ date: tr.date, amount: proceeds, label: `賣出 ${formatQty(sellQty)} 股 @ ${price}` });
        portfolioCashflowsTWD.push({
          date: tr.date,
          amount: convertMajorToTWD(proceeds, h.currency, fxRates),
          label: `${symbol} 賣出`
        });
        h.traceLines.push(`${tr.date} 賣出 ${formatQty(sellQty)} 股 × ${price} - 費用/稅 ${(feeMajor + taxMajor).toFixed(cur === 'USD' ? 2 : 0)} = 入帳 ${proceeds.toFixed(cur === 'USD' ? 2 : 0)}；移除平均成本 ${costRemoved.toFixed(cur === 'USD' ? 2 : 2)}（均價 ${avgCost.toFixed(4)}）；已實現損益 ${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}`);
      } else if (tr.side === 'cashDividend') {
        const divQty = qty > 0 ? qty : 1;
        const netDiv = divQty * price - feeMajor - taxMajor;
        h.dividendIncome += netDiv;
        h.cashflows.push({ date: tr.date, amount: netDiv, label: '現金股利（淨額）' });
        portfolioCashflowsTWD.push({
          date: tr.date,
          amount: convertMajorToTWD(netDiv, h.currency, fxRates),
          label: `${symbol} 現金股利`
        });
        h.traceLines.push(`${tr.date} 現金股利 ${divQty * price} - 費用/稅 ${(feeMajor + taxMajor).toFixed(cur === 'USD' ? 2 : 0)} = 淨股利 ${netDiv.toFixed(2)}`);
      } else if (tr.side === 'stockDividend') {
        if (qty > 0) {
          h.shares += qty;
          const extraFee = feeMajor + taxMajor;
          if (extraFee > 0) {
            h.costBasis += extraFee;
            h.totalInvested += extraFee;
            h.cashflows.push({ date: tr.date, amount: -extraFee, label: '股票股利費用' });
            portfolioCashflowsTWD.push({
              date: tr.date,
              amount: -convertMajorToTWD(extraFee, h.currency, fxRates),
              label: `${symbol} 配股費用`
            });
          }
          h.traceLines.push(`${tr.date} 股票股利 +${formatQty(qty)} 股；總股數 ${formatQty(h.shares)}，總成本不變（${h.costBasis.toFixed(2)}），平均成本自動攤低`);
        }
      } else if (tr.side === 'split') {
        if (qty > 0) {
          const oldShares = h.shares;
          h.shares *= qty;
          h.traceLines.push(`${tr.date} 分割／合併 比例 ×${qty}：${formatQty(oldShares)} → ${formatQty(h.shares)} 股，總成本維持 ${h.costBasis.toFixed(2)}`);
        }
      }
    }

    const holdings = [];
    let totalMarketValueTWD = 0;
    let totalCostBasisTWD = 0;
    let totalInvestedTWD = 0;
    let totalUnrealizedTWD = 0;
    let totalRealizedTWD = 0;
    let totalDividendTWD = 0;

    for (const h of Object.values(bySymbol)) {
      const mp = marketPrices && marketPrices[h.symbol];
      const hasPrice = Boolean(mp && Number(mp.close) > 0);
      const closePrice = hasPrice ? Number(mp.close) : null;
      const priceDate = mp ? mp.priceDate : '';
      const priceSource = mp ? (mp.source || '手動輸入') : '尚未設定報價';
      const staleInfo = h.shares > 0
        ? (hasPrice ? isPriceStale(priceDate, refDate) : { stale: true, reason: '尚未設定收盤價' })
        : { stale: false, reason: '' };

      const avgCost = h.shares > 0 ? h.costBasis / h.shares : 0;
      const marketValue = h.shares > 0 && hasPrice ? h.shares * closePrice : 0;
      const unrealizedPnl = h.shares > 0 && hasPrice ? marketValue - h.costBasis : 0;
      const unrealizedPct = h.shares > 0 && hasPrice && h.costBasis > 0 ? (unrealizedPnl / h.costBasis) * 100 : 0;

      const totalProfit = h.realizedPnl + unrealizedPnl + h.dividendIncome;
      const totalReturnPct = h.totalInvested > 0 ? (totalProfit / h.totalInvested) * 100 : 0;

      const holdingCashflows = [...h.cashflows];
      let terminalDate = refDate;
      if (holdingCashflows.length > 0) {
        const lastCfDate = holdingCashflows[holdingCashflows.length - 1].date;
        if (lastCfDate > terminalDate) terminalDate = lastCfDate;
      }
      if (h.shares > 0 && hasPrice) {
        holdingCashflows.push({ date: terminalDate, amount: marketValue, label: `期末市值（${priceDate || '未標日期'} 收盤 ${closePrice}）` });
      }
      const xirrDecimal = solveXIRR(holdingCashflows);
      const xirrPct = xirrDecimal !== null ? xirrDecimal * 100 : null;

      const mvTWD = convertMajorToTWD(marketValue, h.currency, fxRates);
      const costTWD = convertMajorToTWD(h.costBasis, h.currency, fxRates);
      const invTWD = convertMajorToTWD(h.totalInvested, h.currency, fxRates);
      const unrealTWD = convertMajorToTWD(unrealizedPnl, h.currency, fxRates);
      const realTWD = convertMajorToTWD(h.realizedPnl, h.currency, fxRates);
      const divTWD = convertMajorToTWD(h.dividendIncome, h.currency, fxRates);

      totalMarketValueTWD += mvTWD;
      totalCostBasisTWD += costTWD;
      totalInvestedTWD += invTWD;
      totalUnrealizedTWD += unrealTWD;
      totalRealizedTWD += realTWD;
      totalDividendTWD += divTWD;

      holdings.push({
        symbol: h.symbol,
        name: h.name,
        market: h.market,
        currency: h.currency,
        accountIds: Array.from(h.accountIds),
        shares: h.shares,
        avgCost,
        costBasis: h.costBasis,
        closePrice,
        hasPrice,
        priceDate,
        priceSource,
        staleInfo,
        marketValue,
        unrealizedPnl,
        unrealizedPct,
        realizedPnl: h.realizedPnl,
        dividendIncome: h.dividendIncome,
        totalInvested: h.totalInvested,
        totalProceeds: h.totalProceeds,
        totalProfit,
        totalReturnPct,
        xirrPct,
        marketValueTWD: mvTWD,
        costBasisTWD: costTWD,
        unrealizedPnlTWD: unrealTWD,
        realizedPnlTWD: realTWD,
        dividendIncomeTWD: divTWD,
        trades: h.trades,
        cashflows: holdingCashflows,
        traceLines: h.traceLines
      });
    }

    if (totalMarketValueTWD > 0) {
      let portTermDate = refDate;
      for (const cf of portfolioCashflowsTWD) {
        if (cf.date > portTermDate) portTermDate = cf.date;
      }
      portfolioCashflowsTWD.push({ date: portTermDate, amount: totalMarketValueTWD, label: '投組期末總市值（TWD）' });
    }

    const totalProfitTWD = totalUnrealizedTWD + totalRealizedTWD + totalDividendTWD;
    const totalReturnPct = totalInvestedTWD > 0 ? (totalProfitTWD / totalInvestedTWD) * 100 : 0;
    const portfolioXirrDec = solveXIRR(portfolioCashflowsTWD);
    const portfolioXirrPct = portfolioXirrDec !== null ? portfolioXirrDec * 100 : null;

    holdings.sort((a, b) => b.marketValueTWD - a.marketValueTWD || b.totalInvested - a.totalInvested);

    return {
      holdings,
      summary: {
        totalMarketValueTWD: Math.round(totalMarketValueTWD),
        totalCostBasisTWD: Math.round(totalCostBasisTWD),
        totalInvestedTWD: Math.round(totalInvestedTWD),
        totalUnrealizedTWD: Math.round(totalUnrealizedTWD),
        totalRealizedTWD: Math.round(totalRealizedTWD),
        totalDividendTWD: Math.round(totalDividendTWD),
        totalProfitTWD: Math.round(totalProfitTWD),
        totalReturnPct,
        xirrPct: portfolioXirrPct,
        cashflowsTWD: portfolioCashflowsTWD,
        warnings
      }
    };
  }

  /**
   * 計算整體資產與負債摘要（F2）
   */
  function computeFinancialSummary(data, asOfDate) {
    const accounts = data.accounts || [];
    const transactions = data.transactions || [];
    const fxRates = data.fxRates || {};
    const ledgerMap = computeAccountLedgerBalances(accounts, transactions, fxRates);
    const portfolio = calculatePortfolio(data.trades || [], data.marketPrices || {}, fxRates, asOfDate);

    // 持股現值按帳戶分配（若 trade 有指定 accountId 且該帳戶不計入淨資產，則排除）
    const accMap = Object.fromEntries(accounts.map((a) => [a.id, a]));
    const holdingValByAccTWD = {};
    let unassignedHoldingTWD = 0;

    for (const h of portfolio.holdings) {
      if (h.shares <= 0 || !h.hasPrice) continue;
      if (h.trades.length > 0 && h.accountIds.length === 1) {
        const aid = h.accountIds[0];
        holdingValByAccTWD[aid] = (holdingValByAccTWD[aid] || 0) + h.marketValueTWD;
      } else if (h.accountIds.length > 1) {
        // 多帳戶持有同一標的時，依各帳戶買賣淨股數比例分配市值
        const shareByAcc = {};
        let totalPos = 0;
        const sortedT = [...h.trades].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        for (const tr of sortedT) {
          const aid = tr.accountId || '__unassigned__';
          if (tr.side === 'buy' || tr.side === 'stockDividend') {
            shareByAcc[aid] = (shareByAcc[aid] || 0) + Number(tr.quantity || 0);
          } else if (tr.side === 'sell') {
            shareByAcc[aid] = Math.max(0, (shareByAcc[aid] || 0) - Number(tr.quantity || 0));
          } else if (tr.side === 'split' && Number(tr.quantity) > 0) {
            shareByAcc[aid] = (shareByAcc[aid] || 0) * Number(tr.quantity);
          }
        }
        for (const s of Object.values(shareByAcc)) totalPos += s;
        if (totalPos > 0) {
          for (const [aid, s] of Object.entries(shareByAcc)) {
            if (aid === '__unassigned__') {
              unassignedHoldingTWD += (s / totalPos) * h.marketValueTWD;
            } else {
              holdingValByAccTWD[aid] = (holdingValByAccTWD[aid] || 0) + (s / totalPos) * h.marketValueTWD;
            }
          }
        }
      } else {
        unassignedHoldingTWD += h.marketValueTWD;
      }
    }

    let totalAssets = Math.round(unassignedHoldingTWD);
    let totalLiabilities = 0;
    const byType = {};
    const byAssetClass = {};
    const byCurrency = {};
    const byMarket = {};
    const byHorizon = {};

    function addBucket(obj, key, val) {
      if (Math.abs(val) < 0.01) return;
      obj[key] = (obj[key] || 0) + val;
    }

    if (unassignedHoldingTWD > 0) {
      addBucket(byType, '股票', unassignedHoldingTWD);
    }

    const accountDetails = [];
    for (const acc of accounts) {
      const ledgerMinor = ledgerMap[acc.id] || 0;
      const ledgerTWD = convertToTWDMinor(ledgerMinor, acc.currency, fxRates);
      const holdingTWD = Math.round(holdingValByAccTWD[acc.id] || 0);
      const tInfo = ACCOUNT_TYPE_MAP[acc.type] || { label: '其他', group: '其他資產', isLiability: false };
      const combinedTWD = ledgerTWD + holdingTWD;

      accountDetails.push({
        account: acc,
        ledgerMinor,
        ledgerTWD,
        holdingTWD,
        combinedTWD,
        typeInfo: tInfo
      });

      if (acc.includeInNetWorth === false) continue;

      if (tInfo.isLiability) {
        if (combinedTWD < 0) {
          totalLiabilities += Math.abs(combinedTWD);
        } else if (combinedTWD > 0) {
          // 溢繳信用卡等情況計入資產
          totalAssets += combinedTWD;
          addBucket(byType, tInfo.label, combinedTWD);
          addBucket(byAssetClass, '現金與存款', combinedTWD);
        }
      } else {
        if (combinedTWD >= 0) {
          totalAssets += combinedTWD;
        } else {
          totalLiabilities += Math.abs(combinedTWD);
        }
        if (ledgerTWD > 0) {
          addBucket(byType, tInfo.label, ledgerTWD);
          addBucket(byAssetClass, tInfo.group, ledgerTWD);
          addBucket(byCurrency, acc.currency, ledgerTWD);
          addBucket(byMarket, acc.currency === 'USD' ? 'US' : 'TW', ledgerTWD);
          addBucket(byHorizon, acc.horizon || 'mid', ledgerTWD);
        }
      }
    }

    // 持股維度分類（精確反映標本身的市場、幣別、類別）
    for (const h of portfolio.holdings) {
      if (h.shares <= 0 || !h.hasPrice) continue;
      // 若該持股歸屬帳戶設為不計入淨資產，跳過
      const linkedAccs = h.accountIds.map((id) => accMap[id]).filter(Boolean);
      const allExcluded = linkedAccs.length > 0 && linkedAccs.every((a) => a.includeInNetWorth === false);
      if (allExcluded) continue;

      const mv = h.marketValueTWD;
      const primaryAcc = linkedAccs[0];
      const cls = primaryAcc && primaryAcc.type === 'fund' ? '基金' : '股票與ETF';
      if (linkedAccs.length > 0) {
        addBucket(byType, primaryAcc.type === 'etf' ? 'ETF' : primaryAcc.type === 'fund' ? '基金' : '股票', mv);
      }
      addBucket(byAssetClass, cls, mv);
      addBucket(byCurrency, h.currency, mv);
      addBucket(byMarket, h.market || (h.currency === 'USD' ? 'US' : 'TW'), mv);
      addBucket(byHorizon, (primaryAcc && primaryAcc.horizon) || 'long', mv);
    }

    const netWorth = totalAssets - totalLiabilities;

    return {
      totalAssets: Math.round(totalAssets),
      totalLiabilities: Math.round(totalLiabilities),
      netWorth: Math.round(netWorth),
      byType,
      byAssetClass,
      byCurrency,
      byMarket,
      byHorizon,
      ledgerMap,
      accountDetails,
      portfolio
    };
  }

  /**
   * 計算月報收支與類別分布（轉帳與餘額調整不計入收支）
   */
  function computeMonthlyReport(transactions, categories, accounts, fxRates, monthStr) {
    const accMap = Object.fromEntries((accounts || []).map((a) => [a.id, a]));
    const catMap = Object.fromEntries((categories || []).map((c) => [c.id, c]));
    let income = 0;
    let expense = 0;
    const expByCat = {};
    const incByCat = {};

    for (const tx of transactions || []) {
      if (!tx.date || !tx.date.startsWith(monthStr)) continue;
      if (tx.type !== 'expense' && tx.type !== 'income') continue;
      const cur = tx.currency || (accMap[tx.accountId] && accMap[tx.accountId].currency) || 'TWD';
      const twd = convertToTWDMinor(tx.amount, cur, fxRates);
      const cid = tx.categoryId || (tx.type === 'expense' ? 'cat_exp_other' : 'cat_inc_other');
      if (tx.type === 'income') {
        income += twd;
        incByCat[cid] = (incByCat[cid] || 0) + twd;
      } else {
        expense += twd;
        expByCat[cid] = (expByCat[cid] || 0) + twd;
      }
    }

    const expenseRanking = Object.entries(expByCat)
      .map(([catId, amount]) => {
        const c = catMap[catId] || { name: '其他', icon: '📦' };
        return {
          catId,
          name: c.name,
          icon: c.icon,
          amount,
          pct: expense > 0 ? (amount / expense) * 100 : 0
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return {
      month: monthStr,
      income,
      expense,
      balance: income - expense,
      expenseRanking
    };
  }

  /**
   * 計算資產配置偏離與再平衡金額（F4）
   */
  function computeAllocation(summary, dimension, targetMap, driftThreshold) {
    let sourceBuckets = summary.byAssetClass;
    if (dimension === 'currency') sourceBuckets = summary.byCurrency;
    else if (dimension === 'market') sourceBuckets = summary.byMarket;
    else if (dimension === 'horizon') sourceBuckets = summary.byHorizon;

    const total = Object.values(sourceBuckets).reduce((s, v) => s + Math.max(0, v), 0);
    const keys = new Set([...Object.keys(sourceBuckets), ...Object.keys(targetMap || {})]);
    const rows = [];
    const targetSum = Object.values(targetMap || {}).reduce((s, v) => s + Number(v || 0), 0);
    const hasValidTarget = Math.abs(targetSum - 100) < 0.01;

    for (const key of keys) {
      const actual = Math.max(0, sourceBuckets[key] || 0);
      const actualPct = total > 0 ? (actual / total) * 100 : 0;
      const targetPct = Number((targetMap && targetMap[key]) || 0);
      const driftPct = hasValidTarget ? actualPct - targetPct : null;
      const targetVal = hasValidTarget ? total * (targetPct / 100) : null;
      const rebalanceDiff = hasValidTarget ? Math.round(targetVal - actual) : null;
      const isAlert = hasValidTarget && Math.abs(driftPct) > Number(driftThreshold || 5);

      let displayLabel = key;
      if (dimension === 'market') displayLabel = MARKET_MAP[key] || key;
      if (dimension === 'horizon') displayLabel = HORIZON_MAP[key] || key;

      rows.push({
        key,
        label: displayLabel,
        actual,
        actualPct,
        targetPct,
        driftPct,
        targetVal,
        rebalanceDiff,
        isAlert
      });
    }

    rows.sort((a, b) => b.actual - a.actual || b.targetPct - a.targetPct);
    return { total, rows, targetSum, hasValidTarget };
  }

  /* ========================================================================
     3. 安全 DOM / SVG 建構工具（絕不使用 innerHTML）
     ======================================================================== */

  function appendChildren(parent, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      if (child instanceof Node) {
        parent.appendChild(child);
      } else {
        parent.appendChild(document.createTextNode(String(child)));
      }
    }
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    appendChildren(node, children);
    return node;
  }

  function svgEl(tag, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        node.setAttribute(k, String(v));
      }
    }
    appendChildren(node, children);
    return node;
  }

  function clearAndRender(container, ...children) {
    container.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  }

  /* ========================================================================
     4. 資料儲存層 (localStorage)
     ======================================================================== */

  function createEmptyState() {
    const today = todayStr();
    return {
      schemaVersion: SCHEMA_VERSION,
      meta: {
        lastAccountId: '',
        lastCategoryIdByKind: {
          expense: 'cat_exp_food',
          income: 'cat_inc_salary'
        },
        isDemoData: false,
        onboardSkipped: false,
        createdAt: new Date().toISOString()
      },
      settings: {
        baseCurrency: 'TWD',
        theme: 'system',
        colorScheme: 'tw',
        driftThreshold: 5
      },
      fxRates: {
        USD_TWD: { rate: 32.0, rateDate: today, source: '預設參考值（請自行更新）' }
      },
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      accounts: [],
      transactions: [],
      trades: [],
      marketPrices: {},
      allocationTargets: {
        dimension: 'assetClass',
        byDimension: {
          assetClass: { '股票與ETF': 60, '現金與存款': 40 },
          currency: {},
          market: {},
          horizon: {}
        }
      },
      snapshots: {}
    };
  }

  function normalizeState(parsed) {
    const base = createEmptyState();
    return {
      ...base,
      ...parsed,
      meta: { ...base.meta, ...(parsed.meta || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      fxRates: { ...base.fxRates, ...(parsed.fxRates || {}) },
      allocationTargets: {
        ...base.allocationTargets,
        ...(parsed.allocationTargets || {}),
        byDimension: {
          ...base.allocationTargets.byDimension,
          ...((parsed.allocationTargets && parsed.allocationTargets.byDimension) || {})
        }
      },
      categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : base.categories,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
      marketPrices: parsed.marketPrices && typeof parsed.marketPrices === 'object' ? parsed.marketPrices : {},
      snapshots: parsed.snapshots && typeof parsed.snapshots === 'object' ? parsed.snapshots : {}
    };
  }

  function readLegacyLocalState(storageKey) {
    try {
      let raw = localStorage.getItem(storageKey);
      if (!raw && storageKey === STORAGE_KEY) {
        raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      }
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error(`本機舊資料格式無效：${storageKey}`);
      }
      return normalizeState(parsed);
    } catch (error) {
      console.error('讀取本機舊資料失敗。', error);
      throw error;
    }
  }

  let state = createEmptyState();
  let firebaseServices = null;
  let firebaseAuth = null;
  let firestoreDb = null;
  let currentUser = null;
  let workspaces = [];
  let activeWorkspace = null;
  let activeWorkspaceId = null;
  let workspaceUnsubscribe = null;
  let workspaceLoadError = null;
  let cloudReady = false;
  let authLoading = false;
  let authStateVersion = 0;
  const cloudBaselines = new Map();
  const cloudSyncQueues = new Map();
  const ui = {
    route: '/',
    trendRange: '6M',
    txMonth: currentMonthStr(),
    txFilterType: '',
    txFilterCat: '',
    txFilterAcc: '',
    txFilterKeyword: '',
    showArchivedAccounts: false,
    allocDim: state.allocationTargets.dimension || 'assetClass',
    lastFocusEl: null
  };

  const CLOUD_COLLECTIONS = ['categories', 'accounts', 'transactions', 'trades', 'snapshots', 'marketPrices'];

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function workspaceCollection(workspaceId, name) {
    return firebaseServices.collection(firestoreDb, 'workspaces', workspaceId, name);
  }

  function legacyUserCollection(uid, name) {
    return firebaseServices.collection(firestoreDb, 'users', uid, name);
  }

  function readLegacyLocalCandidates(uid) {
    const userState = readLegacyLocalState(`${USER_STORAGE_PREFIX}${encodeURIComponent(uid)}`);
    const anonymousState = readLegacyLocalState(STORAGE_KEY);
    if (userState && anonymousState && hasLocalData(userState) && hasLocalData(anonymousState)
      && !statesAreEqual(userState, anonymousState)) {
      return window.confirm('找到兩份內容不同的舊本機資料。按「確定」採用登入帳戶快取；按「取消」採用未登入資料。來源資料都會保留，不會自動合併。')
        ? userState
        : anonymousState;
    }
    if (userState && hasLocalData(userState)) return userState;
    if (anonymousState && hasLocalData(anonymousState)) return anonymousState;
    return userState || anonymousState || createEmptyState();
  }

  function cloudMapFor(stateValue, collectionName) {
    const result = new Map();
    const value = stateValue[collectionName];
    if (collectionName === 'categories' || collectionName === 'accounts' || collectionName === 'transactions' || collectionName === 'trades') {
      for (const record of Array.isArray(value) ? value : []) {
        if (record && record.id) result.set(String(record.id), record);
      }
    } else {
      for (const [id, record] of Object.entries(value && typeof value === 'object' ? value : {})) {
        result.set(id, collectionName === 'marketPrices'
          ? { ...record, symbol: id }
          : { ...record, recordKey: id });
      }
    }
    return result;
  }

  function cloudSettingsFor(stateValue) {
    return {
      schemaVersion: stateValue.schemaVersion,
      meta: stateValue.meta,
      settings: stateValue.settings,
      fxRates: stateValue.fxRates,
      allocationTargets: stateValue.allocationTargets
    };
  }

  async function loadCloudState(collectionForState, settingsRef) {
    const emptyState = createEmptyState();
    const snapshots = await Promise.all([
      ...CLOUD_COLLECTIONS.map((name) => firebaseServices.getDocs(collectionForState(name))),
      firebaseServices.getDoc(settingsRef)
    ]);
    let hasCloudData = false;

    for (let index = 0; index < CLOUD_COLLECTIONS.length; index += 1) {
      const name = CLOUD_COLLECTIONS[index];
      const collectionSnapshot = snapshots[index];
      if (!collectionSnapshot.empty) hasCloudData = true;
      for (const document of collectionSnapshot.docs) {
        const record = document.data();
        if (name === 'categories' || name === 'accounts' || name === 'transactions' || name === 'trades') {
          record.id = record.id || decodeURIComponent(document.id);
          emptyState[name].push(record);
        } else if (name === 'marketPrices') {
          const symbol = record.symbol || decodeURIComponent(document.id);
          delete record.symbol;
          emptyState.marketPrices[symbol] = record;
        } else {
          const recordKey = record.recordKey || document.id;
          delete record.recordKey;
          emptyState.snapshots[recordKey] = record;
        }
      }
    }

    const settingsDocument = snapshots[CLOUD_COLLECTIONS.length];
    if (settingsDocument.exists) {
      hasCloudData = true;
      Object.assign(emptyState, settingsDocument.data());
    }

    return { state: normalizeState(emptyState), hasCloudData };
  }

  function loadWorkspaceState(workspaceId) {
    return loadCloudState(
      (name) => workspaceCollection(workspaceId, name),
      firebaseServices.doc(firestoreDb, 'workspaces', workspaceId, 'settings', 'app')
    );
  }

  function loadLegacyUserState(uid) {
    return loadCloudState(
      (name) => legacyUserCollection(uid, name),
      firebaseServices.doc(firestoreDb, 'users', uid, 'settings', 'app')
    );
  }

  function hasLocalData(stateValue) {
    const defaultState = createEmptyState();
    return stateValue.accounts.length > 0
      || stateValue.transactions.length > 0
      || stateValue.trades.length > 0
      || Object.keys(stateValue.marketPrices).length > 0
      || Object.keys(stateValue.snapshots).length > 0
      || stableStringify(stateValue.categories) !== stableStringify(defaultState.categories)
      || stateValue.settings.theme !== defaultState.settings.theme
      || stateValue.settings.colorScheme !== defaultState.settings.colorScheme
      || stateValue.settings.driftThreshold !== defaultState.settings.driftThreshold
      || stateValue.fxRates.USD_TWD.rate !== defaultState.fxRates.USD_TWD.rate
      || stateValue.meta.onboardSkipped
      || stableStringify(stateValue.allocationTargets) !== stableStringify(defaultState.allocationTargets);
  }

  function stableStringify(value) {
    if (Array.isArray(value)) {
      return `[${value.map(stableStringify).join(',')}]`;
    }
    if (value && typeof value === 'object') {
      return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
    }
    return JSON.stringify(value);
  }

  function statesAreEqual(left, right) {
    const canonicalize = (stateValue) => ({
      schemaVersion: stateValue.schemaVersion,
      meta: stateValue.meta,
      settings: stateValue.settings,
      fxRates: stateValue.fxRates,
      allocationTargets: stateValue.allocationTargets,
      categories: [...stateValue.categories].sort((a, b) => String(a.id).localeCompare(String(b.id))),
      accounts: [...stateValue.accounts].sort((a, b) => String(a.id).localeCompare(String(b.id))),
      transactions: [...stateValue.transactions].sort((a, b) => String(a.id).localeCompare(String(b.id))),
      trades: [...stateValue.trades].sort((a, b) => String(a.id).localeCompare(String(b.id))),
      marketPrices: stateValue.marketPrices,
      snapshots: stateValue.snapshots
    });
    return stableStringify(canonicalize(left)) === stableStringify(canonicalize(right));
  }

  async function syncStateToCloud(workspaceId, nextState) {
    const previousState = cloudBaselines.get(workspaceId) || createEmptyState();
    const operations = [];

    for (const name of CLOUD_COLLECTIONS) {
      const previous = cloudMapFor(previousState, name);
      const next = cloudMapFor(nextState, name);
      const recordIds = new Set([...previous.keys(), ...next.keys()]);
      for (const id of recordIds) {
        const ref = firebaseServices.doc(workspaceCollection(workspaceId, name), encodeURIComponent(id));
        if (!next.has(id)) {
          operations.push({ type: 'delete', ref });
        } else if (!previous.has(id) || stableStringify(previous.get(id)) !== stableStringify(next.get(id))) {
          operations.push({ type: 'set', ref, data: next.get(id) });
        }
      }
    }

    const previousSettings = cloudSettingsFor(previousState);
    const nextSettings = cloudSettingsFor(nextState);
    if (stableStringify(previousSettings) !== stableStringify(nextSettings)) {
      operations.push({
        type: 'set',
        ref: firebaseServices.doc(firestoreDb, 'workspaces', workspaceId, 'settings', 'app'),
        data: nextSettings
      });
    }

    for (let offset = 0; offset < operations.length; offset += 450) {
      const batch = firebaseServices.writeBatch(firestoreDb);
      const chunk = operations.slice(offset, offset + 450);
      for (const operation of chunk) {
        if (operation.type === 'delete') batch.delete(operation.ref);
        else batch.set(operation.ref, operation.data);
      }
      await batch.commit();
    }

    cloudBaselines.set(workspaceId, nextState);
  }

  function queueCloudSync() {
    if (!currentUser || !activeWorkspaceId || !cloudReady) return;
    const workspaceId = activeWorkspaceId;
    const stateSnapshot = JSON.parse(JSON.stringify(state));
    const runSync = () => syncStateToCloud(workspaceId, stateSnapshot);
    const previous = cloudSyncQueues.get(workspaceId);
    const queuedSync = previous ? previous.then(runSync, runSync) : runSync();
    cloudSyncQueues.set(workspaceId, queuedSync);
    queuedSync.catch((error) => {
      console.error('Firebase 雲端同步失敗。', error);
      if (currentUser && activeWorkspaceId === workspaceId) {
        cloudReady = false;
        updateAuthControls();
        renderCurrentRoute();
      }
      showToast(`工作區同步失敗（${error.code || 'unknown'}）；Firestore 快取仍保留，請檢查權限與網路。`);
    }).finally(() => {
      if (cloudSyncQueues.get(workspaceId) === queuedSync) cloudSyncQueues.delete(workspaceId);
    });
  }

  function updateWorkspaceControls() {
    const controls = document.getElementById('workspace-controls');
    if (!controls) return;
    clearAndRender(controls);
    controls.classList.toggle('hidden', !currentUser || authLoading || workspaces.length === 0);
    if (!currentUser || authLoading || workspaces.length === 0) return;

    const workspaceSelect = el('select', {
      id: 'workspace-select',
      'aria-label': '切換財務工作區'
    }, ...workspaces.map((workspace) =>
      el('option', {
        value: workspace.id,
        selected: workspace.id === activeWorkspaceId,
        text: workspace.name || '未命名工作區'
      })
    ));
    workspaceSelect.addEventListener('change', () => {
      const selected = workspaces.find((workspace) => workspace.id === workspaceSelect.value);
      if (selected) activateWorkspace(selected);
    });
    controls.appendChild(workspaceSelect);
    controls.appendChild(el('button', {
      type: 'button',
      class: 'btn btn-sm',
      onClick: openCreateWorkspaceModal
    }, '＋ 工作區'));
  }

  function updateAuthControls() {
    const button = document.getElementById('auth-button');
    const status = document.getElementById('auth-status');
    const privacyStatus = document.getElementById('privacy-storage-status');
    const sidebarStatus = document.getElementById('sidebar-storage-status');
    if (!button || !status || !privacyStatus || !sidebarStatus) return;

    const authenticated = Boolean(currentUser);
    for (const id of ['side-nav', 'bottom-nav', 'fab-add-tx']) {
      const element = document.getElementById(id);
      if (element) element.classList.toggle('hidden', !cloudReady);
    }

    if (!firebaseAuth) {
      status.textContent = 'Firebase 無法使用';
      button.textContent = 'Firebase 無法使用';
      button.disabled = true;
      privacyStatus.textContent = '目前無法連線 Firebase；登入後才能存取工作區資料。';
      sidebarStatus.textContent = 'Firebase 暫不可用';
    } else if (authLoading) {
      status.textContent = '正在連線至雲端';
      button.textContent = '載入中…';
      button.disabled = true;
      privacyStatus.textContent = '正在載入 Google 帳號可存取的工作區。';
      sidebarStatus.textContent = '正在載入工作區';
    } else if (authenticated && !currentUser.emailVerified) {
      status.textContent = 'Google email 尚未驗證';
      button.textContent = '登出';
      button.disabled = false;
      privacyStatus.textContent = '請使用已驗證 email 的 Google 帳號，才能存取工作區。';
      sidebarStatus.textContent = '需要已驗證 email';
    } else if (authenticated && cloudReady) {
      status.textContent = '工作區已連線';
      button.textContent = '登出';
      button.disabled = false;
      privacyStatus.textContent = '目前工作區資料儲存於 Firestore；工作區成員皆可依權限讀寫。';
      sidebarStatus.textContent = 'Firestore 工作區';
    } else if (authenticated) {
      status.textContent = workspaces.length ? '工作區未載入' : '尚無工作區';
      button.textContent = '登出';
      button.disabled = false;
      privacyStatus.textContent = '請選擇、建立或加入工作區後使用。';
      sidebarStatus.textContent = '尚未載入工作區';
    } else {
      status.textContent = '尚未登入';
      button.textContent = 'Google 登入';
      button.disabled = false;
      privacyStatus.textContent = '請使用已驗證的 Google 帳號登入，資料將存入 Firestore 工作區。';
      sidebarStatus.textContent = '登入後使用 Firestore';
    }
    updateWorkspaceControls();
  }

  async function resolveLegacyMigrationState(user) {
    const localState = readLegacyLocalCandidates(user.uid);
    const localHasData = hasLocalData(localState);
    const cloudResult = await loadLegacyUserState(user.uid);
    let migratedState = cloudResult.state;
    let migrationSource = cloudResult.hasCloudData ? 'users-path' : '';

    if (localHasData && cloudResult.hasCloudData && !statesAreEqual(localState, cloudResult.state)) {
      const useLocal = window.confirm('本機舊資料與舊 Firebase 帳戶資料不同。按「確定」採用本機資料；按「取消」採用舊 Firebase 資料。兩份來源都會保留，不會自動合併。');
      if (useLocal) {
        migratedState = localState;
        migrationSource = 'localStorage';
      }
    } else if (localHasData) {
      migratedState = localState;
      migrationSource = 'localStorage';
    }

    return {
      state: migratedState,
      hasSources: localHasData || cloudResult.hasCloudData,
      source: migrationSource || 'empty'
    };
  }

  async function finishWorkspaceMigration(workspace, migrationState) {
    const workspaceId = workspace.id;
    const existing = await loadWorkspaceState(workspaceId);
    cloudBaselines.set(workspaceId, existing.state);
    await syncStateToCloud(workspaceId, migrationState.state);
    await firebaseServices.updateDoc(
      firebaseServices.doc(firestoreDb, 'workspaces', workspaceId),
      { migrationStatus: 'complete', updatedAt: firebaseServices.serverTimestamp() }
    );
    workspace.migrationStatus = 'complete';
    workspace.migrationSource = migrationState.source;
    state = migrationState.state;
  }

  async function activateWorkspace(workspace, version = ++authStateVersion, pendingMigrationState = null) {
    if (workspaceUnsubscribe) {
      workspaceUnsubscribe();
      workspaceUnsubscribe = null;
    }
    activeWorkspace = workspace;
    activeWorkspaceId = workspace.id;
    cloudReady = false;
    authLoading = true;
    workspaceLoadError = null;
    state = createEmptyState();
    applyThemeSettings();
    updateAuthControls();
    renderCurrentRoute();

    try {
      if (workspace.migrationStatus === 'pending') {
        if (workspace.ownerUid !== currentUser.uid) {
          throw new Error('工作區資料遷移尚未完成，請由擁有者重新登入並完成遷移。');
        }
        const migrationState = pendingMigrationState || await resolveLegacyMigrationState(currentUser);
        await finishWorkspaceMigration(workspace, migrationState);
      }
      const cloudResult = await loadWorkspaceState(workspace.id);
      if (version !== authStateVersion) return;

      cloudBaselines.set(workspace.id, cloudResult.state);
      state = cloudResult.state;
      cloudReady = true;
      workspaceUnsubscribe = firebaseServices.onSnapshot(
        firebaseServices.doc(firestoreDb, 'workspaces', workspace.id),
        (snapshot) => {
          if (activeWorkspaceId !== workspace.id) return;
          const memberEmails = snapshot.exists() ? snapshot.data().memberEmails : [];
          if (!Array.isArray(memberEmails) || !memberEmails.includes(normalizeEmail(currentUser.email))) {
            revokeWorkspaceAccess(workspace.id);
            return;
          }
          activeWorkspace = { ...snapshot.data(), id: workspace.id };
          workspaces = workspaces.map((item) => item.id === workspace.id ? activeWorkspace : item);
          updateWorkspaceControls();
          if (ui.route === '/settings') renderCurrentRoute();
        },
        (error) => {
          console.error('工作區成員權限監聽失敗。', error);
          if (error.code === 'permission-denied') revokeWorkspaceAccess(workspace.id);
        }
      );
      const todayKey = dateKeyCompact(todayStr());
      if (!state.snapshots[todayKey] && (state.accounts.length > 0 || state.trades.length > 0)) {
        recordDailySnapshot(true);
      }
    } catch (error) {
      if (version !== authStateVersion) return;
      console.error('載入工作區資料失敗。', error);
      workspaceLoadError = error;
      cloudReady = false;
      state = createEmptyState();
      showToast(`工作區載入失敗（${error.code || 'unknown'}）；未切換成本機資料。`);
    }

    if (version === authStateVersion) {
      authLoading = false;
      applyThemeSettings();
      updateAuthControls();
      renderCurrentRoute();
    }
  }

  function revokeWorkspaceAccess(workspaceId) {
    if (activeWorkspaceId !== workspaceId) return;
    if (workspaceUnsubscribe) workspaceUnsubscribe();
    workspaceUnsubscribe = null;
    workspaces = workspaces.filter((workspace) => workspace.id !== workspaceId);
    activeWorkspace = null;
    activeWorkspaceId = null;
    cloudReady = false;
    state = createEmptyState();
    workspaceLoadError = new Error('此帳號已不在工作區成員名單中。');
    closeModal();
    updateAuthControls();
    renderCurrentRoute();
    showToast('此帳號已無工作區存取權限。已載入的離線副本無法遠端移除。');
  }

  async function activateFirebaseUser(user) {
    const version = ++authStateVersion;
    if (workspaceUnsubscribe) workspaceUnsubscribe();
    workspaceUnsubscribe = null;
    currentUser = user;
    workspaces = [];
    activeWorkspace = null;
    activeWorkspaceId = null;
    cloudReady = false;
    authLoading = Boolean(user);
    workspaceLoadError = null;
    state = createEmptyState();

    if (!user) {
      applyThemeSettings();
      authLoading = false;
      updateAuthControls();
      renderCurrentRoute();
      return;
    }

    applyThemeSettings();
    updateAuthControls();
    renderCurrentRoute();
    try {
      if (!user.emailVerified || !normalizeEmail(user.email)) {
        throw new Error('請使用已驗證 email 的 Google 帳號登入。');
      }
      const email = normalizeEmail(user.email);
      const result = await firebaseServices.getDocs(firebaseServices.query(
        firebaseServices.collection(firestoreDb, 'workspaces'),
        firebaseServices.where('memberEmails', 'array-contains', email)
      ));
      if (version !== authStateVersion) return;
      workspaces = result.docs
        .map((document) => ({ ...document.data(), id: document.id }))
        .sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')));
      if (workspaces.length > 0) {
        const selected = workspaces.find((workspace) => workspace.id === activeWorkspaceId) || workspaces[0];
        await activateWorkspace(selected, version);
        return;
      }
    } catch (error) {
      if (version !== authStateVersion) return;
      workspaceLoadError = error;
      console.error('載入可存取工作區失敗。', error);
      showToast(`工作區清單載入失敗（${error.code || 'unknown'}）。`);
    }
    if (version === authStateVersion) {
      authLoading = false;
      applyThemeSettings();
      updateAuthControls();
      renderCurrentRoute();
    }
  }

  function openCreateWorkspaceModal() {
    const nameInput = el('input', {
      type: 'text',
      required: true,
      maxlength: '80',
      placeholder: '例如：家庭財務工作區'
    });
    const form = el('form', { class: 'form-stack' },
      el('div', { class: 'field' },
        el('label', { text: '工作區名稱' }),
        nameInput
      ),
      el('p', { class: 'text-sm text-muted', text: '如果此 Google 帳號有舊本機或個人雲端資料，建立時會先提供遷移選擇；舊資料來源會保留。' }),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', { type: 'submit', class: 'btn btn-primary' }, '建立')
      )
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();
      if (!name) return;
      closeModal();
      createWorkspace(name);
    });
    openModal('建立財務工作區', form, () => nameInput.focus());
  }

  async function createWorkspace(name) {
    if (!currentUser || !currentUser.emailVerified || authLoading) return;
    if (!name || !name.trim()) return;

    const version = ++authStateVersion;
    authLoading = true;
    updateAuthControls();
    renderCurrentRoute();
    try {
      const alreadyOwnsWorkspace = workspaces.some((workspace) => workspace.ownerUid === currentUser.uid);
      const migrationState = alreadyOwnsWorkspace
        ? { state: createEmptyState(), hasSources: false, source: 'empty' }
        : await resolveLegacyMigrationState(currentUser);
      const email = normalizeEmail(currentUser.email);
      const workspaceRef = firebaseServices.doc(firebaseServices.collection(firestoreDb, 'workspaces'));
      const workspace = {
        name: name.trim(),
        ownerUid: currentUser.uid,
        memberEmails: [email],
        schemaVersion: SCHEMA_VERSION,
        migrationStatus: migrationState.hasSources ? 'pending' : 'complete',
        migrationSource: migrationState.source,
        createdAt: firebaseServices.serverTimestamp(),
        updatedAt: firebaseServices.serverTimestamp()
      };
      await firebaseServices.setDoc(workspaceRef, workspace);
      const workspaceWithId = { ...workspace, id: workspaceRef.id };
      workspaces = [...workspaces, workspaceWithId];
      await activateWorkspace(workspaceWithId, version, migrationState);
    } catch (error) {
      if (version !== authStateVersion) return;
      console.error('建立工作區失敗。', error);
      workspaceLoadError = error;
      authLoading = false;
      updateAuthControls();
      renderCurrentRoute();
      showToast(`建立或遷移工作區失敗（${error.code || 'unknown'}）；舊資料來源仍保留。`);
    }
  }

  function isWorkspaceOwner() {
    return Boolean(currentUser && activeWorkspace && activeWorkspace.ownerUid === currentUser.uid);
  }

  async function updateWorkspaceMembers(nextEmails) {
    if (!isWorkspaceOwner() || !activeWorkspaceId) {
      throw new Error('只有工作區擁有者可以管理成員。');
    }
    const normalized = [...new Set(nextEmails.map(normalizeEmail).filter(Boolean))];
    if (!normalized.includes(normalizeEmail(currentUser.email))) {
      throw new Error('工作區擁有者必須保留在成員名單中。');
    }
    await firebaseServices.updateDoc(
      firebaseServices.doc(firestoreDb, 'workspaces', activeWorkspaceId),
      { memberEmails: normalized, updatedAt: firebaseServices.serverTimestamp() }
    );
    activeWorkspace = { ...activeWorkspace, memberEmails: normalized };
    workspaces = workspaces.map((workspace) => workspace.id === activeWorkspaceId ? activeWorkspace : workspace);
    updateWorkspaceControls();
    renderCurrentRoute();
  }

  function initializeFirebase() {
    if (!window.firebaseServices || !window.firebaseServices.db) {
      if (window.firebaseServicesError) throw window.firebaseServicesError;
      throw new Error('Firebase SDK 或 Web 設定未載入。');
    }
    firebaseServices = window.firebaseServices;
    firebaseAuth = firebaseServices.auth;
    firestoreDb = firebaseServices.db;
    updateAuthControls();
    if (firebaseServices.persistenceError) {
      console.error('Firestore 持久快取初始化失敗，已改用記憶體快取。', firebaseServices.persistenceError);
      showToast('Firestore 離線快取未啟用；連線時仍可同步。');
    }

    firebaseServices.onAuthStateChanged(firebaseAuth,
      (user) => {
        activateFirebaseUser(user).catch((error) => {
          console.error('Firebase 登入狀態處理失敗。', error);
          authLoading = false;
          cloudReady = false;
          updateAuthControls();
          renderCurrentRoute();
          showToast(`Firebase 初始化失敗（${error.code || 'unknown'}）。`);
        });
      },
      (error) => {
        console.error('Firebase 登入狀態監聽失敗。', error);
        authLoading = false;
        cloudReady = false;
        updateAuthControls();
        renderCurrentRoute();
        showToast(`Firebase 登入狀態讀取失敗（${error.code || 'unknown'}）。`);
      }
    );
  }

  async function handleAuthButton() {
    if (!firebaseAuth) return;
    try {
      if (currentUser) {
        await firebaseServices.signOut(firebaseAuth);
      } else {
        const provider = new firebaseServices.GoogleAuthProvider();
        await firebaseServices.signInWithPopup(firebaseAuth, provider);
      }
    } catch (error) {
      console.error('Firebase 登入操作失敗。', error);
      showToast(`登入或登出失敗（${error.code || 'unknown'}）；請確認 Google 登入提供者與授權網域設定。`);
    }
  }

  function saveState(skipSnapshot = false) {
    if (!currentUser || !activeWorkspaceId || !cloudReady) {
      showToast('請先登入並載入可存取的 Firestore 工作區。');
      return;
    }
    if (!skipSnapshot) {
      recordDailySnapshot(false);
    }
    queueCloudSync();
  }

  function recordDailySnapshot(saveAfter = true) {
    const today = todayStr();
    const key = dateKeyCompact(today);
    const summary = computeFinancialSummary(state, today);
    state.snapshots[key] = {
      date: today,
      netWorth: summary.netWorth,
      assets: summary.totalAssets,
      liabilities: summary.totalLiabilities,
      byClass: summary.byAssetClass
    };
    if (saveAfter) {
      saveState(true);
    }
  }

  function applyThemeSettings() {
    const root = document.documentElement;
    root.setAttribute('data-theme', state.settings.theme || 'system');
    root.setAttribute('data-color-scheme', state.settings.colorScheme || 'tw');
    const demoBadge = document.getElementById('demo-badge');
    if (demoBadge) {
      demoBadge.classList.toggle('hidden', !state.meta.isDemoData);
    }
  }

  /* ========================================================================
     5. 示範資料（僅在使用者主動點擊「載入示範資料」時寫入，並醒目標示）
     ======================================================================== */

  function createDemoData() {
    const today = todayStr();
    const dPrev1 = shiftMonth(currentMonthStr(), -1);
    const dPrev2 = shiftMonth(currentMonthStr(), -2);
    const dCur = currentMonthStr();
    const now = new Date().toISOString();

    const s = createEmptyState();
    s.meta.isDemoData = true;
    s.meta.onboardSkipped = true;
    s.meta.lastAccountId = 'demo_acc_bank';
    s.fxRates = {
      USD_TWD: { rate: 32.15, rateDate: today, source: '示範參考匯率' }
    };
    s.accounts = [
      { id: 'demo_acc_cash', name: '皮夾現金', institution: '現金', type: 'cash', currency: 'TWD', openingBalance: 6500, includeInNetWorth: true, horizon: 'short', archived: false, createdAt: now },
      { id: 'demo_acc_bank', name: '薪轉活存', institution: '示範銀行', type: 'checking', currency: 'TWD', openingBalance: 240000, includeInNetWorth: true, horizon: 'short', archived: false, createdAt: now },
      { id: 'demo_acc_usd', name: '美元活存', institution: '示範銀行', type: 'fxDeposit', currency: 'USD', openingBalance: 350000, includeInNetWorth: true, horizon: 'mid', archived: false, createdAt: now },
      { id: 'demo_acc_broker', name: '台股券商戶', institution: '示範證券', type: 'etf', currency: 'TWD', openingBalance: 35000, includeInNetWorth: true, horizon: 'long', archived: false, createdAt: now },
      { id: 'demo_acc_card', name: '日常信用卡', institution: '示範銀行', type: 'creditCard', currency: 'TWD', openingBalance: -12000, includeInNetWorth: true, horizon: 'short', archived: false, createdAt: now }
    ];
    s.transactions = [
      { id: 'demo_tx_1', type: 'income', amount: 58000, currency: 'TWD', accountId: 'demo_acc_bank', categoryId: 'cat_inc_salary', date: `${dCur}-05`, note: '示範薪資入帳', tags: ['薪資'], createdAt: now, updatedAt: now },
      { id: 'demo_tx_2', type: 'expense', amount: 18000, currency: 'TWD', accountId: 'demo_acc_bank', categoryId: 'cat_exp_housing', date: `${dCur}-06`, note: '房租', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_3', type: 'expense', amount: 165, currency: 'TWD', accountId: 'demo_acc_cash', categoryId: 'cat_exp_food', date: `${dCur}-12`, note: '午餐便當', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_4', type: 'expense', amount: 1200, currency: 'TWD', accountId: 'demo_acc_card', categoryId: 'cat_exp_transport', date: `${dCur}-14`, note: '月票儲值', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_5', type: 'expense', amount: 3450, currency: 'TWD', accountId: 'demo_acc_card', categoryId: 'cat_exp_daily', date: `${dCur}-16`, note: '生活採買', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_6', type: 'transfer', amount: 10000, currency: 'TWD', accountId: 'demo_acc_bank', toAccountId: 'demo_acc_card', date: `${dCur}-18`, note: '繳信用卡帳單', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_7', type: 'income', amount: 58000, currency: 'TWD', accountId: 'demo_acc_bank', categoryId: 'cat_inc_salary', date: `${dPrev1}-05`, note: '上月薪資', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_8', type: 'expense', amount: 26800, currency: 'TWD', accountId: 'demo_acc_bank', categoryId: 'cat_exp_housing', date: `${dPrev1}-06`, note: '上月房租與水電', tags: [], createdAt: now, updatedAt: now },
      { id: 'demo_tx_9', type: 'expense', amount: 8900, currency: 'TWD', accountId: 'demo_acc_card', categoryId: 'cat_exp_food', date: `${dPrev1}-20`, note: '上月餐飲', tags: [], createdAt: now, updatedAt: now }
    ];
    s.trades = [
      { id: 'demo_tr_1', accountId: 'demo_acc_broker', symbol: '0050', name: '元大台灣50', market: 'TW', currency: 'TWD', side: 'buy', quantity: 2000, price: 150, fee: 427, tax: 0, date: '2025-01-15', note: '示範買進', createdAt: now },
      { id: 'demo_tr_2', accountId: 'demo_acc_broker', symbol: '0050', name: '元大台灣50', market: 'TW', currency: 'TWD', side: 'cashDividend', quantity: 1, price: 5400, fee: 10, tax: 0, date: '2025-07-20', note: '示範配息', createdAt: now },
      { id: 'demo_tr_3', accountId: 'demo_acc_broker', symbol: '0050', name: '元大台灣50', market: 'TW', currency: 'TWD', side: 'buy', quantity: 1000, price: 172, fee: 245, tax: 0, date: '2026-01-10', note: '示範加碼', createdAt: now },
      { id: 'demo_tr_4', accountId: 'demo_acc_broker', symbol: '00878', name: '國泰永續高股息', market: 'TW', currency: 'TWD', side: 'buy', quantity: 5000, price: 21.5, fee: 153, tax: 0, date: '2025-06-05', note: '示範買進', createdAt: now },
      { id: 'demo_tr_5', accountId: 'demo_acc_broker', symbol: '00878', name: '國泰永續高股息', market: 'TW', currency: 'TWD', side: 'sell', quantity: 1000, price: 23.0, fee: 32, tax: 23, date: '2026-02-18', note: '示範部分獲利了結', createdAt: now }
    ];
    s.marketPrices = {
      '0050': { symbol: '0050', name: '元大台灣50', market: 'TW', currency: 'TWD', close: 192.5, priceDate: today, source: '示範價格（非即時報價）' },
      '00878': { symbol: '00878', name: '國泰永續高股息', market: 'TW', currency: 'TWD', close: 22.8, priceDate: '2026-12-18', source: '示範價格（故意舊日期以展示過期提醒）' }
    };
    s.allocationTargets.byDimension.assetClass = {
      '股票與ETF': 60,
      '現金與存款': 40
    };

    // 產生過去 6 個月示範快照
    const snaps = [
      { m: shiftMonth(currentMonthStr(), -5), nw: 880000 },
      { m: shiftMonth(currentMonthStr(), -4), nw: 912000 },
      { m: shiftMonth(currentMonthStr(), -3), nw: 938000 },
      { m: shiftMonth(currentMonthStr(), -2), nw: 965000 },
      { m: shiftMonth(currentMonthStr(), -1), nw: 1015000 }
    ];
    for (const item of snaps) {
      const d = `${item.m}-28`;
      s.snapshots[dateKeyCompact(d)] = { date: d, netWorth: item.nw, assets: item.nw + 12000, liabilities: 12000, byClass: {} };
    }
    const prev2Date = `${dPrev2}-15`;
    s.snapshots[dateKeyCompact(prev2Date)] = { date: prev2Date, netWorth: 952000, assets: 964000, liabilities: 12000, byClass: {} };
    return s;
  }

  /* ========================================================================
     6. SVG 圖表元件（純 DOM / SVG）
     ======================================================================== */

  function renderLineChart(points) {
    if (!points || points.length === 0) {
      return el('div', { class: 'empty-state' }, el('p', { text: '尚無淨值快照資料，每日開啟時會自動記錄一筆。' }));
    }

    const w = 640;
    const h = 210;
    const padL = 68;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const values = points.map((p) => p.netWorth);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (minV === maxV) {
      minV = minV - Math.max(1000, Math.abs(minV) * 0.05);
      maxV = maxV + Math.max(1000, Math.abs(maxV) * 0.05);
    } else {
      const margin = (maxV - minV) * 0.12;
      minV -= margin;
      maxV += margin;
    }

    const svg = svgEl('svg', {
      viewBox: `0 0 ${w} ${h}`,
      class: 'chart-svg',
      role: 'img',
      'aria-label': '淨值走勢折線圖'
    });

    // Gridlines & Y labels
    for (let i = 0; i <= 3; i += 1) {
      const ratio = i / 3;
      const y = padT + plotH * (1 - ratio);
      const val = minV + (maxV - minV) * ratio;
      svg.appendChild(svgEl('line', {
        x1: padL, y1: y, x2: w - padR, y2: y,
        stroke: 'var(--border)', 'stroke-dasharray': i === 0 ? '' : '4 4', 'stroke-width': 1
      }));
      const lbl = Math.abs(val) >= 10000 ? `${(val / 10000).toFixed(1)}萬` : formatNumber(Math.round(val));
      svg.appendChild(svgEl('text', {
        x: padL - 8, y: y + 4, 'text-anchor': 'end',
        fill: 'var(--text-subtle)', 'font-size': 12
      }, lbl));
    }

    const coords = points.map((p, idx) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
      const y = padT + plotH * (1 - (p.netWorth - minV) / (maxV - minV));
      return { x, y, p };
    });

    if (coords.length > 1) {
      const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
      const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
      svg.appendChild(svgEl('path', { d: areaD, fill: 'var(--primary-soft)', opacity: '0.7' }));
      svg.appendChild(svgEl('path', { d: lineD, fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }

    // Data dots + titles
    for (const c of coords) {
      const circle = svgEl('circle', {
        cx: c.x, cy: c.y, r: coords.length > 20 ? 3 : 4.5,
        fill: 'var(--primary)', stroke: 'var(--surface)', 'stroke-width': 1.5
      });
      circle.appendChild(svgEl('title', {}, `${c.p.date}：${formatMoneyMinor(c.p.netWorth, 'TWD')}`));
      svg.appendChild(circle);
    }

    // X labels (first, middle, last)
    const labelIdx = coords.length === 1 ? [0] : coords.length === 2 ? [0, 1] : [0, Math.floor((coords.length - 1) / 2), coords.length - 1];
    for (const idx of new Set(labelIdx)) {
      const c = coords[idx];
      svg.appendChild(svgEl('text', {
        x: c.x, y: h - 10,
        'text-anchor': idx === 0 && coords.length > 1 ? 'start' : idx === coords.length - 1 && coords.length > 1 ? 'end' : 'middle',
        fill: 'var(--text-subtle)', 'font-size': 12
      }, c.p.date.slice(2)));
    }

    return el('div', { class: 'chart-wrap' }, svg);
  }

  function renderDonutChart(segments, centerLabel, centerValue) {
    const valid = segments.filter((s) => s.value > 0);
    const total = valid.reduce((sum, s) => sum + s.value, 0);
    if (total <= 0) {
      return el('div', { class: 'empty-state' }, el('p', { text: '尚無資產資料可供繪製配置圖。' }));
    }

    const r = 64;
    const c = 2 * Math.PI * r;
    const svg = svgEl('svg', {
      viewBox: '0 0 180 180',
      class: 'donut-svg',
      role: 'img',
      'aria-label': '資產配置圓環圖'
    });

    svg.appendChild(svgEl('circle', {
      cx: 90, cy: 90, r, fill: 'none', stroke: 'var(--surface-subtle)', 'stroke-width': 24
    }));

    let offset = 0;
    const legend = el('div', { class: 'legend-list' });
    valid.forEach((seg, idx) => {
      const color = seg.color || CHART_COLORS[idx % CHART_COLORS.length];
      const frac = seg.value / total;
      const dash = frac * c;
      const ring = svgEl('circle', {
        cx: 90, cy: 90, r, fill: 'none', stroke: color, 'stroke-width': 24,
        'stroke-dasharray': `${dash} ${c - dash}`,
        'stroke-dashoffset': -offset,
        transform: 'rotate(-90 90 90)'
      });
      ring.appendChild(svgEl('title', {}, `${seg.label}：${(frac * 100).toFixed(1)}%`));
      svg.appendChild(ring);
      offset += dash;

      legend.appendChild(
        el('div', { class: 'legend-item' },
          el('div', { class: 'legend-left' },
            el('span', { class: 'legend-dot', style: { background: color } }),
            el('span', { text: seg.label })
          ),
          el('span', { class: 'num', text: `${(frac * 100).toFixed(1)}%` })
        )
      );
    });

    svg.appendChild(svgEl('text', {
      x: 90, y: 84, 'text-anchor': 'middle', fill: 'var(--text-subtle)', 'font-size': 12
    }, centerLabel || '總資產'));
    svg.appendChild(svgEl('text', {
      x: 90, y: 105, 'text-anchor': 'middle', fill: 'var(--text)', 'font-size': 14, 'font-weight': 700
    }, centerValue || formatCompactTWD(total)));

    return el('div', { class: 'donut-layout' }, svg, legend);
  }

  function formatCompactTWD(minor) {
    const abs = Math.abs(minor);
    if (abs >= 100000000) return `${(minor / 100000000).toFixed(2)}億`;
    if (abs >= 10000) return `${(minor / 10000).toFixed(1)}萬`;
    return formatNumber(Math.round(minor));
  }

  /* ========================================================================
     7. Toast 與 Modal 工具
     ======================================================================== */

  function showToast(msg, duration = 2600) {
    const root = document.getElementById('toast-container');
    if (!root) return;
    const node = el('div', { class: 'toast', text: msg });
    root.appendChild(node);
    setTimeout(() => {
      node.remove();
    }, duration);
  }

  function openModal(title, contentNode, onReady) {
    const root = document.getElementById('modal-root');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    ui.lastFocusEl = document.activeElement;
    titleEl.textContent = title;
    clearAndRender(bodyEl, contentNode);
    root.classList.remove('hidden');
    if (typeof onReady === 'function') {
      requestAnimationFrame(() => onReady(bodyEl));
    }
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root || root.classList.contains('hidden')) return;
    root.classList.add('hidden');
    clearAndRender(document.getElementById('modal-body'));
    if (ui.lastFocusEl && typeof ui.lastFocusEl.focus === 'function') {
      ui.lastFocusEl.focus();
    }
  }

  function closeMoreSheet() {
    const sheet = document.getElementById('more-sheet');
    if (sheet) sheet.classList.add('hidden');
  }

  function showConfirmModal(title, message, confirmLabel, onConfirm, isDanger = true) {
    const content = el('div', { class: 'stack-md' },
      el('p', { text: message }),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', {
          type: 'button',
          class: isDanger ? 'btn btn-danger' : 'btn btn-primary',
          onClick: () => {
            closeModal();
            onConfirm();
          }
        }, confirmLabel || '確認')
      )
    );
    openModal(title, content);
  }

  /* ========================================================================
     8. 快速記帳與交易編輯面板 (F1)
     ======================================================================== */

  function openQuickTxModal(editTx = null, presetType = null) {
    const isEdit = Boolean(editTx);
    let txType = isEdit ? editTx.type : (presetType || 'expense');
    const activeAccounts = state.accounts.filter((a) => !a.archived);

    if (activeAccounts.length === 0 && !isEdit) {
      openModal('請先建立帳戶', el('div', { class: 'stack-md' },
        el('p', { text: '記帳前需要至少一個帳戶（例如：皮夾現金或薪轉活存）。' }),
        el('div', { class: 'btn-row' },
          el('button', {
            type: 'button',
            class: 'btn btn-primary',
            onClick: () => {
              closeModal();
              openAccountModal();
            }
          }, '立即新增帳戶'),
          el('button', {
            type: 'button',
            class: 'btn',
            onClick: () => {
              closeModal();
              state = createDemoData();
              applyThemeSettings();
              saveState();
              renderCurrentRoute();
              showToast('已載入示範資料');
            }
          }, '載入示範資料')
        )
      ));
      return;
    }

    const defaultAccId = isEdit
      ? editTx.accountId
      : (activeAccounts.some((a) => a.id === state.meta.lastAccountId) ? state.meta.lastAccountId : activeAccounts[0].id);

    let selectedAccId = defaultAccId;
    let selectedToAccId = isEdit && editTx.toAccountId
      ? editTx.toAccountId
      : (activeAccounts.find((a) => a.id !== defaultAccId)?.id || defaultAccId);

    const getCats = (kind) => state.categories
      .filter((c) => c.kind === kind && (!c.archived || (isEdit && editTx.categoryId === c.id)))
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    let selectedCatId = isEdit && editTx.categoryId
      ? editTx.categoryId
      : ((state.meta.lastCategoryIdByKind && state.meta.lastCategoryIdByKind[txType]) || (getCats('expense')[0]?.id || ''));

    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });
    const amountInput = el('input', {
      type: 'number',
      id: 'tx-amount',
      class: 'amount-input',
      inputmode: 'decimal',
      step: 'any',
      min: '0',
      required: true,
      placeholder: '0',
      value: isEdit
        ? String(Math.abs(fromMinorUnit(editTx.amount, editTx.currency || 'TWD')))
        : ''
    });

    const amountLabel = el('label', { for: 'tx-amount', text: '金額（必填）' });
    const catSection = el('div', { class: 'field' });
    const toAccSection = el('div', { class: 'field' });

    const accLabel = el('label', { for: 'tx-account', text: '帳戶' });
    const accSelect = el('select', { id: 'tx-account' });
    for (const a of state.accounts.filter((x) => !x.archived || (isEdit && x.id === editTx.accountId))) {
      accSelect.appendChild(el('option', {
        value: a.id,
        selected: a.id === selectedAccId,
        text: `${a.name}（${a.currency}）`
      }));
    }

    const toAccSelect = el('select', { id: 'tx-to-account' });
    for (const a of state.accounts.filter((x) => !x.archived || (isEdit && x.id === editTx.toAccountId))) {
      toAccSelect.appendChild(el('option', {
        value: a.id,
        selected: a.id === selectedToAccId,
        text: `${a.name}（${a.currency}）`
      }));
    }

    const dateInput = el('input', {
      type: 'date',
      id: 'tx-date',
      value: isEdit ? editTx.date : todayStr()
    });
    const noteInput = el('input', {
      type: 'text',
      id: 'tx-note',
      placeholder: '例如：午餐便當（選填）',
      value: isEdit ? (editTx.note || '') : ''
    });
    const tagsInput = el('input', {
      type: 'text',
      id: 'tx-tags',
      placeholder: '以逗號分隔，例如：聚餐,出差',
      value: isEdit && Array.isArray(editTx.tags) ? editTx.tags.join(',') : ''
    });

    const segTabs = el('div', { class: 'seg-tabs', role: 'tablist', 'aria-label': '交易類型' });

    function updateTypeView() {
      clearAndRender(segTabs, ...['expense', 'income', 'transfer'].map((t) =>
        el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': String(txType === t),
          class: `seg-tab${txType === t ? ' active' : ''}`,
          onClick: () => {
            txType = t;
            if (t === 'expense' || t === 'income') {
              const cats = getCats(t);
              const preferred = state.meta.lastCategoryIdByKind && state.meta.lastCategoryIdByKind[t];
              selectedCatId = cats.some((c) => c.id === preferred) ? preferred : (cats[0]?.id || '');
            }
            updateTypeView();
          }
        }, TX_TYPE_MAP[t])
      ));

      const acc = state.accounts.find((a) => a.id === accSelect.value);
      const cur = acc ? acc.currency : 'TWD';
      amountLabel.textContent = txType === 'transfer'
        ? `轉帳金額（${cur}，必填）`
        : `金額（${cur}，必填）`;
      accLabel.textContent = txType === 'transfer' ? '轉出帳戶' : '帳戶';

      if (txType === 'expense' || txType === 'income') {
        const cats = getCats(txType);
        if (!cats.some((c) => c.id === selectedCatId)) selectedCatId = cats[0]?.id || '';
        const chipGrid = el('div', { class: 'chip-grid' });
        for (const c of cats) {
          chipGrid.appendChild(el('button', {
            type: 'button',
            class: `chip${selectedCatId === c.id ? ' active' : ''}`,
            onClick: () => {
              selectedCatId = c.id;
              updateTypeView();
            }
          }, `${c.icon || ''} ${c.name}`));
        }
        clearAndRender(catSection,
          el('label', { text: '類別（必填）' }),
          chipGrid
        );
        catSection.classList.remove('hidden');
        toAccSection.classList.add('hidden');
      } else {
        catSection.classList.add('hidden');
        clearAndRender(toAccSection,
          el('label', { for: 'tx-to-account', text: '轉入帳戶' }),
          toAccSelect,
          el('p', { class: 'form-hint', text: '轉帳不計入月報收入與支出，只會調整兩邊帳戶餘額。' })
        );
        toAccSection.classList.remove('hidden');
      }
    }

    accSelect.addEventListener('change', () => {
      selectedAccId = accSelect.value;
      updateTypeView();
    });
    toAccSelect.addEventListener('change', () => {
      selectedToAccId = toAccSelect.value;
    });

    const isAdjust = isEdit && editTx.type === 'adjust';
    if (isAdjust) amountInput.readOnly = true;
    const form = el('form', { class: 'form-stack' },
      isAdjust
        ? el('div', { class: 'alert info' }, el('span', { text: '此為餘額調整紀錄，建議至帳戶頁面重新執行調整。' }))
        : segTabs,
      errBox,
      el('div', { class: 'field' }, amountLabel, amountInput),
      isAdjust ? null : catSection,
      isAdjust ? null : toAccSection,
      el('details', { class: 'advanced-box', open: isEdit },
        el('summary', { text: '帳戶、日期、備註與標籤（預設自動帶入）' }),
        el('div', { class: 'form-stack' },
          el('div', { class: 'form-row' },
            el('div', { class: 'field' }, accLabel, accSelect),
            el('div', { class: 'field' }, el('label', { for: 'tx-date', text: '日期' }), dateInput)
          ),
          el('div', { class: 'field' }, el('label', { for: 'tx-note', text: '備註（選填）' }), noteInput),
          el('div', { class: 'field' }, el('label', { for: 'tx-tags', text: '標籤（選填）' }), tagsInput)
        )
      ),
      el('div', { class: 'btn-row', style: { justifyContent: 'space-between' } },
        isEdit
          ? el('button', {
              type: 'button',
              class: 'btn btn-danger',
              onClick: () => {
                showConfirmModal('刪除交易', '確定要刪除這筆交易嗎？刪除後首頁數字會立即更新。', '確定刪除', () => {
                  state.transactions = state.transactions.filter((t) => t.id !== editTx.id);
                  saveState();
                  renderCurrentRoute();
                  showToast('已刪除交易');
                });
              }
            }, '刪除')
          : el('span'),
        el('div', { class: 'btn-row' },
          el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
          isAdjust ? null : el('button', { type: 'submit', class: 'btn btn-primary' }, isEdit ? '儲存變更' : '儲存')
        )
      )
    );

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      errBox.classList.add('hidden');
      const rawAmt = Number(amountInput.value);
      if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
        errBox.textContent = '請輸入大於 0 的金額。';
        errBox.classList.remove('hidden');
        amountInput.focus();
        return;
      }
      const acc = state.accounts.find((a) => a.id === accSelect.value);
      if (!acc) {
        errBox.textContent = '請選擇有效帳戶。';
        errBox.classList.remove('hidden');
        return;
      }
      const amtMinor = toMinorUnit(rawAmt, acc.currency);
      if (amtMinor <= 0) {
        errBox.textContent = '金額換算後必須大於 0。';
        errBox.classList.remove('hidden');
        return;
      }
      if ((txType === 'expense' || txType === 'income') && !selectedCatId) {
        errBox.textContent = '請選擇一個分類。';
        errBox.classList.remove('hidden');
        return;
      }
      if (txType === 'transfer' && accSelect.value === toAccSelect.value) {
        errBox.textContent = '轉出帳戶與轉入帳戶不可相同。';
        errBox.classList.remove('hidden');
        return;
      }

      const now = new Date().toISOString();
      const tags = tagsInput.value.split(',').map((s) => s.trim()).filter(Boolean);
      const txData = {
        id: isEdit ? editTx.id : genId('tx'),
        type: txType,
        amount: amtMinor,
        currency: acc.currency,
        accountId: acc.id,
        toAccountId: txType === 'transfer' ? toAccSelect.value : null,
        categoryId: (txType === 'expense' || txType === 'income') ? selectedCatId : null,
        date: dateInput.value || todayStr(),
        note: noteInput.value.trim(),
        tags,
        createdAt: isEdit ? editTx.createdAt : now,
        updatedAt: now
      };

      if (isEdit) {
        state.transactions = state.transactions.map((t) => (t.id === editTx.id ? txData : t));
      } else {
        state.transactions.push(txData);
        state.meta.lastAccountId = acc.id;
        if (txType === 'expense' || txType === 'income') {
          state.meta.lastCategoryIdByKind[txType] = selectedCatId;
        }
      }

      saveState();
      closeModal();
      renderCurrentRoute();
      showToast(isEdit ? '已更新交易' : '已記帳');
    });

    if (!isAdjust) updateTypeView();
    openModal(isEdit ? '編輯交易' : '快速記帳', form, () => {
      if (!isAdjust) amountInput.focus();
    });
  }

  /* ========================================================================
     9. 帳戶新增 / 編輯 / 餘額調整彈窗 (F3)
     ======================================================================== */

  function openAccountModal(editAcc = null) {
    const isEdit = Boolean(editAcc);
    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });
    const nameInput = el('input', { type: 'text', id: 'acc-name', required: true, placeholder: '例如：國泰活存、富邦證券', value: isEdit ? editAcc.name : '' });
    const instInput = el('input', { type: 'text', id: 'acc-inst', placeholder: '例如：國泰世華銀行（選填）', value: isEdit ? (editAcc.institution || '') : '' });
    const typeSelect = el('select', { id: 'acc-type' });
    for (const grp of [{ label: '資產', items: ASSET_TYPES }, { label: '負債', items: LIABILITY_TYPES }]) {
      const og = el('optgroup', { label: grp.label });
      for (const t of grp.items) {
        og.appendChild(el('option', { value: t.key, selected: isEdit ? editAcc.type === t.key : t.key === 'checking', text: t.label }));
      }
      typeSelect.appendChild(og);
    }

    const curSelect = el('select', { id: 'acc-currency' },
      el('option', { value: 'TWD', selected: !isEdit || editAcc.currency === 'TWD', text: 'TWD（新台幣）' }),
      el('option', { value: 'USD', selected: isEdit && editAcc.currency === 'USD', text: 'USD（美元）' })
    );

    const openBalLabel = el('label', { for: 'acc-opening' });
    const initOpenVal = isEdit
      ? Math.abs(fromMinorUnit(editAcc.openingBalance, editAcc.currency))
      : 0;
    const openInput = el('input', {
      type: 'number',
      id: 'acc-opening',
      step: 'any',
      value: String(initOpenVal)
    });

    const horizonSelect = el('select', { id: 'acc-horizon' },
      ...Object.entries(HORIZON_MAP).map(([k, lbl]) =>
        el('option', { value: k, selected: isEdit ? editAcc.horizon === k : k === 'short', text: lbl })
      )
    );

    const includeChk = el('input', {
      type: 'checkbox',
      id: 'acc-include',
      checked: !isEdit || editAcc.includeInNetWorth !== false
    });
    const archivedChk = el('input', {
      type: 'checkbox',
      id: 'acc-archived',
      checked: isEdit && Boolean(editAcc.archived)
    });

    function syncLabel() {
      const isLiab = isLiabilityType(typeSelect.value);
      openBalLabel.textContent = isLiab
        ? `期初欠款金額（${curSelect.value}，輸入正數）`
        : `期初餘額（${curSelect.value}）`;
    }
    typeSelect.addEventListener('change', syncLabel);
    curSelect.addEventListener('change', syncLabel);
    syncLabel();

    const form = el('form', { class: 'form-stack' },
      errBox,
      el('div', { class: 'field' }, el('label', { for: 'acc-name', text: '帳戶名稱（必填）' }), nameInput),
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, el('label', { for: 'acc-type', text: '帳戶類型' }), typeSelect),
        el('div', { class: 'field' }, el('label', { for: 'acc-currency', text: '幣別' }), curSelect)
      ),
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, openBalLabel, openInput),
        el('div', { class: 'field' }, el('label', { for: 'acc-horizon', text: '資金期間用途' }), horizonSelect)
      ),
      el('div', { class: 'field' }, el('label', { for: 'acc-inst', text: '金融機構（選填）' }), instInput),
      el('label', { class: 'checkbox-row' }, includeChk, el('span', { text: '計入總淨資產' })),
      isEdit ? el('label', { class: 'checkbox-row' }, archivedChk, el('span', { text: '封存帳戶（隱藏但保留歷史交易）' })) : null,
      el('p', { class: 'form-hint', text: '若為股票／ETF／基金帳戶，期初餘額請填「券商交割現金」；持股價值會由「投資績效」的交易紀錄自動計算，不會重複計入。' }),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', { type: 'submit', class: 'btn btn-primary' }, isEdit ? '儲存變更' : '建立帳戶')
      )
    );

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      errBox.classList.add('hidden');
      const name = nameInput.value.trim();
      if (!name) {
        errBox.textContent = '請輸入帳戶名稱。';
        errBox.classList.remove('hidden');
        return;
      }
      const cur = curSelect.value;
      const openNum = Number(openInput.value || 0);
      if (!Number.isFinite(openNum)) {
        errBox.textContent = '期初餘額格式不正確。';
        errBox.classList.remove('hidden');
        return;
      }
      const isLiab = isLiabilityType(typeSelect.value);
      const signedMinor = isLiab ? -Math.abs(toMinorUnit(openNum, cur)) : toMinorUnit(openNum, cur);

      const accData = {
        id: isEdit ? editAcc.id : genId('acc'),
        name,
        institution: instInput.value.trim(),
        type: typeSelect.value,
        currency: cur,
        openingBalance: signedMinor,
        includeInNetWorth: includeChk.checked,
        horizon: horizonSelect.value,
        archived: isEdit ? archivedChk.checked : false,
        createdAt: isEdit ? editAcc.createdAt : new Date().toISOString()
      };

      if (isEdit) {
        state.accounts = state.accounts.map((a) => (a.id === editAcc.id ? accData : a));
      } else {
        state.accounts.push(accData);
        if (!state.meta.lastAccountId) state.meta.lastAccountId = accData.id;
      }

      saveState();
      closeModal();
      renderCurrentRoute();
      showToast(isEdit ? '已更新帳戶' : '已建立帳戶');
    });

    openModal(isEdit ? '編輯帳戶' : '新增帳戶', form, () => nameInput.focus());
  }

  function openAdjustBalanceModal(acc, currentMinor) {
    const isLiab = isLiabilityType(acc.type);
    const displayCurVal = isLiab ? Math.abs(fromMinorUnit(currentMinor, acc.currency)) : fromMinorUnit(currentMinor, acc.currency);
    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });
    const actualInput = el('input', {
      type: 'number',
      id: 'adj-actual',
      class: 'amount-input',
      step: 'any',
      value: String(displayCurVal)
    });
    const noteInput = el('input', { type: 'text', id: 'adj-note', placeholder: '例如：對帳差異校正（選填）' });

    const form = el('form', { class: 'form-stack' },
      errBox,
      el('p', { class: 'text-sm text-muted', text: `帳戶「${acc.name}」目前帳面${isLiab ? '欠款' : '餘額'}：${formatMoneyMinor(isLiab ? Math.abs(currentMinor) : currentMinor, acc.currency)}` }),
      el('div', { class: 'field' },
        el('label', { for: 'adj-actual', text: isLiab ? `實際欠款金額（${acc.currency}，正數）` : `實際餘額（${acc.currency}）` }),
        actualInput
      ),
      el('div', { class: 'field' }, el('label', { for: 'adj-note', text: '備註（選填）' }), noteInput),
      el('p', { class: 'form-hint', text: '系統會自動建立一筆「餘額調整」紀錄保留軌跡，且不會影響月報收支。' }),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', { type: 'submit', class: 'btn btn-primary' }, '建立調整紀錄')
      )
    );

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const val = Number(actualInput.value);
      if (!Number.isFinite(val)) {
        errBox.textContent = '請輸入有效數值。';
        errBox.classList.remove('hidden');
        return;
      }
      const targetMinor = isLiab ? -Math.abs(toMinorUnit(val, acc.currency)) : toMinorUnit(val, acc.currency);
      const diff = targetMinor - currentMinor;
      if (diff === 0) {
        closeModal();
        showToast('餘額相符，未新增調整紀錄');
        return;
      }
      const now = new Date().toISOString();
      state.transactions.push({
        id: genId('tx'),
        type: 'adjust',
        amount: diff,
        currency: acc.currency,
        accountId: acc.id,
        toAccountId: null,
        categoryId: null,
        date: todayStr(),
        note: noteInput.value.trim() || '餘額調整',
        tags: [],
        createdAt: now,
        updatedAt: now
      });
      saveState();
      closeModal();
      renderCurrentRoute();
      showToast('已完成餘額調整');
    });

    openModal('餘額調整', form, () => actualInput.focus());
  }

  /* ========================================================================
     10. 投資交易與報價更新彈窗 (F5)
     ======================================================================== */

  function openTradeModal(editTrade = null) {
    const isEdit = Boolean(editTrade);
    const accs = state.accounts.filter((a) => !a.archived || (isEdit && a.id === editTrade.accountId));
    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });

    const sideSelect = el('select', { id: 'tr-side' },
      ...Object.entries(TRADE_SIDE_MAP).map(([k, lbl]) =>
        el('option', { value: k, selected: isEdit ? editTrade.side === k : k === 'buy', text: lbl })
      )
    );
    const symbolInput = el('input', { type: 'text', id: 'tr-symbol', required: true, placeholder: '例如：0050、2330、VOO', value: isEdit ? editTrade.symbol : '' });
    const nameInput = el('input', { type: 'text', id: 'tr-name', placeholder: '例如：元大台灣50（選填）', value: isEdit ? (editTrade.name || '') : '' });
    const marketSelect = el('select', { id: 'tr-market' },
      ...Object.entries(MARKET_MAP).map(([k, lbl]) =>
        el('option', { value: k, selected: isEdit ? editTrade.market === k : k === 'TW', text: lbl })
      )
    );
    const curSelect = el('select', { id: 'tr-currency' },
      el('option', { value: 'TWD', selected: !isEdit || editTrade.currency === 'TWD', text: 'TWD' }),
      el('option', { value: 'USD', selected: isEdit && editTrade.currency === 'USD', text: 'USD' })
    );
    const accSelect = el('select', { id: 'tr-account' },
      el('option', { value: '', text: '（未指定帳戶）' }),
      ...accs.map((a) =>
        el('option', { value: a.id, selected: isEdit ? editTrade.accountId === a.id : false, text: `${a.name}（${a.currency}）` })
      )
    );

    const qtyLabel = el('label', { for: 'tr-qty', text: '股數' });
    const qtyField = el('div', { class: 'field' }, qtyLabel, el('input', { type: 'number', id: 'tr-qty', step: 'any', min: '0', value: isEdit ? String(editTrade.quantity) : '' }));
    const priceLabel = el('label', { for: 'tr-price', text: '成交單價' });
    const priceField = el('div', { class: 'field' }, priceLabel, el('input', { type: 'number', id: 'tr-price', step: 'any', min: '0', value: isEdit ? String(editTrade.price) : '' }));
    const qtyInput = qtyField.querySelector('input');
    const priceInput = priceField.querySelector('input');

    const feeInput = el('input', {
      type: 'number', id: 'tr-fee', step: 'any', min: '0',
      value: isEdit ? String(fromMinorUnit(editTrade.fee || 0, editTrade.currency || 'TWD')) : '0'
    });
    const taxInput = el('input', {
      type: 'number', id: 'tr-tax', step: 'any', min: '0',
      value: isEdit ? String(fromMinorUnit(editTrade.tax || 0, editTrade.currency || 'TWD')) : '0'
    });
    const dateInput = el('input', { type: 'date', id: 'tr-date', value: isEdit ? editTrade.date : todayStr() });
    const noteInput = el('input', { type: 'text', id: 'tr-note', placeholder: '選填', value: isEdit ? (editTrade.note || '') : '' });

    function syncSideUI() {
      const side = sideSelect.value;
      if (side === 'buy' || side === 'sell') {
        qtyLabel.textContent = '股數（必填）';
        priceLabel.textContent = `成交單價（${curSelect.value}，必填）`;
        qtyField.classList.remove('hidden');
        priceField.classList.remove('hidden');
      } else if (side === 'cashDividend') {
        priceLabel.textContent = `現金股利總額（${curSelect.value}，必填）`;
        qtyField.classList.add('hidden');
        priceField.classList.remove('hidden');
        if (!qtyInput.value) qtyInput.value = '1';
      } else if (side === 'stockDividend') {
        qtyLabel.textContent = '獲配股數（必填）';
        qtyField.classList.remove('hidden');
        priceField.classList.add('hidden');
      } else if (side === 'split') {
        qtyLabel.textContent = '分割／合併比例（例如 1拆2 填 2）';
        qtyField.classList.remove('hidden');
        priceField.classList.add('hidden');
      }
    }
    sideSelect.addEventListener('change', syncSideUI);
    curSelect.addEventListener('change', syncSideUI);
    syncSideUI();

    const form = el('form', { class: 'form-stack' },
      errBox,
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, el('label', { for: 'tr-side', text: '交易類型' }), sideSelect),
        el('div', { class: 'field' }, el('label', { for: 'tr-date', text: '交易日期' }), dateInput)
      ),
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, el('label', { for: 'tr-symbol', text: '標的代號（必填）' }), symbolInput),
        el('div', { class: 'field' }, el('label', { for: 'tr-name', text: '標的名稱（選填）' }), nameInput)
      ),
      el('div', { class: 'form-row' }, qtyField, priceField),
      el('details', { class: 'advanced-box', open: isEdit },
        el('summary', { text: '市場、幣別、帳戶、手續費與證交稅' }),
        el('div', { class: 'form-stack' },
          el('div', { class: 'form-row' },
            el('div', { class: 'field' }, el('label', { for: 'tr-market', text: '市場' }), marketSelect),
            el('div', { class: 'field' }, el('label', { for: 'tr-currency', text: '幣別' }), curSelect)
          ),
          el('div', { class: 'field' }, el('label', { for: 'tr-account', text: '歸屬券商帳戶' }), accSelect),
          el('div', { class: 'form-row' },
            el('div', { class: 'field' }, el('label', { for: 'tr-fee', text: '手續費' }), feeInput),
            el('div', { class: 'field' }, el('label', { for: 'tr-tax', text: '證交稅／預扣稅' }), taxInput)
          ),
          el('div', { class: 'field' }, el('label', { for: 'tr-note', text: '備註' }), noteInput)
        )
      ),
      el('p', { class: 'form-hint', text: '投資報酬率完全由交易紀錄與收盤價自動計算，不提供手動修改報酬率。' }),
      el('div', { class: 'btn-row', style: { justifyContent: 'space-between' } },
        isEdit
          ? el('button', {
              type: 'button',
              class: 'btn btn-danger',
              onClick: () => {
                showConfirmModal('刪除投資紀錄', '確定要刪除這筆投資紀錄嗎？報酬率與持股成本會即時重算。', '確定刪除', () => {
                  state.trades = state.trades.filter((t) => t.id !== editTrade.id);
                  saveState();
                  renderCurrentRoute();
                  showToast('已刪除投資紀錄');
                });
              }
            }, '刪除')
          : el('span'),
        el('div', { class: 'btn-row' },
          el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
          el('button', { type: 'submit', class: 'btn btn-primary' }, isEdit ? '儲存變更' : '儲存交易')
        )
      )
    );

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      errBox.classList.add('hidden');
      const symbol = symbolInput.value.trim().toUpperCase();
      const side = sideSelect.value;
      const cur = curSelect.value;
      if (!symbol) {
        errBox.textContent = '請輸入標的代號。';
        errBox.classList.remove('hidden');
        return;
      }
      const qty = side === 'cashDividend' ? 1 : Number(qtyInput.value);
      const price = (side === 'stockDividend' || side === 'split') ? 0 : Number(priceInput.value);
      if ((side === 'buy' || side === 'sell' || side === 'stockDividend' || side === 'split') && (!Number.isFinite(qty) || qty <= 0)) {
        errBox.textContent = side === 'split' ? '分割／合併比例須大於 0。' : '股數須大於 0。';
        errBox.classList.remove('hidden');
        return;
      }
      if ((side === 'buy' || side === 'sell' || side === 'cashDividend') && (!Number.isFinite(price) || price <= 0)) {
        errBox.textContent = side === 'cashDividend' ? '現金股利總額須大於 0。' : '成交單價須大於 0。';
        errBox.classList.remove('hidden');
        return;
      }

      const tradeData = {
        id: isEdit ? editTrade.id : genId('tr'),
        accountId: accSelect.value || '',
        symbol,
        name: nameInput.value.trim() || symbol,
        market: marketSelect.value,
        currency: cur,
        side,
        quantity: qty,
        price,
        fee: toMinorUnit(Math.max(0, Number(feeInput.value || 0)), cur),
        tax: toMinorUnit(Math.max(0, Number(taxInput.value || 0)), cur),
        date: dateInput.value || todayStr(),
        note: noteInput.value.trim(),
        createdAt: isEdit ? editTrade.createdAt : new Date().toISOString()
      };

      if (isEdit) {
        state.trades = state.trades.map((t) => (t.id === editTrade.id ? tradeData : t));
      } else {
        state.trades.push(tradeData);
      }

      saveState();
      closeModal();
      renderCurrentRoute();
      showToast(isEdit ? '已更新投資交易' : '已新增投資交易');
    });

    openModal(isEdit ? '編輯投資交易' : '新增投資交易', form, () => symbolInput.focus());
  }

  function openPriceUpdateModal(symbol, defaultName, defaultCurrency, defaultMarket) {
    const existing = state.marketPrices[symbol];
    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });
    const closeInput = el('input', {
      type: 'number', id: 'mp-close', class: 'amount-input', step: 'any', min: '0',
      value: existing ? String(existing.close) : ''
    });
    const dateInput = el('input', {
      type: 'date', id: 'mp-date', value: existing ? existing.priceDate : todayStr()
    });
    const sourceInput = el('input', {
      type: 'text', id: 'mp-source', placeholder: '例如：證交所收盤價、手動查詢',
      value: existing ? (existing.source || '') : '手動輸入'
    });

    const form = el('form', { class: 'form-stack' },
      errBox,
      el('p', { class: 'text-sm text-muted', text: `標的：${symbol} ${defaultName || ''}` }),
      el('div', { class: 'field' }, el('label', { for: 'mp-close', text: `收盤價（${defaultCurrency || 'TWD'}）` }), closeInput),
      el('div', { class: 'field' }, el('label', { for: 'mp-date', text: '資料日期（必填，用於過期檢查）' }), dateInput),
      el('div', { class: 'field' }, el('label', { for: 'mp-source', text: '資料來源說明' }), sourceInput),
      el('p', { class: 'form-hint', text: '本系統無後端自動抓取，請依實際收盤價與資料日期更新；系統超過 1 個交易日會自動標示「價格可能過期」。' }),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', { type: 'submit', class: 'btn btn-primary' }, '更新報價')
      )
    );

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const closeVal = Number(closeInput.value);
      if (!Number.isFinite(closeVal) || closeVal <= 0) {
        errBox.textContent = '請輸入大於 0 的收盤價。';
        errBox.classList.remove('hidden');
        return;
      }
      if (!dateInput.value) {
        errBox.textContent = '請填寫資料日期。';
        errBox.classList.remove('hidden');
        return;
      }
      state.marketPrices[symbol] = {
        symbol,
        name: defaultName || (existing && existing.name) || symbol,
        market: defaultMarket || (existing && existing.market) || 'TW',
        currency: defaultCurrency || (existing && existing.currency) || 'TWD',
        close: closeVal,
        priceDate: dateInput.value,
        source: sourceInput.value.trim() || '手動輸入'
      };
      saveState();
      closeModal();
      renderCurrentRoute();
      showToast(`已更新 ${symbol} 報價`);
    });

    openModal(`更新報價：${symbol}`, form, () => closeInput.focus());
  }

  function openFormulaTraceModal(title, formulaText, detailsRows, cashflows, traceLines, priceNote) {
    const content = el('div', { class: 'stack-md' },
      el('div', { class: 'formula-box', text: formulaText }),
      detailsRows && detailsRows.length > 0
        ? el('div', { class: 'table-wrap' },
            el('table', { class: 'data-table' },
              el('tbody', {}, ...detailsRows.map((r) =>
                el('tr', {}, el('th', { text: r[0] }), el('td', { class: 'num', text: r[1] }))
              ))
            )
          )
        : null,
      priceNote ? el('p', { class: 'text-sm text-muted', text: priceNote }) : null,
      traceLines && traceLines.length > 0
        ? el('div', { class: 'stack-sm' },
            el('strong', { text: '逐筆成本計算軌跡' }),
            el('div', { class: 'formula-box', text: traceLines.join('\n') })
          )
        : null,
      cashflows && cashflows.length > 0
        ? el('div', { class: 'stack-sm' },
            el('strong', { text: 'XIRR 現金流明細' }),
            el('div', { class: 'table-wrap' },
              el('table', { class: 'data-table' },
                el('thead', {}, el('tr', {},
                  el('th', { text: '日期' }),
                  el('th', { text: '說明' }),
                  el('th', { class: 'num', text: '金額' })
                )),
                el('tbody', {}, ...cashflows.map((cf) =>
                  el('tr', {},
                    el('td', { text: cf.date }),
                    el('td', { text: cf.label || '' }),
                    el('td', { class: `num ${cf.amount >= 0 ? 'text-gain' : 'text-loss'}`, text: `${cf.amount >= 0 ? '+' : ''}${formatNumber(cf.amount, 2)}` })
                  )
                ))
              )
            )
          )
        : null,
      el('p', { class: 'disclaimer', text: '所有投資績效皆由交易紀錄與收盤價即時計算，不可手動竄改。' })
    );
    openModal(title, content);
  }

  /* ========================================================================
     11. 各頁面渲染
     ======================================================================== */

  function renderHomePage(main, topActions) {
    clearAndRender(topActions,
      el('button', { type: 'button', class: 'btn btn-sm', onClick: () => { location.hash = '#/allocation'; } }, '檢視配置')
    );

    const today = todayStr();
    const summary = computeFinancialSummary(state, today);
    const curMonth = currentMonthStr();
    const prevMonth = shiftMonth(curMonth, -1);
    const report = computeMonthlyReport(state.transactions, state.categories, state.accounts, state.fxRates, curMonth);
    const prevReport = computeMonthlyReport(state.transactions, state.categories, state.accounts, state.fxRates, prevMonth);

    // 淨值與上月快照比較
    const snapList = Object.values(state.snapshots || {}).sort((a, b) => (a.date < b.date ? -1 : 1));
    const lastMonthEnd = snapList.filter((s) => s.date.slice(0, 7) < curMonth).slice(-1)[0];
    const momDiff = lastMonthEnd ? summary.netWorth - lastMonthEnd.netWorth : null;
    const momPct = lastMonthEnd && Math.abs(lastMonthEnd.netWorth) > 0 ? (momDiff / Math.abs(lastMonthEnd.netWorth)) * 100 : null;

    // 依範圍過濾走勢快照
    const daysMap = { '1M': 30, '6M': 183, '1Y': 365, ALL: 99999 };
    const limitDays = daysMap[ui.trendRange] || 183;
    const filteredSnaps = snapList.filter((s) => daysBetween(s.date, today) <= limitDays);

    // 卡片 1：淨資產與走勢
    const rangeTabs = el('div', { class: 'seg-tabs', role: 'tablist', 'aria-label': '走勢期間' },
      ...['1M', '6M', '1Y', 'ALL'].map((r) =>
        el('button', {
          type: 'button',
          class: `seg-tab${ui.trendRange === r ? ' active' : ''}`,
          onClick: () => {
            ui.trendRange = r;
            renderCurrentRoute();
          }
        }, r === '1M' ? '1個月' : r === '6M' ? '6個月' : r === '1Y' ? '1年' : '全部')
      )
    );

    const typeSubtotals = Object.entries(summary.byType).sort((a, b) => b[1] - a[1]);
    const cardNetWorth = el('section', { class: 'card card-wide' },
      el('div', { class: 'card-header' },
        el('div', { class: 'stack-sm' },
          el('span', { class: 'kpi-label', text: '淨資產（資產總額 − 負債總額）' }),
          el('div', { class: 'kpi-hero', text: formatMoneyMinor(summary.netWorth, 'TWD') }),
          el('div', { class: 'row-gap' },
            momDiff !== null
              ? el('span', {
                  class: `delta-pill ${momDiff > 0 ? 'gain' : momDiff < 0 ? 'loss' : 'neutral'}`,
                  text: `較上月 ${formatMoneyMinor(momDiff, 'TWD', true)}${momPct !== null ? `（${formatSignedPct(momPct)}）` : ''}`
                })
              : el('span', { class: 'badge', text: '尚無上月快照可比較' }),
            el('span', { class: 'text-xs text-subtle', text: `資產 ${formatMoneyMinor(summary.totalAssets, 'TWD')} / 負債 ${formatMoneyMinor(summary.totalLiabilities, 'TWD')}` })
          )
        ),
        rangeTabs
      ),
      renderLineChart(filteredSnaps),
      typeSubtotals.length > 0
        ? el('div', { class: 'subtotal-grid' }, ...typeSubtotals.map(([lbl, val]) =>
            el('div', { class: 'subtotal-item' },
              el('span', { class: 'text-muted', text: lbl }),
              el('strong', { class: 'num', text: formatMoneyMinor(val, 'TWD') })
            )
          ))
        : null
    );

    // 卡片 2：本月收支
    const expDelta = report.expense - prevReport.expense;
    const cardCashflow = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: `本月收支（${curMonth}）` }),
        el('a', { href: '#/transactions', class: 'text-sm' }, '查看明細 →')
      ),
      el('div', { class: 'grid-3' },
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '收入' }),
          el('span', { class: 'kpi-value text-gain', text: formatMoneyMinor(report.income, 'TWD') })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '支出' }),
          el('span', { class: 'kpi-value text-loss', text: formatMoneyMinor(report.expense, 'TWD') })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '結餘' }),
          el('span', {
            class: `kpi-value ${report.balance > 0 ? 'text-gain' : report.balance < 0 ? 'text-loss' : ''}`,
            text: formatMoneyMinor(report.balance, 'TWD', true)
          })
        )
      ),
      el('p', {
        class: 'text-sm text-muted mt-2',
        style: { margin: '0.75rem 0 0' },
        text: prevReport.expense > 0 || report.expense > 0
          ? `本月支出較上月 ${formatMoneyMinor(expDelta, 'TWD', true)}（轉帳與餘額調整不計入收支）`
          : '點擊右下角「＋」即可在 3 秒內記下第一筆收支。'
      })
    );

    // 卡片 3：資產配置環圖
    const donutSegs = Object.entries(summary.byAssetClass)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], idx) => ({ label, value, color: CHART_COLORS[idx % CHART_COLORS.length] }));

    const cardAlloc = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '資產配置比例' }),
        el('a', { href: '#/allocation', class: 'text-sm' }, '目標設定 →')
      ),
      renderDonutChart(donutSegs, '總資產', formatCompactTWD(summary.totalAssets))
    );

    // 卡片 4：提醒與新手引導
    const alerts = [];
    const hasAccounts = state.accounts.length > 0;
    const hasTx = state.transactions.length > 0;
    const targetMap = (state.allocationTargets.byDimension && state.allocationTargets.byDimension[state.allocationTargets.dimension]) || {};
    const targetSum = Object.values(targetMap).reduce((s, v) => s + Number(v || 0), 0);
    const hasTarget = Math.abs(targetSum - 100) < 0.01;

    if ((!hasAccounts || !hasTx) && !state.meta.onboardSkipped) {
      const steps = el('div', { class: 'steps-list' },
        el('div', { class: `step-item${hasAccounts ? ' done' : ''}` },
          el('div', { class: 'step-info' }, el('span', { class: 'step-num', text: hasAccounts ? '✓' : '1' }), el('span', { text: '建立第一個帳戶（銀行／現金／券商）' })),
          el('button', { type: 'button', class: 'btn btn-sm btn-primary', onClick: () => openAccountModal() }, hasAccounts ? '再新增' : '去建立')
        ),
        el('div', { class: `step-item${hasTx ? ' done' : ''}` },
          el('div', { class: 'step-info' }, el('span', { class: 'step-num', text: hasTx ? '✓' : '2' }), el('span', { text: '記下第一筆收入或支出' })),
          el('button', { type: 'button', class: 'btn btn-sm', onClick: () => openQuickTxModal() }, '去記帳')
        ),
        el('div', { class: `step-item${hasTarget ? ' done' : ''}` },
          el('div', { class: 'step-info' }, el('span', { class: 'step-num', text: hasTarget ? '✓' : '3' }), el('span', { text: '設定目標資產配置比例（合計 100%）' })),
          el('a', { href: '#/allocation', class: 'btn btn-sm' }, '去設定')
        )
      );
      alerts.push(steps);
      alerts.push(el('div', { class: 'btn-row mt-1' },
        el('button', {
          type: 'button',
          class: 'btn btn-sm',
          onClick: () => {
            state = createDemoData();
            applyThemeSettings();
            saveState();
            renderCurrentRoute();
            showToast('已載入示範資料，可隨時於設定頁清除');
          }
        }, '載入示範資料體驗'),
        el('button', {
          type: 'button',
          class: 'btn btn-sm btn-ghost',
          onClick: () => {
            state.meta.onboardSkipped = true;
            saveState(true);
            renderCurrentRoute();
          }
        }, '略過引導')
      ));
    } else {
      // 配置偏離提醒（F4）
      const allocCheck = computeAllocation(summary, state.allocationTargets.dimension || 'assetClass', targetMap, state.settings.driftThreshold);
      if (allocCheck.hasValidTarget) {
        const drifted = allocCheck.rows.filter((r) => r.isAlert);
        for (const d of drifted) {
          alerts.push(el('div', { class: 'alert warn' },
            el('div', {},
              el('strong', { text: `配置偏離提醒：${d.label}` }),
              el('div', { class: 'text-sm', text: `實際 ${d.actualPct.toFixed(1)}% vs 目標 ${d.targetPct.toFixed(1)}%（偏離 ${formatSignedPct(d.driftPct, 1)} 個百分點，超過門檻 ±${state.settings.driftThreshold}%）` })
            ),
            el('a', { href: '#/allocation', class: 'btn btn-sm' }, '查看再平衡')
          ));
        }
      }

      // 報價過期提醒（N4）
      const staleHoldings = summary.portfolio.holdings.filter((h) => h.shares > 0 && h.staleInfo.stale);
      for (const h of staleHoldings) {
        alerts.push(el('div', { class: 'alert warn' },
          el('div', {},
            el('strong', { text: `價格可能過期：${h.symbol} ${h.name}` }),
            el('div', { class: 'text-sm', text: `${h.staleInfo.reason}${h.priceDate ? `（上次日期：${h.priceDate}）` : ''}` })
          ),
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            onClick: () => openPriceUpdateModal(h.symbol, h.name, h.currency, h.market)
          }, '更新報價')
        ));
      }

      // 匯率日期提醒
      const hasUSD = summary.byCurrency.USD > 0 || state.accounts.some((a) => a.currency === 'USD' && !a.archived);
      if (hasUSD) {
        const fx = getFxRate('USD', state.fxRates);
        alerts.push(el('div', { class: 'alert info' },
          el('span', { class: 'text-sm', text: `美元換算匯率：1 USD = ${fx.rate} TWD（日期：${fx.rateDate || '未設定'}，${fx.source || '手動'}）` }),
          el('a', { href: '#/settings', class: 'btn btn-sm' }, '更新匯率')
        ));
      }

      if (alerts.length === 0) {
        alerts.push(el('div', { class: 'alert info' },
          el('span', { text: '目前沒有偏離或過期提醒。所有資料僅儲存於本機瀏覽器。' })
        ));
      }
    }

    const cardAlerts = el('section', { class: 'card card-wide' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: ((!hasAccounts || !hasTx) && !state.meta.onboardSkipped) ? '開始使用（3 步驟引導）' : '提醒事項' })
      ),
      el('div', { class: 'alert-list' }, ...alerts)
    );

    // 嚴格遵守 PRD N7：首頁最多 4 張卡片
    clearAndRender(main,
      el('div', { class: 'dashboard-grid' }, cardNetWorth, cardCashflow, cardAlloc, cardAlerts)
    );
  }

  function renderTransactionsPage(main, topActions) {
    clearAndRender(topActions,
      el('button', { type: 'button', class: 'btn btn-sm btn-primary', onClick: () => openQuickTxModal() }, '＋ 新增記帳')
    );

    const monthSwitcher = el('div', { class: 'month-switcher' },
      el('button', { type: 'button', class: 'btn btn-sm', 'aria-label': '上個月', onClick: () => { ui.txMonth = shiftMonth(ui.txMonth, -1); renderCurrentRoute(); } }, '‹'),
      el('span', { class: 'month-label', text: ui.txMonth }),
      el('button', { type: 'button', class: 'btn btn-sm', 'aria-label': '下個月', onClick: () => { ui.txMonth = shiftMonth(ui.txMonth, 1); renderCurrentRoute(); } }, '›')
    );

    const report = computeMonthlyReport(state.transactions, state.categories, state.accounts, state.fxRates, ui.txMonth);
    const prevReport = computeMonthlyReport(state.transactions, state.categories, state.accounts, state.fxRates, shiftMonth(ui.txMonth, -1));

    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c]));
    const accMap = Object.fromEntries(state.accounts.map((a) => [a.id, a]));

    // 月報卡片
    const reportBars = report.expenseRanking.length > 0
      ? el('div', { class: 'stack-sm mt-2' }, ...report.expenseRanking.map((item, idx) =>
          el('div', { class: 'bar-row' },
            el('div', { class: 'bar-label-line' },
              el('span', { text: `${item.icon || ''} ${item.name}` }),
              el('span', { class: 'num', text: `${formatMoneyMinor(item.amount, 'TWD')}（${item.pct.toFixed(1)}%）` })
            ),
            el('div', { class: 'bar-track' },
              el('div', { class: 'bar-fill', style: { width: `${Math.min(100, item.pct)}%`, background: CHART_COLORS[idx % CHART_COLORS.length] } })
            )
          )
        ))
      : el('p', { class: 'text-sm text-muted', text: '本月尚無支出紀錄。' });

    const cardReport = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '月報摘要' }),
        monthSwitcher
      ),
      el('div', { class: 'grid-3' },
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '收入' }),
          el('span', { class: 'kpi-value text-gain', text: formatMoneyMinor(report.income, 'TWD') }),
          el('span', { class: 'text-xs text-subtle', text: `上月 ${formatMoneyMinor(prevReport.income, 'TWD')}` })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '支出' }),
          el('span', { class: 'kpi-value text-loss', text: formatMoneyMinor(report.expense, 'TWD') }),
          el('span', { class: 'text-xs text-subtle', text: `上月 ${formatMoneyMinor(prevReport.expense, 'TWD')}` })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '結餘' }),
          el('span', { class: `kpi-value ${report.balance >= 0 ? 'text-gain' : 'text-loss'}`, text: formatMoneyMinor(report.balance, 'TWD', true) }),
          el('span', { class: 'text-xs text-subtle', text: `上月 ${formatMoneyMinor(prevReport.balance, 'TWD', true)}` })
        )
      ),
      el('h3', { class: 'card-title mt-2', style: { fontSize: '1rem' }, text: '支出分類排行' }),
      reportBars
    );

    // 篩選條件
    const typeFilter = el('select', { 'aria-label': '依類型篩選' },
      el('option', { value: '', selected: ui.txFilterType === '', text: '全部類型' }),
      el('option', { value: 'expense', selected: ui.txFilterType === 'expense', text: '支出' }),
      el('option', { value: 'income', selected: ui.txFilterType === 'income', text: '收入' }),
      el('option', { value: 'transfer', selected: ui.txFilterType === 'transfer', text: '轉帳' }),
      el('option', { value: 'adjust', selected: ui.txFilterType === 'adjust', text: '餘額調整' })
    );
    typeFilter.addEventListener('change', () => { ui.txFilterType = typeFilter.value; renderTxList(); });

    const catFilter = el('select', { 'aria-label': '依類別篩選' },
      el('option', { value: '', selected: ui.txFilterCat === '', text: '全部分類' }),
      ...state.categories.map((c) => el('option', { value: c.id, selected: ui.txFilterCat === c.id, text: `${c.kind === 'income' ? '[收]' : '[支]'} ${c.name}` }))
    );
    catFilter.addEventListener('change', () => { ui.txFilterCat = catFilter.value; renderTxList(); });

    const accFilter = el('select', { 'aria-label': '依帳戶篩選' },
      el('option', { value: '', selected: ui.txFilterAcc === '', text: '全部帳戶' }),
      ...state.accounts.map((a) => el('option', { value: a.id, selected: ui.txFilterAcc === a.id, text: a.name }))
    );
    accFilter.addEventListener('change', () => { ui.txFilterAcc = accFilter.value; renderTxList(); });

    const kwInput = el('input', { type: 'search', placeholder: '搜尋備註、標籤或金額…', value: ui.txFilterKeyword || '' });
    kwInput.addEventListener('input', () => { ui.txFilterKeyword = kwInput.value; renderTxList(); });

    const listHost = el('div', { class: 'list' });

    function renderTxList() {
      const kw = (ui.txFilterKeyword || '').trim().toLowerCase();
      const filtered = state.transactions
        .filter((tx) => tx.date && tx.date.startsWith(ui.txMonth))
        .filter((tx) => !ui.txFilterType || tx.type === ui.txFilterType)
        .filter((tx) => !ui.txFilterCat || tx.categoryId === ui.txFilterCat)
        .filter((tx) => !ui.txFilterAcc || tx.accountId === ui.txFilterAcc || tx.toAccountId === ui.txFilterAcc)
        .filter((tx) => {
          if (!kw) return true;
          const cat = catMap[tx.categoryId];
          const acc = accMap[tx.accountId];
          const hay = [
            tx.note || '',
            (tx.tags || []).join(' '),
            cat ? cat.name : '',
            acc ? acc.name : '',
            String(fromMinorUnit(tx.amount, tx.currency || 'TWD'))
          ].join(' ').toLowerCase();
          return hay.includes(kw);
        })
        .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(b.createdAt).localeCompare(String(a.createdAt))));

      if (filtered.length === 0) {
        clearAndRender(listHost, el('div', { class: 'empty-state' }, el('p', { text: '此月份沒有符合條件的交易紀錄。' })));
        return;
      }

      const nodes = [];
      let lastDate = '';
      for (const tx of filtered) {
        if (tx.date !== lastDate) {
          lastDate = tx.date;
          nodes.push(el('div', { class: 'month-group-header' }, el('span', { text: tx.date })));
        }
        const cat = catMap[tx.categoryId];
        const acc = accMap[tx.accountId];
        const toAcc = tx.toAccountId ? accMap[tx.toAccountId] : null;
        const cur = tx.currency || (acc && acc.currency) || 'TWD';

        let titleText = TX_TYPE_MAP[tx.type] || tx.type;
        if (tx.type === 'expense' || tx.type === 'income') {
          titleText = `${cat ? `${cat.icon || ''} ${cat.name}` : '未分類'}`;
        } else if (tx.type === 'transfer') {
          titleText = `轉帳：${acc ? acc.name : '?'} → ${toAcc ? toAcc.name : '?'}`;
        } else if (tx.type === 'adjust') {
          titleText = `餘額調整：${acc ? acc.name : '?'}`;
        }

        const amountText = tx.type === 'expense'
          ? `-${formatMoneyMinor(tx.amount, cur)}`
          : tx.type === 'income'
            ? `+${formatMoneyMinor(tx.amount, cur)}`
            : tx.type === 'adjust'
              ? formatMoneyMinor(tx.amount, cur, true)
              : formatMoneyMinor(tx.amount, cur);

        const amtClass = tx.type === 'income' ? 'text-gain' : tx.type === 'expense' ? 'text-loss' : '';

        const inner = el('div', { class: 'tx-item-inner' },
          el('div', { class: 'list-row-main' },
            el('div', { class: 'list-row-title' },
              el('span', { text: titleText }),
              tx.type === 'transfer' ? el('span', { class: 'badge', text: '不計收支' }) : null,
              tx.type === 'adjust' ? el('span', { class: 'badge info', text: '調整' }) : null
            ),
            el('div', { class: 'list-row-meta' },
              el('span', { text: acc ? acc.name : '未知帳戶' }),
              tx.note ? el('span', { text: `· ${tx.note}` }) : null,
              ...(tx.tags || []).map((tag) => el('span', { class: 'badge', text: `#${tag}` }))
            )
          ),
          el('div', { class: 'list-row-right' },
            el('span', { class: `list-row-amount ${amtClass}`, text: amountText }),
            el('div', { class: 'btn-row' },
              el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openQuickTxModal(tx) }, '編輯')
            )
          )
        );

        // 支援手機左滑提示編輯/刪除
        let touchStartX = 0;
        inner.addEventListener('touchstart', (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
        inner.addEventListener('touchend', (e) => {
          const dx = e.changedTouches[0].clientX - touchStartX;
          if (dx < -70) openQuickTxModal(tx);
        }, { passive: true });

        nodes.push(el('div', { class: 'tx-item' }, inner));
      }
      clearAndRender(listHost, ...nodes);
    }

    const cardList = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '交易列表' }),
        el('span', { class: 'text-xs text-subtle', text: '手機左滑可編輯' })
      ),
      el('div', { class: 'filter-bar' }, typeFilter, catFilter, accFilter, kwInput),
      listHost
    );

    renderTxList();
    clearAndRender(main, cardReport, cardList);
  }

  function renderAccountsPage(main, topActions) {
    clearAndRender(topActions,
      el('button', { type: 'button', class: 'btn btn-sm btn-primary', onClick: () => openAccountModal() }, '＋ 新增帳戶')
    );

    const summary = computeFinancialSummary(state, todayStr());
    const toggleArchived = el('label', { class: 'checkbox-row text-sm' },
      el('input', {
        type: 'checkbox',
        checked: ui.showArchivedAccounts,
        onChange: (e) => { ui.showArchivedAccounts = e.target.checked; renderCurrentRoute(); }
      }),
      el('span', { text: '顯示已封存帳戶' })
    );

    const topCard = el('section', { class: 'card' },
      el('div', { class: 'grid-3' },
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '總資產（TWD）' }),
          el('span', { class: 'kpi-value', text: formatMoneyMinor(summary.totalAssets, 'TWD') })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '總負債（TWD）' }),
          el('span', { class: 'kpi-value text-loss', text: formatMoneyMinor(summary.totalLiabilities, 'TWD') })
        ),
        el('div', { class: 'stat-box' },
          el('span', { class: 'kpi-label', text: '淨資產（TWD）' }),
          el('span', { class: 'kpi-value', text: formatMoneyMinor(summary.netWorth, 'TWD') })
        )
      ),
      el('div', { class: 'row-between mt-2' },
        el('span', { class: 'text-sm text-muted', text: `共 ${state.accounts.length} 個帳戶` }),
        toggleArchived
      )
    );

    const visibleDetails = summary.accountDetails.filter((d) => ui.showArchivedAccounts || !d.account.archived);
    if (visibleDetails.length === 0) {
      clearAndRender(main, topCard,
        el('section', { class: 'card empty-state' },
          el('p', { text: '尚未建立任何帳戶。您可以新增銀行活存、現金、信用卡、股票與 ETF 等多帳戶整合管理。' }),
          el('button', { type: 'button', class: 'btn btn-primary', onClick: () => openAccountModal() }, '建立第一個帳戶')
        )
      );
      return;
    }

    // 依帳戶類型分組
    const groupNodes = [];
    for (const typeDef of ALL_ACCOUNT_TYPES) {
      const items = visibleDetails.filter((d) => d.account.type === typeDef.key);
      if (items.length === 0) continue;
      const subtotalTWD = items.reduce((s, d) => s + (d.account.includeInNetWorth === false ? 0 : (typeDef.isLiability ? Math.abs(d.combinedTWD) : d.combinedTWD)), 0);

      const rows = items.map((d) => {
        const a = d.account;
        const isLiab = typeDef.isLiability;
        const displayMinor = isLiab ? Math.abs(d.ledgerMinor) : d.ledgerMinor;
        return el('div', { class: 'list-row' },
          el('div', { class: 'list-row-main' },
            el('div', { class: 'list-row-title' },
              el('span', { text: a.name }),
              el('span', { class: 'badge', text: a.currency }),
              el('span', { class: 'badge', text: HORIZON_MAP[a.horizon || 'mid'].slice(0, 2) }),
              a.includeInNetWorth === false ? el('span', { class: 'badge warn', text: '不計淨資產' }) : null,
              a.archived ? el('span', { class: 'badge', text: '已封存' }) : null
            ),
            el('div', { class: 'list-row-meta' },
              a.institution ? el('span', { text: a.institution }) : null,
              d.holdingTWD > 0 ? el('span', { text: `含持股現值 ${formatMoneyMinor(d.holdingTWD, 'TWD')}` }) : null,
              a.currency !== 'TWD' ? el('span', { text: `約合 ${formatMoneyMinor(d.ledgerTWD, 'TWD')}` }) : null
            )
          ),
          el('div', { class: 'list-row-right' },
            el('span', {
              class: `list-row-amount ${isLiab && displayMinor > 0 ? 'text-loss' : ''}`,
              text: `${isLiab && displayMinor > 0 ? '欠 ' : ''}${formatMoneyMinor(displayMinor, a.currency)}`
            }),
            d.holdingTWD > 0
              ? el('span', { class: 'text-xs text-subtle', text: `合計 ${formatMoneyMinor(d.combinedTWD, 'TWD')}` })
              : null,
            el('div', { class: 'btn-row' },
              el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openAdjustBalanceModal(a, d.ledgerMinor) }, '餘額調整'),
              el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openAccountModal(a) }, '編輯')
            )
          )
        );
      });

      groupNodes.push(el('section', { class: 'card group-section' },
        el('div', { class: 'group-header' },
          el('span', { text: `${typeDef.label}（${items.length}）` }),
          el('span', { class: `num ${typeDef.isLiability ? 'text-loss' : ''}`, text: formatMoneyMinor(subtotalTWD, 'TWD') })
        ),
        el('div', { class: 'list' }, ...rows)
      ));
    }

    clearAndRender(main, topCard, ...groupNodes);
  }

  function renderAllocationPage(main, topActions) {
    clearAndRender(topActions);

    const summary = computeFinancialSummary(state, todayStr());
    const dim = ui.allocDim || 'assetClass';
    const targetMap = { ...((state.allocationTargets.byDimension && state.allocationTargets.byDimension[dim]) || {}) };
    const alloc = computeAllocation(summary, dim, targetMap, state.settings.driftThreshold);

    const dimTabs = el('div', { class: 'seg-tabs', role: 'tablist', 'aria-label': '配置維度' },
      ...ALLOC_DIMENSIONS.map((d) =>
        el('button', {
          type: 'button',
          class: `seg-tab${dim === d.key ? ' active' : ''}`,
          onClick: () => {
            ui.allocDim = d.key;
            state.allocationTargets.dimension = d.key;
            saveState(true);
            renderCurrentRoute();
          }
        }, d.label)
      )
    );

    const donutSegs = alloc.rows.map((r, i) => ({ label: r.label, value: r.actual, color: CHART_COLORS[i % CHART_COLORS.length] }));

    const overviewCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '實際配置分布' }),
        dimTabs
      ),
      renderDonutChart(donutSegs, '分析資產', formatCompactTWD(alloc.total))
    );

    // 目標編輯與偏離比較
    const draftTargets = { ...targetMap };
    const presetKeys = dim === 'assetClass'
      ? ['股票與ETF', '現金與存款', '基金', '債券', '儲蓄型保險', '不動產', '其他資產']
      : dim === 'currency'
        ? ['TWD', 'USD']
        : dim === 'market'
          ? ['TW', 'US', 'OTHER']
          : ['short', 'mid', 'long'];

    const allKeys = Array.from(new Set([...presetKeys, ...alloc.rows.map((r) => r.key)]));
    const sumStatus = el('span', { class: 'badge' });
    const errBox = el('div', { class: 'form-error hidden', role: 'alert' });
    const saveBtn = el('button', { type: 'submit', class: 'btn btn-primary' }, '儲存目標配置');

    function updateSumUI() {
      const hasNegative = allKeys.some((k) => Number(draftTargets[k] || 0) < 0);
      const sum = allKeys.reduce((s, k) => s + Number(draftTargets[k] || 0), 0);
      const ok = !hasNegative && Math.abs(sum - 100) < 0.01;
      sumStatus.textContent = hasNegative
        ? '目標比例不可為負數'
        : `目標合計：${sum.toFixed(1)}%${ok ? ' ✓' : '（須等於 100%）'}`;
      sumStatus.className = `badge ${ok ? 'primary' : 'warn'}`;
      saveBtn.disabled = !ok;
      if (ok) errBox.classList.add('hidden');
    }

    const inputRows = allKeys.map((k) => {
      let label = k;
      if (dim === 'market') label = MARKET_MAP[k] || k;
      if (dim === 'horizon') label = HORIZON_MAP[k] || k;
      const inp = el('input', {
        type: 'number',
        step: '0.1',
        min: '0',
        max: '100',
        value: draftTargets[k] !== undefined ? String(draftTargets[k]) : '0',
        'aria-label': `${label}目標比例`
      });
      inp.addEventListener('input', () => {
        draftTargets[k] = Number(inp.value || 0);
        updateSumUI();
      });
      return el('div', { class: 'row-between' },
        el('label', { text: label }),
        el('div', { class: 'row-gap', style: { width: '130px' } }, inp, el('span', { text: '%' }))
      );
    });
    updateSumUI();

    const targetForm = el('form', { class: 'form-stack' },
      errBox,
      ...inputRows,
      el('div', { class: 'row-between mt-1' },
        sumStatus,
        saveBtn
      )
    );
    targetForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const hasNegative = allKeys.some((k) => Number(draftTargets[k] || 0) < 0);
      const sum = allKeys.reduce((s, k) => s + Number(draftTargets[k] || 0), 0);
      if (hasNegative) {
        errBox.textContent = '目標比例不可為負數。';
        errBox.classList.remove('hidden');
        return;
      }
      if (Math.abs(sum - 100) >= 0.01) {
        errBox.textContent = `目標比例合計為 ${sum.toFixed(1)}%，必須等於 100% 才能儲存。`;
        errBox.classList.remove('hidden');
        return;
      }
      const cleaned = {};
      for (const k of allKeys) {
        const v = Number(draftTargets[k] || 0);
        if (v > 0) cleaned[k] = v;
      }
      state.allocationTargets.dimension = dim;
      state.allocationTargets.byDimension[dim] = cleaned;
      saveState();
      renderCurrentRoute();
      showToast('已儲存目標配置比例');
    });

    // 再平衡比較表
    const compCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '實際 vs 目標與再平衡試算' }),
        el('span', { class: 'text-sm text-muted', text: `提醒門檻：±${state.settings.driftThreshold} 個百分點` })
      ),
      alloc.hasValidTarget
        ? el('div', { class: 'table-wrap' },
            el('table', { class: 'data-table' },
              el('thead', {}, el('tr', {},
                el('th', { text: '項目' }),
                el('th', { class: 'num', text: '目前金額' }),
                el('th', { class: 'num', text: '實際%' }),
                el('th', { class: 'num', text: '目標%' }),
                el('th', { class: 'num', text: '偏離(pp)' }),
                el('th', { class: 'num', text: '再平衡試算' })
              )),
              el('tbody', {}, ...alloc.rows.map((r) =>
                el('tr', {},
                  el('td', {}, el('span', { text: r.label }), ' ', r.isAlert ? el('span', { class: 'badge warn', text: '偏離' }) : null),
                  el('td', { class: 'num', text: formatMoneyMinor(r.actual, 'TWD') }),
                  el('td', { class: 'num', text: `${r.actualPct.toFixed(1)}%` }),
                  el('td', { class: 'num', text: `${r.targetPct.toFixed(1)}%` }),
                  el('td', { class: `num ${r.isAlert ? 'text-gain' : ''}`, text: `${r.driftPct >= 0 ? '+' : ''}${r.driftPct.toFixed(1)}` }),
                  el('td', { class: 'num', text: r.rebalanceDiff > 0 ? `需買入 ${formatMoneyMinor(r.rebalanceDiff, 'TWD')}` : r.rebalanceDiff < 0 ? `需賣出 ${formatMoneyMinor(Math.abs(r.rebalanceDiff), 'TWD')}` : '符合目標' })
                )
              ))
            )
          )
        : el('div', { class: 'alert info' }, el('span', { text: '請在下方設定此維度的目標比例（合計須等於 100%），即可計算偏離與再平衡金額。' })),
      el('p', { class: 'disclaimer mt-2', text: '免責聲明：再平衡試算僅依您的目標比例計算金額差異，不推薦任何個股、ETF 或投資標的。' })
    );

    const targetCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: '設定目標配置比例' })),
      targetForm
    );

    clearAndRender(main, overviewCard, compCard, targetCard);
  }

  function renderPortfolioPage(main, topActions) {
    clearAndRender(topActions,
      el('button', { type: 'button', class: 'btn btn-sm btn-primary', onClick: () => openTradeModal() }, '＋ 新增投資交易')
    );

    const portfolio = calculatePortfolio(state.trades, state.marketPrices, state.fxRates, todayStr());
    const ps = portfolio.summary;
    const fxUSD = getFxRate('USD', state.fxRates);

    const openTotalTrace = (metric) => {
      const formulaMap = {
        mv: '總市值(TWD) = Σ (持股數 × 收盤價 × 匯率)',
        unreal: '未實現損益 = Σ (目前市值 − 平均成本基礎)',
        real: '已實現損益 = Σ (賣出淨入帳 − 賣出時平均成本)',
        div: '累計股利 = Σ (現金股利總額 − 匯費 − 稅金)',
        ret: '總報酬率 = (未實現損益 + 已實現損益 + 累計股利) ÷ 累計投入本金 × 100%',
        xirr: 'XIRR：求解 r 使 Σ Cᵢ / (1 + r)^((dᵢ - d₀) / 365) = 0（牛頓法 + 二分法）'
      };
      openFormulaTraceModal(
        '投組績效計算明細',
        formulaMap[metric] || formulaMap.ret,
        [
          ['投組總市值（TWD）', formatMoneyMinor(ps.totalMarketValueTWD, 'TWD')],
          ['持有成本基礎（TWD）', formatMoneyMinor(ps.totalCostBasisTWD, 'TWD')],
          ['累計投入本金（TWD）', formatMoneyMinor(ps.totalInvestedTWD, 'TWD')],
          ['未實現損益（TWD）', formatMoneyMinor(ps.totalUnrealizedTWD, 'TWD', true)],
          ['已實現損益（TWD）', formatMoneyMinor(ps.totalRealizedTWD, 'TWD', true)],
          ['累計股利（TWD）', formatMoneyMinor(ps.totalDividendTWD, 'TWD', true)],
          ['總報酬率', formatSignedPct(ps.totalReturnPct)],
          ['年化 XIRR', ps.xirrPct !== null ? formatSignedPct(ps.xirrPct) : '條件不足']
        ],
        ps.cashflowsTWD,
        [],
        `外幣換算基準：1 USD = ${fxUSD.rate} TWD（${fxUSD.rateDate || '未設定日期'}）`
      );
    };

    const summaryCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '投資組合績效總覽（點擊數字看公式）' }),
        el('span', { class: 'badge', text: '平均成本法 · 不可手改' })
      ),
      el('div', { class: 'grid-4' },
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('mv') },
          el('span', { class: 'kpi-label', text: '持股總市值' }),
          el('span', { class: 'kpi-value', text: formatMoneyMinor(ps.totalMarketValueTWD, 'TWD') })
        ),
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('unreal') },
          el('span', { class: 'kpi-label', text: '未實現損益' }),
          el('span', { class: `kpi-value ${ps.totalUnrealizedTWD > 0 ? 'text-gain' : ps.totalUnrealizedTWD < 0 ? 'text-loss' : ''}`, text: formatMoneyMinor(ps.totalUnrealizedTWD, 'TWD', true) })
        ),
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('real') },
          el('span', { class: 'kpi-label', text: '已實現損益' }),
          el('span', { class: `kpi-value ${ps.totalRealizedTWD > 0 ? 'text-gain' : ps.totalRealizedTWD < 0 ? 'text-loss' : ''}`, text: formatMoneyMinor(ps.totalRealizedTWD, 'TWD', true) })
        ),
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('div') },
          el('span', { class: 'kpi-label', text: '累計股利' }),
          el('span', { class: 'kpi-value text-gain', text: formatMoneyMinor(ps.totalDividendTWD, 'TWD', true) })
        )
      ),
      el('div', { class: 'grid-2 mt-2' },
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('ret') },
          el('span', { class: 'kpi-label', text: '總報酬率（含股利與已實現）' }),
          el('span', { class: `kpi-value ${ps.totalReturnPct > 0 ? 'text-gain' : ps.totalReturnPct < 0 ? 'text-loss' : ''}`, text: formatSignedPct(ps.totalReturnPct) })
        ),
        el('button', { type: 'button', class: 'stat-box clickable', onClick: () => openTotalTrace('xirr') },
          el('span', { class: 'kpi-label', text: '年化報酬率（XIRR）' }),
          el('span', { class: `kpi-value ${ps.xirrPct !== null ? (ps.xirrPct > 0 ? 'text-gain' : ps.xirrPct < 0 ? 'text-loss' : '') : ''}`, text: ps.xirrPct !== null ? formatSignedPct(ps.xirrPct) : '—' })
        )
      ),
      ...ps.warnings.map((w) => el('div', { class: 'alert warn mt-2' }, el('span', { text: w })))
    );

    const openHoldingTrace = (h) => {
      openFormulaTraceModal(
        `${h.symbol} ${h.name} — 績效公式與計算軌跡`,
        `未實現損益 = (收盤價 ${h.hasPrice ? h.closePrice : '未設定'} − 平均成本 ${h.avgCost.toFixed(4)}) × 持股 ${formatQty(h.shares)}\n總報酬率 = (未實現 + 已實現 + 股利) ÷ 累計買進投入\nXIRR：Σ Cᵢ / (1 + r)^((dᵢ - d₀) / 365) = 0`,
        [
          ['持股數量', formatQty(h.shares)],
          ['平均成本', `${h.currency} ${formatNumber(h.avgCost, 4)}`],
          ['剩餘成本基礎', formatMoneyMajor(h.costBasis, h.currency)],
          ['最新收盤價', h.hasPrice ? `${h.currency} ${h.closePrice}` : '尚未設定'],
          ['資料日期', h.priceDate || '—'],
          ['市值', h.hasPrice ? formatMoneyMajor(h.marketValue, h.currency) : '—'],
          ['未實現損益', h.hasPrice ? formatMoneyMajor(h.unrealizedPnl, h.currency, true) : '—'],
          ['已實現損益', formatMoneyMajor(h.realizedPnl, h.currency, true)],
          ['現金股利', formatMoneyMajor(h.dividendIncome, h.currency, true)],
          ['總報酬率', formatSignedPct(h.totalReturnPct)],
          ['XIRR 年化報酬率', h.xirrPct !== null ? formatSignedPct(h.xirrPct) : '期間不足或單邊現金流']
        ],
        h.cashflows,
        h.traceLines,
        `報價來源：${h.priceSource}（資料日期：${h.priceDate || '未設定'}）`
      );
    };

    const holdingsCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '持股明細與報價日期' })
      ),
      portfolio.holdings.length === 0
        ? el('div', { class: 'empty-state' },
            el('p', { text: '尚未有投資交易紀錄。點擊「＋ 新增投資交易」即可輸入買進、賣出、現金股利、股票股利或分割。' }),
            el('button', { type: 'button', class: 'btn btn-primary', onClick: () => openTradeModal() }, '新增第一筆投資交易')
          )
        : el('div', { class: 'table-wrap' },
            el('table', { class: 'data-table' },
              el('thead', {}, el('tr', {},
                el('th', { text: '標的' }),
                el('th', { class: 'num', text: '股數' }),
                el('th', { class: 'num', text: '均價' }),
                el('th', { class: 'num', text: '收盤價／日期' }),
                el('th', { class: 'num', text: '市值' }),
                el('th', { class: 'num', text: '未實現損益' }),
                el('th', { class: 'num', text: '總報酬率' }),
                el('th', { class: 'num', text: 'XIRR' }),
                el('th', { text: '操作' })
              )),
              el('tbody', {}, ...portfolio.holdings.map((h) =>
                el('tr', {},
                  el('td', {},
                    el('strong', { text: h.symbol }),
                    el('div', { class: 'text-xs text-subtle', text: h.name })
                  ),
                  el('td', { class: 'num', text: formatQty(h.shares) }),
                  el('td', { class: 'num', text: h.shares > 0 ? formatNumber(h.avgCost, h.currency === 'USD' ? 2 : 2) : '—' }),
                  el('td', { class: 'num' },
                    el('div', { text: h.hasPrice ? `${h.currency === 'USD' ? 'US$' : ''}${h.closePrice}` : '未設定' }),
                    el('div', { class: 'text-xs text-subtle', text: h.priceDate ? `資料日期 ${h.priceDate}` : '' }),
                    h.staleInfo.stale ? el('span', { class: 'badge warn', text: '價格可能過期' }) : null
                  ),
                  el('td', { class: 'num' },
                    el('button', { type: 'button', class: 'link-btn', onClick: () => openHoldingTrace(h) }, h.hasPrice && h.shares > 0 ? formatMoneyMajor(h.marketValue, h.currency) : '—')
                  ),
                  el('td', { class: `num ${h.unrealizedPnl > 0 ? 'text-gain' : h.unrealizedPnl < 0 ? 'text-loss' : ''}` },
                    el('button', { type: 'button', class: 'link-btn', onClick: () => openHoldingTrace(h) }, h.hasPrice && h.shares > 0 ? formatMoneyMajor(h.unrealizedPnl, h.currency, true) : '—')
                  ),
                  el('td', { class: `num ${h.totalReturnPct > 0 ? 'text-gain' : h.totalReturnPct < 0 ? 'text-loss' : ''}` },
                    el('button', { type: 'button', class: 'link-btn', onClick: () => openHoldingTrace(h) }, formatSignedPct(h.totalReturnPct))
                  ),
                  el('td', { class: `num ${h.xirrPct !== null ? (h.xirrPct > 0 ? 'text-gain' : h.xirrPct < 0 ? 'text-loss' : '') : ''}` },
                    el('button', { type: 'button', class: 'link-btn', onClick: () => openHoldingTrace(h) }, h.xirrPct !== null ? formatSignedPct(h.xirrPct) : '—')
                  ),
                  el('td', {},
                    el('button', { type: 'button', class: 'btn btn-sm', onClick: () => openPriceUpdateModal(h.symbol, h.name, h.currency, h.market) }, '更新價')
                  )
                )
              ))
            )
          )
    );

    const sortedTrades = [...state.trades].sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(b.createdAt).localeCompare(String(a.createdAt))));
    const tradesCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: `交易紀錄（${sortedTrades.length}）` })),
      sortedTrades.length === 0
        ? el('p', { class: 'text-sm text-muted', text: '尚無投資交易紀錄。' })
        : el('div', { class: 'list' }, ...sortedTrades.map((tr) =>
            el('div', { class: 'list-row' },
              el('div', { class: 'list-row-main' },
                el('div', { class: 'list-row-title' },
                  el('span', { class: 'badge primary', text: TRADE_SIDE_MAP[tr.side] || tr.side }),
                  el('strong', { text: `${tr.symbol} ${tr.name || ''}` })
                ),
                el('div', { class: 'list-row-meta' },
                  el('span', { text: tr.date }),
                  tr.side === 'buy' || tr.side === 'sell'
                    ? el('span', { text: `${formatQty(tr.quantity)} 股 @ ${tr.price}` })
                    : tr.side === 'cashDividend'
                      ? el('span', { text: `總額 ${tr.price}` })
                      : tr.side === 'stockDividend'
                        ? el('span', { text: `配股 +${formatQty(tr.quantity)} 股` })
                        : el('span', { text: `比例 ×${tr.quantity}` }),
                  (tr.fee || tr.tax) ? el('span', { text: `費/稅 ${formatMoneyMinor((tr.fee || 0) + (tr.tax || 0), tr.currency || 'TWD')}` }) : null
                )
              ),
              el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openTradeModal(tr) }, '編輯')
            )
          ))
    );

    clearAndRender(main, summaryCard, holdingsCard, tradesCard);
  }

  function renderSettingsPage(main, topActions) {
    clearAndRender(topActions);

    // 1. 顯示偏好
    const themeSelect = el('select', { id: 'set-theme' },
      el('option', { value: 'system', selected: state.settings.theme === 'system', text: '跟隨系統' }),
      el('option', { value: 'light', selected: state.settings.theme === 'light', text: '淺色主題' }),
      el('option', { value: 'dark', selected: state.settings.theme === 'dark', text: '深色主題' })
    );
    themeSelect.addEventListener('change', () => {
      state.settings.theme = themeSelect.value;
      applyThemeSettings();
      saveState(true);
      showToast('已更新主題設定');
    });

    const colorSelect = el('select', { id: 'set-color' },
      el('option', { value: 'tw', selected: state.settings.colorScheme === 'tw', text: '台股習慣（紅漲綠跌）' }),
      el('option', { value: 'intl', selected: state.settings.colorScheme === 'intl', text: '國際習慣（綠漲紅跌）' })
    );
    colorSelect.addEventListener('change', () => {
      state.settings.colorScheme = colorSelect.value;
      applyThemeSettings();
      saveState(true);
      renderCurrentRoute();
      showToast('已更新漲跌配色');
    });

    const driftInput = el('input', { type: 'number', id: 'set-drift', min: '0.5', max: '50', step: '0.5', value: String(state.settings.driftThreshold || 5) });
    driftInput.addEventListener('change', () => {
      const val = Math.max(0.5, Math.min(50, Number(driftInput.value || 5)));
      state.settings.driftThreshold = val;
      saveState(true);
      showToast('已更新偏離提醒門檻');
    });

    const prefCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: '顯示與提醒設定' })),
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, el('label', { for: 'set-theme', text: '外觀主題' }), themeSelect),
        el('div', { class: 'field' }, el('label', { for: 'set-color', text: '漲跌配色' }), colorSelect)
      ),
      el('div', { class: 'field mt-2', style: { maxWidth: '280px' } },
        el('label', { for: 'set-drift', text: '資產配置偏離提醒門檻（百分點）' }),
        driftInput
      )
    );

    // 2. 匯率設定
    const fx = getFxRate('USD', state.fxRates);
    const fxRateInp = el('input', { type: 'number', id: 'fx-usd', step: '0.01', min: '0.01', value: String(fx.rate) });
    const fxDateInp = el('input', { type: 'date', id: 'fx-date', value: fx.rateDate || todayStr() });
    const fxForm = el('form', { class: 'form-stack' },
      el('div', { class: 'form-row' },
        el('div', { class: 'field' }, el('label', { for: 'fx-usd', text: '1 USD 兌換 TWD 匯率' }), fxRateInp),
        el('div', { class: 'field' }, el('label', { for: 'fx-date', text: '匯率資料日期' }), fxDateInp)
      ),
      el('div', { class: 'btn-row' }, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, '儲存匯率'))
    );
    fxForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const rate = Number(fxRateInp.value);
      if (!Number.isFinite(rate) || rate <= 0) {
        showToast('請輸入大於 0 的匯率');
        return;
      }
      state.fxRates.USD_TWD = {
        rate,
        rateDate: fxDateInp.value || todayStr(),
        source: '使用者手動設定'
      };
      saveState();
      showToast('已更新美元匯率');
    });

    const fxCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: '外幣匯率設定' })),
      fxForm
    );

    // 3. 收支分類管理
    const usedCatIds = new Set(state.transactions.map((t) => t.categoryId).filter(Boolean));
    const catList = el('div', { class: 'stack-md' });
    for (const kind of ['expense', 'income']) {
      const items = state.categories.filter((c) => c.kind === kind).sort((a, b) => (a.order || 0) - (b.order || 0));
      const rows = items.map((c, idx) => {
        const isUsed = usedCatIds.has(c.id);
        return el('div', { class: 'list-row' },
          el('div', { class: 'list-row-main' },
            el('div', { class: 'list-row-title' },
              el('span', { text: `${c.icon || ''} ${c.name}` }),
              c.archived ? el('span', { class: 'badge', text: '已封存' }) : null,
              isUsed ? el('span', { class: 'badge info', text: '已使用' }) : null
            )
          ),
          el('div', { class: 'btn-row' },
            el('button', {
              type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': '上移',
              disabled: idx === 0,
              onClick: () => { swapCatOrder(items[idx - 1], c); }
            }, '↑'),
            el('button', {
              type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': '下移',
              disabled: idx === items.length - 1,
              onClick: () => { swapCatOrder(c, items[idx + 1]); }
            }, '↓'),
            el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openCategoryModal(c) }, '改名'),
            el('button', {
              type: 'button', class: 'btn btn-sm btn-ghost',
              onClick: () => {
                c.archived = !c.archived;
                saveState(true);
                renderCurrentRoute();
              }
            }, c.archived ? '啟用' : '封存'),
            !isUsed
              ? el('button', {
                  type: 'button', class: 'btn btn-sm btn-ghost text-loss',
                  onClick: () => {
                    state.categories = state.categories.filter((x) => x.id !== c.id);
                    saveState(true);
                    renderCurrentRoute();
                    showToast('已刪除未使用的分類');
                  }
                }, '刪除')
              : null
          )
        );
      });
      catList.appendChild(el('div', { class: 'stack-sm' },
        el('div', { class: 'row-between' },
          el('strong', { text: kind === 'expense' ? '支出分類' : '收入分類' }),
          el('button', { type: 'button', class: 'btn btn-sm', onClick: () => openCategoryModal(null, kind) }, '＋ 新增分類')
        ),
        el('div', { class: 'list' }, ...rows)
      ));
    }

    const catCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '收支分類管理' }),
        el('span', { class: 'text-xs text-subtle', text: '已使用過的分類僅能封存，不可刪除' })
      ),
      catList
    );

    const memberList = el('div', { class: 'list' },
      ...(activeWorkspace.memberEmails || []).map((email) =>
        el('div', { class: 'list-row' },
          el('span', { class: 'list-row-title', text: email }),
          isWorkspaceOwner() && email !== normalizeEmail(currentUser.email)
            ? el('button', {
                type: 'button',
                class: 'btn btn-sm btn-ghost text-loss',
                onClick: async () => {
                  try {
                    await updateWorkspaceMembers(activeWorkspace.memberEmails.filter((member) => member !== email));
                    showToast('已移除工作區成員；其後續雲端存取將被拒絕。');
                  } catch (error) {
                    console.error('移除工作區成員失敗。', error);
                    showToast(`移除成員失敗（${error.code || 'unknown'}）。`);
                  }
                }
              }, '移除')
            : null
        )
      )
    );
    const memberForm = el('form', { class: 'form-row' });
    const memberEmailInput = el('input', {
      type: 'email',
      required: true,
      placeholder: 'member@example.com',
      'aria-label': '要加入的 Google 帳號 email'
    });
    const addMemberButton = el('button', {
      type: 'submit',
      class: 'btn btn-sm btn-primary'
    }, '加入成員');
    memberForm.append(
      el('div', { class: 'field', style: { flex: '1 1 260px' } },
        el('label', { text: 'Google 帳號 email' }),
        memberEmailInput
      ),
      addMemberButton
    );
    memberForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = normalizeEmail(memberEmailInput.value);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showToast('請輸入有效的 email。');
        return;
      }
      if ((activeWorkspace.memberEmails || []).includes(email)) {
        showToast('此 email 已在工作區成員名單中。');
        return;
      }
      if ((activeWorkspace.memberEmails || []).length >= 100) {
        showToast('工作區成員數已達上限（100 人）。');
        return;
      }
      addMemberButton.disabled = true;
      try {
        await updateWorkspaceMembers([...activeWorkspace.memberEmails, email]);
        showToast('已加入成員。該使用者以已驗證的 Google 帳號登入後即可存取。');
      } catch (error) {
        console.error('加入工作區成員失敗。', error);
        showToast(`加入成員失敗（${error.code || 'unknown'}）。`);
      } finally {
        addMemberButton.disabled = false;
      }
    });
    const membersCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' },
        el('h2', { class: 'card-title', text: '工作區成員' }),
        el('span', { class: 'text-xs text-subtle', text: '只有擁有者能管理名單' })
      ),
      el('p', { class: 'text-sm text-muted', text: '成員使用已驗證的 Google 帳號 email；所有成員可讀取及編輯本工作區帳本。移除成員會阻止後續雲端存取，但無法收回已下載或匯出的副本。' }),
      memberList,
      isWorkspaceOwner() ? memberForm : null
    );

    // 4. 資料匯出、匯入、清除
    const fileInput = el('input', { type: 'file', accept: '.json,application/json', class: 'hidden', id: 'import-json-input' });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
            showToast('匯入失敗：JSON 檔案格式不符。');
            return;
          }
          const importScope = activeWorkspace
            ? `目前工作區「${activeWorkspace.name}」的共享資料`
            : '目前工作區資料';
          showConfirmModal('匯入備份資料', `匯入將會覆蓋${importScope}，確定繼續嗎？`, '確定覆蓋匯入', () => {
            state = normalizeState(parsed);
            saveState(true);
            applyThemeSettings();
            renderCurrentRoute();
            showToast('已成功還原備份資料');
          }, false);
        } catch {
          showToast('匯入失敗：無法解析 JSON 內容。');
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });

    const dataCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: '資料備份與隱私控制（N6）' })),
      el('div', { class: 'btn-row' },
        el('button', { type: 'button', class: 'btn', onClick: exportJSON }, '匯出 JSON 完整備份'),
        el('button', { type: 'button', class: 'btn', onClick: exportTransactionsCSV }, '匯出交易 CSV'),
        el('button', { type: 'button', class: 'btn', onClick: exportTradesCSV }, '匯出投資 CSV'),
        el('button', { type: 'button', class: 'btn', onClick: () => fileInput.click() }, '匯入 JSON 還原'),
        fileInput
      ),
      el('hr', { class: 'divider mt-2' }),
      el('div', { class: 'btn-row mt-1' },
        el('button', {
          type: 'button',
          class: 'btn btn-sm',
          onClick: () => {
            showConfirmModal('載入示範資料', '這將覆蓋目前工作區的共享資料，所有成員都會看到示範資料，確定要繼續嗎？', '載入示範資料', () => {
              state = createDemoData();
              applyThemeSettings();
              saveState();
              renderCurrentRoute();
              showToast('已載入示範資料');
            }, false);
          }
        }, '載入示範資料'),
        el('button', {
          type: 'button',
          class: 'btn btn-sm btn-danger',
          disabled: !isWorkspaceOwner(),
          onClick: () => {
            showConfirmModal('清除整個工作區資料', '此動作會清除目前工作區的帳戶、分類、交易、投資與設定資料，所有成員都會受影響；不會刪除工作區成員名單或舊資料來源。請先匯出備份。確定繼續嗎？', '清除工作區資料', () => {
              showConfirmModal('再次確認清除', '請再次確認：整個工作區的雲端資料將被清除，且所有成員都會失去該資料。', '立即清除', () => {
                state = createEmptyState();
                applyThemeSettings();
                saveState(true);
                renderCurrentRoute();
                showToast('已要求清除工作區資料；請確認雲端同步狀態。');
              });
            });
          }
        }, isWorkspaceOwner() ? '清除整個工作區資料' : '僅工作區擁有者可清除全部資料')
      )
    );

    const privacyCard = el('section', { class: 'card' },
      el('div', { class: 'card-header' }, el('h2', { class: 'card-title', text: '隱私保護與系統聲明' })),
      el('div', { class: 'stack-sm text-sm text-muted' },
        el('p', { style: { margin: 0 }, text: '• 工作區資料以 Firestore 為正式來源；只有已驗證且列於 memberEmails 的 Google 帳號能存取。Firestore 離線快取可能暫存已下載資料。' }),
        el('p', { style: { margin: 0 }, text: '• 無廣告與無追蹤：本站不含廣告 SDK、導購連結或第三方分析追蹤腳本。' }),
        el('p', { style: { margin: 0 }, text: '• 不碰金流與密碼：本站不提供下單、轉帳、入金，也不會要求您輸入銀行或券商密碼。' }),
        el('p', { style: { margin: 0 }, text: '• 非投資顧問：所有績效僅由您輸入的交易與報價計算，再平衡只提供金額試算，不推薦任何標的。' })
      )
    );

    clearAndRender(main, membersCard, prefCard, fxCard, catCard, dataCard, privacyCard);
  }

  function swapCatOrder(a, b) {
    const tmp = a.order || 0;
    a.order = b.order || 0;
    b.order = tmp;
    if (a.order === b.order) b.order += 1;
    saveState(true);
    renderCurrentRoute();
  }

  function openCategoryModal(editCat = null, presetKind = 'expense') {
    const isEdit = Boolean(editCat);
    const nameInput = el('input', { type: 'text', id: 'cat-name', required: true, placeholder: '例如：寵物、咖啡', value: isEdit ? editCat.name : '' });
    const iconInput = el('input', { type: 'text', id: 'cat-icon', placeholder: '例如：☕（選填）', value: isEdit ? (editCat.icon || '') : '🏷' });
    const form = el('form', { class: 'form-stack' },
      el('div', { class: 'field' }, el('label', { for: 'cat-name', text: '分類名稱' }), nameInput),
      el('div', { class: 'field' }, el('label', { for: 'cat-icon', text: '圖示 Emoji（選填）' }), iconInput),
      el('div', { class: 'btn-row', style: { justifyContent: 'flex-end' } },
        el('button', { type: 'button', class: 'btn', onClick: closeModal }, '取消'),
        el('button', { type: 'submit', class: 'btn btn-primary' }, '儲存')
      )
    );
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = nameInput.value.trim();
      if (!name) return;
      if (isEdit) {
        editCat.name = name;
        editCat.icon = iconInput.value.trim();
      } else {
        const sameKind = state.categories.filter((c) => c.kind === presetKind);
        const maxOrder = sameKind.reduce((m, c) => Math.max(m, c.order || 0), 0);
        state.categories.push({
          id: genId('cat'),
          name,
          kind: presetKind,
          icon: iconInput.value.trim() || '🏷',
          order: maxOrder + 1,
          archived: false
        });
      }
      saveState(true);
      closeModal();
      renderCurrentRoute();
      showToast(isEdit ? '已更新分類' : '已新增分類');
    });
    openModal(isEdit ? '修改分類' : `新增${presetKind === 'income' ? '收入' : '支出'}分類`, form, () => nameInput.focus());
  }

  /* ========================================================================
     12. 匯出功能（防 CSV Formula Injection）
     ======================================================================== */

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvCell(val) {
    let s = String(val === null || val === undefined ? '' : val);
    // 防止試算表公式注入
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  }

  function exportJSON() {
    downloadFile(`wealthnote-backup-${todayStr()}.json`, JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
    showToast('已匯出 JSON 完整備份');
  }

  function exportTransactionsCSV() {
    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
    const accMap = Object.fromEntries(state.accounts.map((a) => [a.id, a.name]));
    const lines = [['日期', '類型', '分類', '帳戶', '轉入帳戶', '幣別', '金額', '備註', '標籤'].map(csvCell).join(',')];
    for (const tx of state.transactions) {
      lines.push([
        tx.date,
        TX_TYPE_MAP[tx.type] || tx.type,
        catMap[tx.categoryId] || '',
        accMap[tx.accountId] || '',
        accMap[tx.toAccountId] || '',
        tx.currency || 'TWD',
        fromMinorUnit(tx.amount, tx.currency || 'TWD'),
        tx.note || '',
        (tx.tags || []).join(';')
      ].map(csvCell).join(','));
    }
    downloadFile(`wealthnote-transactions-${todayStr()}.csv`, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
    showToast('已匯出交易 CSV');
  }

  function exportTradesCSV() {
    const accMap = Object.fromEntries(state.accounts.map((a) => [a.id, a.name]));
    const lines = [['日期', '代號', '名稱', '類型', '市場', '幣別', '股數', '價格/總額', '手續費', '稅金', '帳戶', '備註'].map(csvCell).join(',')];
    for (const tr of state.trades) {
      lines.push([
        tr.date,
        tr.symbol,
        tr.name || '',
        TRADE_SIDE_MAP[tr.side] || tr.side,
        tr.market || '',
        tr.currency || 'TWD',
        tr.quantity,
        tr.price,
        fromMinorUnit(tr.fee || 0, tr.currency || 'TWD'),
        fromMinorUnit(tr.tax || 0, tr.currency || 'TWD'),
        accMap[tr.accountId] || '',
        tr.note || ''
      ].map(csvCell).join(','));
    }
    downloadFile(`wealthnote-trades-${todayStr()}.csv`, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
    showToast('已匯出投資 CSV');
  }

  /* ========================================================================
     13. Hash 路由與初始化
     ======================================================================== */

  const ROUTE_TITLES = {
    '/': '首頁總覽',
    '/transactions': '記帳明細',
    '/accounts': '帳戶資產',
    '/allocation': '資產配置',
    '/portfolio': '投資績效',
    '/settings': '設定與備份'
  };

  function getCurrentRoute() {
    const hash = location.hash.replace(/^#/, '');
    if (!hash || hash === '/') return '/';
    return ROUTE_TITLES[hash] ? hash : '/';
  }

  function updateNavHighlight(route) {
    for (const link of document.querySelectorAll('[data-route]')) {
      const active = link.getAttribute('data-route') === route;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const moreBtn = document.getElementById('more-menu-btn');
    if (moreBtn) {
      moreBtn.classList.toggle('active', route === '/allocation' || route === '/settings');
    }
  }

  function renderCurrentRoute() {
    const route = getCurrentRoute();
    ui.route = route;
    const titleEl = document.getElementById('page-title');
    const main = document.getElementById('main-content');
    const topActions = document.getElementById('topbar-actions');
    if (!main || !titleEl || !topActions) return;

    if (authLoading) {
      titleEl.textContent = '雲端資料載入中';
      clearAndRender(topActions);
      clearAndRender(main, el('div', { class: 'empty-state' }, el('p', { text: '正在載入 Google 帳號可存取的工作區，請稍候。' })));
      return;
    }

    if (!currentUser) {
      titleEl.textContent = '登入後使用';
      clearAndRender(topActions);
      clearAndRender(main, el('section', { class: 'card empty-state' },
        el('h2', { text: '請先使用 Google 帳號登入' }),
        el('p', { text: '帳本資料只存放在 Firestore 工作區；未登入時不會建立或儲存本機帳本資料。' })
      ));
      return;
    }

    if (!currentUser.emailVerified) {
      titleEl.textContent = '需要已驗證 email';
      clearAndRender(topActions);
      clearAndRender(main, el('section', { class: 'card empty-state' },
        el('h2', { text: '此 Google 帳號的 email 尚未驗證' }),
        el('p', { text: '請改用已驗證 email 的 Google 帳號登入，才能查詢或建立工作區。' })
      ));
      return;
    }

    if (!cloudReady) {
      titleEl.textContent = activeWorkspace ? '工作區無法載入' : '選擇財務工作區';
      clearAndRender(topActions);
      const actions = [];
      if (workspaceLoadError) {
        actions.push(el('p', { class: 'text-sm text-muted', text: `載入失敗：${workspaceLoadError.message || 'Firebase 連線錯誤'}` }));
        actions.push(el('button', {
          type: 'button',
          class: 'btn btn-primary',
          onClick: () => activeWorkspace
            ? activateWorkspace(activeWorkspace)
            : activateFirebaseUser(currentUser)
        }, '重試載入'));
      } else if (workspaces.length === 0) {
        actions.push(el('h2', { text: '目前沒有可存取的工作區' }));
        actions.push(el('p', { text: '請建立新工作區，或請擁有者將你的已驗證 Google email 加入成員名單。' }));
      } else {
        actions.push(el('h2', { text: '請從上方選擇工作區' }));
      }
      if (workspaces.length === 0 && !workspaceLoadError) {
        actions.push(el('button', { type: 'button', class: 'btn btn-primary', onClick: openCreateWorkspaceModal }, '建立工作區'));
      }
      clearAndRender(main, el('section', { class: 'card empty-state' }, ...actions));
      return;
    }

    titleEl.textContent = ROUTE_TITLES[route] || '首頁總覽';
    updateNavHighlight(route);

    if (route === '/') renderHomePage(main, topActions);
    else if (route === '/transactions') renderTransactionsPage(main, topActions);
    else if (route === '/accounts') renderAccountsPage(main, topActions);
    else if (route === '/allocation') renderAllocationPage(main, topActions);
    else if (route === '/portfolio') renderPortfolioPage(main, topActions);
    else if (route === '/settings') renderSettingsPage(main, topActions);
  }

  function init() {
    applyThemeSettings();
    updateAuthControls();

    // 每日首次開啟自動寫入一筆淨值快照
    const todayKey = dateKeyCompact(todayStr());
    if (!state.snapshots[todayKey] && (state.accounts.length > 0 || state.trades.length > 0)) {
      recordDailySnapshot(true);
    }

    document.getElementById('fab-add-tx').addEventListener('click', () => openQuickTxModal());
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', closeModal);
    document.getElementById('auth-button').addEventListener('click', handleAuthButton);

    document.getElementById('more-menu-btn').addEventListener('click', () => {
      document.getElementById('more-sheet').classList.remove('hidden');
    });
    document.getElementById('more-close').addEventListener('click', closeMoreSheet);
    document.getElementById('more-backdrop').addEventListener('click', closeMoreSheet);
    for (const a of document.querySelectorAll('[data-more-link]')) {
      a.addEventListener('click', closeMoreSheet);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        closeMoreSheet();
      }
    });

    window.addEventListener('hashchange', () => {
      closeMoreSheet();
      renderCurrentRoute();
    });

    try {
      initializeFirebase();
    } catch (error) {
      console.error('Firebase 初始化失敗。', error);
      updateAuthControls();
      showToast('Firebase 尚未載入；請稍後重新整理，登入後才能使用帳本。');
    }

    renderCurrentRoute();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  // 僅供 Node.js 單元驗算測試使用，不影響瀏覽器運作
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      solveXIRR,
      calculatePortfolio,
      computeAccountLedgerBalances,
      computeFinancialSummary,
      computeMonthlyReport,
      computeAllocation,
      tradingDaysBetween,
      isPriceStale
    };
  }
})();
