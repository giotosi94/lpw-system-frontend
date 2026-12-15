import React, { useState, useEffect, useLayoutEffect, useRef, useId } from 'react'
import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import ActionPlanDetailPanel from '../components/ActionPlanDetailPanel'
import ActionPlanFormShared from '../components/ActionPlanFormShared'
import ActionPlanViews, { getActionPlanOrigin, isAPLocked, isActionPlanOverdue } from '../components/ActionPlanViews'
import UserInitials from '../components/UserInitials'
import { useAllConfigurations } from '../hooks/useConfigurations'
import { Star } from 'lucide-react'

export default function HomePage() {
  const { user, isOperator } = useAuth()
  const [actionPlans, setActionPlans] = useState([])
  const [kaizens, setKaizens] = useState([])
  const [pillars, setPillars] = useState([])
  const [dashboards, setDashboards] = useState([])
  const [oplDaLeggere, setOplDaLeggere] = useState([])
  const [oplHistory, setOplHistory] = useState([])
  const [showReadingHistory, setShowReadingHistory] = useState(false)
  const [listModal, setListModal] = useState(null)
  const [reports, setReports] = useState([])
  const [errors, setErrors] = useState({})
  const requestId = useRef(0)
  const [loading, setLoading] = useState(true)
  const [selectedAP, setSelectedAP] = useState(null)
  const [origins, setOrigins] = useState([])
  const [configuringMeetings, setConfiguringMeetings] = useState(false)
  const [editingAP, setEditingAP] = useState(null)
  const { configs } = useAllConfigurations()
  const statiConfig = configs.stato_ap || []

  useEffect(() => { loadData(); return () => { requestId.current += 1 } }, [user])

  async function loadData() {
    if (!user) return
    const version = ++requestId.current
    setLoading(true)
    const endpoints = ['/action-plans/', '/kaizens/', '/pillars/', '/dashboards/', '/opl-letture/da-leggere', '/opl-letture/storico-personale', '/segnalazioni/']
    const results = await Promise.allSettled(endpoints.map(path => api.get(path)))
    if (version !== requestId.current) return
    const failures = {}
    const read = (index, key, wrapped = false) => {
      if (results[index].status !== 'fulfilled') { failures[key] = true; return [] }
      const data = results[index].value.data
      return Array.isArray(wrapped ? data?.items : data) ? (wrapped ? data.items : data) : []
    }
    setActionPlans(read(0, 'ap'))
    setKaizens(read(1, 'kaizen'))
    setPillars(read(2, 'pillar'))
    setDashboards(read(3, 'meeting'))
    setOplDaLeggere(read(4, 'opl', true))
    setOplHistory(read(5, 'history', true))
    setReports(read(6, 'reports'))
    setErrors(failures)
    setLoading(false)
  }

  if (!user) return null
  if (loading) {
    return <div className="py-12 text-center text-sm text-gray-500">Caricamento dashboard personale...</div>
  }

  const myActionPlans = actionPlans.filter(ap => {
    if (ap.is_cancelled) return false
    if (ap.responsabile && ap.responsabile === user.full_name) return true
    if (ap.responsabile_id && ap.responsabile_id === user.id) return true
    if (ap.mentions?.includes(user.username)) return true
    return false
  })
  const myReparti = user.reparti?.length ? user.reparti : (user.reparto ? [user.reparto] : [])
  const myAreaActionPlans = actionPlans.filter(ap => {
    if (ap.is_cancelled) return false
    if (ap.reparto && myReparti.includes(ap.reparto)) return true
    if (user.linee?.length > 0 && user.linee.includes(ap.linea)) return true
    if (user.macchine?.length > 0 && user.macchine.includes(ap.macchina)) return true
    return false
  })
  const myPillars = pillars.filter(p => {
    if (p.leader_id === user.id) return true
    if (p.members_ids?.includes(user.id)) return true
    if (p.leader === user.full_name) return true
    if (p.members?.includes(user.full_name)) return true
    return false
  })
  const myKaizens = kaizens.filter(k => {
    if (k.stato === 'Chiuso' || k.stato === 'Cancelled') return false
    if (k.creatore_id === user.id) return true
    if (k.team_leader_id === user.id) return true
    if ((k.team_members_ids || []).includes(user.id)) return true
    if (k.creatore_nome === user.full_name) return true
    if (k.team_leader_nome === user.full_name) return true
    if ((k.team_members_nomi || []).includes(user.full_name)) return true
    if (k.leader === user.full_name) return true
    if ((k.team_members || []).includes(user.full_name)) return true
    if (isOperator && k.reparto && myReparti.includes(k.reparto)) return true
    return false
  })

  const baseActionPlans = isOperator ? myAreaActionPlans : myActionPlans
  const progettoIds = new Set(kaizens.filter(k => k.livello === 'Progetto' || k.tipo === 'Progetto').map(k => String(k._id)))
  const isFromProgetto = ap => progettoIds.has(String(ap.kaizen_id || '')) || progettoIds.has(String(ap.parent_id || '')) || (ap.links || []).some(link => link.entity_type === 'kaizen' && progettoIds.has(String(link.entity_id)))
  const targetActionPlans = baseActionPlans.filter(ap => {
    if (isAPLocked(ap, statiConfig) || ['chiuso', 'closed', 'completed', 'annullato', 'cancelled', 'canceled', 'done'].includes(String(ap.stato || '').trim().toLowerCase())) return false
    if (!origins.length) return true
    if (origins.includes(getActionPlanOrigin(ap))) return true
    return origins.includes('kaizen') && isFromProgetto(ap)
  }).sort((a, b) => (Date.parse(a.data_scadenza) || Number.MAX_SAFE_INTEGER) - (Date.parse(b.data_scadenza) || Number.MAX_SAFE_INTEGER))
  const overduePlans = targetActionPlans.filter(ap => isActionPlanOverdue(ap, statiConfig))
  const upcomingPlans = targetActionPlans.filter(ap => !isActionPlanOverdue(ap, statiConfig) && Number.isFinite(Date.parse(ap.data_scadenza)))
  const undatedPlans = targetActionPlans.filter(ap => !Number.isFinite(Date.parse(ap.data_scadenza)))
  const shownOpl = oplDaLeggere
  const ownReports = reports.filter(item => {
    const id = user.id || user._id
    return (id && [item.segnalatore_id, item.creatore_id, item.created_by_id].some(value => value && String(value) === String(id))) || (user.full_name && item.segnalatore_nome === user.full_name)
  }).sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0))

  const renderOplRow = opl => {
    const category = getOplCategory(opl, configs.categorie_documento)
    return (
      <Link key={opl._id} to={`/da-leggere?opl=${encodeURIComponent(opl.document_id)}`} className="home-opl-row" title={opl.document_title}>
        <span className="home-opl-code">{opl.document_number} · v{opl.version}</span>
        <span className="home-opl-title">{opl.document_title}</span>
        {category && <span className="lpw-badge lpw-badge-warn home-opl-type" title={category}>{category}</span>}
        {opl.scadenza && <span className="home-opl-due">{formatDate(opl.scadenza)}</span>}
      </Link>
    )
  }
  const renderKaizenRow = k => (
    <Link key={k._id} to={`/kaizen/${k._id}`} className="home-row" title={k.titolo}>
      <span className="home-row-code">{k.numero}</span>
      <span className="home-row-title">{k.titolo}</span>
    </Link>
  )
  const renderPillarRow = p => (
    <Link key={p._id} to={`/pillars/${p._id}`} className="home-row">
      {p.icon_image && <img src={p.icon_image} alt="" className="h-8 w-8 shrink-0 object-contain" onError={event => { event.currentTarget.style.display = 'none' }} />}
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-gray-900">{p.sigla}</span>
        <span className="block break-words text-xs text-gray-500">{p.label}</span>
      </span>
    </Link>
  )
  const selectFromModal = ap => { setListModal(null); setSelectedAP(ap) }
  const apTable = (plans, key, empty) => (
    <FiveRowScroll label={key}>
      <HomeActionPlanTable plans={plans} statiConfig={statiConfig} onSelect={setSelectedAP} emptyMessage={empty} />
    </FiveRowScroll>
  )

  return (
    <div className="lpw-home">
      <style>{HOME_CSS}</style>
      <header className="home-heading">
        <h1>Ciao {user.full_name?.split(' ')[0] || user.username}!</h1>
      </header>
      <div className="home-grid">
        <HomeSection section="opl" title="OPL" more={!errors.opl && <MoreLink count={shownOpl.length} limit={LIST_PREVIEW} onClick={() => setListModal('opl')} />} headerContent={
          <div className="home-tabs" role="group" aria-label="Letture OPL">
            <button type="button" aria-pressed={true} className={`home-tab home-tab-active ${oplDaLeggere.length ? 'home-tab-pending' : ''}`}>Da leggere ({oplDaLeggere.length})</button>
            <button type="button" aria-haspopup="dialog" aria-expanded={showReadingHistory} onClick={() => setShowReadingHistory(true)} className="home-tab">Storico letture</button>
          </div>
        }>
          {errors.opl ? <LoadError onRetry={loadData} /> : !shownOpl.length ? <Empty>Nessuna OPL da leggere.</Empty> : <FiveRowScroll label="OPL da leggere" rows={LIST_PREVIEW} rowSelector=".home-opl-row"><div>{shownOpl.map(renderOplRow)}</div></FiveRowScroll>}
        </HomeSection>

        <HomeSection section="reports" title="Segnalazioni" more={!errors.reports && <MoreLink count={ownReports.length} limit={LIST_PREVIEW} onClick={() => setListModal('reports')} />} headerContent={
          <div className="home-report-inline">
            <Link to="/segnalazioni?nuova=Sicurezza">+ Sicurezza</Link>
            <Link to="/segnalazioni?nuova=Ambiente">+ Ambiente</Link>
          </div>
        }>
          {errors.reports ? <LoadError onRetry={loadData} /> : !ownReports.length ? <Empty>Nessuna segnalazione personale.</Empty> : <FiveRowScroll label="Segnalazioni personali" rows={LIST_PREVIEW}><ReportsTable items={ownReports} /></FiveRowScroll>}
        </HomeSection>

        <HomeSection section="actions" title={isOperator ? 'Piani d’azione della mia area' : 'I miei piani d’azione'} headerContent={
          <div className="home-origin-flags" role="group" aria-label="Filtra per origine">
            {ORIGINE_CHIPS.map(item => (
              <label key={item.id} className={origins.includes(item.id) ? 'is-selected' : ''}>
                <input type="checkbox" checked={origins.includes(item.id)} onChange={() => setOrigins(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])} />
                {item.label}
              </label>
            ))}
            {origins.length > 0 && <button type="button" onClick={() => setOrigins([])} className="text-xs text-primary hover:underline">Tutte</button>}
          </div>
        }>
          {errors.ap ? <LoadError onRetry={loadData} /> : (
            <div className="home-ap-columns">
              <section aria-labelledby="home-overdue-title">
                <div className="home-ap-head">
                  <h3 id="home-overdue-title" className="home-ap-group home-ap-overdue">Scaduti <span>{overduePlans.length}</span></h3>
                  <MoreLink count={overduePlans.length} onClick={() => setListModal('overdue')} />
                </div>
                {apTable(overduePlans, 'Piani d’azione scaduti', 'Nessun piano d’azione scaduto.')}
              </section>
              <section aria-labelledby="home-upcoming-title">
                <div className="home-ap-head">
                  <h3 id="home-upcoming-title" className="home-ap-group">In scadenza <span>{upcomingPlans.length}</span></h3>
                  <MoreLink count={upcomingPlans.length} onClick={() => setListModal('upcoming')} />
                </div>
                {apTable(upcomingPlans, 'Piani d’azione in scadenza', 'Nessun piano d’azione in scadenza.')}
              </section>
              {undatedPlans.length > 0 && (
                <section className="home-ap-undated" aria-labelledby="home-undated-title">
                  <div className="home-ap-head">
                    <h3 id="home-undated-title" className="home-ap-group">Senza scadenza <span>{undatedPlans.length}</span></h3>
                    <MoreLink count={undatedPlans.length} onClick={() => setListModal('undated')} />
                  </div>
                  {apTable(undatedPlans, 'Piani d’azione senza scadenza', '')}
                </section>
              )}
            </div>
          )}
        </HomeSection>

        <HomeSection section="kaizen" title={isOperator ? 'Kaizen della mia linea' : 'I miei Kaizen'}>
          {errors.kaizen ? <LoadError onRetry={loadData} /> : !myKaizens.length ? <Empty>Nessun Kaizen attivo.</Empty> : <div className="home-list">{myKaizens.slice(0, PREVIEW).map(renderKaizenRow)}</div>}
          {!errors.kaizen && <MoreLink count={myKaizens.length} onClick={() => setListModal('kaizen')} />}
        </HomeSection>

        {!isOperator && (
          <HomeSection section="pillars" title="I miei pilastri">
            {errors.pillar ? <LoadError onRetry={loadData} /> : !myPillars.length ? <Empty>Nessun pilastro assegnato.</Empty> : <div className="home-list">{myPillars.slice(0, PREVIEW).map(renderPillarRow)}</div>}
            {!errors.pillar && <MoreLink count={myPillars.length} onClick={() => setListModal('pillars')} />}
          </HomeSection>
        )}

        <HomeSection section="meetings" title="Meeting preferiti" actions={<button type="button" aria-expanded={configuringMeetings} onClick={() => setConfiguringMeetings(value => !value)} className="home-panel-link">{configuringMeetings ? 'Fine' : 'Configura'}</button>}>
          {errors.meeting ? <LoadError onRetry={loadData} /> : <FavoriteMeetings key={`${user.plant_id || 'induno'}:${user.id || user._id || user.username}`} meetings={dashboards} configuring={configuringMeetings} storageKey={`lpw:meeting-favorites:${user.plant_id || 'induno'}:${user.id || user._id || user.username}`} />}
        </HomeSection>
      </div>

      {showReadingHistory && <ReadingHistoryModal readings={oplHistory} error={errors.history} onRetry={loadData} onClose={() => setShowReadingHistory(false)} />}
      {listModal === 'opl' && <HomeListModal title="OPL da leggere" items={shownOpl} getText={opl => [opl.document_number, opl.document_title]} renderItem={renderOplRow} emptyText="Nessuna OPL da leggere." onClose={() => setListModal(null)} />}
      {listModal === 'reports' && <HomeListModal title="Segnalazioni" items={ownReports} getText={item => [item.codice, item.tipo, item.stato, item.descrizione]} renderList={items => <ReportsTable items={items} />} emptyText="Nessuna segnalazione personale." onClose={() => setListModal(null)} />}
      {listModal === 'kaizen' && <HomeListModal title={isOperator ? 'Kaizen della mia linea' : 'I miei Kaizen'} items={myKaizens} getText={k => [k.numero, k.titolo]} renderItem={renderKaizenRow} emptyText="Nessun Kaizen attivo." onClose={() => setListModal(null)} />}
      {listModal === 'pillars' && <HomeListModal title="I miei pilastri" items={myPillars} getText={p => [p.sigla, p.label]} renderItem={renderPillarRow} emptyText="Nessun pilastro assegnato." onClose={() => setListModal(null)} />}
      {listModal === 'overdue' && <ActionPlanListModal title="Scaduti" plans={overduePlans} statiConfig={statiConfig} onSelect={selectFromModal} onClose={() => setListModal(null)} />}
      {listModal === 'upcoming' && <ActionPlanListModal title="In scadenza" plans={upcomingPlans} statiConfig={statiConfig} onSelect={selectFromModal} onClose={() => setListModal(null)} />}
      {listModal === 'undated' && <ActionPlanListModal title="Senza scadenza" plans={undatedPlans} statiConfig={statiConfig} onSelect={selectFromModal} onClose={() => setListModal(null)} />}
      {editingAP && <ActionPlanFormShared plan={editingAP} onClose={() => setEditingAP(null)} onSaved={saved => { setEditingAP(null); loadData(); if (saved) setSelectedAP(saved) }} />}
      {selectedAP && <ActionPlanDetailPanel plan={selectedAP} onClose={() => setSelectedAP(null)} onUpdated={loadData} onEdit={plan => { setEditingAP(plan || selectedAP); setSelectedAP(null) }} />}
    </div>
  )
}

