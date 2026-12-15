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

const COST = { key: 'COST', label: 'COST DEPLOYMENT', name: 'COST DEPLOYMENT', color: '#7a5a14', match: ['COST'] }

const normalize = value => String(value || '').trim().toUpperCase()

function findPillar(pillars, definition) {
  return pillars.find(item => item.attivo !== false && definition.match.includes(normalize(item.sigla)))
}

function Defs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pt-marble" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf9" />
          <stop offset="1" stopColor="#ebe3d2" />
        </linearGradient>
        <linearGradient id="pt-marble-h" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9cfba" />
          <stop offset=".35" stopColor="#fffdf9" />
          <stop offset=".65" stopColor="#f8f3e8" />
          <stop offset="1" stopColor="#d2c7af" />
        </linearGradient>
        <linearGradient id="pt-tympanum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f1e4" />
          <stop offset="1" stopColor="#e6dbc3" />
        </linearGradient>
        <linearGradient id="pt-cornice" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ddd2bb" />
        </linearGradient>
        <linearGradient id="pt-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f1d998" />
          <stop offset=".5" stopColor="#b8913a" />
          <stop offset="1" stopColor="#7d5f17" />
        </linearGradient>
        <radialGradient id="pt-medal" cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#efe6d3" />
        </radialGradient>
      </defs>
    </svg>
  )
}

function Roof() {
  const dentils = Array.from({ length: 58 }, (_, index) => 22 + index * 16.6)
  return (
    <svg className="pt-roof" viewBox="0 0 1000 236" role="img" aria-label="Hoshin Kanri" preserveAspectRatio="xMidYMid meet">
      <polygon points="-4,208 500,8 1004,208" fill="url(#pt-cornice)" stroke="#b5a785" strokeWidth="1.5" />
      <polygon points="18,200 500,22 982,200" fill="none" stroke="#ffffff" strokeOpacity=".9" strokeWidth="1.2" />
      <polygon points="56,192 500,42 944,192" fill="url(#pt-tympanum)" stroke="#c8b994" strokeWidth="1.5" />
      <polygon points="56,192 500,42 944,192" fill="none" stroke="#000" strokeOpacity=".05" strokeWidth="10" transform="translate(0 5)" />
      <rect x="-4" y="206" width="1008" height="14" fill="url(#pt-cornice)" stroke="#b5a785" strokeWidth="1.2" />
      <rect x="6" y="220" width="988" height="12" fill="#f3ecdd" stroke="#c8b994" strokeWidth="1" />
      {dentils.map(x => <rect key={x} x={x} y="222" width="9" height="8" fill="#ddd1b6" />)}
      <g transform="translate(500 104)">
        <circle r="36" fill="none" stroke="url(#pt-gold)" strokeOpacity=".35" strokeWidth="1" />
        <circle r="30" fill="url(#pt-medal)" stroke="url(#pt-gold)" strokeWidth="3" />
        <circle r="23" fill="none" stroke="#3b2a1c" strokeOpacity=".22" strokeWidth="1" strokeDasharray="1.5 3.5" />
        <path d="M0 -21 L4.5 -4.5 L21 0 L4.5 4.5 L0 21 L-4.5 4.5 L-21 0 L-4.5 -4.5 Z" fill="#2f2117" />
        <path d="M0 -21 L4.5 -4.5 L0 0 Z M21 0 L4.5 4.5 L0 0 Z M0 21 L-4.5 4.5 L0 0 Z M-21 0 L-4.5 -4.5 L0 0 Z" fill="#6b5137" />
        <circle r="3.4" fill="url(#pt-gold)" />
      </g>
      <text x="500" y="172" textAnchor="middle" fontSize="25" fontWeight="800" fill="#2f2117" letterSpacing="9">HOSHIN KANRI</text>
      <rect x="456" y="182" width="88" height="2" rx="1" fill="url(#pt-gold)" />
    </svg>
  )
}

