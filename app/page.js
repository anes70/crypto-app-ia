'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import {
  Wallet, Plus, X, Loader2, TrendingUp, TrendingDown, RefreshCw,
  Copy, ExternalLink, Layers, ShieldCheck, Sparkles, ArrowRight, Trash2,
  Sparkle, Target, Shield, ChevronRight, Zap, Info, Bot,
  ArrowDownCircle, ArrowUpCircle, History, PieChart as PieIcon, BarChart3,
  Trophy, ArrowLeftRight, CalendarDays, Twitter, Github, Star, GitFork, MessageSquare, ThumbsUp, ThumbsDown, Users
} from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis } from 'recharts'
import { formatUsd, formatPct, formatNum, formatCount, shortAddr } from '@/lib/utils/format'

const STORAGE_KEY = 'ledgerroom:addresses'
const CB_KEY = 'ledgerroom:costBasis'
const TX_KEY = 'ledgerroom:transactions'
const SNAP_KEY = 'ledgerroom:snapshots'
const DUST_KEY = 'ledgerroom:dustThreshold'
const DUST_OPTIONS = [0.01, 0.05, 0.25, 1, 5, 10]
const AUTO_REFRESH_MS = 60_000

const CHART_COLORS = ['#5b8cff', '#1fe0a6', '#a855f7', '#f59e0b', '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#e879f9', '#22d3ee']

const SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const EVM_REGEX = /^0x[a-fA-F0-9]{40}$/

function detectChain(addr) {
  const a = (addr || '').trim()
  if (EVM_REGEX.test(a)) return 'base'
  if (SOLANA_REGEX.test(a)) return 'solana'
  return null
}

const cbKeyOf = (t) => `${t.chain}:${t.address}`

// ============================================================================
// Wallet Connect
// ============================================================================
function useWalletConnect(onConnect) {
  const [connecting, setConnecting] = useState(null)

  const connectPhantom = useCallback(async () => {
    setConnecting('phantom')
    try {
      const provider = typeof window !== 'undefined' ? window.solana : null
      if (!provider?.isPhantom) { window.open('https://phantom.app/', '_blank'); throw new Error('Phantom non installe') }
      const resp = await provider.connect()
      const pubkey = resp.publicKey?.toString()
      if (pubkey) onConnect('solana', pubkey)
    } catch (e) { console.error('[phantom]', e) }
    finally { setConnecting(null) }
  }, [onConnect])

  const connectMetamask = useCallback(async () => {
    setConnecting('metamask')
    try {
      const provider = typeof window !== 'undefined' ? window.ethereum : null
      if (!provider) { window.open('https://metamask.io/', '_blank'); throw new Error('MetaMask non installe') }
      const accounts = await provider.request({ method: 'eth_requestAccounts' })
      try {
        await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x2105' }] })
      } catch (switchErr) {
        if (switchErr?.code === 4902) {
          try {
            await provider.request({
              method: 'wallet_addEthereumChain',
              params: [{ chainId: '0x2105', chainName: 'Base', rpcUrls: ['https://mainnet.base.org'], nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, blockExplorerUrls: ['https://basescan.org'] }]
            })
          } catch {}
        }
      }
      if (accounts?.[0]) onConnect('base', accounts[0])
    } catch (e) { console.error('[metamask]', e) }
    finally { setConnecting(null) }
  }, [onConnect])

  return { connecting, connectPhantom, connectMetamask }
}

function Header({ onAddAddress, connectedCount, onRefresh, refreshing }) {
  const [open, setOpen] = useState(false)
  const { connecting, connectPhantom, connectMetamask } = useWalletConnect((chain, addr) => { onAddAddress(chain, addr); setOpen(false) })

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07090f]/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b8cff] via-[#a855f7] to-[#1fe0a6]">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-lg font-semibold tracking-tight">Ledger Room</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Web3 Portfolio · AI Advisor</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {connectedCount > 0 && (
            <button onClick={onRefresh} disabled={refreshing} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Sync…' : 'Actualiser'}
            </button>
          )}
          <div className="relative">
            <button onClick={() => setOpen(!open)} className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5b8cff] to-[#a855f7] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#5b8cff]/20 transition hover:shadow-[#5b8cff]/40">
              <Wallet className="h-4 w-4" />
              {connectedCount > 0 ? `${connectedCount} wallet${connectedCount > 1 ? 's' : ''}` : 'Connecter'}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
            {open && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1017] shadow-2xl">
                  <div className="border-b border-white/[0.06] px-4 py-3"><p className="text-xs font-medium text-slate-400">Choisir un portefeuille</p></div>
                  <button onClick={connectPhantom} disabled={connecting === 'phantom'} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.03]">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#ab9ff2] to-[#5b8cff]"><span className="text-lg">👻</span></div>
                    <div className="flex-1"><p className="text-sm font-medium text-slate-100">Phantom</p><p className="text-[11px] text-slate-500">Solana</p></div>
                    {connecting === 'phantom' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                  </button>
                  <button onClick={connectMetamask} disabled={connecting === 'metamask'} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.03]">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#f6851b] to-[#e2761b]"><span className="text-lg">🦊</span></div>
                    <div className="flex-1"><p className="text-sm font-medium text-slate-100">MetaMask</p><p className="text-[11px] text-slate-500">Base · EVM</p></div>
                    {connecting === 'metamask' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                  </button>
                  <div className="border-t border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-[10px] text-slate-500"><ShieldCheck className="mr-1 inline h-3 w-3" /> Lecture seule · aucune signature requise</div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

function AddressInput({ onAdd }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')
  const submit = (e) => {
    e?.preventDefault()
    const chain = detectChain(value)
    if (!chain) { setErr('Adresse invalide. Colle une adresse Solana ou EVM (Base) valide.'); return }
    onAdd(chain, value.trim()); setValue(''); setErr('')
  }
  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input value={value} onChange={(e) => { setValue(e.target.value); setErr('') }} placeholder="Colle une adresse Solana ou Base (0x…)" className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#5b8cff]/50 focus:outline-none focus:ring-2 focus:ring-[#5b8cff]/20" />
        <button type="submit" disabled={!value.trim()} className="flex items-center justify-center gap-2 rounded-xl bg-white/[0.06] px-5 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/[0.1] disabled:opacity-40">
          <Plus className="h-4 w-4" />Ajouter
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-[#ff5c72]">{err}</p>}
    </form>
  )
}

function Landing({ onAdd }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-1.5 text-xs text-slate-400">
        <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-[#1fe0a6] text-[#1fe0a6]" />Onchain data · IA · temps reel
      </div>
      <h2 className="mb-4 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Ton portefeuille crypto,{' '}
        <span className="bg-gradient-to-r from-[#5b8cff] via-[#a855f7] to-[#1fe0a6] bg-clip-text text-transparent">avec un copilote IA.</span>
      </h2>
      <p className="mb-10 max-w-xl text-base text-slate-400">Connecte Phantom ou MetaMask — ou colle une adresse — et obtiens des analyses IA (RENFORCER / VENDRE / CONSERVER) avec cible & stop-loss sur chacun de tes tokens.</p>
      <div className="w-full max-w-xl gradient-border rounded-2xl p-6">
        <p className="mb-4 text-left text-xs uppercase tracking-widest text-slate-500">Consulter une adresse</p>
        <AddressInput onAdd={onAdd} />
        <div className="mt-6 flex flex-wrap gap-4 border-t border-white/[0.05] pt-5 text-left text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-[#1fe0a6]" /> Lecture seule</div>
          <div className="flex items-center gap-1.5"><Bot className="h-3 w-3 text-[#5b8cff]" /> Analyse IA</div>
          <div className="flex items-center gap-1.5"><Layers className="h-3 w-3 text-[#a855f7]" /> Solana + Base</div>
        </div>
      </div>
    </div>
  )
}

function SummaryCards({ tokens, loading, addresses, realizedPnl = 0 }) {
  const totalValue = useMemo(() => tokens.reduce((s, t) => s + (t.valueUsd || 0), 0), [tokens])
  const change24hUsd = useMemo(() => tokens.reduce((s, t) => {
    if (t.valueUsd == null || t.priceChange24h == null) return s
    const prev = t.valueUsd / (1 + t.priceChange24h / 100)
    return s + (t.valueUsd - prev)
  }, 0), [tokens])
  const change24hPct = totalValue > 0 ? (change24hUsd / (totalValue - change24hUsd)) * 100 : 0
  const unrealizedPnl = useMemo(() => tokens.reduce((s, t) => s + (t.pnlUsd || 0), 0), [tokens])
  const totalPnl = unrealizedPnl + realizedPnl
  const pnlActive = tokens.some(t => t.avgBuyPrice != null) || realizedPnl !== 0
  const walletCount = addresses.solana.length + addresses.base.length

  const cards = [
    { label: 'Valeur totale', value: loading ? null : formatUsd(totalValue), sub: `${tokens.length} tokens · ${walletCount} wallet${walletCount > 1 ? 's' : ''}`, accent: 'from-[#5b8cff] to-[#a855f7]' },
    { label: 'Variation 24h', value: loading ? null : formatUsd(change24hUsd), sub: loading ? null : formatPct(change24hPct), subClass: change24hUsd >= 0 ? 'text-gain' : 'text-loss', accent: change24hUsd >= 0 ? 'from-[#1fe0a6] to-[#5b8cff]' : 'from-[#ff5c72] to-[#a855f7]' },
    pnlActive
      ? { label: 'PnL total', value: loading ? null : formatUsd(totalPnl), sub: `Realise ${formatUsd(realizedPnl)} · Latent ${formatUsd(unrealizedPnl)}`, subClass: totalPnl >= 0 ? 'text-gain' : 'text-loss', accent: totalPnl >= 0 ? 'from-[#1fe0a6] to-[#5b8cff]' : 'from-[#ff5c72] to-[#f97316]' }
      : { label: 'Meilleur asset', value: loading || tokens.length === 0 ? null : tokens[0]?.symbol, sub: loading || tokens.length === 0 ? null : formatUsd(tokens[0]?.valueUsd), accent: 'from-[#a855f7] to-[#ec4899]' },
    { label: 'Reseaux', value: loading ? null : `${new Set(tokens.map(t => t.chain)).size}`, sub: [addresses.solana.length > 0 ? 'Solana' : null, addresses.base.length > 0 ? 'Base' : null].filter(Boolean).join(' · ') || '—', accent: 'from-[#1fe0a6] to-[#06b6d4]' }
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c, i) => (
        <div key={i} className="glass relative overflow-hidden rounded-2xl p-5">
          <div className={`absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${c.accent} opacity-[0.12] blur-2xl`} />
          <div className="relative">
            <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">{c.label}</p>
            {c.value === null ? <div className="skeleton mt-2 h-8 w-32" /> : <p className="mono-num mt-2 text-2xl font-semibold text-slate-100">{c.value}</p>}
            {c.sub && (c.value === null ? <div className="skeleton mt-2 h-3 w-20" /> : <p className={`mt-1 text-xs ${c.subClass || 'text-slate-500'}`}>{c.sub}</p>)}
          </div>
        </div>
      ))}
    </div>
  )
}