const HOME_CSS = `
.lpw-home{width:100%;min-width:0;font-size:13px;line-height:1.45;color:#29251f}
.lpw-home .home-heading{padding:2px 0 16px;margin-bottom:18px;border-bottom:1px solid #e3ddd2}
.lpw-home .home-heading h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.4px;color:#30271e}
.lpw-home .home-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px;align-items:start}
.lpw-home .home-panel{min-width:0;background:#fff;border:1px solid #e3ddd2;border-radius:12px;padding:16px 18px;box-shadow:0 1px 2px rgba(63,43,25,.04)}
.lpw-home .home-panel-heading{display:flex;align-items:center;flex-wrap:wrap;gap:12px 16px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #efeae2}
.lpw-home .home-panel-title{margin:0;font-size:15px;font-weight:650;letter-spacing:-.15px;color:#321a0d}
.lpw-home .home-panel-heading>.home-more,.lpw-home .home-panel-heading>.flex{margin-left:auto}
.lpw-home .home-panel-link{font-size:12px;font-weight:500;color:#57524b;background:none;border:0;cursor:pointer}
.lpw-home .home-panel-link:hover{color:#715328;text-decoration:underline}
.lpw-home .home-panel-opl{grid-column:1 / span 3;grid-row:1}
.lpw-home .home-panel-reports{grid-column:4 / span 3;grid-row:1}
.lpw-home .home-panel-actions{grid-column:1 / -1;grid-row:2}
.lpw-home .home-panel-kaizen{grid-column:1 / span 2;grid-row:3}
.lpw-home .home-panel-pillars{grid-column:3 / span 2;grid-row:3}
.lpw-home .home-panel-meetings{grid-column:5 / span 2;grid-row:3}
.lpw-home .home-tabs{display:flex;flex-wrap:wrap;gap:4px}
.lpw-home .home-tab{background:none;border:0;border-bottom:2px solid transparent;padding:4px 8px;font-size:12px;color:#57524b;cursor:pointer;white-space:nowrap}
.lpw-home .home-tab:hover{color:#321a0d}
.lpw-home .home-tab-active{color:#321a0d;font-weight:600;border-bottom-color:#896c3f}
.lpw-home .home-tab-pending{background:#fef3c7;color:#854d0e;border-radius:6px 6px 0 0;border-bottom-color:#ca8a04}
.lpw-home .home-opl-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;min-width:0;margin:4px 0;padding:7px 10px;border-left:3px solid #eab308;border-radius:6px;background:#fffbeb;color:inherit;text-decoration:none}
.lpw-home .home-opl-row:hover{background:#fef3c7}
.lpw-home .home-opl-code,.lpw-home .home-opl-due{flex-shrink:0;white-space:nowrap;font-size:11px;color:#6b655c}
.lpw-home .home-opl-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.lpw-home .home-opl-title{flex:1 1 100px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500}
.lpw-home .home-opl-type{max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lpw-home .home-report-inline{display:flex;flex-wrap:wrap;gap:8px}
.lpw-home .home-report-inline a{display:inline-flex;align-items:center;min-height:32px;padding:4px 13px;border:1px solid #d7cbbb;border-radius:8px;background:#fff;font-size:13px;font-weight:600;color:#43382a;text-decoration:none}
.lpw-home .home-report-inline a:hover{background:#f6f0e7;border-color:#b8a78d}
.lpw-home .home-origin-flags{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.lpw-home .home-origin-flags label{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:3px 10px;border:1px solid #d7cbbb;border-radius:999px;background:#fff;font-size:12px;cursor:pointer}
.lpw-home .home-origin-flags label.is-selected{border-color:#806342;background:#f6f0e7;color:#3e2b1a;font-weight:600}
.lpw-home .home-origin-flags input{width:13px;height:13px;accent-color:#765735}
.lpw-home .home-ap-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start}
.lpw-home .home-ap-columns>section{min-width:0}
.lpw-home .home-ap-undated{grid-column:1 / -1}
.lpw-home .home-ap-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}
.lpw-home .home-ap-group{display:flex;align-items:center;gap:6px;margin:0;font-size:13px;font-weight:700;color:#3e2b1a}
.lpw-home .home-ap-group span{padding:1px 7px;border-radius:999px;background:#f2eee8;font-size:11px;font-weight:600}
.lpw-home .home-ap-overdue{color:#b42318}
.lpw-home .home-ap-overdue span{background:#fef0ee}
.lpw-home .home-ap-head .home-more{margin:0}
.lpw-home .home-ap-scroll{box-sizing:border-box;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#b3a58c #f2eee8;border:1px solid #efeae2;border-radius:8px}
.lpw-home .home-ap-scroll:focus-visible{outline:2px solid #947748;outline-offset:2px}
.lpw-home .home-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px}
.lpw-home .home-table thead th{position:sticky;top:0;z-index:2;background:#f8f6f2;color:#57524b;font-size:11px;font-weight:600;text-align:left;padding:7px 8px;border-bottom:1px solid #e9e3d9}
.lpw-home .home-table tbody tr{border-bottom:1px solid #f1ece5;cursor:pointer}
.lpw-home .home-table tbody tr:last-child{border-bottom:0}
.lpw-home .home-table tbody tr:hover{background:#faf8f5}
.lpw-home .home-table td{padding:7px 8px;vertical-align:top;min-width:0}
.lpw-home .home-cell-wrap{white-space:normal;overflow-wrap:anywhere;word-break:break-word}
.lpw-home .home-cell-cut{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lpw-home .home-cell-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#615c54}
.lpw-home .home-col-resizer{position:absolute;top:0;right:-3px;z-index:3;width:7px;height:100%;cursor:col-resize;touch-action:none;user-select:none}
.lpw-home .home-col-resizer:hover,.lpw-home .home-col-resizer:active{background:linear-gradient(to right,transparent 3px,rgba(113,83,40,.45) 3px,rgba(113,83,40,.45) 4px,transparent 4px)}
.lpw-home .home-resp .text-sm{font-size:11px}
.lpw-home .home-resp .h-7{height:22px;width:22px;font-size:10px}
.lpw-home .home-list>*+*{border-top:1px solid #f1ece5}
.lpw-home .home-row{display:flex;align-items:center;gap:10px;min-width:0;padding:7px 4px;border-radius:6px;color:inherit;text-decoration:none}
.lpw-home .home-row:hover{background:#faf8f5}
.lpw-home .home-row-code{flex-shrink:0;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#6b655c}
.lpw-home .home-row-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500}
.lpw-home .home-more{display:inline-block;margin-top:8px;padding:2px 0;background:none;border:0;color:#715328;font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.lpw-home .home-more:hover{color:#3e2b1a}
.lpw-home button:focus-visible,.lpw-home a:focus-visible{outline:2px solid #947748;outline-offset:2px}
@media(max-width:1199px){.lpw-home .home-panel-kaizen,.lpw-home .home-panel-pillars,.lpw-home .home-panel-meetings{grid-column:span 3;grid-row:auto}}
@media(max-width:900px){.lpw-home .home-ap-columns{grid-template-columns:minmax(0,1fr)}}
@media(max-width:767px){.lpw-home .home-grid{grid-template-columns:minmax(0,1fr);gap:12px}.lpw-home .home-panel-opl,.lpw-home .home-panel-reports,.lpw-home .home-panel-actions,.lpw-home .home-panel-kaizen,.lpw-home .home-panel-pillars,.lpw-home .home-panel-meetings{grid-column:1;grid-row:auto}.lpw-home .home-panel{padding:14px}.lpw-home .home-heading h1{font-size:21px}}
`