function Capital() {
  return (
    <svg className="pt-capital" viewBox="0 0 100 36" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="100" height="7" rx="1" fill="url(#pt-marble)" stroke="#b5a785" strokeWidth=".7" />
      <path d="M8 7 H92 Q88 15 84 20 H16 Q12 15 8 7 Z" fill="url(#pt-marble-h)" stroke="#b5a785" strokeWidth=".7" />
      <circle cx="13" cy="18" r="9.5" fill="url(#pt-marble)" stroke="#b5a785" strokeWidth=".7" />
      <path d="M13 18 m-6 0 a6 6 0 1 1 6 6 a4 4 0 1 1 -4 -4 a2 2 0 1 1 2 2" fill="none" stroke="#a8996f" strokeWidth=".8" />
      <circle cx="87" cy="18" r="9.5" fill="url(#pt-marble)" stroke="#b5a785" strokeWidth=".7" />
      <path d="M87 18 m6 0 a6 6 0 1 0 -6 6 a4 4 0 1 0 4 -4 a2 2 0 1 0 -2 2" fill="none" stroke="#a8996f" strokeWidth=".8" />
      <rect x="18" y="20" width="64" height="7" fill="url(#pt-marble-h)" stroke="#b5a785" strokeWidth=".7" />
      <rect x="21" y="27" width="58" height="9" fill="url(#pt-marble-h)" stroke="#b5a785" strokeWidth=".7" />
      <line x1="21" y1="31.5" x2="79" y2="31.5" stroke="#b5a785" strokeOpacity=".6" strokeWidth=".6" />
    </svg>
  )
}

function Base() {
  return (
    <svg className="pt-basecol" viewBox="0 0 100 24" preserveAspectRatio="xMidYMin meet" aria-hidden="true" focusable="false">
      <rect x="20" y="0" width="60" height="5" fill="url(#pt-marble-h)" stroke="#b5a785" strokeWidth=".7" />
      <rect x="12" y="5" width="76" height="7" rx="3.5" fill="url(#pt-marble-h)" stroke="#b5a785" strokeWidth=".7" />
      <rect x="2" y="12" width="96" height="11" rx="1" fill="url(#pt-marble)" stroke="#b5a785" strokeWidth=".7" />
    </svg>
  )
}

function Column({ definition, pillar }) {
  const active = Boolean(pillar)
  const body = (
    <>
      <Capital />
      <span className="pt-shaft">
        <span className="pt-sigla">{definition.label}</span>
        <span className="pt-medallion">
          {pillar?.icon_image
            ? <img src={pillar.icon_image} alt="" className="pt-icon" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />
            : <span className="pt-icon-empty" aria-hidden="true" />}
        </span>
        <span className="pt-name">{definition.name}</span>
        <span className="pt-open" aria-hidden="true">Apri</span>
      </span>
      <Base />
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
      <span className="pt-coin" aria-hidden="true" />
      <span className="pt-beam-text pt-beam-gold">COST DEPLOYMENT</span>
    </>
  )
  return pillar
    ? <Link to={`/pillars/${pillar._id}`} aria-label={`Apri Pillar ${pillar.sigla} · ${pillar.label}`} className="pt-beam pt-beam-cost pt-on">{body}</Link>
    : <span className="pt-beam pt-beam-cost pt-off" title="Non configurato">{body}</span>
}

function DigitalBeam() {
  return (
    <div className="pt-beam pt-beam-digital">
      <span className="pt-chip" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </svg>
      </span>
      <span className="pt-beam-text">DIGITAL OPERATIONS</span>
    </div>
  )
}

