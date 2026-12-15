import { Link } from 'react-router-dom'
import { usePillars } from '../hooks/usePillars'

const COLUMNS = [
  { key: 'AM', label: 'AM', name: 'AUTONOMOUS MAINTENANCE', color: '#c2570c', match: ['AM'] },
  { key: 'PM', label: 'PM', name: 'PLANNED MAINTENANCE', color: '#1d3f8f', match: ['PM'] },
  { key: 'FI', label: 'FI', name: 'FOCUSED IMPROVEMENT', color: '#23813f', match: ['FI'] },
  { key: 'TE', label: 'T&E', name: 'TRAINING & EDUCATION', color: '#7a4a21', match: ['TE', 'T&E'] },
  { key: 'QM', label: 'QM', name: 'QUALITY MAINTENANCE', color: '#6b2fa0', match: ['QM'] },
  { key: 'EEM', label: 'EEM', name: 'EARLY EQUIPMENT MANAGEMENT', color: '#56616d', match: ['EEM'] },
  { key: 'EPM', label: 'EPM', name: 'EARLY PRODUCT MANAGEMENT', color: '#56616d', match: ['EPM'] },
  { key: 'S', label: 'S', name: 'SAFETY', color: '#c42626', match: ['SAF', 'S'] },
  { key: 'TO', label: 'TO', name: 'TPM OFFICE', color: '#0f7f90', match: ['TO'] },
  { key: 'LF', label: 'LF', name: 'LOGISTIC', color: '#1f1f1f', match: ['L', 'LF'] },
  { key: 'E2E', label: 'E2E', name: 'E2E VALUE CHAIN', color: '#2f4bd6', match: ['E2E'] },
  { key: 'E', label: 'E', name: 'ENVIRONMENT', color: '#4f7d0e', match: ['ENV', 'E'] },
]

const COST = { key: 'COST', label: 'COST DEPLOYMENT', name: 'COST DEPLOYMENT', color: '#9a7524', match: ['COST'] }

const normalize = value => String(value || '').trim().toUpperCase()

function findPillar(pillars, definition) {
  return pillars.find(item => item.attivo !== false && definition.match.includes(normalize(item.sigla)))
}

function Roof() {
  return (
    <svg className="pt-roof" viewBox="0 0 1000 200" role="img" aria-label="Hoshin Kanri" preserveAspectRatio="xMidYMid meet">
      <path d="M12 196 L500 10 L988 196 Z" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M70 182 L500 40 L930 182 Z" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" strokeLinejoin="round" />
      <g transform="translate(500 100)">
        <circle r="27" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
        <circle r="20" fill="none" stroke="#c9a24a" strokeWidth="1.5" />
        <path d="M0 -15 L3.6 -3.6 L15 0 L3.6 3.6 L0 15 L-3.6 3.6 L-15 0 L-3.6 -3.6 Z" fill="#2b1d12" />
        <circle r="2.4" fill="#c9a24a" />
      </g>
      <text x="500" y="164" textAnchor="middle" fontSize="20" fontWeight="700" fill="#0f172a" letterSpacing="8" fontFamily="Inter, system-ui, sans-serif">HOSHIN KANRI</text>
    </svg>
  )
}

function Column({ definition, pillar }) {
  const active = Boolean(pillar)
  const body = (
    <>
      <span className="pt-cap" aria-hidden="true" />
      <span className="pt-shaft">
        <span className="pt-icon-wrap">
          {pillar?.icon_image
            ? <img src={pillar.icon_image} alt="" className="pt-icon" onError={event => { event.currentTarget.style.display = 'none' }} />
            : <span className="pt-icon-fallback" aria-hidden="true">{definition.label.slice(0, 1)}</span>}
        </span>
        <span className="pt-sigla">{definition.label}</span>
        <span className="pt-name">{definition.name}</span>
        <span className="pt-open" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3l5 5-5 5" /></svg>
        </span>
      </span>
      <span className="pt-foot" aria-hidden="true" />
    </>
  )
  const style = { '--accent': definition.color }
  if (active) {
    return (
      <Link to={`/pillars/${pillar._id}`} aria-label={`Apri Pillar ${pillar.sigla} · ${pillar.label}`} className="pt-col pt-on" style={style}>
        {body}
      </Link>
    )
  }
  return (
    <span className="pt-col pt-off" role="img" aria-label={`${definition.name}: non configurato`} title="Non configurato" style={style}>
      {body}
    </span>
  )
}

function CostBeam({ pillar }) {
  const body = (
    <>
      <span className="pt-dot pt-dot-gold" aria-hidden="true" />
      <span>COST DEPLOYMENT</span>
    </>
  )
  return pillar
    ? <Link to={`/pillars/${pillar._id}`} aria-label={`Apri Pillar ${pillar.sigla} · ${pillar.label}`} className="pt-beam pt-on">{body}</Link>
    : <span className="pt-beam pt-off" title="Non configurato">{body}</span>
}

