import { useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ClipboardList, Users } from 'lucide-react'
import { usePillars } from '../hooks/usePillars'
import TempioIcon from '../components/TempioIcon'
import MasterplanTab from '../components/masterplan/MasterplanTab'
import SteeringTab from '../components/masterplan/SteeringTab'

const COLUMNS = [
  { key: 'AM', label: 'AM', lines: ['AUTONOMOUS', 'MAINTENANCE'], color: '#f39200', match: ['AM'] },
  { key: 'PM', label: 'PM', lines: ['PLANNED', 'MAINTENANCE'], color: '#1d3f8f', match: ['PM'] },
  { key: 'FI', label: 'FI', lines: ['FOCUSED', 'IMPROVEMENT'], color: '#23813f', match: ['FI'] },
  { key: 'TE', label: 'T&E', lines: ['TRAINING &', 'EDUCATION'], color: '#8a5a2b', match: ['TE', 'T&E'] },
  { key: 'QM', label: 'QM', lines: ['QUALITY', 'MAINTENANCE'], color: '#7b2fa0', match: ['QM'] },
  { key: 'EEM', label: 'EEM', lines: ['EARLY EQUIPMENT', 'MANAGEMENT'], color: '#8c939b', match: ['EEM'] },
  { key: 'EPM', label: 'EPM', lines: ['EARLY PRODUCT', 'MANAGEMENT'], color: '#8c939b', match: ['EPM'] },
  { key: 'S', label: 'S', lines: ['SAFETY'], color: '#d92323', match: ['SAF', 'S'] },
  { key: 'TO', label: 'TO', lines: ['TPM', 'OFFICE'], color: '#2fb3c6', match: ['TO'] },
  { key: 'LF', label: 'LF', lines: ['LOGISTIC'], color: '#1f1f1f', match: ['L', 'LF'] },
  { key: 'E2E', label: 'E2E', lines: ['E2E VALUE', 'CHAIN'], color: '#2f4bd6', match: ['E2E'] },
  { key: 'E', label: 'E', lines: ['ENVIRONMENT'], color: '#6aa121', match: ['ENV', 'E'] },
]

const VISTE = [
  { id: 'pilastri', label: 'Pilastri', Icon: TempioIcon },
  { id: 'masterplan', label: 'Masterplan progetti', Icon: ClipboardList },
  { id: 'steering', label: 'Steering committee', Icon: Users },
]
const COST = { key: 'COST', label: 'COST', lines: ['COST DEPLOYMENT'], color: '#9a7524', match: ['COST'] }

const X0 = 40
const PITCH = 1120 / 12
const SHAFT = 70

const normalize = value => String(value || '').trim().toUpperCase()

function findPillar(pillars, definition) {
  return pillars.find(item => item.attivo !== false && definition.match.includes(normalize(item.sigla)))
}

function linkProps(label, onOpen) {
  return {
    role: 'link',
    tabIndex: 0,
    'aria-label': label,
    onClick: onOpen,
    onKeyDown: event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onOpen()
      }
    },
  }
}