const AP_COLUMNS = [
  { id: 'numero', label: '#', width: 78 },
  { id: 'titolo', label: 'Titolo', width: null },
  { id: 'responsabile', label: 'Responsabile', width: 150 },
  { id: 'scadenza', label: 'Scadenza', width: 100 },
  { id: 'stato', label: 'Stato', width: 100 },
]

const REPORT_COLUMNS = [
  { id: 'codice', label: 'Codice', width: 80 },
  { id: 'descrizione', label: 'Descrizione', width: null },
  { id: 'tipo', label: 'Tipo', width: 90 },
  { id: 'stato', label: 'Stato', width: 100 },
]

function readWidths(key, columns) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key))
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const widths = {}
    columns.forEach(column => {
      const width = Number(value[column.id])
      if (column.width && Number.isFinite(width) && width >= 40) widths[column.id] = Math.min(600, Math.round(width))
    })
    return widths
  } catch {
    return {}
  }
}

function useColumnWidths(storageKey, columns) {
  const [widths, setWidths] = useState(() => readWidths(storageKey, columns))
  const widthsRef = useRef(widths)
  widthsRef.current = widths

  function save(value) {
    try {
      if (Object.keys(value).length) window.localStorage.setItem(storageKey, JSON.stringify(value))
      else window.localStorage.removeItem(storageKey)
    } catch {
      return
    }
  }

  function widthOf(column) {
    return widths[column.id] ?? column.width
  }

  function startResize(event, index) {
    if (event.button !== undefined && event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const column = columns[index]
    const target = column.width ? column : columns.slice(index + 1).find(item => item.width)
    if (!target) return
    const direction = column.width ? 1 : -1
    const startX = event.clientX
    const startWidth = widthsRef.current[target.id] ?? target.width
    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    function move(moveEvent) {
      const next = Math.min(600, Math.max(40, Math.round(startWidth + direction * (moveEvent.clientX - startX))))
      setWidths(prev => (prev[target.id] === next ? prev : { ...prev, [target.id]: next }))
    }

    function stop() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
      save(widthsRef.current)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  function resetWidth(index) {
    const column = columns[index]
    const target = column.width ? column : columns.slice(index + 1).find(item => item.width)
    if (!target) return
    setWidths(prev => {
      const next = { ...prev }
      delete next[target.id]
      save(next)
      return next
    })
  }

  return { widthOf, startResize, resetWidth }
}

function ResizableHead({ columns, sizing }) {
  return (
    <>
      <colgroup>
        {columns.map(column => <col key={column.id} style={column.width ? { width: `${sizing.widthOf(column)}px` } : undefined} />)}
      </colgroup>
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th key={column.id} scope="col" className="relative">
              <span className="home-cell-cut">{column.label}</span>
              {index < columns.length - 1 && (
                <span
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Ridimensiona colonna ${column.label}`}
                  title="Trascina per ridimensionare, doppio clic per ripristinare"
                  onPointerDown={event => sizing.startResize(event, index)}
                  onDoubleClick={() => sizing.resetWidth(index)}
                  onClick={event => event.stopPropagation()}
                  className="home-col-resizer"
                />
              )}
            </th>
          ))}
        </tr>
      </thead>
    </>
  )
}

function deadlineInfo(value) {
  const time = Date.parse(value)
  if (!Number.isFinite(time)) return { text: '—', overdue: false }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(time)
  due.setHours(0, 0, 0, 0)
  const days = Math.round((due - today) / 86400000)
  if (days < 0) return { text: days === -1 ? 'Da 1 giorno' : `Da ${-days} giorni`, overdue: true }
  if (days === 0) return { text: 'Oggi', overdue: false }
  return { text: days === 1 ? 'Domani' : `Tra ${days} giorni`, overdue: false }
}

function statoBadgeClass(stato) {
  const value = String(stato || '').trim().toLowerCase()
  if (['chiuso', 'chiusa', 'completato', 'completata', 'done', 'closed', 'risolto'].includes(value)) return 'lpw-badge-ok'
  if (['in gestione', 'in corso', 'in progress', 'in lavorazione', 'in attesa'].includes(value)) return 'lpw-badge-warn'
  if (['aperto', 'aperta', 'nuovo', 'nuova', 'open'].includes(value)) return 'lpw-badge-info'
  if (['annullato', 'annullata', 'bloccato', 'scaduto', 'cancelled'].includes(value)) return 'lpw-badge-danger'
  return ''
}

function HomeActionPlanTable({ plans, statiConfig, onSelect, emptyMessage }) {
  const sizing = useColumnWidths('lpw_home_ap_column_widths_v1', AP_COLUMNS)
  if (!plans.length) return <p className="px-3 py-3 text-xs text-gray-500">{emptyMessage}</p>
  return (
    <table className="home-table" aria-label="Piani d’azione">
      <ResizableHead columns={AP_COLUMNS} sizing={sizing} />
      <tbody>
        {plans.map(ap => {
          const due = deadlineInfo(ap.data_scadenza)
          return (
            <tr key={ap._id} tabIndex={0} onClick={() => onSelect(ap)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(ap) } }}>
              <td><span className="home-cell-cut home-cell-code" title={ap.numero}>{ap.numero}</span></td>
              <td className="home-cell-wrap font-medium text-gray-900">{ap.titolo}</td>
              <td className="overflow-hidden"><span className="home-resp flex min-w-0"><UserInitials name={ap.responsabile} /></span></td>
              <td><span className={`home-cell-cut ${due.overdue ? 'font-semibold text-red-700' : 'text-gray-600'}`} title={formatDate(ap.data_scadenza)}>{due.text}</span></td>
              <td className="overflow-hidden"><span className={`lpw-badge ${statoBadgeClass(ap.stato)} inline-block max-w-full truncate align-top`} title={ap.stato}>{ap.stato || '—'}</span></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function ReportsTable({ items }) {
  const sizing = useColumnWidths('lpw_home_reports_column_widths_v1', REPORT_COLUMNS)
  return (
    <table className="home-table" aria-label="Segnalazioni personali">
      <ResizableHead columns={REPORT_COLUMNS} sizing={sizing} />
      <tbody>
        {items.map(item => (
          <tr key={item._id} className="relative">
            <td><span className="home-cell-cut home-cell-code">{item.codice || 'Bozza'}</span></td>
            <td className="home-cell-wrap font-medium text-gray-900">
              <Link to={`/segnalazioni?open=${encodeURIComponent(item._id)}`} className="after:absolute after:inset-0" aria-label={`Apri segnalazione ${item.codice || 'Bozza'}: ${item.descrizione || 'Senza descrizione'}`}>
                {item.descrizione || 'Senza descrizione'}
              </Link>
            </td>
            <td><span className="home-cell-cut text-gray-600">{item.tipo || '–'}</span></td>
            <td className="overflow-hidden"><span className={`lpw-badge ${statoBadgeClass(item.stato)} inline-block max-w-full truncate align-top`} title={item.stato}>{item.stato || '–'}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function HomeSection({ section, title, children, actions, headerContent, more }) {
  return (
    <section className={`home-panel home-panel-${section || 'other'}`}>
      <div className="home-panel-heading">
        <h2 className="home-panel-title">{title}</h2>
        {headerContent}
        {more}
        {actions && <div className="flex items-center gap-4">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

const PREVIEW = 5
const LIST_PREVIEW = 3

function FiveRowScroll({ label, rows = PREVIEW, rowSelector = 'tbody tr', children }) {
  const boxRef = useRef(null)
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return undefined
    let frame = 0
    const measure = () => {
      frame = 0
      const items = box.querySelectorAll(rowSelector)
      if (items.length <= rows) { box.style.maxHeight = ''; return }
      const rect = box.getBoundingClientRect()
      const scale = box.offsetWidth ? rect.width / box.offsetWidth : 1
      const top = (items[rows].getBoundingClientRect().top - rect.top) / scale + box.scrollTop
      box.style.maxHeight = `${Math.floor(top) + (box.offsetHeight - box.clientHeight)}px`
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    resize?.observe(box)
    const table = box.querySelector('table')
    if (table) resize?.observe(table)
    const mutation = typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null
    mutation?.observe(box, { childList: true, subtree: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      resize?.disconnect()
      mutation?.disconnect()
      window.removeEventListener('resize', schedule)
    }
  }, [rows, rowSelector])
  return <div ref={boxRef} className="home-ap-scroll" tabIndex={0} role="region" aria-label={label}>{children}</div>
}

function MoreLink({ count, limit = PREVIEW, onClick }) {
  return count > limit ? <button type="button" aria-haspopup="dialog" onClick={onClick} className="home-more">Vedi tutti ({count})</button> : null
}

function Empty({ children }) { return <p className="py-2 text-xs text-gray-500">{children}</p> }

function LoadError({ onRetry }) { return <p role="alert" className="text-xs text-red-700">Dati non disponibili. <button type="button" onClick={onRetry} className="underline">Riprova</button></p> }

function formatDate(value) { const date = new Date(value); return value && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('it-IT') : '—' }

const ORIGINE_CHIPS = [
  { id: 'segnalazione', label: 'Segnalazioni' },
  { id: 'dashboard', label: 'Meeting' },
  { id: 'kaizen', label: 'Kaizen' },
  { id: 'pillar', label: 'Pilastri' },
]

function FavoriteMeetings({ meetings, storageKey, configuring }) {
  const [favorites, setFavorites] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [] } catch { return [] }
  })
  const [query, setQuery] = useState('')
  const [saveError, setSaveError] = useState(false)
  const [showAll, setShowAll] = useState(false)

  function toggle(id) {
    const next = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id]
    setFavorites(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setSaveError(false) } catch { setSaveError(true) }
  }

  const visible = meetings.filter(item => configuring ? String(item.nome || item.label || item.titolo || '').toLowerCase().includes(query.trim().toLowerCase()) : favorites.includes(String(item._id)))
  const renderMeeting = item => {
    const id = String(item._id)
    const selected = favorites.includes(id)
    const name = item.nome || item.label || item.titolo || 'Meeting'
    return (
      <div key={id} className="flex items-center gap-2 py-1.5">
        <Link to={`/dashboard/${encodeURIComponent(id)}`} className="min-w-0 flex-1 break-words text-[13px] font-medium hover:text-primary">{name}</Link>
        <button type="button" aria-label={`${selected ? 'Rimuovi' : 'Aggiungi'} ${name} ${selected ? 'dai' : 'ai'} preferiti`} aria-pressed={selected} onClick={() => toggle(id)} className={`rounded p-1.5 hover:bg-gray-50 ${selected ? 'text-amber-700' : 'text-gray-400'}`}>
          <Star size={15} fill={selected ? 'currentColor' : 'none'} />
        </button>
      </div>
    )
  }

  return (
    <div>
      {configuring && <input type="search" aria-label="Cerca meeting" placeholder="Cerca meeting" value={query} onChange={event => setQuery(event.target.value)} className="mb-2 w-full rounded-lg border border-warm-border px-3 py-1.5 text-xs" />}
      {saveError && <p role="alert" className="text-xs text-red-700">Preferiti non salvati nel browser.</p>}
      {!visible.length ? <Empty>{configuring ? 'Nessun meeting trovato.' : 'Nessun meeting preferito.'}</Empty> : <div className={configuring ? 'home-list max-h-80 overflow-y-auto' : 'home-list'}>{(configuring ? visible : visible.slice(0, PREVIEW)).map(renderMeeting)}</div>}
      {!configuring && <MoreLink count={visible.length} onClick={() => setShowAll(true)} />}
      {showAll && <HomeListModal title="Meeting preferiti" items={visible} getText={item => [item.nome, item.label, item.titolo]} renderItem={renderMeeting} emptyText="Nessun meeting preferito." onClose={() => setShowAll(false)} />}
    </div>
  )
}

const MODAL_CSS = `.lpw-reading-history{width:min(760px,calc(100% - 32px));max-height:85dvh;padding:0;border:1px solid #e3ddd2;border-radius:12px;background:#fff;color:#30271e;box-shadow:0 18px 60px #0003;overflow:hidden}.lpw-reading-history::backdrop{background:rgba(0,0,0,.4)}.lpw-reading-history .reading-shell{display:flex;flex-direction:column;max-height:85dvh}.lpw-reading-history .reading-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 20px;border-bottom:1px solid #efeae2}.lpw-reading-history .reading-search{padding:12px 20px}.lpw-reading-history .reading-list{overflow:auto;padding:0 20px 16px;min-height:0}.lpw-reading-history .reading-row{display:flex;align-items:center;gap:16px;padding:10px 0;border-bottom:1px solid #f1ece5;text-decoration:none;color:inherit}.lpw-reading-history .reading-row:hover{background:#faf8f5}.lpw-reading-history button:focus-visible,.lpw-reading-history a:focus-visible,.lpw-reading-history input:focus-visible{outline:2px solid #806342;outline-offset:2px}.lpw-reading-history.is-wide{width:min(1100px,calc(100% - 32px))}@media(max-width:520px){.lpw-reading-history,.lpw-reading-history.is-wide{width:100%;max-width:100%;height:100dvh;max-height:100dvh;margin:0;border:0;border-radius:0}.lpw-reading-history .reading-shell{height:100dvh;max-height:100dvh}.lpw-reading-history .reading-row{align-items:flex-start;flex-direction:column;gap:4px}}`

function ListModal({ title, searchLabel, query, onQuery, onClose, wide, children }) {
  const dialogRef = useRef(null)
  const id = useId()
  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      previousFocus?.focus?.()
    }
  }, [])
  return createPortal(
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose() } }} className={`lpw-reading-history${wide ? ' is-wide' : ''}`}>
      <style>{MODAL_CSS}</style>
      <div className="reading-shell">
        <div className="reading-header">
          <h2 id={`${id}-title`} className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg border border-warm-border px-3 py-1.5 text-xs">Chiudi</button>
        </div>
        {onQuery && (
          <div className="reading-search">
            <label className="mb-1 block text-xs text-gray-500" htmlFor={`${id}-search`}>{searchLabel}</label>
            <input autoFocus id={`${id}-search`} type="search" value={query} onChange={event => onQuery(event.target.value)} className="w-full rounded-lg border border-warm-border px-3 py-1.5 text-sm" />
          </div>
        )}
        <div className="reading-list">{children}</div>
      </div>
    </dialog>,
    document.body
  )
}

function ReadingHistoryModal({ readings, error, onRetry, onClose }) {
  const [query, setQuery] = useState('')
  const visible = readings.filter(item => [item.document_number, item.document_title].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => (Date.parse(b.confirmed_at) || 0) - (Date.parse(a.confirmed_at) || 0))
  return (
    <ListModal title="Storico letture" searchLabel="Cerca per codice o titolo" query={query} onQuery={setQuery} onClose={onClose}>
      {error ? <LoadError onRetry={onRetry} /> : !visible.length ? <Empty>{query.trim() ? 'Nessuna lettura trovata.' : 'Nessuna lettura confermata.'}</Empty> : visible.map((item, index) => (
        <Link key={item._id || `${item.document_id}:${item.version}:${index}`} to={`/da-leggere?opl=${encodeURIComponent(item.document_id)}`} onClick={onClose} className="reading-row">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] text-gray-500">{item.document_number} · v{item.version}</div>
            <div className="break-words text-[13px] font-medium">{item.document_title}</div>
          </div>
          <span className="whitespace-nowrap text-xs text-gray-500">Letta il {formatDate(item.confirmed_at)}</span>
        </Link>
      ))}
    </ListModal>
  )
}

