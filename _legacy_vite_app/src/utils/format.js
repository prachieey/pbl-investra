/**
 * Robust financial formatters for Indian Rupee currency and percentages.
 * Sanitizes against NaN, undefined, Infinity, and negative zero (-0 / -0.00%).
 */

/**
 * Formats a numeric value into Indian Rupee currency string with proper en-IN grouping (e.g. ₹10,00,000)
 * @param {number|string} value
 * @param {boolean} [showDecimals=false]
 * @returns {string}
 */
export function formatINR(value, showDecimals = false) {
  if (value === undefined || value === null || isNaN(value) || !isFinite(value)) {
    return showDecimals ? '₹0.00' : '₹0';
  }

  let num = Number(value);
  // Sanitize negative zero (-0) or microscopic sub-penny floats
  if (Object.is(num, -0) || Math.abs(num) < 1e-7) {
    num = 0;
  }

  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });

  const formatted = formatter.format(num);
  // Guarantee no negative zero output like "-₹0"
  if (formatted === '-₹0' || formatted === '-₹0.00') {
    return showDecimals ? '₹0.00' : '₹0';
  }

  return formatted;
}

/**
 * Formats a percentage change with explicit +/- sign and two decimal places
 * @param {number|string} value - percentage value (e.g., 2.45 or -1.12)
 * @param {number} [decimals=2]
 * @returns {string}
 */
export function formatPercent(value, decimals = 2) {
  const zeroFallback = `+0.${'0'.repeat(decimals)}%`;
  if (value === undefined || value === null || isNaN(value) || !isFinite(value)) {
    return zeroFallback;
  }

  let num = Number(value);
  // Sanitize negative zero (-0) or sub-precision floats that round to 0
  if (Object.is(num, -0) || Math.abs(num) < 1e-7) {
    num = 0;
  }

  const formatted = num.toFixed(decimals);
  // Prevent "-0.00%"
  if (formatted === '-0' || formatted === `-${(0).toFixed(decimals)}`) {
    return zeroFallback;
  }

  const sign = num > 0 ? '+' : '';
  return `${sign}${formatted}%`;
}

/**
 * Compact representation for large financial numbers in Crores, Lakhs, or Thousands
 * @param {number|string} value
 * @returns {string}
 */
export function compactNumber(value) {
  if (value === undefined || value === null || isNaN(value) || !isFinite(value)) {
    return '₹0';
  }

  let num = Number(value);
  if (Object.is(num, -0) || Math.abs(num) < 1e-7) {
    num = 0;
  }

  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (abs >= 10000000) {
    // 1 Crore = 10,000,000
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    // 1 Lakh = 100,000
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)}k`;
  }

  return `${sign}₹${abs.toFixed(0)}`;
}

/**
 * Formats an ISO date string into human-readable Indian Standard Time (IST)
 * @param {string|null} isoDate
 * @returns {string}
 */
export function formatIST(isoDate) {
  if (!isoDate) return 'Simulated Fallback Date';
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return isoDate;
    return (
      d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }) + ' IST'
    );
  } catch {
    return isoDate;
  }
}

/**
 * Formats audience follower counts cleanly (e.g. 1.25M, 420K)
 * @param {number|string} count
 * @returns {string}
 */
export function formatFollowers(count) {
  if (count === undefined || count === null || isNaN(count)) return '0';
  const num = Number(count);
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(2).replace(/\.00$/, '')}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(0)}K`;
  }
  return String(num);
}

export default {
  formatINR,
  formatPercent,
  compactNumber,
  formatIST,
  formatFollowers,
};

