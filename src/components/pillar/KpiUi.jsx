import { useEffect } from 'react'
import { X } from 'lucide-react'
import { annoStorici, categoriaInfo, formatNumber, meseLabel, safeHref, ytdStatus } from './pillarKpiUtils'

export const KPI_CSS = `
.pkt-scroll{overflow-x:auto;padding-bottom:4px}
.pkt-frame{background:#fff;border:2px solid #000;min-width:1000px;color:#000}
.pkt-title{padding:6px 8px;text-align:center;font-weight:800;font-size:18px;color:#e11d1d;border-bottom:1px solid #000}
.pkt-table{border-collapse:collapse;width:100%;font-size:12px}
.pkt-table th,.pkt-table td{border:1px solid #000;padding:3px 6px;text-align:center;vertical-align:middle;line-height:1.25}
.pkt-table thead th{background:#ffc000;font-weight:800;font-size:11px}
.pkt-table thead th.pkt-sep,.pkt-table td.pkt-sep{width:8px;min-width:8px;padding:0;background:#bfbfbf}
.pkt-table tbody td{height:38px}
.pkt-kmi{width:46px}
.pkt-cat{width:30px;padding:2px!important}
.pkt-catbox{display:flex;align-items:center;justify-content:center;min-height:34px;color:#fff;font-weight:800;font-size:12px}
.pkt-catbox.pkt-kai{background:#fff;color:#000;font-size:10px}
.pkt-name{text-align:left!important;font-weight:700;min-width:190px}
.pkt-unit{color:#1f4e9c;font-weight:600;min-width:56px}
.pkt-num{font-weight:700;min-width:54px}
.pkt-target{font-weight:700;color:#1f6fc2;min-width:58px}
.pkt-ok{color:#14a44d!important;font-weight:800}
.pkt-ko{color:#e11d1d!important;font-weight:800}
.pkt-link{color:#1f6fc2;text-decoration:underline;font-size:14px}
.pkt-arrow{font-size:16px;font-weight:900;width:56px}
.pkt-lead{width:64px;min-width:64px;background:#fafafa}
.pkt-lead input{width:16px;height:16px;cursor:pointer;vertical-align:middle}
.pkt-warn{display:inline-block;margin-left:4px;color:#b45309;font-weight:900;cursor:help}
.pkt-actions{white-space:nowrap;width:112px;min-width:112px;padding:3px 4px!important;background:#fafafa}
.pkt-actions button{display:inline-block;width:23px;height:23px;padding:0;margin:0 1px;border:0;border-radius:6px;background:transparent;color:#4b5563;cursor:pointer;text-align:center;line-height:1;vertical-align:middle}
.pkt-actions button svg{display:inline-block;vertical-align:middle}
.pkt-actions button:hover:not(:disabled){background:#e5e7eb;color:#111}
.pkt-actions button:disabled{opacity:.3;cursor:default}
.pkt-actions button.pkt-del{color:#dc2626}
.pkt-actions button.pkt-del:hover{background:#fee2e2}
.pkt-edit tbody tr:hover td:not(.pkt-sep):not(.pkt-cat):not(.pkt-actions){background:#fffbea}
.pkt-skip td:not(.pkt-lead){opacity:.38}
.pkt-empty{height:60px!important;color:#6b7280;font-style:italic}
.pkt-legend{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:2px 18px;margin-top:8px;font-size:11px;font-weight:700}
`

export const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm'

export function EconomicIcon() {
  return (
    <svg width="28" height="27" viewBox="0 0 28 27" fill="none" stroke="#111" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="20" cy="8" r="6.2" />
      <path d="M20 5v6M22.2 6.3c-.5-.7-1.3-1-2.2-1s-2 .5-2 1.6c0 2.3 4.4 1.3 4.4 3.6 0 1.1-1.1 1.6-2.3 1.6-.9 0-1.8-.4-2.3-1.1" strokeWidth="1.1" />
      <path d="M1 19.5l4.2-2.6c.8-.5 1.7-.7 2.6-.7H15c1.2 0 2 1 1.7 2-.2.8-.9 1.3-1.8 1.3h-4.6" />
      <path d="M8.3 21.2l3.8-.1c.9 0 1.7-.3 2.4-.9l5.2-4.4c.8-.7 1.9-.5 2.5.3.5.7.3 1.6-.3 2.2l-6.1 5.6c-.6.5-1.3.8-2.1.8H5.3L1 24.7" />
    </svg>
  )
}

export function BarsIcon() {
  return (
    <svg width="28" height="27" viewBox="0 0 28 27" fill="#111" aria-hidden="true">
      <rect x="2" y="17" width="4.2" height="8" rx=".6" />
      <rect x="9" y="12" width="4.2" height="13" rx=".6" />
      <rect x="16" y="7" width="4.2" height="18" rx=".6" />
      <rect x="23" y="2" width="4.2" height="23" rx=".6" />
    </svg>
  )
}

export function KmiIcon({ type }) {
  if (type === 'economico') return <EconomicIcon />
  if (type === 'grafico') return <BarsIcon />
  return null
}