const CSS = `
.pillar-temple{max-width:1220px;margin:0;color:#1f2937}
.pillar-temple *{box-sizing:border-box}
.pt-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:16px}
.pt-head h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.4px;color:#2b1d12}
.pt-head p{margin:2px 0 0;font-size:13px;color:#6b6257}
.pt-count{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border:1px solid #e3d8bf;border-radius:999px;background:#fffdf8;font-size:12px;font-weight:600;color:#5c4a33}
.pt-count i{width:8px;height:8px;border-radius:999px;background:#23813f;box-shadow:0 0 0 3px rgba(35,129,63,.15)}
.pt-stage{position:relative;overflow:hidden;padding:28px 40px 30px;border-radius:20px;border:1px solid #e6dcc6;background:radial-gradient(90% 70% at 50% 0%,#fffdf8 0%,#f7f1e4 55%,#efe6d2 100%);box-shadow:0 1px 0 #fff inset,0 24px 48px -30px rgba(59,42,28,.45),0 2px 6px rgba(59,42,28,.06)}
.pt-stage::before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(140,115,70,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(140,115,70,.05) 1px,transparent 1px);background-size:28px 28px;mask-image:radial-gradient(80% 70% at 50% 40%,#000 30%,transparent 85%);-webkit-mask-image:radial-gradient(80% 70% at 50% 40%,#000 30%,transparent 85%);pointer-events:none}
.pt-stage::after{content:"";position:absolute;left:10%;right:10%;bottom:-40px;height:80px;background:radial-gradient(50% 50% at 50% 50%,rgba(59,42,28,.18),transparent 70%);pointer-events:none}
.pt-temple{position:relative;z-index:1}
.pt-roof-link{display:block;border-radius:10px;transition:filter .2s ease}
.pt-roof-link:hover{filter:brightness(1.02)}
.pt-roof-link:focus-visible{outline:2px solid #b8913a;outline-offset:4px}
.pt-roof{display:block;width:100%;height:auto;filter:drop-shadow(0 8px 10px rgba(59,42,28,.16))}
.pt-beam{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;padding:10px 18px;border:1px solid #c3b48f;border-top-color:#d8ccad;text-decoration:none;color:#3b2a1c;font-weight:800;font-size:13px;letter-spacing:.2em;background:linear-gradient(180deg,#fffefb 0%,#f3ecdc 60%,#e7dcc3 100%);box-shadow:0 1px 0 #fff inset,0 8px 14px -10px rgba(59,42,28,.5)}
.pt-beam-cost{margin:-2px 0 0;border-radius:0}
.pt-beam-digital{margin:4px 14px 0;padding:8px 18px;font-size:12px;color:#334155;background:linear-gradient(180deg,#fdfcf9 0%,#eef0ee 100%);border-color:#c9c3b0}
.pt-beam-text{position:relative;z-index:1}
.pt-beam-gold{background:linear-gradient(180deg,#a67c1c,#6b4c10);-webkit-background-clip:text;background-clip:text;color:transparent}
.pt-coin{width:22px;height:22px;border-radius:999px;background:radial-gradient(circle at 35% 30%,#f6e2a6,#b8913a 58%,#7d5f17);box-shadow:0 1px 2px rgba(0,0,0,.3),inset 0 0 0 2px rgba(255,255,255,.35)}
.pt-chip{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:7px;background:#1e3a8a;color:#fff;box-shadow:0 2px 6px -2px rgba(30,58,138,.6)}
.pt-beam-cost.pt-on{cursor:pointer;transition:box-shadow .18s ease,background .18s ease}
.pt-beam-cost.pt-on:hover{background:linear-gradient(180deg,#fff 0%,#f6edd6 60%,#ebdfc2 100%);box-shadow:0 1px 0 #fff inset,0 12px 20px -10px rgba(122,90,20,.55)}
.pt-beam-cost.pt-on:focus-visible{outline:2px solid #b8913a;outline-offset:2px}
.pt-beam.pt-off{opacity:.45;filter:grayscale(1);cursor:not-allowed}
.pt-row{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(6px,.9vw,12px);margin:10px 20px 0;align-items:stretch}
.pt-col{--accent:#56616d;position:relative;display:flex;flex-direction:column;min-height:420px;text-decoration:none;color:#2b3340;transition:transform .22s cubic-bezier(.2,.7,.2,1),filter .22s ease}
.pt-capital,.pt-basecol{display:block;width:calc(100% + 8px);margin:0 -4px;height:auto;flex-shrink:0}
.pt-shaft{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:10px;margin:-1px 6px;padding:16px 2px 12px;border-left:1px solid #c7ba98;border-right:1px solid #c7ba98;background:linear-gradient(90deg,#d3c8b0 0%,#efe8d8 14%,#fffefa 42%,#fbf7ee 58%,#e9e1cd 84%,#cbbfa5 100%)}
.pt-shaft::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(110,88,50,.075) 0 1px,transparent 1px 7px,rgba(255,255,255,.35) 7px 8px,transparent 8px 12px);pointer-events:none}
.pt-shaft::after{content:"";position:absolute;left:-1px;right:-1px;top:0;height:3px;background:var(--accent);box-shadow:0 1px 4px -1px var(--accent)}
.pt-sigla{position:relative;z-index:1;margin-top:2px;font-weight:800;font-size:clamp(12px,1.25vw,17px);letter-spacing:.02em;line-height:1;color:var(--accent);text-shadow:0 1px 0 #fff}
.pt-medallion{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;width:clamp(34px,3.6vw,48px);height:clamp(34px,3.6vw,48px);border-radius:999px;background:#fff;box-shadow:0 0 0 2px #fff,0 0 0 3px color-mix(in srgb,var(--accent) 55%,transparent),0 6px 12px -6px rgba(0,0,0,.45);flex-shrink:0}
.pt-icon{width:88%;height:88%;object-fit:contain;border-radius:999px}
.pt-icon-empty{width:38%;height:38%;border-radius:999px;background:color-mix(in srgb,var(--accent) 22%,#fff)}
.pt-name{position:relative;z-index:1;flex:1;display:flex;align-items:center;justify-content:center;max-height:250px;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-weight:700;font-size:clamp(10px,.95vw,13px);letter-spacing:.12em;line-height:1.3;color:#2f3742}
.pt-open{position:relative;z-index:1;padding:2px 8px;border-radius:999px;background:var(--accent);color:#fff;font-size:10px;font-weight:700;letter-spacing:.06em;opacity:0;transform:translateY(4px);transition:opacity .18s ease,transform .18s ease}
.pt-on:hover,.pt-on:focus-visible{outline:none}
.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:translateY(-6px);filter:drop-shadow(0 16px 12px rgba(59,42,28,.25))}
.pt-col.pt-on:hover .pt-open,.pt-col.pt-on:focus-visible .pt-open{opacity:1;transform:none}
.pt-col.pt-on:focus-visible .pt-shaft{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--accent)}
.pt-col.pt-off{cursor:not-allowed}
.pt-col.pt-off .pt-shaft,.pt-col.pt-off .pt-capital,.pt-col.pt-off .pt-basecol{opacity:.45;filter:grayscale(1)}
.pt-col.pt-off .pt-shaft::after{background:#c9c1ae;box-shadow:none}
.pt-col.pt-off .pt-sigla,.pt-col.pt-off .pt-name{color:#9b9384}
.pt-stylobate{margin-top:4px}
.pt-step{display:flex;align-items:center;justify-content:center;border:1px solid #c3b48f;border-top-color:#dbcfb1;background:linear-gradient(180deg,#fffefb,#e9dfc8);box-shadow:0 1px 0 #fff inset,0 3px 6px -3px rgba(59,42,28,.3);font-weight:800;color:#3b2a1c;letter-spacing:.18em}
.pt-step-5s{margin:0 8px;height:28px;font-size:13px}
.pt-step-pcs{margin:3px -6px 0;height:34px;font-size:13px;letter-spacing:.08em;color:#fff;border-color:#2b1d12;background:linear-gradient(180deg,#4a3424,#2b1d12);box-shadow:0 1px 0 rgba(255,255,255,.12) inset,0 10px 18px -10px rgba(43,29,18,.8)}
.pt-step-pcs b{color:#e2c47a;font-weight:800;margin-right:6px}
.pt-step-floor{margin:3px -16px 0;height:10px;border-radius:0 0 4px 4px;background:linear-gradient(180deg,#e9dfc8,#d8cbaf)}
.pillar-list{display:none}
@media(max-width:900px){
  .pt-stage{display:none}
  .pillar-list{display:block}
}
.pillar-item{--accent:#56616d;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #e3d8bf;border-left:4px solid var(--accent);border-radius:10px;background:#fffdf8;margin-top:8px;text-decoration:none;color:#1f2937;min-height:56px;box-shadow:0 1px 2px rgba(59,42,28,.05)}
.pillar-item .pt-icon{width:32px;height:32px;box-shadow:0 0 0 1px var(--accent)}
.pillar-item .item-sigla{font-weight:800;font-size:15px;min-width:46px;color:var(--accent)}
.pillar-item .item-name{font-size:13px;color:#4b5563;overflow-wrap:anywhere}
.pillar-item.pt-off{opacity:.45;filter:grayscale(1);cursor:not-allowed}
.pillar-item.pt-on:hover,.pillar-item.pt-on:focus-visible{border-color:var(--accent);outline:none;background:#fff}
@media(prefers-reduced-motion:reduce){.pt-col,.pt-open{transition:none}.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:none}}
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
    <div className="pillar-temple" data-layout="pillar-temple-v3">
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
          <Defs />
          <div className="pt-stage">
            <div className="pt-temple">
              <Link to="/pillars/hoshin" className="pt-roof-link" aria-label="Apri Hoshin Kanri"><Roof /></Link>
              <CostBeam pillar={costPillar} />
              <DigitalBeam />
              <div className="pt-row" role="list">
                {COLUMNS.map(column => (
                  <div role="listitem" key={column.key} style={{ display: 'contents' }}>
                    <Column definition={column} pillar={findPillar(items, column)} />
                  </div>
                ))}
              </div>
              <div className="pt-stylobate">
                <div className="pt-step pt-step-5s">5S</div>
                <div className="pt-step pt-step-pcs"><b>PCS</b>Performance Control System</div>
                <div className="pt-step pt-step-floor" aria-hidden="true" />
              </div>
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