function Column({ definition, index, pillar, onOpen }) {
  const cx = X0 + PITCH * (index + 0.5)
  const active = Boolean(pillar)
  const lines = definition.lines
  const props = active
    ? linkProps(`Apri Pillar ${pillar.sigla} · ${pillar.label}`, () => onOpen(pillar))
    : { 'aria-label': `${lines.join(' ')}: non configurato` }
  return (
    <g className={`pt-col ${active ? 'pt-on' : 'pt-off'}`} {...props}>
      <title>{active ? `${pillar.sigla} · ${pillar.label}` : 'Non configurato'}</title>
      <ellipse cx={cx} cy={702} rx={44} ry={4} fill="#111827" opacity=".12" />
      <rect x={cx - 42} y={240} width={84} height={10} rx={2} fill="url(#pt-band)" stroke="#9ca3af" strokeWidth=".8" />
      <rect x={cx - 40} y={250} width={80} height={18} rx={9} fill="url(#pt-shaft)" stroke="#9ca3af" strokeWidth=".8" />
      <rect x={cx - 36} y={268} width={72} height={8} fill="url(#pt-shaft)" stroke="#9ca3af" strokeWidth=".8" />
      <rect className="pt-shaft-body" x={cx - SHAFT / 2} y={276} width={SHAFT} height={404} fill="url(#pt-shaft)" stroke="#9ca3af" strokeWidth=".8" />
      {[-24, -12, 0, 12, 24].map(offset => (
        <line key={offset} x1={cx + offset} y1={282} x2={cx + offset} y2={674} stroke="#6b7280" strokeOpacity=".1" strokeWidth="1.5" />
      ))}
      <rect x={cx - 39} y={680} width={78} height={10} rx={5} fill="url(#pt-shaft)" stroke="#9ca3af" strokeWidth=".8" />
      <rect x={cx - 43} y={690} width={86} height={10} rx={1} fill="url(#pt-band)" stroke="#9ca3af" strokeWidth=".8" />
      <text x={cx} y={322} textAnchor="middle" className="pt-sigla" fill={definition.color} fontSize={definition.label.length > 2 ? 24 : 30}>{definition.label}</text>
      <circle cx={cx} cy={366} r={25} fill="#fff" stroke={definition.color} strokeWidth="2" />
      {pillar?.icon_image ? (
        <>
          <clipPath id={`pt-clip-${definition.key}`}>
            <circle cx={cx} cy={366} r={23} />
          </clipPath>
          <image href={pillar.icon_image} x={cx - 23} y={343} width={46} height={46} preserveAspectRatio="xMidYMid slice" clipPath={`url(#pt-clip-${definition.key})`} />
        </>
      ) : (
        <>
          <circle cx={cx} cy={366} r={21} fill={definition.color} />
          <text x={cx} y={372} textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800" fontFamily="Arial, Helvetica, sans-serif">{definition.label.charAt(0)}</text>
        </>
      )}
      {lines.map((line, j) => {
        const tx = cx + ((lines.length - 1) / 2 - j) * 17 - 5.5
        const ty = 404
        return <text key={line} x={tx} y={ty} transform={`rotate(90 ${tx} ${ty})`} className="pt-name">{line}</text>
      })}
    </g>
  )
}

function Temple({ items, onOpen, onHoshin }) {
  const cost = findPillar(items, COST)
  return (
    <svg className="pt-svg" viewBox="0 0 1200 800" role="group" aria-label="Tempio dei pilastri TPM">
      <defs>
        <linearGradient id="pt-shaft" x1="0" x2="1">
          <stop offset="0" stopColor="#8f959e" />
          <stop offset=".18" stopColor="#d1d5db" />
          <stop offset=".42" stopColor="#f9fafb" />
          <stop offset=".5" stopColor="#ffffff" />
          <stop offset=".72" stopColor="#e5e7eb" />
          <stop offset="1" stopColor="#9ca3af" />
        </linearGradient>
        <linearGradient id="pt-band" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#eceef1" />
          <stop offset="1" stopColor="#c9cdd3" />
        </linearGradient>
        <linearGradient id="pt-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9fafb" />
          <stop offset="1" stopColor="#d6d9de" />
        </linearGradient>
        <radialGradient id="pt-gold" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#f6e2a6" />
          <stop offset=".6" stopColor="#b8913a" />
          <stop offset="1" stopColor="#7d5f17" />
        </radialGradient>
        <filter id="pt-drop" x="-5%" y="-10%" width="110%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#111827" floodOpacity=".18" />
        </filter>
        <filter id="pt-text" x="-5%" y="-20%" width="110%" height="150%">
          <feDropShadow dx="1" dy="1.5" stdDeviation=".6" floodColor="#000" floodOpacity=".3" />
        </filter>
      </defs>

      <g className="pt-hot" {...linkProps('Apri Hoshin Kanri', onHoshin)}>
        <polygon points="60,120 600,14 1140,120" fill="url(#pt-roof)" stroke="#9ca3af" strokeWidth="1.2" filter="url(#pt-drop)" />
        <polygon points="104,114 600,24 1096,114" fill="none" stroke="#fff" strokeOpacity=".8" />
        <g transform="translate(600 52)">
          <circle r="24" fill="#fff" stroke="#111827" strokeWidth="3" />
          <circle r="17" fill="none" stroke="#111827" strokeWidth="1.5" />
          <path d="M0 -13 L3 -3 L13 0 L3 3 L0 13 L-3 3 L-13 0 L-3 -3 Z" fill="#111827" transform="rotate(45)" />
        </g>
        <text x="600" y="108" className="pt-title" fontSize="28">HOSHIN KANRI</text>
      </g>

      <g className={cost ? 'pt-hot' : 'pt-band-off'} {...(cost ? linkProps(`Apri Pillar ${cost.sigla} · ${cost.label}`, () => onOpen(cost)) : {})}>
        <rect x="50" y="124" width="1100" height="50" fill="url(#pt-band)" stroke="#9ca3af" filter="url(#pt-drop)" />
        <text x="590" y="159" className="pt-title" fontSize="26">COST DEPLOYMENT</text>
        <circle cx="800" cy="149" r="17" fill="url(#pt-gold)" stroke="#8a6514" />
      </g>

      <rect x="28" y="180" width="1144" height="54" fill="url(#pt-band)" stroke="#9ca3af" filter="url(#pt-drop)" />
      <circle cx="425" cy="207" r="19" fill="#1d6fd6" stroke="#fff" strokeWidth="2.5" />
      <rect x="416" y="199" width="18" height="12" rx="2" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M421 216 H429" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <text x="620" y="216" className="pt-title" fontSize="26">DIGITAL OPERATIONS</text>

      {COLUMNS.map((definition, index) => (
        <Column key={definition.key} definition={definition} index={index} pillar={findPillar(items, definition)} onOpen={onOpen} />
      ))}

      <rect x="28" y="704" width="1144" height="40" fill="url(#pt-band)" stroke="#9ca3af" filter="url(#pt-drop)" />
      <text x="600" y="733" className="pt-title" fontSize="24">5S</text>
      <rect x="8" y="750" width="1184" height="46" fill="url(#pt-band)" stroke="#9ca3af" filter="url(#pt-drop)" />
      <text x="600" y="782" className="pt-title" fontSize="24">PCS – Performance Control System</text>
    </svg>
  )
}