const CSS = `
.pillar-temple{max-width:1220px;margin:0;color:#0f172a;font-family:Inter,system-ui,sans-serif}
.pillar-temple *{box-sizing:border-box}
.pt-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:16px}
.pt-head h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.4px;color:#0f172a}
.pt-head p{margin:2px 0 0;font-size:13px;color:#64748b}
.pt-count{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border:1px solid #e2e8f0;border-radius:999px;background:#fff;font-size:12px;font-weight:600;color:#334155}
.pt-count i{width:7px;height:7px;border-radius:999px;background:#16a34a;box-shadow:0 0 0 3px rgba(22,163,74,.15)}
.pt-stage{position:relative;padding:32px 44px 36px;border-radius:16px;border:1px solid #e2e8f0;background:#ffffff;box-shadow:0 1px 2px rgba(15,23,42,.04),0 12px 32px -16px rgba(15,23,42,.12)}
.pt-roof-link{display:block;border-radius:12px;transition:transform .2s ease}
.pt-roof-link:hover{transform:translateY(-2px)}
.pt-roof-link:focus-visible{outline:2px solid #c9a24a;outline-offset:4px}
.pt-roof{display:block;width:100%;height:auto;filter:drop-shadow(0 10px 14px rgba(15,23,42,.06))}
.pt-beam,.pt-band{display:flex;align-items:center;justify-content:center;gap:10px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;font-size:12px;font-weight:700;letter-spacing:.18em;color:#0f172a;text-decoration:none;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.pt-beam{margin-top:6px;padding:11px 16px}
.pt-band-digital{margin:6px 16px 0;padding:9px 16px;color:#334155;background:#f8fafc}
.pt-dot{width:10px;height:10px;border-radius:999px}
.pt-dot-gold{background:#c9a24a;box-shadow:0 0 0 4px rgba(201,162,74,.18)}
.pt-dot-blue{background:#2563eb;box-shadow:0 0 0 4px rgba(37,99,235,.15)}
.pt-beam.pt-on{transition:border-color .18s ease,box-shadow .18s ease}
.pt-beam.pt-on:hover{border-color:#c9a24a;box-shadow:0 8px 20px -12px rgba(154,117,36,.5)}
.pt-beam.pt-on:focus-visible{outline:2px solid #c9a24a;outline-offset:2px}
.pt-beam.pt-off{color:#94a3b8;cursor:not-allowed}
.pt-row{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(6px,1vw,14px);margin:14px 24px 0;align-items:stretch}
.pt-col{--accent:#64748b;position:relative;display:flex;flex-direction:column;min-height:400px;text-decoration:none;color:#0f172a;transition:transform .22s cubic-bezier(.2,.7,.2,1)}
.pt-cap{display:block;height:8px;margin:0 -4px;border:1px solid #e2e8f0;border-bottom:0;border-radius:6px 6px 0 0;background:#fff}
.pt-foot{display:block;height:8px;margin:0 -4px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 6px 6px;background:#fff}
.pt-shaft{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 4px 14px;border:1px solid #e2e8f0;border-radius:4px;background:linear-gradient(90deg,#f8fafc 0%,#ffffff 30%,#ffffff 70%,#f8fafc 100%);box-shadow:0 1px 2px rgba(15,23,42,.04);transition:border-color .22s ease,box-shadow .22s ease}
.pt-shaft::before{content:"";position:absolute;left:-1px;right:-1px;top:-1px;height:3px;border-radius:4px 4px 0 0;background:var(--accent)}
.pt-icon-wrap{display:flex;align-items:center;justify-content:center;width:clamp(34px,3.4vw,46px);height:clamp(34px,3.4vw,46px);border-radius:999px;background:#fff;box-shadow:0 0 0 1px #e2e8f0,0 4px 10px -4px rgba(15,23,42,.18);flex-shrink:0;overflow:hidden}
.pt-icon{width:100%;height:100%;object-fit:contain}
.pt-icon-fallback{display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:color-mix(in srgb,var(--accent) 10%,#fff);color:var(--accent);font-size:15px;font-weight:700}
.pt-sigla{font-weight:700;font-size:clamp(12px,1.15vw,15px);letter-spacing:.02em;line-height:1;color:var(--accent)}
.pt-name{flex:1;display:flex;align-items:center;justify-content:center;max-height:240px;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-weight:600;font-size:clamp(10px,.9vw,12px);letter-spacing:.14em;line-height:1.35;color:#475569}
.pt-open{display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;background:var(--accent);color:#fff;opacity:0;transform:translateY(4px);transition:opacity .18s ease,transform .18s ease}
.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:translateY(-6px);outline:none}
.pt-col.pt-on:hover .pt-shaft,.pt-col.pt-on:focus-visible .pt-shaft{border-color:color-mix(in srgb,var(--accent) 45%,#e2e8f0);box-shadow:0 18px 30px -16px color-mix(in srgb,var(--accent) 55%,transparent)}
.pt-col.pt-on:hover .pt-open,.pt-col.pt-on:focus-visible .pt-open{opacity:1;transform:none}
.pt-col.pt-on:focus-visible .pt-shaft{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--accent)}
.pt-col.pt-off{cursor:not-allowed}
.pt-col.pt-off .pt-shaft{background:#f8fafc;box-shadow:none}
.pt-col.pt-off .pt-shaft::before{background:#e2e8f0}
.pt-col.pt-off .pt-icon-wrap{opacity:.45;filter:grayscale(1)}
.pt-col.pt-off .pt-sigla,.pt-col.pt-off .pt-name{color:#cbd5e1}
.pt-stylobate{margin-top:10px}
.pt-band-5s{margin:0 12px;padding:8px 16px;background:#f8fafc;color:#334155}
.pt-band-pcs{margin:6px 0 0;padding:11px 16px;border-color:#2b1d12;background:#2b1d12;color:#fff;letter-spacing:.12em}
.pt-band-pcs b{color:#e2c47a;font-weight:800}
.pillar-list{display:none}
@media(max-width:900px){
  .pt-stage{display:none}
  .pillar-list{display:block}
}
.pillar-item{--accent:#64748b;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #e2e8f0;border-left:3px solid var(--accent);border-radius:10px;background:#fff;margin-top:8px;text-decoration:none;color:#0f172a;min-height:56px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.pillar-item .pt-icon{width:32px;height:32px;border-radius:999px}
.pillar-item .item-sigla{font-weight:700;font-size:14px;min-width:46px;color:var(--accent)}
.pillar-item .item-name{font-size:13px;color:#475569;overflow-wrap:anywhere}
.pillar-item.pt-off{opacity:.5;cursor:not-allowed}
.pillar-item.pt-on:hover,.pillar-item.pt-on:focus-visible{border-color:var(--accent);outline:none}
@media(prefers-reduced-motion:reduce){.pt-col,.pt-open,.pt-roof-link{transition:none}.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:none}}
`

