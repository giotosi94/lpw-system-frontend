import { useState, useEffect, useMemo, useRef } from 'react'
import api from '../services/api'
import { loadPagePermissions, setPagePermissions } from '../context/pagePermissions'
import { clearDevice, getDeviceId, nfcSupported, setDevice, startNfcScan } from '../services/badgeReader'
import {
  Users, Plus, Edit2, Trash2, Search, X, Save,
  Briefcase, Factory, MapPin, Mail, RefreshCw, CreditCard, Tablet, ChevronDown, ChevronRight
} from 'lucide-react'

const RUOLI = [
  { value: 'admin', label: 'Amministratore', color: 'bg-red-100 text-red-700' },
  { value: 'office', label: 'Ufficio', color: 'bg-blue-100 text-blue-700' },
  { value: 'operator', label: 'Operatore', color: 'bg-green-100 text-green-700' },
]

function repartiOf(u) {
  if (u?.reparti?.length) return u.reparti
  return u?.reparto ? [u.reparto] : []
}

function collectLinee(allReparti, selezionati) {
  const result = []
  const seen = new Set()
  allReparti.filter(r => selezionati.includes(r.nome)).forEach(rep => {
    (rep.linee || []).filter(l => l.attivo !== false).forEach(l => {
      if (seen.has(l.nome)) return
      seen.add(l.nome)
      result.push({ ...l, reparto_nome: rep.nome })
    })
  })
  return result
}

function macchineDiLinea(linea) {
  const trovate = []
  const viste = new Set()
  const aggiungi = macchina => {
    if (!macchina || macchina.attivo === false || !macchina.nome || viste.has(macchina.nome)) return
    viste.add(macchina.nome)
    trovate.push(macchina)
  }
  ;(linea?.macchine || []).forEach(aggiungi)
  ;(linea?.aree || []).filter(area => area.attivo !== false).forEach(area => (area.macchine || []).forEach(aggiungi))
  return trovate
}

function collectMacchine(linee, selezionate) {
  const result = []
  selezionate.forEach(nome => {
    const linea = linee.find(l => l.nome === nome)
    macchineDiLinea(linea).forEach(m => result.push(m.nome))
  })
  return result
}