const CSS = `
.pillar-temple{max-width:1220px;margin:0;color:#111827}
.pillar-temple *{box-sizing:border-box}
.pillar-temple.pt-wide{max-width:none}
.pt-head{margin-bottom:16px}
.pt-head h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.4px;color:#111827}
.pt-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:10px;border-bottom:1px solid #e5e7eb}
.pt-tab{display:inline-flex;align-items:center;gap:8px;padding:9px 14px;margin-bottom:-1px;border:0;border-bottom:2px solid transparent;background:none;font-size:14px;font-weight:600;color:#6b7280;cursor:pointer;transition:color .15s ease,border-color .15s ease}
.pt-tab:hover{color:#111827}
.pt-tab:focus-visible{outline:2px solid #b8913a;outline-offset:-2px;border-radius:6px}
.pt-tab-on{color:#111827;border-bottom-color:#b8913a}
.pt-stage{padding:16px;border-radius:16px;border:1px solid #e5e7eb;background:#fff;box-shadow:0 1px 2px rgba(17,24,39,.04),0 12px 32px -18px rgba(17,24,39,.18)}
.pt-svg{display:block;width:100%;height:auto}
.pt-title,.pt-name,.pt-sigla{font-family:Arial,Helvetica,sans-serif;font-weight:800}
.pt-title{fill:#1f2a44;text-anchor:middle;filter:url(#pt-text)}
.pt-sigla{paint-order:stroke;stroke:#fff;stroke-width:3px;filter:url(#pt-text)}
.pt-name{fill:#1f2a44;font-size:15px;letter-spacing:.5px}
.pt-col{transition:transform .2s cubic-bezier(.2,.7,.2,1),filter .2s ease}
.pt-col.pt-on{cursor:pointer}
.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:translateY(-6px);filter:drop-shadow(0 10px 8px rgba(17,24,39,.22));outline:none}
.pt-col.pt-on:focus-visible .pt-shaft-body{stroke:#1f2a44;stroke-width:2.5}
.pt-col.pt-off{opacity:.4;filter:grayscale(1);cursor:not-allowed}
.pt-hot{cursor:pointer;transition:filter .2s ease}
.pt-hot:hover,.pt-hot:focus-visible{filter:brightness(1.04) drop-shadow(0 4px 6px rgba(17,24,39,.18));outline:none}
.pt-band-off{opacity:.5}
.pillar-list{display:none}
@media(max-width:900px){.pt-stage{display:none}.pillar-list{display:block}}
.pillar-item{--accent:#6b7280;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #e5e7eb;border-left:3px solid var(--accent);border-radius:10px;background:#fff;margin-top:8px;text-decoration:none;color:#111827;min-height:56px}
.pillar-item img{width:32px;height:32px;border-radius:999px;object-fit:contain}
.pillar-item .item-sigla{font-weight:800;font-size:15px;min-width:46px;color:var(--accent)}
.pillar-item .item-name{font-size:13px;color:#4b5563;overflow-wrap:anywhere}
.pillar-item.pt-off{opacity:.5;cursor:not-allowed}
.pillar-item.pt-on:hover,.pillar-item.pt-on:focus-visible{border-color:var(--accent);outline:none}
@media(prefers-reduced-motion:reduce){.pt-col,.pt-hot,.pt-tab{transition:none}.pt-col.pt-on:hover,.pt-col.pt-on:focus-visible{transform:none}}
`

