export function formatUsd(n, opts = {}) {
  if (n == null || Number.isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (opts.compact && abs >= 1000) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n)
  }
  if (abs < 0.01 && abs > 0) {
    return `$${n.toPrecision(3)}`
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: abs < 1 ? 6 : 2 }).format(n)
}

export function formatPct(n) {
  if (n == null || Number.isNaN(n)) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(2)}%`
}

export function formatNum(n, digits = 4) {
  if (n == null || Number.isNaN(n)) return '—'
  if (n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e6) return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n)
  if (abs >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return n.toLocaleString('en-US', { maximumFractionDigits: digits })
}

export function formatCount(n) {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function shortAddr(a) {
  if (!a) return ''
  if (a === 'native') return 'Native'
  if (a.length < 12) return a
  return `${a.slice(0, 4)}…${a.slice(-4)}`
}