export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [pillars, setPillars] = useState([])
  const [reparti, setReparti] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [search, setSearch] = useState('')
  const [filterRuolo, setFilterRuolo] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [badges, setBadges] = useState({})

  useEffect(() => {
    load()
    loadBadges()
  }, [showInactive])

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (showInactive) params.append('include_inactive', 'true')
      const [usersRes, pillarsRes, repartiRes] = await Promise.all([
        api.get(`/users/?${params.toString()}`),
        api.get('/pillars/').catch(() => ({ data: [] })),
        api.get('/reparti/').catch(() => ({ data: [] })),
      ])
      setUsers(usersRes.data || [])
      setPillars(pillarsRes.data || [])
      setReparti(repartiRes.data || [])
    } catch (err) {
      console.error(err)
      alert('Errore caricamento utenti')
    } finally {
      setLoading(false)
    }
  }

  async function loadBadges() {
    try {
      const res = await api.get('/badges/')
      setBadges(Object.fromEntries((res.data || []).map(b => [b.user_id, b.suffix])))
    } catch (err) {
      setBadges({})
    }
  }

  async function handleDelete(user) {
    if (!confirm(`Disattivare "${user.full_name}"?\n\nL'utente non verrà eliminato ma sarà disattivato.`)) return
    try {
      await api.delete(`/users/${user.id}`)
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function handleReactivate(user) {
    try {
      await api.put(`/users/${user.id}`, { is_active: true })
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  const filtered = useMemo(() => {
    return users.filter(u => {
      if (filterRuolo && u.role !== filterRuolo) return false
      if (!search) return true
      const s = search.toLowerCase()
      return (
        u.full_name?.toLowerCase().includes(s) ||
        u.username?.toLowerCase().includes(s) ||
        u.email?.toLowerCase().includes(s) ||
        u.upn?.toLowerCase().includes(s) ||
        repartiOf(u).some(r => r.toLowerCase().includes(s)) ||
        u.job_title?.toLowerCase().includes(s)
      )
    })
  }, [users, search, filterRuolo])

  const counts = useMemo(() => ({
    totale: users.length,
    admin: users.filter(u => u.role === 'admin').length,
    office: users.filter(u => u.role === 'office').length,
    operator: users.filter(u => u.role === 'operator').length,
  }), [users])

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users size={28} /> Gestione Utenti
          </h1>
          <p className="text-gray-500 text-sm">
            Configura ruoli, reparti, linee e associazioni Pillar per ogni utente
          </p>
        </div>
        <button
          onClick={() => { setEditingUser(null); setShowForm(true) }}
          className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light shadow-sm"
        >
          <Plus size={20} /> Nuovo Utente
        </button>
      </div>

      <PagePermissionsPanel />

      <BadgeDevicesPanel />

      <Pannello titolo="Utenti" apertaDefault riepilogo={`${counts.totale} utenti`}>
        <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatBlock label="Totale" value={counts.totale} color="gray" />
        <StatBlock label="Admin" value={counts.admin} color="red" />
        <StatBlock label="Ufficio" value={counts.office} color="blue" />
        <StatBlock label="Operatori" value={counts.operator} color="green" />
      </div>

      <div className="bg-gray-50 p-3 rounded-lg flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca per nome, email, reparto..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select
          value={filterRuolo}
          onChange={(e) => setFilterRuolo(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          <option value="">Tutti i ruoli</option>
          {RUOLI.map(r => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="w-4 h-4"
          />
          Mostra disattivati
        </label>
        <span className="text-sm text-gray-500 ml-auto">
          {filtered.length} utenti
        </span>
      </div>

      {loading ? (
        <div className="rounded-lg p-12 text-center text-gray-400">
          Caricamento utenti...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg p-12 text-center">
          <Users size={48} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 mb-3">Nessun utente trovato</p>
          <button
            onClick={() => { setEditingUser(null); setShowForm(true) }}
            className="text-primary hover:underline"
          >
            + Crea il primo utente
          </button>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Utente</th>
                <th className="px-3 py-2 text-left w-32">Ruolo</th>
                <th className="px-3 py-2 text-left">Reparto / Linee</th>
                <th className="px-3 py-2 text-left">Pillar</th>
                <th className="px-3 py-2 text-left w-24">Stato</th>
                <th className="px-3 py-2 text-center w-24">Azioni</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => {
                const ruoloInfo = RUOLI.find(r => r.value === u.role) || RUOLI[1]
                const userPillars = pillars.filter(p =>
                  p.members_ids?.includes(u.id) ||
                  p.leader_id === u.id ||
                  p.members?.includes(u.full_name) ||
                  p.leader === u.full_name
                )
                return (
                  <tr key={u.id} className={`border-b hover:bg-gray-50 ${!u.is_active ? 'opacity-60' : ''}`}>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <UserAvatar name={u.full_name} />
                        <div>
                          <div className="font-medium">{u.full_name || u.username}</div>
                          <div className="text-xs text-gray-500">
                            <Mail size={10} className="inline mr-1" />{u.upn || u.email}
                          </div>
                          {u.job_title && (
                            <div className="text-xs text-gray-500 mt-0.5">
                              <Briefcase size={10} className="inline mr-1" />{u.job_title}
                            </div>
                          )}
                          {badges[u.id] && (
                            <div className="text-xs text-gray-500 mt-0.5">
                              <CreditCard size={10} className="inline mr-1" />Badge ...{badges[u.id]}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${ruoloInfo.color}`}>
                        {ruoloInfo.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {repartiOf(u).length > 0 && (
                        <div className="flex items-center gap-1 text-gray-700">
                          <Factory size={12} />{repartiOf(u).join(', ')}
                        </div>
                      )}
                      {u.linee?.length > 0 && (
                        <div className="flex items-center gap-1 text-gray-500 mt-0.5">
                          <MapPin size={12} />{u.linee.join(', ')}
                        </div>
                      )}
                      {u.team && (
                        <div className="text-xs text-gray-500 mt-0.5">Team: {u.team}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {userPillars.length === 0 ? (
                        <span className="text-gray-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {userPillars.slice(0, 3).map(p => {
                            const isLeader = p.leader_id === u.id || p.leader === u.full_name
                            return (
                              <span
                                key={p._id}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                                style={{
                                  backgroundColor: (p.color || '#6366f1') + '20',
                                  color: p.color || '#6366f1'
                                }}
                                title={`${p.sigla} - ${p.label}${isLeader ? ' (Leader)' : ''}`}
                              >
                                {p.sigla}{isLeader && '★'}
                              </span>
                            )
                          })}
                          {userPillars.length > 3 && (
                            <span className="text-[10px] text-gray-400">+{userPillars.length - 3}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-1 rounded-full text-xs ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'}`}>
                        {u.is_active ? 'Attivo' : 'Disattivo'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-center gap-1">
                        <button
                          onClick={() => { setEditingUser(u); setShowForm(true) }}
                          className="p-1 hover:bg-yellow-100 rounded text-yellow-600"
                          title="Modifica"
                        >
                          <Edit2 size={14} />
                        </button>
                        {u.is_active ? (
                          <button
                            onClick={() => handleDelete(u)}
                            className="p-1 hover:bg-red-100 rounded text-red-600"
                            title="Disattiva"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReactivate(u)}
                            className="p-1 hover:bg-green-100 rounded text-green-600"
                            title="Riattiva"
                          >
                            <RefreshCw size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
        </div>
      </Pannello>

      {showForm && (
        <UserForm
          user={editingUser}
          pillars={pillars}
          reparti={reparti}
          badgeSuffix={editingUser ? badges[editingUser.id] : null}
          onBadgeChanged={loadBadges}
          onClose={() => { setShowForm(false); setEditingUser(null) }}
          onSaved={() => { setShowForm(false); setEditingUser(null); load() }}
        />
      )}
    </div>
  )
}

function UserForm({ user, reparti, badgeSuffix, onBadgeChanged, onClose, onSaved }) {
  const [form, setForm] = useState({
    upn: user?.upn || user?.email || '',
    full_name: user?.full_name || '',
    role: user?.role || 'operator',
    job_title: user?.job_title || '',
    reparti: repartiOf(user),
    linee: user?.linee || [],
    team: user?.team || '',
    macchine: user?.macchine || [],
  })
  const [saving, setSaving] = useState(false)

  const lineeDisponibili = useMemo(
    () => collectLinee(reparti, form.reparti),
    [form.reparti, reparti]
  )

  const macchineDisponibili = useMemo(
    () => collectMacchine(lineeDisponibili, form.linee),
    [form.linee, lineeDisponibili]
  )

  function toggleReparto(nome) {
    setForm(f => {
      const selezionati = f.reparti.includes(nome)
        ? f.reparti.filter(r => r !== nome)
        : [...f.reparti, nome]
      const disponibili = collectLinee(reparti, selezionati)
      const linee = f.linee.filter(l => disponibili.some(d => d.nome === l))
      const macchine = f.macchine.filter(m => collectMacchine(disponibili, linee).includes(m))
      return { ...f, reparti: selezionati, linee, macchine }
    })
  }

  function toggleLinea(nome) {
    setForm(f => ({
      ...f,
      linee: f.linee.includes(nome)
        ? f.linee.filter(l => l !== nome)
        : [...f.linee, nome]
    }))
  }

  function toggleMacchina(nome) {
    setForm(f => ({
      ...f,
      macchine: f.macchine.includes(nome)
        ? f.macchine.filter(m => m !== nome)
        : [...f.macchine, nome]
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const upn = form.upn.trim().toLowerCase()
    if (!form.full_name.trim() || !upn.includes('@')) {
      alert('Nome completo e utente aziendale (nome.cognome@lindt.com) sono obbligatori')
      return
    }
    setSaving(true)
    try {
      if (user?.id) {
        const { upn: _upn, ...payload } = form
        await api.put(`/users/${user.id}`, payload)
      } else {
        await api.post('/auth/preregister', { ...form, upn })
      }
      onSaved()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[95vh] overflow-y-auto">
        <div className="bg-primary text-white px-6 py-3 flex justify-between items-center sticky top-0 z-10">
          <h2 className="text-lg font-semibold">
            {user ? `Modifica ${user.full_name}` : 'Nuovo Utente'}
          </h2>
          <button onClick={onClose} className="hover:bg-primary-light p-1 rounded">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Section title="Anagrafica">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nome completo *">
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </Field>
              <Field label="Utente aziendale *">
                <input
                  required
                  disabled={!!user}
                  value={form.upn}
                  onChange={(e) => setForm({ ...form, upn: e.target.value.toLowerCase() })}
                  className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100 disabled:text-gray-500"
                  placeholder="nome.cognome@lindt.com"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </Field>
            </div>

            <Field label="Job Title (ruolo aziendale)">
              <input
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
                placeholder="es: TPM Development Engineer"
              />
            </Field>
          </Section>

          <Section title="Ruolo e Permessi">
            <Field label="Ruolo *">
              <div className="grid grid-cols-3 gap-2">
                {RUOLI.map(r => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setForm({ ...form, role: r.value })}
                    className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                      form.role === r.value
                        ? r.color + ' border-current shadow'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="text-xs text-gray-500 mt-2">
                <strong>Operator:</strong> vede solo AP del suo reparto/linee.{' '}
                <strong>Office:</strong> vede tutto.{' '}
                <strong>Admin:</strong> gestisce utenti.
              </div>
            </Field>
          </Section>

          <Section title="Assegnazione produzione (per operatori)">
            <Field label={`Reparti assegnati (${form.reparti.length})`}>
              <div className="border rounded-lg p-2 max-h-32 overflow-y-auto">
                {reparti.filter(r => r.attivo !== false || form.reparti.includes(r.nome)).map(r => (
                  <label key={r._id} className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.reparti.includes(r.nome)}
                      onChange={() => toggleReparto(r.nome)}
                      className="w-4 h-4"
                    />
                    <span className="text-sm">{r.nome}</span>
                  </label>
                ))}
              </div>
            </Field>

            {lineeDisponibili.length > 0 && (
              <Field label={`Linee assegnate (${form.linee.length})`}>
                <div className="border rounded-lg p-2 max-h-32 overflow-y-auto">
                  {lineeDisponibili.map(linea => (
                    <label key={linea.id} className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.linee.includes(linea.nome)}
                        onChange={() => toggleLinea(linea.nome)}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">{linea.nome}</span>
                      {form.reparti.length > 1 && <span className="text-xs text-gray-400">{linea.reparto_nome}</span>}
                      {linea.codice && <span className="text-xs text-gray-500 font-mono">[{linea.codice}]</span>}
                    </label>
                  ))}
                </div>
              </Field>
            )}

            {macchineDisponibili.length > 0 && (
              <Field label={`Macchine specifiche (${form.macchine.length})`}>
                <div className="border rounded-lg p-2 max-h-32 overflow-y-auto">
                  {macchineDisponibili.map(macchina => (
                    <label key={macchina} className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.macchine.includes(macchina)}
                        onChange={() => toggleMacchina(macchina)}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">{macchina}</span>
                    </label>
                  ))}
                </div>
              </Field>
            )}

            <Field label="Team / Squadra (libero)">
              <input
                value={form.team}
                onChange={(e) => setForm({ ...form, team: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
                placeholder="es: Turno A, Manutenzione, TPM"
              />
            </Field>
          </Section>

          {user?.id && <BadgeSection userId={user.id} suffix={badgeSuffix} onChanged={onBadgeChanged} />}

          <div className="flex justify-end gap-2 pt-4 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 flex items-center gap-2"
            >
              <Save size={16} />
              {saving ? 'Salvataggio...' : (user ? 'Salva modifiche' : 'Crea Utente')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function BadgeDevicesPanel() {
  const [devices, setDevices] = useState([])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [localId, setLocalId] = useState(getDeviceId())

  async function loadDevices() {
    try {
      const res = await api.get('/badges/devices')
      setDevices(res.data || [])
    } catch (err) {
      setDevices([])
    }
  }

  useEffect(() => {
    loadDevices()
  }, [])

  async function register() {
    if (!name.trim()) {
      setError('Indica un nome per la postazione')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.post('/badges/devices', { name: name.trim() })
      setDevice(res.data.id, res.data.token)
      setLocalId(res.data.id)
      setName('')
      loadDevices()
    } catch (err) {
      setError(err.response?.data?.detail || 'Registrazione non riuscita')
    } finally {
      setBusy(false)
    }
  }

  async function revoke(device) {
    if (!confirm(`Revocare la postazione "${device.name}"?`)) return
    setError('')
    try {
      await api.delete(`/badges/devices/${device.id}`)
      if (device.id === localId) {
        clearDevice()
        setLocalId(null)
      }
      loadDevices()
    } catch (err) {
      setError(err.response?.data?.detail || 'Revoca non riuscita')
    }
  }

  return (
    <Pannello
      titolo="Postazioni accesso badge"
      icona={<Tablet size={14} className="text-gray-500" />}
      riepilogo={`${devices.length} ${devices.length === 1 ? 'postazione' : 'postazioni'}`}
    >
      <div className="space-y-3">
          {devices.length === 0 ? (
            <p className="text-xs text-gray-500">Nessuna postazione registrata</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b">
                  <th className="text-left font-medium py-1.5 pr-3">Postazione</th>
                  <th className="text-left font-medium py-1.5 pr-3">Ultimo accesso</th>
                  <th className="w-20"></th>
                </tr>
              </thead>
              <tbody>
                {devices.map(d => (
                  <tr key={d.id} className="border-b last:border-b-0">
                    <td className="py-1.5 pr-3 font-medium">
                      {d.name}
                      {d.id === localId && <span className="ml-2 px-1.5 py-0.5 rounded bg-green-100 text-green-700">Questo dispositivo</span>}
                    </td>
                    <td className="py-1.5 pr-3 text-gray-500">
                      {d.last_used_at ? new Date(d.last_used_at).toLocaleString('it-IT') : 'mai'}
                    </td>
                    <td className="py-1.5 text-right">
                      <button type="button" onClick={() => revoke(d)} className="text-red-600 hover:underline">Revoca</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!localId && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Nome postazione (es. Tablet Linea 3)"
                className="flex-1 min-w-[200px] border rounded-lg px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={register}
                disabled={busy}
                className="px-3 py-1.5 text-xs rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40"
              >
                {busy ? 'Registrazione...' : 'Registra questo dispositivo'}
              </button>
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </Pannello>
  )
}

function BadgeSection({ userId, suffix, onChanged }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [scanning, setScanning] = useState(false)
  const stopRef = useRef(null)

  useEffect(() => () => {
    if (stopRef.current) stopRef.current()
  }, [])

  async function assign(force) {
    const uid = code.trim()
    if (!uid) {
      setMessage('Inserisci o leggi un badge')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await api.put(`/badges/user/${userId}`, { uid, force: Boolean(force) })
      setCode('')
      onChanged()
    } catch (err) {
      const detail = err.response?.data?.detail
      const conflict = err.response?.status === 409 && !force
      if (conflict && confirm(`${detail}. Riassegnarlo a questo utente?`)) {
        setBusy(false)
        assign(true)
        return
      }
      if (!conflict) setMessage(typeof detail === 'string' ? detail : 'Assegnazione non riuscita')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!confirm('Rimuovere il badge da questo utente?')) return
    try {
      await api.delete(`/badges/user/${userId}`)
      onChanged()
    } catch (err) {
      setMessage(err.response?.data?.detail || 'Rimozione non riuscita')
    }
  }

  async function scan() {
    setMessage('')
    try {
      stopRef.current = await startNfcScan(uid => {
        setCode(uid)
        setScanning(false)
        if (stopRef.current) stopRef.current()
      }, setMessage)
      setScanning(true)
    } catch (err) {
      setScanning(false)
      setMessage('Lettura NFC non disponibile su questo dispositivo')
    }
  }

  return (
    <Section title="Badge">
      <div className="text-sm text-gray-700">
        {suffix ? `Badge assegnato (termina con ${suffix})` : 'Nessun badge assegnato'}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={code}
          onChange={e => setCode(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              assign(false)
            }
          }}
          placeholder="Passa il badge o incolla il codice"
          className="flex-1 min-w-[200px] border rounded-lg px-3 py-2 text-sm"
          autoComplete="off"
          spellCheck={false}
        />
        {nfcSupported() && (
          <button
            type="button"
            onClick={scan}
            disabled={scanning}
            className="px-3 py-2 text-xs border rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            {scanning ? 'In attesa del badge...' : 'Leggi badge'}
          </button>
        )}
        <button
          type="button"
          onClick={() => assign(false)}
          disabled={busy}
          className="px-3 py-2 text-xs rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40"
        >
          Assegna
        </button>
        {suffix && (
          <button type="button" onClick={remove} className="px-3 py-2 text-xs text-red-600 hover:underline">
            Rimuovi
          </button>
        )}
      </div>
      {message && <p className="text-xs text-red-600">{message}</p>}
    </Section>
  )
}

function PagePermissionsPanel() {
  const [pages, setPages] = useState([])
  const [roles, setRoles] = useState([])
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function apply(data) {
    setPages(data.pages || [])
    setRoles(data.roles || [])
    setSaved(data.permissions)
    setDraft(data.permissions)
  }

  useEffect(() => {
    loadPagePermissions()
      .then(apply)
      .catch(() => setError('Permessi non caricati'))
  }, [])

  const dirty = Boolean(draft) && JSON.stringify(draft) !== JSON.stringify(saved)

  const isSubKey = key => key.startsWith('kaizen_')

  function toggle(role, key) {
    setDraft(d => {
      const current = d[role]?.[key] !== false
      return { ...d, [role]: { ...d[role], [key]: !current } }
    })
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const res = await api.put('/users/permissions/pages', { permissions: draft })
      setPagePermissions(res.data)
      apply(res.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Salvataggio non riuscito')
    } finally {
      setSaving(false)
    }
  }

  if (!draft) {
    return error ? <Pannello titolo="Pagine visibili per ruolo" apertaDefault><div className="text-xs text-red-600">{error}</div></Pannello> : null
  }

  return (
    <Pannello titolo="Pagine visibili per ruolo" riepilogo={dirty ? 'Modifiche non salvate' : undefined}>
      <div className="flex items-center justify-end gap-3 mb-2">
        <div className="flex items-center gap-2">
          {error && <span className="text-xs text-red-600">{error}</span>}
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="px-3 py-1 text-xs rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40"
          >
            {saving ? 'Salvataggio...' : 'Salva'}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500 border-b">
              <th className="text-left font-medium py-1.5 pr-3">Ruolo</th>
              {pages.map(p => (
                <th key={p.key} className={`font-medium py-1.5 px-2 text-center whitespace-nowrap ${isSubKey(p.key) ? 'text-gray-400 font-normal' : ''}`}>{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-1.5 pr-3 font-medium">Amministratore</td>
              {pages.map(p => (
                <td key={p.key} className="py-1.5 px-2 text-center">
                  <input type="checkbox" checked disabled className="w-4 h-4" />
                </td>
              ))}
            </tr>
            {roles.map(role => {
              const info = RUOLI.find(r => r.value === role)
              const label = info ? info.label : role
              return (
                <tr key={role} className="border-b last:border-b-0">
                  <td className="py-1.5 pr-3 font-medium">{label}</td>
                  {pages.map(p => (
                    <td key={p.key} className="py-1.5 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={draft[role]?.[p.key] !== false}
                        onChange={() => toggle(role, p.key)}
                        disabled={isSubKey(p.key) && draft[role]?.kaizen === false}
                        className="w-4 h-4 disabled:opacity-40"
                        aria-label={`${label}: ${isSubKey(p.key) ? `Kaizen ${p.label}` : p.label}`}
                      />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Pannello>
  )
}

function Pannello({ titolo, icona, riepilogo, apertaDefault = false, children }) {
  const [aperto, setAperto] = useState(apertaDefault)
  return (
    <section className="bg-white rounded-lg shadow-sm">
      <button
        type="button"
        onClick={() => setAperto(prec => !prec)}
        aria-expanded={aperto}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        {aperto ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
        {icona}
        <h2 className="text-sm font-bold uppercase text-primary">{titolo}</h2>
        {riepilogo && <span className="ml-auto text-xs text-gray-500">{riepilogo}</span>}
      </button>
      <div className={aperto ? 'border-t px-4 py-4' : 'hidden'}>{children}</div>
    </section>
  )
}

function StatBlock({ label, value, color }) {
  const colors = {
    gray: 'text-gray-700 bg-gray-50',
    red: 'text-red-700 bg-red-50',
    purple: 'text-purple-700 bg-purple-50',
    blue: 'text-blue-700 bg-blue-50',
    green: 'text-green-700 bg-green-50',
  }
  return (
    <div className={`rounded-lg p-3 text-center ${colors[color] || colors.gray}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs uppercase font-medium">{label}</div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="space-y-3">
      <h3 className="font-bold text-sm uppercase text-gray-700 border-b pb-1">{title}</h3>
      {children}
    </div>
  )
}

function UserAvatar({ name, size = 36 }) {
  if (!name) return null
  const initials = name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase()
  const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-yellow-500', 'bg-orange-500']
  const color = colors[name.charCodeAt(0) % colors.length]
  return (
    <div
      className={`${color} text-white rounded-full flex items-center justify-center font-bold flex-shrink-0`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </div>
  )
}