export function errorText(err, fallback) {
  const detail = err && err.response && err.response.data ? err.response.data.detail : null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) return detail.map(item => item.msg).filter(Boolean).join(' · ')
  return fallback
}

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-xl w-full ${wide ? 'max-w-6xl' : 'max-w-3xl'} max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <div className="bg-primary text-white px-5 py-3 rounded-t-xl flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="text-xs opacity-80 truncate">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Toggle({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${active ? 'bg-primary text-white border-primary' : 'bg-white text-gray-700 border-warm-border hover:border-primary'}`}
    >
      {children}
    </button>
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  )
}

export function KpiGrid({ righe, config, title, ariaLabel, emptyText, renderActions, lead }) {
  const anni = annoStorici(config)
  const mese = meseLabel(config)
  const anno = String(config.anno_corrente)
  const precedente = String(config.anno_corrente - 1)
  const rimandoSpan = anni.length + 7
  const totalCols = 12 + anni.length + (lead ? 1 : 0) + (renderActions ? 1 : 0)
  return (
    <div className="pkt-scroll">
      <style>{KPI_CSS}</style>
      <div className="pkt-frame">
        <div className="pkt-title">{title}</div>
        <table className={`pkt-table ${renderActions ? 'pkt-edit' : ''}`} aria-label={ariaLabel}>
          <thead>
            <tr>
              {lead && <th rowSpan={2} className="pkt-lead">{lead.header}</th>}
              <th rowSpan={2} className="pkt-kmi">KMI</th>
              <th rowSpan={2} colSpan={2}>KPI/KAI</th>
              <th rowSpan={2}>Measure Unit</th>
              <th colSpan={anni.length} aria-hidden="true" />
              <th rowSpan={2} className="pkt-sep" aria-hidden="true" />
              <th colSpan={2}>YTD {mese}</th>
              <th rowSpan={2} className="pkt-sep" aria-hidden="true" />
              <th rowSpan={2}>Target YTD {mese}</th>
              <th rowSpan={2}>TGT {anno}</th>
              <th rowSpan={2}>Vision {config.vision_anno}</th>
              <th rowSpan={2}>Better IF</th>
              {renderActions && <th rowSpan={2} className="pkt-actions"><span className="sr-only">Azioni</span></th>}
            </tr>
            <tr>
              {anni.map(year => <th key={year}>{year}</th>)}
              <th>{precedente}</th>
              <th>{anno}</th>
            </tr>
          </thead>
          <tbody>
            {righe.length === 0 && (
              <tr>
                <td colSpan={totalCols} className="pkt-empty">{emptyText}</td>
              </tr>
            )}
            {righe.map((row, index) => {
              const categoria = categoriaInfo(row.categoria)
              const status = ytdStatus(row, config)
              const href = row.rimando ? safeHref(row.rimando.url) : null
              const decimali = row.decimali
              const unita = row.unita
              const valori = row.valori_anni || {}
              const ytd = row.ytd || {}
              return (
                <tr key={row._id} className={lead && lead.isSkipped && lead.isSkipped(row, index) ? 'pkt-skip' : undefined}>
                  {lead && <td className="pkt-lead">{lead.cell(row, index)}</td>}
                  <td className="pkt-kmi"><div className="flex items-center justify-center"><KmiIcon type={row.kmi_icona} /></div></td>
                  <td className="pkt-cat">
                    {row.tipo === 'KAI'
                      ? <div className="pkt-catbox pkt-kai">KAI</div>
                      : categoria && <div className="pkt-catbox" style={{ backgroundColor: categoria.color }} title={categoria.label}>{categoria.id}</div>}
                  </td>
                  <td className="pkt-name">{row.nome}</td>
                  <td className="pkt-unit">{unita}</td>
                  {row.rimando ? (
                    <td colSpan={rimandoSpan}>
                      {href
                        ? <a href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer" className="pkt-link">{row.rimando.testo}</a>
                        : <span className="pkt-link">{row.rimando.testo}</span>}
                    </td>
                  ) : (
                    <>
                      {anni.map(year => <td key={year} className="pkt-num">{formatNumber(valori[year], decimali, unita)}</td>)}
                      <td className="pkt-sep" />
                      <td className="pkt-num">{formatNumber(ytd[precedente], decimali, unita)}</td>
                      <td className={`pkt-num ${status === 'ok' ? 'pkt-ok' : status === 'ko' ? 'pkt-ko' : ''}`}>{formatNumber(ytd[anno], decimali, unita)}</td>
                      <td className="pkt-sep" />
                      <td className="pkt-target">{formatNumber(row.target_ytd ? row.target_ytd[anno] : null, decimali, unita)}</td>
                      <td className="pkt-target">{formatNumber(row.target_anno ? row.target_anno[anno] : null, decimali, unita)}</td>
                      <td className="pkt-target">{formatNumber(row.vision, decimali, unita)}</td>
                    </>
                  )}
                  <td className="pkt-arrow" aria-label={row.direzione === 'giu' ? 'Meglio se più basso' : 'Meglio se più alto'}>{row.direzione === 'giu' ? '↓' : '↑'}</td>
                  {renderActions && <td className="pkt-actions">{renderActions(row, index)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="pkt-legend">
        <span className="pkt-ok">GREEN → BETTER THAN TARGET YTD</span>
        <span className="pkt-ko">RED → WORSE THAN TARGET YTD</span>
      </div>
    </div>
  )
}