function HomeListModal({ title, items, getText, renderItem, renderList, emptyText, onClose }) {
  const [query, setQuery] = useState('')
  const text = query.trim().toLowerCase()
  const visible = items.filter(item => !text || getText(item).filter(Boolean).join(' ').toLowerCase().includes(text))
  return (
    <ListModal title={title} searchLabel="Cerca" query={query} onQuery={setQuery} onClose={onClose}>
      <div className="lpw-home">
        <style>{HOME_CSS}</style>
        {!visible.length ? <Empty>{text ? 'Nessun risultato.' : emptyText}</Empty> : renderList ? renderList(visible) : <div className="home-list">{visible.map(renderItem)}</div>}
      </div>
    </ListModal>
  )
}

function ActionPlanListModal({ title, plans, statiConfig, onSelect, onClose }) {
  const [query, setQuery] = useState('')
  const text = query.trim().toLowerCase()
  const visible = plans.filter(ap => !text || [ap.numero, ap.titolo].filter(Boolean).join(' ').toLowerCase().includes(text))
  return (
    <ListModal wide title={title} searchLabel="Cerca per numero o titolo" query={query} onQuery={setQuery} onClose={onClose}>
      <ActionPlanViews plans={visible} statiConfig={statiConfig} onSelectAP={onSelect} readOnly showKanban={false} showCalendar={false} showCollegato emptyMessage="Nessun piano d’azione." />
    </ListModal>
  )
}

function getOplCategory(document, categories = []) {
  const value = document.document_category
  if (typeof value !== 'string' || !value.trim()) return ''
  const key = value.trim()
  const category = categories.find(item => [item._id, item.id, item.codice, item.label].some(candidate => candidate != null && String(candidate).trim().toLowerCase() === key.toLowerCase()))
  return category?.label || key
}
