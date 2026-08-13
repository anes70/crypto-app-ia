'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import {
  Wallet, Plus, X, Loader2, TrendingUp, TrendingDown, RefreshCw,
  Copy, ExternalLink, Layers, ShieldCheck, Sparkles, ArrowRight, Trash2
} from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { formatUsd, formatPct, formatNum, shortAddr } from '@/lib/utils/format'

const STORAGE_KEY = 'ledgerroom:addresses'
const AUTO_REFRESH_MS = 60_000

// Palette pour le donut d'allocation
const CHART_COLORS = ['#5b8cff', '#1fe0a6', '#a855f7', '#f59e0b', '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#e879f9', '#22d3ee']

const SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const EVM_REGEX = /^0x[a-fA-F0-9]{40}$/

function detectChain(addr) {
  const a = (addr || '').trim()
  if (EVM_REGEX.test(a)) return 'base'
  if (SOLANA_REGEX.test(a)) return 'solana'
  return null
}

// ============================================================================
// Wallet Connect - Phantom (Solana) + MetaMask (Base) sans dependance externe
// ============================================================================
function useWalletConnect(onConnect) {
  const [connecting, setConnecting] = useState(null)

  const connectPhantom = useCallback(async () => {
    setConnecting('phantom')
    try {
      const provider = typeof window !== 'undefined' ? window.solana : null
      if (!provider?.isPhantom) {
        window.open('https://phantom.app/', '_blank')
        throw new Error('Phantom non installe')
      }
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
      if (!provider) {
        window.open('https://metamask.io/', '_blank')
        throw new Error('MetaMask non installe')
      }
      const accounts = await provider.request({ method: 'eth_requestAccounts' })
      // Passer sur Base si possible (non bloquant si echoue)
      try {
        await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x2105' }] })
      } catch (switchErr) {
        if (switchErr?.code === 4902) {
          try {
            await provider.request({
              method: 'wallet_addEthereumChain',
              params: [{
                chainId: '0x2105', chainName: 'Base',
                rpcUrls: ['https://mainnet.base.org'],
                nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
                blockExplorerUrls: ['https://basescan.org']
              }]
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

// ============================================================================
// Header + Wallet menu
// ============================================================================
function Header({ onAddAddress, connectedCount, onRefresh, refreshing, lastFetch }) {
  const [open, setOpen] = useState(false)
  const { connecting, connectPhantom, connectMetamask } = useWalletConnect((chain, addr) => {
    onAddAddress(chain, addr)
    setOpen(false)
  })

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07090f]/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b8cff] via-[#a855f7] to-[#1fe0a6]">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-lg font-semibold tracking-tight">Ledger Room</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Web3 Portfolio · Solana · Base</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {connectedCount > 0 && (
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Sync…' : 'Actualiser'}
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => setOpen(!open)}
              className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5b8cff] to-[#a855f7] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#5b8cff]/20 transition hover:shadow-[#5b8cff]/40"
            >
              <Wallet className="h-4 w-4" />
              {connectedCount > 0 ? `${connectedCount} wallet${connectedCount > 1 ? 's' : ''}` : 'Connecter'}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>

            {open && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1017] shadow-2xl">
                  <div className="border-b border-white/[0.06] px-4 py-3">
                    <p className="text-xs font-medium text-slate-400">Choisir un portefeuille</p>
                  </div>
                  <button
                    onClick={connectPhantom}
                    disabled={connecting === 'phantom'}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.03]"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#ab9ff2] to-[#5b8cff]">
                      <span className="text-lg">👻</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-100">Phantom</p>
                      <p className="text-[11px] text-slate-500">Solana</p>
                    </div>
                    {connecting === 'phantom' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                  </button>
                  <button
                    onClick={connectMetamask}
                    disabled={connecting === 'metamask'}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.03]"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#f6851b] to-[#e2761b]">
                      <span className="text-lg">🦊</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-100">MetaMask</p>
                      <p className="text-[11px] text-slate-500">Base · EVM</p>
                    </div>
                    {connecting === 'metamask' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                  </button>
                  <div className="border-t border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-[10px] text-slate-500">
                    <ShieldCheck className="mr-1 inline h-3 w-3" /> Lecture seule · aucune signature requise
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

// ============================================================================
// Adresse manuelle (fallback)
// ============================================================================
function AddressInput({ onAdd }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')

  const submit = (e) => {
    e?.preventDefault()
    const chain = detectChain(value)
    if (!chain) {
      setErr('Adresse invalide. Colle une adresse Solana ou EVM (Base) valide.')
      return
    }
    onAdd(chain, value.trim())
    setValue('')
    setErr('')
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <input
            value={value}
            onChange={(e) => { setValue(e.target.value); setErr('') }}
            placeholder="Colle une adresse Solana ou Base (0x…)"
            className="w-full rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#5b8cff]/50 focus:outline-none focus:ring-2 focus:ring-[#5b8cff]/20"
          />
        </div>
        <button
          type="submit"
          disabled={!value.trim()}
          className="flex items-center justify-center gap-2 rounded-xl bg-white/[0.06] px-5 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/[0.1] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          Ajouter
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-[#ff5c72]">{err}</p>}
    </form>
  )
}

// ============================================================================
// Landing (avant connexion)
// ============================================================================
function Landing({ onAdd }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-1.5 text-xs text-slate-400">
        <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-[#1fe0a6] text-[#1fe0a6]" />
        Onchain data · temps reel
      </div>

      <h2 className="mb-4 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Ton portefeuille crypto,{' '}
        <span className="bg-gradient-to-r from-[#5b8cff] via-[#a855f7] to-[#1fe0a6] bg-clip-text text-transparent">
          entierement onchain.
        </span>
      </h2>

      <p className="mb-10 max-w-xl text-base text-slate-400">
        Connecte Phantom ou MetaMask — ou colle une adresse — et retrouve tes soldes,
        allocations et variations 24h sur Solana &amp; Base en quelques secondes.
      </p>

      <div className="w-full max-w-xl gradient-border rounded-2xl p-6">
        <p className="mb-4 text-left text-xs uppercase tracking-widest text-slate-500">Consulter une adresse</p>
        <AddressInput onAdd={onAdd} />

        <div className="mt-6 flex flex-wrap gap-4 border-t border-white/[0.05] pt-5 text-left text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-[#1fe0a6]" /> Lecture seule</div>
          <div className="flex items-center gap-1.5"><Sparkles className="h-3 w-3 text-[#5b8cff]" /> RPC publics gratuits</div>
          <div className="flex items-center gap-1.5"><Layers className="h-3 w-3 text-[#a855f7]" /> Solana + Base</div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Summary cards
// ============================================================================
function SummaryCards({ tokens, loading, addresses }) {
  const totalValue = useMemo(() => tokens.reduce((s, t) => s + (t.valueUsd || 0), 0), [tokens])
  const change24hUsd = useMemo(() => tokens.reduce((s, t) => {
    if (t.valueUsd == null || t.priceChange24h == null) return s
    const prev = t.valueUsd / (1 + t.priceChange24h / 100)
    return s + (t.valueUsd - prev)
  }, 0), [tokens])
  const change24hPct = totalValue > 0 ? (change24hUsd / (totalValue - change24hUsd)) * 100 : 0
  const walletCount = addresses.solana.length + addresses.base.length

  const cards = [
    { label: 'Valeur totale', value: loading ? null : formatUsd(totalValue), sub: `${tokens.length} tokens · ${walletCount} wallet${walletCount > 1 ? 's' : ''}`, accent: 'from-[#5b8cff] to-[#a855f7]' },
    {
      label: 'Variation 24h', value: loading ? null : formatUsd(change24hUsd),
      sub: loading ? null : formatPct(change24hPct),
      subClass: change24hUsd >= 0 ? 'text-gain' : 'text-loss',
      icon: change24hUsd >= 0 ? TrendingUp : TrendingDown,
      accent: change24hUsd >= 0 ? 'from-[#1fe0a6] to-[#5b8cff]' : 'from-[#ff5c72] to-[#a855f7]'
    },
    {
      label: 'Meilleur asset',
      value: loading || tokens.length === 0 ? null : tokens[0]?.symbol,
      sub: loading || tokens.length === 0 ? null : formatUsd(tokens[0]?.valueUsd),
      accent: 'from-[#a855f7] to-[#ec4899]'
    },
    {
      label: 'Reseaux',
      value: loading ? null : `${new Set(tokens.map(t => t.chain)).size}`,
      sub: [addresses.solana.length > 0 ? 'Solana' : null, addresses.base.length > 0 ? 'Base' : null].filter(Boolean).join(' · ') || '—',
      accent: 'from-[#1fe0a6] to-[#06b6d4]'
    }
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c, i) => (
        <div key={i} className="glass relative overflow-hidden rounded-2xl p-5">
          <div className={`absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${c.accent} opacity-[0.12] blur-2xl`} />
          <div className="relative">
            <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">{c.label}</p>
            {c.value === null ? (
              <div className="skeleton mt-2 h-8 w-32" />
            ) : (
              <p className="mono-num mt-2 text-2xl font-semibold text-slate-100">{c.value}</p>
            )}
            {c.sub && (
              c.value === null
                ? <div className="skeleton mt-2 h-3 w-20" />
                : <p className={`mt-1 text-xs ${c.subClass || 'text-slate-500'}`}>{c.sub}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// Allocation donut
// ============================================================================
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
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold">Allocation</h3>
          <p className="text-[11px] text-slate-500">Repartition par valeur USD</p>
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="skeleton h-40 w-40 rounded-full" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-500">Aucune donnee</div>
      ) : (
        <>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
                  {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#0d1017', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                  formatter={(v, n, p) => [`${formatUsd(v)} (${p.payload.pct.toFixed(1)}%)`, p.payload.name]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-1.5">
            {data.slice(0, 5).map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span className="text-slate-300">{d.name}</span>
                </div>
                <span className="mono-num text-slate-400">{d.pct.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ============================================================================
// Token table
// ============================================================================
function ChainBadge({ chain }) {
  const cfg = chain === 'solana'
    ? { label: 'SOL', bg: 'bg-[#9945FF]/15', text: 'text-[#c4a4ff]', border: 'border-[#9945FF]/30' }
    : { label: 'BASE', bg: 'bg-[#0052FF]/15', text: 'text-[#7ba3ff]', border: 'border-[#0052FF]/30' }
  return <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider ${cfg.bg} ${cfg.text} ${cfg.border}`}>{cfg.label}</span>
}

function TokenRow({ token }) {
  const up = (token.priceChange24h ?? 0) >= 0
  return (
    <tr className="group border-b border-white/[0.04] transition hover:bg-white/[0.02]">
      <td className="py-4 pl-5 pr-3">
        <div className="flex items-center gap-3">
          {token.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={token.logo} alt={token.symbol} className="h-8 w-8 rounded-full ring-1 ring-white/10" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-[10px] font-semibold text-slate-300">{token.symbol.slice(0, 2)}</div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-100">{token.symbol}</span>
              <ChainBadge chain={token.chain} />
            </div>
            <p className="text-[11px] text-slate-500">{token.name}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 text-right">
        <span className="mono-num text-sm text-slate-100">{formatNum(token.quantity)}</span>
      </td>
      <td className="px-3 py-4 text-right">
        <span className="mono-num text-sm text-slate-100">{formatUsd(token.priceUsd)}</span>
      </td>
      <td className="px-3 py-4 text-right">
        {token.priceChange24h == null ? (
          <span className="text-xs text-slate-600">—</span>
        ) : (
          <span className={`mono-num inline-flex items-center gap-1 text-sm ${up ? 'text-gain' : 'text-loss'}`}>
            {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {formatPct(token.priceChange24h)}
          </span>
        )}
      </td>
      <td className="py-4 pl-3 pr-5 text-right">
        <span className="mono-num text-sm font-semibold text-slate-100">{formatUsd(token.valueUsd)}</span>
        {token.liquidityUsd != null && (
          <p className="text-[10px] text-slate-500">Liq. {formatUsd(token.liquidityUsd, { compact: true })}</p>
        )}
      </td>
    </tr>
  )
}

function TokenTable({ tokens, loading }) {
  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <h3 className="font-display text-base font-semibold">Positions</h3>
          <p className="text-[11px] text-slate-500">Tokens detectes onchain — tries par valeur</p>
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
              <th className="py-2.5 pl-3 pr-5 text-right font-medium">Valeur</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(4)].map((_, i) => (
                <tr key={i} className="border-b border-white/[0.04]">
                  <td className="py-4 pl-5 pr-3">
                    <div className="flex items-center gap-3">
                      <div className="skeleton h-8 w-8 rounded-full" />
                      <div className="space-y-1.5">
                        <div className="skeleton h-3 w-16" />
                        <div className="skeleton h-2 w-24" />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-16" /></td>
                  <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-16" /></td>
                  <td className="px-3 py-4 text-right"><div className="skeleton ml-auto h-3 w-12" /></td>
                  <td className="py-4 pl-3 pr-5 text-right"><div className="skeleton ml-auto h-3 w-20" /></td>
                </tr>
              ))
            ) : tokens.length === 0 ? (
              <tr><td colSpan={5} className="py-16 text-center text-sm text-slate-500">Aucun token detecte. Verifie que les adresses ont un solde onchain.</td></tr>
            ) : (
              tokens.map((t, i) => <TokenRow key={`${t.chain}-${t.address}-${i}`} token={t} />)
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ============================================================================
// Wallets panel (gestion des adresses)
// ============================================================================
function WalletsPanel({ addresses, onAdd, onRemove }) {
  const all = [
    ...addresses.solana.map(a => ({ chain: 'solana', address: a })),
    ...addresses.base.map(a => ({ chain: 'base', address: a }))
  ]

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold">Portefeuilles suivis</h3>
        <p className="text-[11px] text-slate-500">Ajoute autant d'adresses que tu veux (max 5 par chaine)</p>
      </div>

      <div className="mb-4 space-y-2">
        {all.map(({ chain, address }) => (
          <div key={`${chain}-${address}`} className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2.5">
            <ChainBadge chain={chain} />
            <code className="mono-num flex-1 text-xs text-slate-300">{shortAddr(address)}</code>
            <button
              onClick={() => navigator.clipboard.writeText(address)}
              className="rounded p-1 text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-300"
              title="Copier"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <a
              href={chain === 'solana' ? `https://solscan.io/account/${address}` : `https://basescan.org/address/${address}`}
              target="_blank" rel="noreferrer"
              className="rounded p-1 text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-300"
              title="Explorer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={() => onRemove(chain, address)}
              className="rounded p-1 text-slate-500 transition hover:bg-[#ff5c72]/10 hover:text-[#ff5c72]"
              title="Retirer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <AddressInput onAdd={onAdd} />
    </div>
  )
}

// ============================================================================
// Main App
// ============================================================================
function App() {
  const [addresses, setAddresses] = useState({ solana: [], base: [] })
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastFetch, setLastFetch] = useState(null)
  const [meta, setMeta] = useState(null)

  // Restaurer depuis localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (parsed?.solana && parsed?.base) setAddresses(parsed)
      }
    } catch {}
  }, [])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(addresses)) } catch {}
  }, [addresses])

  const totalCount = addresses.solana.length + addresses.base.length

  const addAddress = useCallback((chain, addr) => {
    setAddresses(prev => {
      if (prev[chain].includes(addr)) return prev
      if (prev[chain].length >= 5) return prev
      return { ...prev, [chain]: [...prev[chain], addr] }
    })
  }, [])

  const removeAddress = useCallback((chain, addr) => {
    setAddresses(prev => ({ ...prev, [chain]: prev[chain].filter(a => a !== addr) }))
  }, [])

  const fetchPortfolio = useCallback(async () => {
    if (totalCount === 0) { setTokens([]); return }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addresses })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur inconnue')
      setTokens(data.positions || [])
      setMeta(data.meta || null)
      setLastFetch(data.fetchedAt || Date.now())
    } catch (e) {
      setError(e.message || 'Impossible de recuperer le portefeuille')
    } finally {
      setLoading(false)
    }
  }, [addresses, totalCount])

  // Fetch initial + auto refresh
  useEffect(() => {
    if (totalCount === 0) return
    fetchPortfolio()
    const id = setInterval(fetchPortfolio, AUTO_REFRESH_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses.solana.join(','), addresses.base.join(',')])

  return (
    <div className="min-h-screen">
      <Header
        connectedCount={totalCount}
        onAddAddress={addAddress}
        onRefresh={fetchPortfolio}
        refreshing={loading}
        lastFetch={lastFetch}
      />

      {error && (
        <div className="mx-auto max-w-[1400px] px-6 pt-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#ff5c72]/30 bg-[#ff5c72]/10 px-4 py-2.5 text-xs text-[#ff5c72]">
            <X className="h-3.5 w-3.5" /> {error}
          </div>
        </div>
      )}

      {meta?.alchemyNote && (
        <div className="mx-auto max-w-[1400px] px-6 pt-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#f59e0b]/25 bg-[#f59e0b]/[0.08] px-4 py-2.5 text-xs text-[#f59e0b]">
            <Sparkles className="h-3.5 w-3.5" /> {meta.alchemyNote}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {totalCount === 0 ? (
          <Landing onAdd={addAddress} />
        ) : (
          <div className="space-y-6">
            <SummaryCards tokens={tokens} loading={loading && tokens.length === 0} addresses={addresses} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <TokenTable tokens={tokens} loading={loading && tokens.length === 0} />
              </div>
              <AllocationChart tokens={tokens} loading={loading && tokens.length === 0} />
            </div>

            <WalletsPanel addresses={addresses} onAdd={addAddress} onRemove={removeAddress} />

            {lastFetch && (
              <p className="text-center text-[10px] text-slate-600">
                Derniere mise a jour : {new Date(lastFetch).toLocaleTimeString('fr-FR')} · Auto-refresh 60s
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default App