export default function PillarListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabRefs = useRef({})
  const { pillars, loading } = usePillars(true)
  const items = Array.isArray(pillars) ? pillars : []
  const costPillar = findPillar(items, COST)
  const matched = new Set()
  COLUMNS.forEach(column => { const found = findPillar(items, column); if (found) matched.add(found._id) })
  if (costPillar) matched.add(costPillar._id)
  const others = items.filter(item => item.attivo !== false && !matched.has(item._id))
  const richiesta = searchParams.get('vista')
  const vista = VISTE.some(voce => voce.id === richiesta) ? richiesta : 'pilastri'

  const openPillar = pillar => navigate(`/pillars/${pillar._id}`)

  function apriVista(id) {
    const prossimi = new URLSearchParams(searchParams)
    if (id === 'pilastri') prossimi.delete('vista')
    else prossimi.set('vista', id)
    setSearchParams(prossimi)
  }

  function tastoTab(event, indice) {
    let destinazione = null
    if (event.key === 'ArrowRight') destinazione = (indice + 1) % VISTE.length
    else if (event.key === 'ArrowLeft') destinazione = (indice - 1 + VISTE.length) % VISTE.length
    else if (event.key === 'Home') destinazione = 0
    else if (event.key === 'End') destinazione = VISTE.length - 1
    if (destinazione === null) return
    event.preventDefault()
    apriVista(VISTE[destinazione].id)
    const nodo = tabRefs.current[VISTE[destinazione].id]
    if (nodo) nodo.focus()
  }

  return (
    <div className={`pillar-temple${vista === 'pilastri' ? '' : ' pt-wide'}`} data-layout="pillar-temple-svg">
      <style>{CSS}</style>
      <div className="pt-head">
        <h1>Pillars TPM</h1>
        <div className="pt-tabs" role="tablist" aria-label="Sezioni di Pillars TPM">
          {VISTE.map((voce, indice) => {
            const attiva = voce.id === vista
            return (
              <button
                key={voce.id}
                id={`pt-tab-${voce.id}`}
                type="button"
                role="tab"
                aria-selected={attiva}
                aria-controls={`pt-panel-${voce.id}`}
                tabIndex={attiva ? 0 : -1}
                ref={nodo => { tabRefs.current[voce.id] = nodo }}
                className={`pt-tab${attiva ? ' pt-tab-on' : ''}`}
                onClick={() => apriVista(voce.id)}
                onKeyDown={event => tastoTab(event, indice)}
              >
                <voce.Icon size={17} aria-hidden="true" />
                {voce.label}
              </button>
            )
          })}
        </div>
      </div>

      {vista === 'pilastri' && (
        <div role="tabpanel" id="pt-panel-pilastri" aria-labelledby="pt-tab-pilastri">
        {loading ? (
          <p role="status" className="text-sm text-gray-500">Caricamento pilastri...</p>
        ) : (
          <>
            <div className="pt-stage">
              <Temple items={items} onOpen={openPillar} onHoshin={() => navigate('/pillars/hoshin')} />
            </div>
            <div className="pillar-list" role="list">
              {[...COLUMNS, COST].map(definition => {
                const pillar = findPillar(items, definition)
                const body = (
                  <>
                    {pillar?.icon_image && <img src={pillar.icon_image} alt="" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />}
                    <span className="item-sigla">{definition.label}</span>
                    <span className="item-name">{definition.lines.join(' ')}</span>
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
                    {item.icon_image && <img src={item.icon_image} alt="" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />}
                    <span className="item-sigla">{item.sigla}</span>
                    <span className="item-name">{item.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
        </div>
      )}
      {vista === 'masterplan' && (
        <div role="tabpanel" id="pt-panel-masterplan" aria-labelledby="pt-tab-masterplan">
          <MasterplanTab />
        </div>
      )}
      {vista === 'steering' && (
        <div role="tabpanel" id="pt-panel-steering" aria-labelledby="pt-tab-steering">
          <SteeringTab />
        </div>
      )}
    </div>
  )
}