export default function PillarListPage() {
  const { pillars, loading } = usePillars(true)
  const items = Array.isArray(pillars) ? pillars : []
  const costPillar = findPillar(items, COST)
  const matched = new Set()
  COLUMNS.forEach(column => { const found = findPillar(items, column); if (found) matched.add(found._id) })
  if (costPillar) matched.add(costPillar._id)
  const others = items.filter(item => item.attivo !== false && !matched.has(item._id))
  const activeCount = COLUMNS.filter(column => findPillar(items, column)).length + (costPillar ? 1 : 0)

  return (
    <div className="pillar-temple" data-layout="pillar-temple-v4">
      <style>{CSS}</style>
      <div className="pt-head">
        <div>
          <h1>Pillars TPM</h1>
          <p>Lindt Performance Way · seleziona un pilastro per aprirlo</p>
        </div>
        {!loading && <span className="pt-count"><i aria-hidden="true" />{activeCount} pilastri attivi</span>}
      </div>
      {loading ? (
        <p role="status" className="text-sm text-gray-500">Caricamento pilastri...</p>
      ) : (
        <>
          <div className="pt-stage">
            <Link to="/pillars/hoshin" className="pt-roof-link" aria-label="Apri Hoshin Kanri"><Roof /></Link>
            <CostBeam pillar={costPillar} />
            <div className="pt-band pt-band-digital"><span className="pt-dot pt-dot-blue" aria-hidden="true" />DIGITAL OPERATIONS</div>
            <div className="pt-row" role="list">
              {COLUMNS.map(column => (
                <div role="listitem" key={column.key} style={{ display: 'contents' }}>
                  <Column definition={column} pillar={findPillar(items, column)} />
                </div>
              ))}
            </div>
            <div className="pt-stylobate">
              <div className="pt-band pt-band-5s">5S</div>
              <div className="pt-band pt-band-pcs"><b>PCS</b>PERFORMANCE CONTROL SYSTEM</div>
            </div>
          </div>
          <div className="pillar-list" role="list">
            {[...COLUMNS, COST].map(definition => {
              const pillar = findPillar(items, definition)
              const body = (
                <>
                  {pillar?.icon_image && <img src={pillar.icon_image} alt="" className="pt-icon" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />}
                  <span className="item-sigla">{definition.label === 'COST DEPLOYMENT' ? 'COST' : definition.label}</span>
                  <span className="item-name">{definition.name}</span>
                </>
              )
              const style = { '--accent': definition.color }
              return pillar
                ? <Link key={definition.key} role="listitem" to={`/pillars/${pillar._id}`} className="pillar-item pt-on" style={style}>{body}</Link>
                : <span key={definition.key} role="listitem" className="pillar-item pt-off" title="Non configurato" style={style}>{body}</span>
            })}
          </div>
          {others.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold text-gray-600 mb-2">Altri pilastri</h2>
              {others.map(item => (
                <Link key={item._id} to={`/pillars/${item._id}`} className="pillar-item pt-on">
                  {item.icon_image && <img src={item.icon_image} alt="" className="pt-icon" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />}
                  <span className="item-sigla">{item.sigla}</span>
                  <span className="item-name">{item.label}</span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