function AllocationChart({ tokens, loading }) {
  const data = useMemo(() => {
    const withValue = tokens.filter(t => t.valueUsd && t.valueUsd > 0)
    const total = withValue.reduce((s, t) => s + t.valueUsd, 0)
    if (total === 0) return []
    const sorted = [...withValue].sort((a,b) => b.valueUsd - a.valueUsd)
    const top = sorted.slice(0, 8)
    const rest = sorted.slice(8).reduce((s, t) => s + t.valueUsd, 0)
    const items = top.map(t => ({ name: t.symbol, value: t.valueUsd, pct: (t.valueUsd / total) * 100 }))
    if (rest > 0) items.push({ name: 'Autres', value: rest, pct: (rest / total) * 100 })
    return items
  }, [tokens])

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4"><h3 className="font-display text-base font-semibold">Allocation</h3><p className="text-[11px] text-slate-500">Repartition par valeur USD</p></div>
      {loading ? <div className="flex h-64 items-center justify-center"><div className="skeleton h-40 w-40 rounded-full" /></div>
      : data.length === 0 ? <div className="flex h-64 items-center justify-center text-sm text-slate-500">Aucune donnee</div>
      : <>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
                {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#0d1017', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} formatter={(v, n, p) => [`${formatUsd(v)} (${p.payload.pct.toFixed(1)}%)`, p.payload.name]} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 space-y-1.5">
          {data.slice(0, 5).map((d, i) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="text-slate-300">{d.name}</span></div>
              <span className="mono-num text-slate-400">{d.pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </>}
    </div>
  )
}

function ChainBadge({ chain }) {
  const cfg = chain === 'solana'
    ? { label: 'SOL', bg: 'bg-[#9945FF]/15', text: 'text-[#c4a4ff]', border: 'border-[#9945FF]/30' }
    : { label: 'BASE', bg: 'bg-[#0052FF]/15', text: 'text-[#7ba3ff]', border: 'border-[#0052FF]/30' }
  return <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider ${cfg.bg} ${cfg.text} ${cfg.border}`}>{cfg.label}</span>
}

function TokenRow({ token, onSelect, assignments }) {
  const up = (token.priceChange24h ?? 0) >= 0
  const hasPnl = token.pnlUsd != null
  const pnlUp = (token.pnlUsd ?? 0) >= 0
  const catId = assignments?.[cbKeyOf(token)]
  const proto = catId ? computeProtocol(token, catId) : null
  return (
    <tr onClick={() => onSelect(token)} className="group cursor-pointer border-b border-white/[0.04] transition hover:bg-white/[0.03]">
      <td className="py-4 pl-5 pr-3">
        <div className="flex items-center gap-3">
          {token.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={token.logo} alt={token.symbol} className="h-8 w-8 rounded-full ring-1 ring-white/10" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ) : (<div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-[10px] font-semibold text-slate-300">{token.symbol.slice(0, 2)}</div>)}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-100">{token.symbol}</span>
              <ChainBadge chain={token.chain} />
              {proto && !proto.needsAvg && proto.slHit && (
                <span className="inline-flex items-center rounded-md border border-[#ff5c72]/40 bg-[#ff5c72]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#ff5c72]">🛑 SL</span>
              )}
              {proto && !proto.needsAvg && !proto.slHit && proto.inZone && (
                <span className="inline-flex items-center rounded-md border border-[#1fe0a6]/40 bg-[#1fe0a6]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#1fe0a6]">🎯 TP{proto.inZone.n} · {proto.inZone.sell}%</span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">{token.name}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 text-right"><span className="mono-num text-sm text-slate-100">{formatNum(token.quantity)}</span></td>
      <td className="px-3 py-4 text-right"><span className="mono-num text-sm text-slate-100">{formatUsd(token.priceUsd)}</span></td>
      <td className="px-3 py-4 text-right">
        {token.priceChange24h == null ? <span className="text-xs text-slate-600">—</span> :
        <span className={`mono-num inline-flex items-center gap-1 text-sm ${up ? 'text-gain' : 'text-loss'}`}>{up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{formatPct(token.priceChange24h)}</span>}
      </td>
      <td className="px-3 py-4 text-right">
        {hasPnl ? (
          <div className="flex flex-col items-end">
            <span className={`mono-num text-sm ${pnlUp ? 'text-gain' : 'text-loss'}`}>{formatUsd(token.pnlUsd)}</span>
            <span className={`mono-num text-[10px] ${pnlUp ? 'text-gain' : 'text-loss'} opacity-80`}>{formatPct(token.pnlPct)}</span>
          </div>
        ) : <span className="text-[10px] text-slate-600">—</span>}
      </td>
      <td className="py-4 pl-3 pr-5 text-right">
        <div className="flex items-center justify-end gap-2">
          <div>
            <span className="mono-num text-sm font-semibold text-slate-100">{formatUsd(token.valueUsd)}</span>
            {token.liquidityUsd != null && <p className="text-[10px] text-slate-500">Liq. {formatUsd(token.liquidityUsd, { compact: true })}</p>}
          </div>
          <ChevronRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-slate-400" />
        </div>
      </td>
    </tr>
  )
}

function TokenTable({ tokens, loading, onSelect, assignments }) {
  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <h3 className="font-display text-base font-semibold">Positions</h3>
          <p className="text-[11px] text-slate-500">Clique un token pour voir l'analyse IA & saisir un prix d'achat</p>
        </div>
        <span className="text-[11px] text-slate-500">{loading ? '…' : `${tokens.length} tokens`}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-y border-white/[0.05] text-[10px] uppercase tracking-widest text-slate-500">
              <th className="py-2.5 pl-5 pr-3 text-left font-medium">Asset</th>
              <th className="px-3 py-2.5 text-right font-medium">Quantite</th>
              <th className="px-3 py-2.5 text-right font-medium">Prix</th>
              <th className="px-3 py-2.5 text-right font-medium">24h</th>
              <th className="px-3 py-2.5 text-right font-medium">PnL</th>
              <th className="py-2.5 pl-3 pr-5 text-right font-medium">Valeur</th>
            </tr>
          </thead>
          <tbody>
            {loading ? [...Array(4)].map((_, i) => (
              <tr key={i} className="border-b border-white/[0.04]">
                <td className="py-4 pl-5 pr-3"><div className="flex items-center gap-3"><div className="skeleton h-8 w-8 rounded-full" /><div className="space-y-1.5"><div className="skeleton h-3 w-16" /><div className="skeleton h-2 w-24" /></div></div></td>
                <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-16" /></td>
                <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-16" /></td>
                <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-12" /></td>
                <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-16" /></td>
                <td className="py-4 pl-3 pr-5 text-right"><div className="skeleton ml-auto h-3 w-20" /></td>
              </tr>
            )) : tokens.length === 0 ? (
              <tr><td colSpan={6} className="py-16 text-center text-sm text-slate-500">Aucun token detecte.</td></tr>
            ) : tokens.map((t, i) => <TokenRow key={`${t.chain}-${t.address}-${i}`} token={t} onSelect={onSelect} assignments={assignments} />)}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function WalletsPanel({ addresses, onAdd, onRemove }) {
  const all = [...addresses.solana.map(a => ({ chain: 'solana', address: a })), ...addresses.base.map(a => ({ chain: 'base', address: a }))]
  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4"><h3 className="font-display text-base font-semibold">Portefeuilles suivis</h3><p className="text-[11px] text-slate-500">Ajoute autant d'adresses que tu veux (max 5 par chaine)</p></div>
      <div className="mb-4 space-y-2">
        {all.map(({ chain, address }) => (
          <div key={`${chain}-${address}`} className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2.5">
            <ChainBadge chain={chain} />
            <code className="mono-num flex-1 text-xs text-slate-300">{shortAddr(address)}</code>
            <button onClick={() => navigator.clipboard.writeText(address)} className="rounded p-1 text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-300"><Copy className="h-3.5 w-3.5" /></button>
            <a href={chain === 'solana' ? `https://solscan.io/account/${address}` : `https://basescan.org/address/${address}`} target="_blank" rel="noreferrer" className="rounded p-1 text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-300"><ExternalLink className="h-3.5 w-3.5" /></a>
            <button onClick={() => onRemove(chain, address)} className="rounded p-1 text-slate-500 transition hover:bg-[#ff5c72]/10 hover:text-[#ff5c72]"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </div>
      <AddressInput onAdd={onAdd} />
    </div>
  )
}

// ============================================================================
// Transaction history helpers (BUY/SELL persisted in localStorage)
// ============================================================================
function computeTokenStats(transactions, tokenKey) {
  const txs = (transactions[tokenKey] || []).slice().sort((a, b) => a.timestamp - b.timestamp)
  let heldQty = 0
  let heldCost = 0 // total USD spent for currently held units (FIFO-ish via weighted average)
  let realizedPnl = 0
  for (const tx of txs) {
    if (tx.type === 'BUY') {
      heldQty += tx.quantity
      heldCost += tx.quantity * tx.priceUsd
    } else if (tx.type === 'SELL') {
      const avg = heldQty > 0 ? heldCost / heldQty : tx.priceUsd
      const sellQty = Math.min(tx.quantity, heldQty)
      realizedPnl += (tx.priceUsd - avg) * sellQty
      heldQty -= sellQty
      heldCost -= avg * sellQty
      if (heldQty < 0) { heldQty = 0; heldCost = 0 }
    }
  }
  const avgBuyPrice = heldQty > 0 ? heldCost / heldQty : null
  return { avgBuyPrice, realizedPnl, count: txs.length, transactions: txs }
}

// ============================================================================
// 7d Price History mini-chart
// ============================================================================
function PriceHistoryChart({ token }) {
  const [prices, setPrices] = useState(null) // null=loading, []=none, [...]=data
  const [source, setSource] = useState(null)

  useEffect(() => {
    let cancelled = false
    setPrices(null)
    setSource(null)
    ;(async () => {
      try {
        const params = new URLSearchParams({ chain: token.chain, address: token.address })
        const res = await fetch(`/api/token/history?${params}`)
        const data = await res.json()
        if (cancelled) return
        setPrices(data.prices || [])
        setSource(data.source)
      } catch { if (!cancelled) setPrices([]) }
    })()
    return () => { cancelled = true }
  }, [token.chain, token.address])

  const chartData = useMemo(() => {
    if (!prices || prices.length === 0) return []
    // Downsample to ~60 points
    const step = Math.max(1, Math.floor(prices.length / 60))
    return prices.filter((_, i) => i % step === 0 || i === prices.length - 1).map(p => ({ t: p.t, p: p.p }))
  }, [prices])

  const change7d = useMemo(() => {
    if (!prices || prices.length < 2) return null
    const first = prices[0].p, last = prices[prices.length - 1].p
    if (!first) return null
    return ((last - first) / first) * 100
  }, [prices])

  const up = (change7d ?? 0) >= 0
  const stroke = up ? '#1fe0a6' : '#ff5c72'
  const gradId = `hist-${up ? 'up' : 'down'}`

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#5b8cff] to-[#06b6d4]"><BarChart3 className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-sm font-semibold">Prix sur 7 jours</h3>
            <p className="text-[10px] text-slate-500">Source : CoinGecko</p>
          </div>
        </div>
        {change7d != null && (
          <span className={`mono-num text-sm font-semibold ${up ? 'text-gain' : 'text-loss'}`}>{formatPct(change7d)}</span>
        )}
      </div>

      {prices === null ? (
        <div className="skeleton h-32 w-full rounded-lg" />
      ) : chartData.length === 0 ? (
        <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-white/[0.06] text-xs text-slate-500">
          Historique indisponible pour ce token
        </div>
      ) : (
        <div className="h-32">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={stroke} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={stroke} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="t" hide />
              <YAxis domain={['dataMin', 'dataMax']} hide />
              <Tooltip
                contentStyle={{ background: '#0d1017', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }}
                labelFormatter={(t) => new Date(t).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                formatter={(v) => [formatUsd(v), 'Prix']}
              />
              <Area type="monotone" dataKey="p" stroke={stroke} strokeWidth={2} fill={`url(#${gradId})`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Social Panel - Twitter / Reddit / GitHub / Sentiment (via CoinGecko)
// ============================================================================
function SocialStatCard({ icon: Icon, iconClass, title, url, rows, empty }) {
  const hasData = rows.some(r => r.value !== '—')
  const inner = (
    <div className={`h-full rounded-xl border border-white/[0.06] bg-white/[0.015] p-3 transition ${url ? 'hover:border-white/[0.14] hover:bg-white/[0.04]' : ''}`}>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 ${iconClass}`} />
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{title}</p>
        </div>
        {url && <ExternalLink className="h-3 w-3 text-slate-600" />}
      </div>
      {hasData ? (
        <div className="space-y-1">
          {rows.filter(r => r.value !== '—').map((r, i) => (
            <div key={i} className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] text-slate-500">{r.label}</span>
              <span className="mono-num text-xs font-semibold text-slate-100">{r.value}</span>
            </div>
          ))}
        </div>
      ) : url ? (
        <p className="text-[10px] text-slate-400">Profil officiel lié · cliquer pour ouvrir</p>
      ) : (
        <p className="text-[10px] text-slate-600">{empty}</p>
      )}
    </div>
  )
  if (url) return <a href={url} target="_blank" rel="noreferrer" className="block h-full">{inner}</a>
  return inner
}

function SocialPanel({ token }) {
  const [data, setData] = useState(null) // null = loading
  const retryRef = useRef(0)

  const load = useCallback(async () => {
    setData(null)
    try {
      const params = new URLSearchParams({ chain: token.chain, address: token.address })
      const res = await fetch(`/api/token/social?${params}`)
      const j = await res.json()
      setData(j)
    } catch { setData({ found: false }) }
  }, [token.chain, token.address])

  useEffect(() => { retryRef.current = 0; load() }, [load])

  // Reessai automatique en cas de rate-limit CoinGecko (max 3 tentatives, 30s)
  useEffect(() => {
    if (data?.rateLimited && retryRef.current < 3) {
      const t = setTimeout(() => { retryRef.current += 1; load() }, 30_000)
      return () => clearTimeout(t)
    }
  }, [data, load])

  const up = data?.sentimentUp
  const down = data?.sentimentDown

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#ec4899] to-[#a855f7]"><Users className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-sm font-semibold">Pouls communautaire</h3>
            <p className="text-[10px] text-slate-500">Twitter · Reddit · GitHub · Source : CoinGecko</p>
          </div>
        </div>
        {data?.watchlistUsers != null && (
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
            <Star className="mr-1 inline h-2.5 w-2.5 text-[#f59e0b]" />{formatCount(data.watchlistUsers)} watchlists
          </span>
        )}
      </div>

      {data === null ? (
        <div className="space-y-3">
          <div className="skeleton h-8 w-full rounded-lg" />
          <div className="grid grid-cols-3 gap-2">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>
        </div>
      ) : !data.found ? (
        data.rateLimited ? (
          <div className="flex h-24 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#f59e0b]/25 bg-[#f59e0b]/[0.04] px-4 text-center text-xs text-[#f59e0b]">
            <span>Limite de l'API CoinGecko atteinte — nouvel essai automatique dans 30 s.</span>
            <button onClick={load} className="flex items-center gap-1.5 rounded-lg border border-[#f59e0b]/30 px-3 py-1.5 text-[11px] transition hover:bg-[#f59e0b]/10">
              <RefreshCw className="h-3 w-3" />Réessayer
            </button>
          </div>
        ) : (
          <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-white/[0.06] px-4 text-center text-xs text-slate-500">
            Données sociales indisponibles — ce token n'est pas référencé sur CoinGecko.
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* Jauge de sentiment */}
          {up != null && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.01] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 text-[#1fe0a6]"><ThumbsUp className="h-3 w-3" /><span className="mono-num font-semibold">{up.toFixed(0)}%</span> haussier</span>
                <span className="text-slate-500">Sentiment des votants CoinGecko</span>
                <span className="flex items-center gap-1 text-[#ff5c72]">baissier <span className="mono-num font-semibold">{(down ?? 100 - up).toFixed(0)}%</span><ThumbsDown className="h-3 w-3" /></span>
              </div>
              <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.05]">
                <div className="h-full rounded-l-full bg-gradient-to-r from-[#1fe0a6] to-[#1fe0a6]/70" style={{ width: `${up}%` }} />
                <div className="h-full flex-1 rounded-r-full bg-[#ff5c72]/70" />
              </div>
            </div>
          )}

          {/* Cartes reseaux */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <SocialStatCard
              icon={Twitter} iconClass="text-[#5b8cff]" title="Twitter / X" url={data.twitter?.url}
              empty="Aucun compte lié"
              rows={[
                { label: 'Followers', value: data.twitter?.followers != null ? formatCount(data.twitter.followers) : '—' }
              ]}
            />
            <SocialStatCard
              icon={MessageSquare} iconClass="text-[#f97316]" title="Reddit" url={data.reddit?.url}
              empty="Aucun subreddit lié"
              rows={[
                { label: 'Membres', value: data.reddit?.subscribers ? formatCount(data.reddit.subscribers) : '—' },
                { label: 'Actifs 48h', value: data.reddit?.active48h ? formatCount(data.reddit.active48h) : '—' },
                { label: 'Posts 48h', value: data.reddit?.posts48h ? formatNum(data.reddit.posts48h) : '—' }
              ]}
            />
            <SocialStatCard
              icon={Github} iconClass="text-slate-300" title="GitHub" url={data.github?.url}
              empty="Aucun repo lié"
              rows={[
                { label: 'Stars', value: data.github?.stars ? formatCount(data.github.stars) : '—' },
                { label: 'Forks', value: data.github?.forks ? formatCount(data.github.forks) : '—' },
                { label: 'Commits 4 sem.', value: data.github?.commits4w ? formatCount(data.github.commits4w) : '—' }
              ]}
            />
          </div>

          {data.telegram?.users != null && data.telegram.users > 0 && (
            <p className="text-[10px] text-slate-500">Telegram : <span className="mono-num text-slate-300">{formatCount(data.telegram.users)}</span> membres sur le canal officiel</p>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Transaction History Panel (BUY/SELL entries)
// ============================================================================
function TransactionPanel({ token, transactions, onAdd, onRemove }) {
  const key = cbKeyOf(token)
  const stats = useMemo(() => computeTokenStats(transactions, key), [transactions, key])

  const [type, setType] = useState('BUY')
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))

  const usePrice = () => setPrice(token.priceUsd ? String(token.priceUsd.toFixed(6)) : '')

  const submit = (e) => {
    e?.preventDefault()
    const q = parseFloat(qty), p = parseFloat(price)
    if (!(q > 0) || !(p > 0)) return
    const ts = new Date(date + 'T12:00:00').getTime()
    onAdd(key, { id: crypto.randomUUID(), type, quantity: q, priceUsd: p, timestamp: ts })
    setQty(''); setPrice('')
  }

  const realizedUp = stats.realizedPnl >= 0

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#a855f7] to-[#ec4899]"><History className="h-4 w-4 text-white" /></div>
        <div>
          <h3 className="font-display text-sm font-semibold">Historique des transactions</h3>
          <p className="text-[10px] text-slate-500">Achats & ventes · PnL realise auto-calcule</p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={submit} className="space-y-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => setType('BUY')} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${type === 'BUY' ? 'bg-[#1fe0a6]/15 text-[#1fe0a6] ring-1 ring-[#1fe0a6]/40' : 'border border-white/[0.06] text-slate-400 hover:bg-white/[0.03]'}`}>
            <ArrowDownCircle className="h-3.5 w-3.5" />BUY
          </button>
          <button type="button" onClick={() => setType('SELL')} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${type === 'SELL' ? 'bg-[#ff5c72]/15 text-[#ff5c72] ring-1 ring-[#ff5c72]/40' : 'border border-white/[0.06] text-slate-400 hover:bg-white/[0.03]'}`}>
            <ArrowUpCircle className="h-3.5 w-3.5" />SELL
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder={`Qte (${token.symbol})`} inputMode="decimal" className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#5b8cff]/50 focus:outline-none" />
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">$</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Prix" inputMode="decimal" className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] py-2 pl-6 pr-16 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#5b8cff]/50 focus:outline-none" />
            {token.priceUsd != null && (
              <button type="button" onClick={usePrice} className="absolute right-1 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[9px] text-[#5b8cff] transition hover:bg-[#5b8cff]/10">Live</button>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs text-slate-300 focus:border-[#5b8cff]/50 focus:outline-none" />
          <button type="submit" className="rounded-lg bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/[0.1]">Ajouter</button>
        </div>
      </form>

      {/* Stats */}
      {stats.count > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-500">Prix moyen calcule</p>
            <p className="mono-num text-sm text-slate-100">{stats.avgBuyPrice != null ? formatUsd(stats.avgBuyPrice) : '—'}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-500">PnL realise</p>
            <p className={`mono-num text-sm ${realizedUp ? 'text-gain' : 'text-loss'}`}>{formatUsd(stats.realizedPnl)}</p>
          </div>
        </div>
      )}

      {/* List */}
      {stats.transactions.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Journal ({stats.transactions.length})</p>
          <div className="max-h-52 space-y-1 overflow-y-auto">
            {stats.transactions.slice().reverse().map(tx => {
              const isBuy = tx.type === 'BUY'
              return (
                <div key={tx.id} className="flex items-center gap-2 rounded-lg bg-white/[0.02] px-3 py-2 text-xs">
                  <span className={`inline-flex h-6 w-14 items-center justify-center rounded font-semibold ${isBuy ? 'bg-[#1fe0a6]/15 text-[#1fe0a6]' : 'bg-[#ff5c72]/15 text-[#ff5c72]'}`}>{tx.type}</span>
                  <span className="mono-num flex-1 text-slate-200">{formatNum(tx.quantity)} @ {formatUsd(tx.priceUsd)}</span>
                  <span className="text-[10px] text-slate-500">{new Date(tx.timestamp).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })}</span>
                  <button onClick={() => onRemove(key, tx.id)} className="rounded p-1 text-slate-600 transition hover:bg-[#ff5c72]/10 hover:text-[#ff5c72]"><X className="h-3 w-3" /></button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Global Portfolio AI Analysis
// ============================================================================
function GlobalAnalysisModal({ tokens, onClose }) {
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const run = useCallback(async () => {
    setLoading(true); setError(null); setAnalysis(null)
    try {
      const res = await fetch('/api/ai/portfolio', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions: tokens })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur IA')
      setAnalysis(data.analysis)
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }, [tokens])

  useEffect(() => { run() }, [run])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const concColor = analysis?.concentrationRisk === 'elevee' ? 'text-[#ff5c72]' : analysis?.concentrationRisk === 'moyenne' ? 'text-[#f59e0b]' : 'text-[#1fe0a6]'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0d14] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b8cff] via-[#a855f7] to-[#1fe0a6]"><PieIcon className="h-5 w-5 text-white" /></div>
            <div>
              <h2 className="font-display text-lg font-bold">Analyse globale du portefeuille</h2>
              <p className="text-[11px] text-slate-500">Emergent LLM · gpt-4o-mini</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"><X className="h-4 w-4" /></button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6">
          {loading && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />Diagnostic en cours…</div>
              <div className="grid grid-cols-3 gap-3">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>
              <div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" /><div className="skeleton h-4 w-4/6" />
            </div>
          )}

          {error && <div className="rounded-lg border border-[#ff5c72]/30 bg-[#ff5c72]/10 px-4 py-3 text-sm text-[#ff5c72]">{error} <button onClick={run} className="ml-2 underline">Reessayer</button></div>}

          {analysis && (
            <div className="space-y-5">
              {/* Score grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#5b8cff]/10 to-transparent p-4">
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">Sante globale</p>
                  <p className="mono-num mt-1 text-3xl font-bold text-[#5b8cff]">{analysis.overallScore}<span className="text-sm text-slate-500">/100</span></p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#1fe0a6]/10 to-transparent p-4">
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">Diversification</p>
                  <p className="mono-num mt-1 text-3xl font-bold text-[#1fe0a6]">{analysis.diversificationScore}<span className="text-sm text-slate-500">/100</span></p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#ff5c72]/10 to-transparent p-4">
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">Risque</p>
                  <p className="mono-num mt-1 text-3xl font-bold text-[#ff5c72]">{analysis.riskScore}<span className="text-sm text-slate-500">/100</span></p>
                </div>
              </div>

              {/* Concentration badge */}
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs">
                <span className="text-slate-500">Concentration :</span>
                <span className={`font-semibold uppercase tracking-wider ${concColor}`}>{analysis.concentrationRisk}</span>
                {analysis.topAsset && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-500">Top asset :</span>
                    <span className="font-semibold text-slate-200">{analysis.topAsset}</span>
                    {analysis.topAssetPct != null && <span className="mono-num text-slate-400">({analysis.topAssetPct.toFixed(1)}%)</span>}
                  </>
                )}
              </div>

              {/* 3 columns: strengths / risks / recommendations */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-[#1fe0a6]/20 bg-[#1fe0a6]/[0.04] p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#1fe0a6]"><Sparkle className="h-3 w-3" />Points forts</p>
                  <ul className="space-y-2 text-xs text-slate-300">{(analysis.strengths || []).map((s, i) => <li key={i} className="flex gap-2"><span className="text-[#1fe0a6]">•</span>{s}</li>)}</ul>
                </div>
                <div className="rounded-xl border border-[#ff5c72]/20 bg-[#ff5c72]/[0.04] p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#ff5c72]"><Shield className="h-3 w-3" />Risques</p>
                  <ul className="space-y-2 text-xs text-slate-300">{(analysis.risks || []).map((s, i) => <li key={i} className="flex gap-2"><span className="text-[#ff5c72]">•</span>{s}</li>)}</ul>
                </div>
                <div className="rounded-xl border border-[#5b8cff]/20 bg-[#5b8cff]/[0.04] p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#5b8cff]"><Target className="h-3 w-3" />Recommandations</p>
                  <ul className="space-y-2 text-xs text-slate-300">{(analysis.recommendations || []).map((s, i) => <li key={i} className="flex gap-2"><span className="text-[#5b8cff]">•</span>{s}</li>)}</ul>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={run} className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.02] py-2 text-xs text-slate-300 transition hover:bg-white/[0.05]"><RefreshCw className="mr-1.5 inline h-3 w-3" />Regenerer</button>
              </div>

              <p className="rounded-lg bg-white/[0.02] p-2 text-[10px] text-slate-500"><Info className="mr-1 inline h-3 w-3 text-[#5b8cff]" />Contenu educatif uniquement. Ce diagnostic ne constitue pas un conseil financier.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Token Detail Drawer - AI Advice + PnL Input
// ============================================================================
const ACTION_STYLES = {
  RENFORCER:      { bg: 'from-[#1fe0a6]/20 to-[#5b8cff]/20', border: 'border-[#1fe0a6]/40', text: 'text-[#1fe0a6]', icon: '📈', label: 'RENFORCER' },
  CONSERVER:      { bg: 'from-[#5b8cff]/20 to-[#a855f7]/20', border: 'border-[#5b8cff]/40', text: 'text-[#7ba3ff]', icon: '💎', label: 'CONSERVER' },
  VENDRE:         { bg: 'from-[#ff5c72]/20 to-[#f97316]/20', border: 'border-[#ff5c72]/40', text: 'text-[#ff5c72]', icon: '📉', label: 'VENDRE' },
  ATTENDRE:       { bg: 'from-[#f59e0b]/20 to-[#a855f7]/20', border: 'border-[#f59e0b]/40', text: 'text-[#f59e0b]', icon: '⏳', label: 'ATTENDRE' },
  EVITER:         { bg: 'from-[#ff5c72]/25 to-[#0d1017]', border: 'border-[#ff5c72]/50', text: 'text-[#ff5c72]', icon: '⚠️', label: 'EVITER' }
}

function AiAdvicePanel({ token }) {
  const [advice, setAdvice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Reset quand le token change
  useEffect(() => { setAdvice(null); setError(null) }, [token?.chain, token?.address])

  const analyze = useCallback(async () => {
    setLoading(true); setError(null); setAdvice(null)
    try {
      const res = await fetch('/api/ai/advice', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur IA')
      setAdvice(data.advice)
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }, [token])

  const style = advice ? (ACTION_STYLES[advice.action] || ACTION_STYLES.ATTENDRE) : null

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.02] to-transparent p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#5b8cff] to-[#a855f7]"><Bot className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-sm font-semibold">Analyse IA</h3>
            <p className="text-[10px] text-slate-500">Emergent LLM · educatif, pas un conseil financier</p>
          </div>
        </div>
        {!advice && !loading && (
          <button onClick={analyze} className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#5b8cff] to-[#a855f7] px-3 py-1.5 text-xs font-medium text-white shadow-lg shadow-[#5b8cff]/20 transition hover:shadow-[#5b8cff]/40">
            <Sparkle className="h-3 w-3" />Analyser
          </button>
        )}
      </div>

      {loading && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" />Le copilote reflechit…</div>
          <div className="skeleton h-16 w-full rounded-xl" />
          <div className="skeleton h-3 w-full" />
          <div className="skeleton h-3 w-5/6" />
          <div className="skeleton h-3 w-4/6" />
        </div>
      )}

      {error && <div className="rounded-lg border border-[#ff5c72]/30 bg-[#ff5c72]/10 px-3 py-2 text-xs text-[#ff5c72]">{error} <button onClick={analyze} className="ml-2 underline">Reessayer</button></div>}

      {advice && style && (
        <div className="space-y-4">
          <div className={`rounded-xl border ${style.border} bg-gradient-to-r ${style.bg} p-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{style.icon}</span>
                <div>
                  <p className={`font-display text-lg font-bold tracking-wide ${style.text}`}>{style.label}</p>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400">Horizon · {advice.horizon || '—'}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="mono-num text-2xl font-bold text-slate-100">{advice.confidence}<span className="text-sm text-slate-500">/100</span></p>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Confiance</p>
              </div>
            </div>
            {typeof advice.risk === 'number' && (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[10px] text-slate-500"><span>Risque</span><span className="mono-num">{advice.risk}/100</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#1fe0a6] via-[#f59e0b] to-[#ff5c72]" style={{ width: `${advice.risk}%` }} /></div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] p-3">
              <p className="mb-1 flex items-center gap-1 text-[9px] uppercase tracking-widest text-slate-500"><Target className="h-2.5 w-2.5" />Cible</p>
              <p className="mono-num text-sm font-semibold text-slate-100">{advice.priceTarget != null ? formatUsd(advice.priceTarget) : '—'}</p>
            </div>
            <div className="rounded-lg border border-[#1fe0a6]/20 bg-[#1fe0a6]/[0.04] p-3">
              <p className="mb-1 flex items-center gap-1 text-[9px] uppercase tracking-widest text-[#1fe0a6]"><Zap className="h-2.5 w-2.5" />Take Profit</p>
              <p className="mono-num text-sm font-semibold text-[#1fe0a6]">{advice.takeProfit != null ? formatUsd(advice.takeProfit) : '—'}</p>
            </div>
            <div className="rounded-lg border border-[#ff5c72]/20 bg-[#ff5c72]/[0.04] p-3">
              <p className="mb-1 flex items-center gap-1 text-[9px] uppercase tracking-widest text-[#ff5c72]"><Shield className="h-2.5 w-2.5" />Stop Loss</p>
              <p className="mono-num text-sm font-semibold text-[#ff5c72]">{advice.stopLoss != null ? formatUsd(advice.stopLoss) : '—'}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-widest text-slate-500">Raisonnement</p>
            {(advice.reasoning || []).map((r, i) => (
              <div key={i} className="flex items-start gap-2 rounded-lg bg-white/[0.02] px-3 py-2">
                <span className="mt-0.5 text-[10px] font-bold text-[#5b8cff]">{i + 1}</span>
                <p className="text-xs leading-relaxed text-slate-300">{r}</p>
              </div>
            ))}
          </div>

          <button onClick={analyze} className="w-full rounded-lg border border-white/[0.06] bg-white/[0.02] py-2 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200">
            <RefreshCw className="mr-1.5 inline h-3 w-3" />Regenerer l'analyse
          </button>
        </div>
      )}
    </div>
  )
}

function PnlEditor({ token, currentAvg, onSave, onClear }) {
  const [val, setVal] = useState(currentAvg != null ? String(currentAvg) : '')
  useEffect(() => { setVal(currentAvg != null ? String(currentAvg) : '') }, [token?.chain, token?.address, currentAvg])

  const save = () => {
    const n = parseFloat(val)
    if (!Number.isNaN(n) && n > 0) onSave(n)
  }

  const pnlUsd = token?.pnlUsd
  const pnlPct = token?.pnlPct
  const up = (pnlUsd ?? 0) >= 0

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#1fe0a6] to-[#5b8cff]"><TrendingUp className="h-4 w-4 text-white" /></div>
        <div>
          <h3 className="font-display text-sm font-semibold">Prix d'achat moyen</h3>
          <p className="text-[10px] text-slate-500">Saisis ton prix moyen pour tracker le PnL</p>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">$</span>
          <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save() }} placeholder="0.00" inputMode="decimal" className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] py-2.5 pl-7 pr-3 text-sm text-slate-100 focus:border-[#5b8cff]/50 focus:outline-none" />
        </div>
        <button onClick={save} className="rounded-lg bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-slate-100 transition hover:bg-white/[0.1]">Enregistrer</button>
        {currentAvg != null && (
          <button onClick={onClear} className="rounded-lg border border-white/[0.06] px-3 py-2.5 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-[#ff5c72]"><X className="h-3.5 w-3.5" /></button>
        )}
      </div>

      {currentAvg != null && pnlUsd != null && (
        <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-500">Prix moyen</p>
            <p className="mono-num text-sm text-slate-100">{formatUsd(currentAvg)}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-500">PnL absolu</p>
            <p className={`mono-num text-sm ${up ? 'text-gain' : 'text-loss'}`}>{formatUsd(pnlUsd)}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-500">PnL %</p>
            <p className={`mono-num text-sm ${up ? 'text-gain' : 'text-loss'}`}>{formatPct(pnlPct)}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function TokenDrawer({ token, onClose, costBasis, onSetCost, onClearCost, transactions, onAddTx, onRemoveTx, tpslAssignments, onAssignTpsl }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!token) return null
  const currentAvg = costBasis[cbKeyOf(token)] ?? null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-white/[0.08] bg-[#0a0d14] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.06] bg-[#0a0d14]/90 px-5 py-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            {token.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={token.logo} alt={token.symbol} className="h-10 w-10 rounded-full ring-1 ring-white/10" onError={(e) => { e.currentTarget.style.display = 'none' }} />
            ) : (<div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-xs font-semibold text-slate-300">{token.symbol.slice(0, 3)}</div>)}
            <div>
              <div className="flex items-center gap-2"><h2 className="font-display text-lg font-bold">{token.symbol}</h2><ChainBadge chain={token.chain} /></div>
              <p className="text-xs text-slate-500">{token.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"><X className="h-4 w-4" /></button>
        </div>

        <div className="space-y-4 p-5">
          {/* Prix & stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Prix</p>
              <p className="mono-num mt-1 text-xl font-semibold text-slate-100">{formatUsd(token.priceUsd)}</p>
              {token.priceChange24h != null && (
                <p className={`mono-num mt-1 text-xs ${token.priceChange24h >= 0 ? 'text-gain' : 'text-loss'}`}>{formatPct(token.priceChange24h)} · 24h</p>
              )}
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Valeur</p>
              <p className="mono-num mt-1 text-xl font-semibold text-slate-100">{formatUsd(token.valueUsd)}</p>
              <p className="mono-num mt-1 text-xs text-slate-500">{formatNum(token.quantity)} {token.symbol}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.01] p-3"><p className="text-[9px] uppercase tracking-widest text-slate-500">Liquidite</p><p className="mono-num mt-1 text-slate-300">{formatUsd(token.liquidityUsd, { compact: true })}</p></div>
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.01] p-3"><p className="text-[9px] uppercase tracking-widest text-slate-500">Volume 24h</p><p className="mono-num mt-1 text-slate-300">{formatUsd(token.volume24hUsd, { compact: true })}</p></div>
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.01] p-3"><p className="text-[9px] uppercase tracking-widest text-slate-500">Market Cap</p><p className="mono-num mt-1 text-slate-300">{formatUsd(token.marketCapUsd, { compact: true })}</p></div>
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.01] p-3"><p className="text-[9px] uppercase tracking-widest text-slate-500">1h</p><p className={`mono-num mt-1 ${(token.priceChange1h ?? 0) >= 0 ? 'text-gain' : 'text-loss'}`}>{formatPct(token.priceChange1h)}</p></div>
          </div>

          {/* Protocole TP/SL */}
          <ProtocolPanel token={token} catId={tpslAssignments?.[cbKeyOf(token)] || null} onAssign={(id) => onAssignTpsl(cbKeyOf(token), id)} />

          {/* 7d Price History */}
          <PriceHistoryChart token={token} />

          {/* Social / Sentiment */}
          <SocialPanel token={token} />

          {/* Transactions history */}
          <TransactionPanel token={token} transactions={transactions} onAdd={onAddTx} onRemove={onRemoveTx} />

          {/* PnL editor */}
          <PnlEditor
            token={token}
            currentAvg={currentAvg}
            onSave={(v) => onSetCost(cbKeyOf(token), v)}
            onClear={() => onClearCost(cbKeyOf(token))}
          />

          {/* AI advice */}
          <AiAdvicePanel token={token} />

          {token.dexUrl && (
            <a href={token.dexUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] py-2.5 text-xs text-slate-300 transition hover:bg-white/[0.05]">
              <ExternalLink className="h-3.5 w-3.5" />Voir sur DexScreener
            </a>
          )}

          <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3 text-[10px] leading-relaxed text-slate-500">
            <Info className="mr-1 inline h-3 w-3 text-[#5b8cff]" />
            L'analyse IA est purement educative et basee sur les donnees onchain disponibles.
            Elle ne constitue en aucun cas un conseil financier. Fais tes propres recherches.
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Snapshots quotidiens - courbe d'evolution long terme
// ============================================================================
function SnapshotChart({ snapshots }) {
  const data = useMemo(() => snapshots.map(s => ({ date: s.date, v: s.totalUsd })), [snapshots])

  const evolution = useMemo(() => {
    if (data.length < 2) return null
    const first = data[0].v, last = data[data.length - 1].v
    if (!first) return null
    return { usd: last - first, pct: ((last - first) / first) * 100 }
  }, [data])

  const up = (evolution?.usd ?? 0) >= 0
  const stroke = up ? '#1fe0a6' : '#ff5c72'

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#1fe0a6] to-[#06b6d4]"><CalendarDays className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-base font-semibold">Évolution du portefeuille</h3>
            <p className="text-[11px] text-slate-500">Snapshot quotidien de la valeur totale · {snapshots.length} jour{snapshots.length > 1 ? 's' : ''} enregistré{snapshots.length > 1 ? 's' : ''}</p>
          </div>
        </div>
        {evolution && (
          <div className="text-right">
            <p className={`mono-num text-sm font-semibold ${up ? 'text-gain' : 'text-loss'}`}>{up ? '+' : ''}{formatUsd(evolution.usd)}</p>
            <p className={`mono-num text-[10px] ${up ? 'text-gain' : 'text-loss'} opacity-80`}>{formatPct(evolution.pct)} depuis le début</p>
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-white/[0.06] text-xs text-slate-500">
          Aucun snapshot enregistré pour l'instant.
        </div>
      ) : data.length === 1 ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/[0.06] px-6 text-center">
          <p className="mono-num text-2xl font-semibold text-slate-100">{formatUsd(data[0].v)}</p>
          <p className="text-xs text-slate-500">Premier snapshot enregistré aujourd'hui ({new Date(data[0].date + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'long' })}).<br />Reviens demain pour voir ta courbe d'évolution se dessiner.</p>
        </div>
      ) : (
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
              <defs>
                <linearGradient id="snapGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={stroke} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={(d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} axisLine={false} tickLine={false} />
              <YAxis domain={['auto', 'auto']} tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={(v) => formatUsd(v, { compact: true })} axisLine={false} tickLine={false} width={60} />
              <Tooltip
                contentStyle={{ background: '#0d1017', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                labelFormatter={(d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' })}
                formatter={(v) => [formatUsd(v), 'Valeur totale']}
              />
              <Area type="monotone" dataKey="v" stroke={stroke} strokeWidth={2} fill="url(#snapGrad)" dot={{ r: 3, fill: stroke, strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Comparateur de wallets
// ============================================================================
function WalletComparator({ addresses, dustThreshold }) {
  const wallets = useMemo(() => [
    ...addresses.solana.map(a => ({ chain: 'solana', address: a })),
    ...addresses.base.map(a => ({ chain: 'base', address: a }))
  ], [addresses])

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const walletsKey = wallets.map(w => `${w.chain}:${w.address}`).join(',')

  const fetchCompare = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await fetch('/api/portfolio/compare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallets, dustThresholdUsd: dustThreshold })
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || 'Erreur comparateur')
      setData(j.wallets || [])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletsKey, dustThreshold])

  useEffect(() => { if (wallets.length >= 2) fetchCompare() }, [fetchCompare, wallets.length])

  if (wallets.length < 2) return null

  const ranked = data ? [...data].sort((a, b) => b.totalValueUsd - a.totalValueUsd) : []
  const maxValue = ranked.length > 0 ? Math.max(...ranked.map(w => w.totalValueUsd), 1) : 1
  const bestPerf = ranked.length > 0
    ? ranked.filter(w => w.totalValueUsd > 0).sort((a, b) => b.change24hPct - a.change24hPct)[0]
    : null

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#a855f7] to-[#5b8cff]"><ArrowLeftRight className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-base font-semibold">Comparateur de wallets</h3>
            <p className="text-[11px] text-slate-500">Performance côte à côte de tes {wallets.length} wallets</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {bestPerf && (
            <span className="flex items-center gap-1.5 rounded-full border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3 py-1 text-[11px] text-[#f59e0b]">
              <Trophy className="h-3 w-3" />Top 24h : <code className="mono-num">{shortAddr(bestPerf.address)}</code> ({formatPct(bestPerf.change24hPct)})
            </span>
          )}
          <button onClick={fetchCompare} disabled={loading} className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50">
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />Comparer
          </button>
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg border border-[#ff5c72]/30 bg-[#ff5c72]/10 px-3 py-2 text-xs text-[#ff5c72]">{error} <button onClick={fetchCompare} className="ml-2 underline">Réessayer</button></div>}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...Array(Math.min(wallets.length, 3))].map((_, i) => (
            <div key={i} className="rounded-xl border border-white/[0.06] p-4">
              <div className="skeleton mb-3 h-4 w-32" />
              <div className="skeleton mb-2 h-8 w-40" />
              <div className="skeleton mb-3 h-2 w-full" />
              <div className="skeleton h-3 w-24" />
            </div>
          ))}
        </div>
      ) : ranked.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ranked.map((w, i) => {
            const up = w.change24hUsd >= 0
            const isBest = bestPerf && w.address === bestPerf.address && w.chain === bestPerf.chain
            return (
              <div key={`${w.chain}-${w.address}`} className={`relative overflow-hidden rounded-xl border p-4 transition ${isBest ? 'border-[#f59e0b]/40 bg-gradient-to-br from-[#f59e0b]/[0.06] to-transparent' : 'border-white/[0.06] bg-white/[0.015]'}`}>
                {isBest && <Trophy className="absolute right-3 top-3 h-4 w-4 text-[#f59e0b]" />}
                <div className="mb-3 flex items-center gap-2">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${i === 0 ? 'bg-[#5b8cff]/20 text-[#7ba3ff]' : 'bg-white/[0.05] text-slate-400'}`}>#{i + 1}</span>
                  <ChainBadge chain={w.chain} />
                  <code className="mono-num text-xs text-slate-300">{shortAddr(w.address)}</code>
                </div>

                <p className="mono-num text-2xl font-semibold text-slate-100">{formatUsd(w.totalValueUsd)}</p>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  <span className={`mono-num inline-flex items-center gap-1 ${up ? 'text-gain' : 'text-loss'}`}>
                    {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {formatUsd(w.change24hUsd)} ({formatPct(w.change24hPct)})
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-500">24h</span>
                </div>

                {/* Barre de valeur relative */}
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#5b8cff] to-[#a855f7]" style={{ width: `${Math.max((w.totalValueUsd / maxValue) * 100, 2)}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-slate-500">{w.tokenCount} token{w.tokenCount > 1 ? 's' : ''}</p>

                {/* Top tokens */}
                {w.topTokens.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {w.topTokens.map((t, j) => (
                      <span key={j} className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-300">
                        {t.logo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={t.logo} alt="" className="h-3 w-3 rounded-full" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        )}
                        {t.symbol}
                        <span className="mono-num text-slate-500">{t.pct.toFixed(0)}%</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Protocole Take Profit / Stop Loss (categories issues du site de l'utilisateur)
// ============================================================================
const TPSL_KEY = 'ledgerroom:tpslAssignments'
const TPSL_CATEGORIES = {
  A: {
    label: 'Actions / stable', unit: 'pct', stopLoss: -20, slDisabled: false,
    tiers: [{ min: 25, max: 35, sell: 5 }, { min: 50, max: 65, sell: 5 }, { min: 90, max: 110, sell: 10 }],
    trailing: null
  },
  B1: {
    label: 'Majors établis (BTC/ETH/SOL)', unit: 'mult', stopLoss: -50, slDisabled: false,
    tiers: [{ min: 1.6, max: 1.8, sell: 5 }, { min: 2.5, max: 3, sell: 5 }, { min: 4, max: 5, sell: 10 }],
    trailing: null
  },
  B2: {
    label: 'Infra jeune (type HYPE)', unit: 'mult', stopLoss: -55, slDisabled: false,
    tiers: [{ min: 2, max: 2.5, sell: 5 }, { min: 4, max: 5, sell: 5 }, { min: 7, max: 8, sell: 10 }, { min: 10, max: 12, sell: 10 }],
    trailing: { afterTier: 2, drop: 25, sell: 10 }
  },
  C: {
    label: 'Memecoins', unit: 'mult', stopLoss: -70, slDisabled: true,
    tiers: [{ min: 1.5, max: 1.7, sell: 10 }, { min: 3, max: 4, sell: 10 }, { min: 7, max: 8, sell: 15 }, { min: 12, max: 15, sell: 15 }],
    trailing: { afterTier: 1, drop: 35, sell: 15 }
  }
}

function computeProtocol(token, catId) {
  const cat = TPSL_CATEGORIES[catId]
  if (!cat) return null
  const avg = token.avgBuyPrice
  const price = token.priceUsd
  if (avg == null || avg <= 0 || price == null) return { cat, catId, needsAvg: true }
  const toPrice = (v) => cat.unit === 'mult' ? avg * v : avg * (1 + v / 100)
  const slPrice = avg * (1 + cat.stopLoss / 100)
  const slHit = !cat.slDisabled && price <= slPrice
  const tiers = cat.tiers.map((t, i) => {
    const minP = toPrice(t.min)
    const maxP = toPrice(t.max)
    const state = price >= minP ? (price <= maxP ? 'zone' : 'above') : 'pending'
    return { ...t, minP, maxP, state, n: i + 1 }
  })
  return {
    cat, catId, needsAvg: false, slPrice, slHit, tiers,
    inZone: tiers.find(t => t.state === 'zone') || null,
    reached: tiers.filter(t => t.state !== 'pending').length,
    next: tiers.find(t => t.state === 'pending') || null,
    mult: price / avg
  }
}

function tierLabel(cat, t) {
  return cat.unit === 'mult' ? `x${t.min} → x${t.max}` : `+${t.min}% → +${t.max}%`
}

function ProtocolPanel({ token, catId, onAssign }) {
  const proto = catId ? computeProtocol(token, catId) : null

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#f59e0b] to-[#ff5c72]"><Target className="h-4 w-4 text-white" /></div>
          <div>
            <h3 className="font-display text-sm font-semibold">Protocole TP / SL</h3>
            <p className="text-[10px] text-slate-500">Paliers de prise de profit & stop-loss</p>
          </div>
        </div>
        <select
          value={catId || ''}
          onChange={(e) => onAssign(e.target.value || null)}
          className="rounded-md border border-white/[0.08] bg-[#0d1017] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-[#5b8cff]/50"
        >
          <option value="">Aucune catégorie</option>
          {Object.entries(TPSL_CATEGORIES).map(([id, c]) => <option key={id} value={id}>{id} · {c.label}</option>)}
        </select>
      </div>

      {!catId ? (
        <p className="rounded-lg border border-dashed border-white/[0.06] px-4 py-3 text-center text-[11px] text-slate-500">
          Choisis une catégorie (A, B1, B2, C) pour activer les paliers de vente et le stop-loss de ce token.
        </p>
      ) : proto.needsAvg ? (
        <p className="rounded-lg border border-dashed border-[#f59e0b]/25 bg-[#f59e0b]/[0.04] px-4 py-3 text-center text-[11px] text-[#f59e0b]">
          Renseigne un prix d'achat moyen (section PnL ou transactions) pour calculer les niveaux.
        </p>
      ) : (
        <div className="space-y-3">
          {/* Statut global */}
          <div className={`flex items-center justify-between rounded-lg border px-3 py-2 ${proto.slHit ? 'border-[#ff5c72]/40 bg-[#ff5c72]/10' : proto.inZone ? 'border-[#1fe0a6]/40 bg-[#1fe0a6]/10' : 'border-white/[0.06] bg-white/[0.01]'}`}>
            <span className={`text-xs font-semibold ${proto.slHit ? 'text-[#ff5c72]' : proto.inZone ? 'text-[#1fe0a6]' : 'text-slate-300'}`}>
              {proto.slHit ? '🛑 STOP-LOSS touché — envisager la sortie'
                : proto.inZone ? `🎯 Palier ${proto.inZone.n} EN ZONE → vendre ${proto.inZone.sell}%`
                : proto.next ? `En attente du palier ${proto.next.n} (${tierLabel(proto.cat, proto.next)})`
                : '✅ Tous les paliers dépassés'}
            </span>
            <span className="mono-num text-xs text-slate-400">{proto.cat.unit === 'mult' ? `x${proto.mult.toFixed(2)}` : formatPct((proto.mult - 1) * 100)} depuis l'achat</span>
          </div>

          {/* Stop-loss */}
          <div className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-white/[0.01] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-400"><Shield className="h-3 w-3 text-[#ff5c72]" />Stop-loss ({proto.cat.stopLoss}%)</span>
            {proto.cat.slDisabled ? (
              <span className="text-slate-500">désactivé · géré par taille de position</span>
            ) : (
              <span className={`mono-num ${proto.slHit ? 'font-semibold text-[#ff5c72]' : 'text-slate-200'}`}>
                {formatUsd(proto.slPrice)} {proto.slHit ? '· TOUCHÉ' : `· à ${formatPct(((proto.slPrice - token.priceUsd) / token.priceUsd) * 100)}`}
              </span>
            )}
          </div>

          {/* Paliers */}
          <div className="space-y-1.5">
            {proto.tiers.map(t => (
              <div key={t.n} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-[11px] ${t.state === 'zone' ? 'border-[#1fe0a6]/40 bg-[#1fe0a6]/[0.07]' : t.state === 'above' ? 'border-white/[0.05] bg-white/[0.01] opacity-60' : 'border-white/[0.05] bg-white/[0.01]'}`}>
                <span className="flex items-center gap-2">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${t.state === 'zone' ? 'bg-[#1fe0a6]/20 text-[#1fe0a6]' : t.state === 'above' ? 'bg-white/[0.08] text-slate-400' : 'bg-white/[0.05] text-slate-500'}`}>{t.state === 'above' ? '✓' : t.n}</span>
                  <span className="text-slate-300">{tierLabel(proto.cat, t)}</span>
                  <span className="mono-num text-slate-500">({formatUsd(t.minP)} – {formatUsd(t.maxP)})</span>
                </span>
                <span className={`mono-num font-semibold ${t.state === 'zone' ? 'text-[#1fe0a6]' : 'text-slate-400'}`}>vendre {t.sell}%</span>
              </div>
            ))}
          </div>

          {/* Trailing stop */}
          {proto.cat.trailing && (
            <p className="flex items-center gap-1.5 rounded-lg border border-white/[0.05] bg-white/[0.01] px-3 py-2 text-[10px] text-slate-500">
              <Zap className="h-3 w-3 shrink-0 text-[#f59e0b]" />
              Trailing stop : actif après le palier {proto.cat.trailing.afterTier} — si chute de {proto.cat.trailing.drop}% depuis le plus haut → vendre {proto.cat.trailing.sell}%
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Main App
// ============================================================================
function App() {
  const [addresses, setAddresses] = useState({ solana: [], base: [] })
  const [costBasis, setCostBasis] = useState({})
  const [transactions, setTransactions] = useState({}) // { "chain:address": [ {id, type, quantity, priceUsd, timestamp} ] }
  const [snapshots, setSnapshots] = useState([]) // [ { date: 'YYYY-MM-DD', totalUsd, tokenCount, ts } ]
  const [dustThreshold, setDustThreshold] = useState(0.05) // seuil "poussiere" en USD
  const [tpslAssignments, setTpslAssignments] = useState({}) // { "chain:address": 'A'|'B1'|'B2'|'C' }
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastFetch, setLastFetch] = useState(null)
  const [meta, setMeta] = useState(null)
  const [selected, setSelected] = useState(null)
  const [showGlobal, setShowGlobal] = useState(false)

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY)
      if (s) { const p = JSON.parse(s); if (p?.solana && p?.base) setAddresses(p) }
      const c = localStorage.getItem(CB_KEY)
      if (c) { const cb = JSON.parse(c); if (cb && typeof cb === 'object') setCostBasis(cb) }
      const t = localStorage.getItem(TX_KEY)
      if (t) { const tx = JSON.parse(t); if (tx && typeof tx === 'object') setTransactions(tx) }
      const sn = localStorage.getItem(SNAP_KEY)
      if (sn) { const arr = JSON.parse(sn); if (Array.isArray(arr)) setSnapshots(arr) }
      const dt = localStorage.getItem(DUST_KEY)
      if (dt != null && Number.isFinite(Number(dt))) setDustThreshold(Number(dt))
      const tp = localStorage.getItem(TPSL_KEY)
      if (tp) { const o = JSON.parse(tp); if (o && typeof o === 'object') setTpslAssignments(o) }
    } catch {}
  }, [])

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(addresses)) } catch {} }, [addresses])
  useEffect(() => { try { localStorage.setItem(CB_KEY, JSON.stringify(costBasis)) } catch {} }, [costBasis])
  useEffect(() => { try { localStorage.setItem(TX_KEY, JSON.stringify(transactions)) } catch {} }, [transactions])
  useEffect(() => { try { if (snapshots.length > 0) localStorage.setItem(SNAP_KEY, JSON.stringify(snapshots)) } catch {} }, [snapshots])
  useEffect(() => { try { localStorage.setItem(DUST_KEY, String(dustThreshold)) } catch {} }, [dustThreshold])
  useEffect(() => { try { localStorage.setItem(TPSL_KEY, JSON.stringify(tpslAssignments)) } catch {} }, [tpslAssignments])

  const assignTpsl = useCallback((key, id) => setTpslAssignments(prev => {
    const n = { ...prev }
    if (id) n[key] = id
    else delete n[key]
    return n
  }), [])

  const totalCount = addresses.solana.length + addresses.base.length

  // Derived cost basis : transactions overwrite manual entry per token
  const effectiveCostBasis = useMemo(() => {
    const cb = { ...costBasis }
    for (const key of Object.keys(transactions)) {
      const stats = computeTokenStats(transactions, key)
      if (stats.avgBuyPrice != null) cb[key] = stats.avgBuyPrice
    }
    return cb
  }, [costBasis, transactions])

  const totalRealizedPnl = useMemo(() => {
    let sum = 0
    for (const key of Object.keys(transactions)) sum += computeTokenStats(transactions, key).realizedPnl
    return sum
  }, [transactions])

  const addAddress = useCallback((chain, addr) => {
    setAddresses(prev => {
      if (prev[chain].includes(addr)) return prev
      if (prev[chain].length >= 5) return prev
      return { ...prev, [chain]: [...prev[chain], addr] }
    })
  }, [])

  const removeAddress = useCallback((chain, addr) => { setAddresses(prev => ({ ...prev, [chain]: prev[chain].filter(a => a !== addr) })) }, [])
  const setCost = useCallback((k, v) => setCostBasis(prev => ({ ...prev, [k]: v })), [])
  const clearCost = useCallback((k) => setCostBasis(prev => { const n = { ...prev }; delete n[k]; return n }), [])
  const addTx = useCallback((key, tx) => setTransactions(prev => ({ ...prev, [key]: [...(prev[key] || []), tx] })), [])
  const removeTx = useCallback((key, id) => setTransactions(prev => ({ ...prev, [key]: (prev[key] || []).filter(t => t.id !== id) })), [])

  const fetchPortfolio = useCallback(async () => {
    if (totalCount === 0) { setTokens([]); return }
    setLoading(true); setError(null)
    try {
      const res = await fetch('/api/portfolio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ addresses, costBasis: effectiveCostBasis, dustThresholdUsd: dustThreshold }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur inconnue')
      setTokens(data.positions || [])
      setMeta(data.meta || null)
      setLastFetch(data.fetchedAt || Date.now())

      // Snapshot quotidien : upsert de la valeur totale du jour (mise a jour au fil de la journee)
      const totalUsd = (data.positions || []).reduce((s, t) => s + (t.valueUsd || 0), 0)
      if (totalUsd > 0) {
        const today = new Date().toISOString().slice(0, 10)
        setSnapshots(prev => {
          const others = prev.filter(s => s.date !== today)
          return [...others, { date: today, totalUsd, tokenCount: (data.positions || []).length, ts: Date.now() }]
            .sort((a, b) => a.date.localeCompare(b.date))
        })
      }
    } catch (e) { setError(e.message || 'Impossible de recuperer le portefeuille') }
    finally { setLoading(false) }
  }, [addresses, effectiveCostBasis, totalCount, dustThreshold])

  useEffect(() => {
    if (totalCount === 0) return
    fetchPortfolio()
    const id = setInterval(fetchPortfolio, AUTO_REFRESH_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses.solana.join(','), addresses.base.join(','), JSON.stringify(effectiveCostBasis), dustThreshold])

  // Keep selected token in sync with fresh data
  useEffect(() => {
    if (!selected) return
    const fresh = tokens.find(t => t.chain === selected.chain && t.address === selected.address)
    if (fresh) setSelected(fresh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens])

  return (
    <div className="min-h-screen">
      <Header connectedCount={totalCount} onAddAddress={addAddress} onRefresh={fetchPortfolio} refreshing={loading} />

      {error && (
        <div className="mx-auto max-w-[1400px] px-6 pt-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#ff5c72]/30 bg-[#ff5c72]/10 px-4 py-2.5 text-xs text-[#ff5c72]"><X className="h-3.5 w-3.5" /> {error}</div>
        </div>
      )}

      {meta?.alchemyEnabled && (
        <div className="mx-auto max-w-[1400px] px-6 pt-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#1fe0a6]/25 bg-[#1fe0a6]/[0.06] px-4 py-2.5 text-xs text-[#1fe0a6]">
            <ShieldCheck className="h-3.5 w-3.5" /> Alchemy Base actif · decouverte ERC20 complete activee
          </div>
        </div>
      )}

      {meta && totalCount > 0 && (
        <div className="mx-auto max-w-[1400px] px-6 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-[11px] text-slate-500">
            <span className="flex items-center gap-2">
              <Info className="h-3 w-3 shrink-0" />
              {meta.dustHidden > 0
                ? <>{meta.dustHidden} actif{meta.dustHidden > 1 ? 's' : ''} « poussière » (&lt; ${meta.dustThresholdUsd} ou sans prix connu) masqué{meta.dustHidden > 1 ? 's' : ''} et ignoré{meta.dustHidden > 1 ? 's' : ''} dans les calculs</>
                : <>Aucun actif « poussière » sous le seuil actuel</>}
            </span>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Seuil poussière</span>
              <select
                value={String(dustThreshold)}
                onChange={(e) => setDustThreshold(Number(e.target.value))}
                className="rounded-md border border-white/[0.08] bg-[#0d1017] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#5b8cff]/50"
              >
                {DUST_OPTIONS.map(v => <option key={v} value={String(v)}>&lt; ${v}</option>)}
              </select>
            </label>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {totalCount === 0 ? <Landing onAdd={addAddress} /> : (
          <div className="space-y-6">
            <SummaryCards tokens={tokens} loading={loading && tokens.length === 0} addresses={addresses} realizedPnl={totalRealizedPnl} />

            {/* Global AI analysis CTA */}
            {tokens.length > 0 && (
              <div className="glass flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#5b8cff]/20 bg-gradient-to-r from-[#5b8cff]/[0.08] via-[#a855f7]/[0.06] to-[#1fe0a6]/[0.08] p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b8cff] via-[#a855f7] to-[#1fe0a6]"><Bot className="h-5 w-5 text-white" /></div>
                  <div>
                    <h3 className="font-display text-base font-semibold">Copilote IA · vue d'ensemble</h3>
                    <p className="text-xs text-slate-400">Diagnostic global : sante, diversification, concentration, risques &amp; recommandations</p>
                  </div>
                </div>
                <button onClick={() => setShowGlobal(true)} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5b8cff] to-[#a855f7] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#5b8cff]/20 transition hover:shadow-[#5b8cff]/40">
                  <Sparkle className="h-4 w-4" />Analyser mon portefeuille
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2"><TokenTable tokens={tokens} loading={loading && tokens.length === 0} onSelect={setSelected} assignments={tpslAssignments} /></div>
              <AllocationChart tokens={tokens} loading={loading && tokens.length === 0} />
            </div>

            {/* Snapshots quotidiens : courbe d'evolution long terme */}
            <SnapshotChart snapshots={snapshots} />

            {/* Comparateur de wallets (visible des 2 wallets suivis) */}
            <WalletComparator addresses={addresses} dustThreshold={dustThreshold} />

            <WalletsPanel addresses={addresses} onAdd={addAddress} onRemove={removeAddress} />
            {lastFetch && <p className="text-center text-[10px] text-slate-600">Derniere mise a jour : {new Date(lastFetch).toLocaleTimeString('fr-FR')} · Auto-refresh 60s</p>}
          </div>
        )}
      </main>

      <TokenDrawer
        token={selected}
        onClose={() => setSelected(null)}
        costBasis={effectiveCostBasis}
        onSetCost={setCost}
        onClearCost={clearCost}
        transactions={transactions}
        onAddTx={addTx}
        onRemoveTx={removeTx}
        tpslAssignments={tpslAssignments}
        onAssignTpsl={assignTpsl}
      />

      {showGlobal && <GlobalAnalysisModal tokens={tokens} onClose={() => setShowGlobal(false)} />}
    </div>
  )
}

export default App
