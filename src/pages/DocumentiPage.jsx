import React, { useState, useEffect, useLayoutEffect, useRef, useId } from 'react'
import { createPortal } from 'react-dom'
import api from '../services/api'
import { useConfigurations } from '../hooks/useConfigurations'
import { Download, Search, Trash2, Edit2, X, Plus, Send, BarChart3, FileSpreadsheet, ZoomIn, ZoomOut, Upload, Archive, RotateCcw, History, ChevronDown } from 'lucide-react'
import OplPublishModal from '../components/opl/OplPublishModal'
import SopImportModal from '../components/opl/SopImportModal'
import OplReadReportModal from '../components/opl/OplReadReportModal'
import OplImportModal from '../components/opl/OplImportModal'
import UserPicker from '../components/UserPicker'
import {
  DocumentoQuizModal,
  DocumentoQrModal,
  NuovaVersioneModal,
  StoricoVersioniModal,
  QuestionIcon,
  QrIcon,
} from '../components/opl/DocumentoModals'
import { STATO_BADGE, downloadBlob, getFileType, numeroBreve } from '../components/opl/documentUtils'

const STATI = ['Bozza', 'In Revisione', 'Approvato', 'Obsoleto']
const TEMPLATES = [
  { label: 'Template OPL', href: '/modelli/Template_OPL.xlsx' },
  { label: 'Template SOP', href: '/modelli/Template_SOP.pptx' },
]

const WIDTHS_KEY = 'lpw_documenti_colonne_v3'
const SORT_KEY = 'lpw_documenti_sort_v1'
const COLUMNS = [
  { key: 'numero', label: '#', title: 'Numero', sortable: true },
  { key: 'tipo', label: 'Tipo', sortable: true },
  { key: 'titolo', label: 'Titolo', sortable: true },
  { key: 'versione', label: 'Ver.', title: 'Versione', sortable: true },
  { key: 'reparto', label: 'Reparto', sortable: true },
  { key: 'linea', label: 'Linea', sortable: true },
  { key: 'stato', label: 'Stato', sortable: true },
  { key: 'azioni', label: 'Azioni', sortable: false },
]
const DEFAULT_WIDTHS = { numero: 90, tipo: 70, titolo: 400, versione: 70, reparto: 160, linea: 120, stato: 120, azioni: 120 }
const sortCollator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' })

function readWidths() {
  try {
    return { ...DEFAULT_WIDTHS, ...JSON.parse(localStorage.getItem(WIDTHS_KEY) || '{}') }
  } catch {
    return DEFAULT_WIDTHS
  }
}

function readSort() {
  try {
    const saved = JSON.parse(localStorage.getItem(SORT_KEY) || 'null')
    if (saved && COLUMNS.some(column => column.sortable && column.key === saved.key) && (saved.dir === 'asc' || saved.dir === 'desc')) return saved
    return null
  } catch {
    return null
  }
}

function writeSort(sort) {
  try {
    if (sort) localStorage.setItem(SORT_KEY, JSON.stringify(sort))
    else localStorage.removeItem(SORT_KEY)
  } catch {
    return
  }
}

function numeroValore(numero) {
  const value = parseInt(numeroBreve(numero), 10)
  return Number.isNaN(value) ? 0 : value
}

function docSortValue(doc, key) {
  if (key === 'numero') {
    const value = parseInt(numeroBreve(doc.numero), 10)
    return Number.isNaN(value) ? null : value
  }
  if (key === 'versione') return Number(doc.versione || 1)
  if (key === 'stato') {
    if (!doc.stato) return null
    const index = STATI.indexOf(doc.stato)
    return index >= 0 ? index : STATI.length
  }
  const value = String(doc[key] || '').trim()
  return value === '-' ? '' : value
}

function sortDocumenti(items, sort) {
  if (!sort) {
    return [...items].sort((a, b) => numeroValore(b.numero) - numeroValore(a.numero))
  }
  const factor = sort.dir === 'desc' ? -1 : 1
  return [...items].sort((a, b) => {
    const va = docSortValue(a, sort.key)
    const vb = docSortValue(b, sort.key)
    const emptyA = va === null || va === ''
    const emptyB = vb === null || vb === ''
    if (emptyA && emptyB) return numeroValore(b.numero) - numeroValore(a.numero)
    if (emptyA) return 1
    if (emptyB) return -1
    if (typeof va === 'number' && typeof vb === 'number') {
      if (va !== vb) return factor * (va - vb)
      if (sort.key === 'stato') {
        const byLabel = sortCollator.compare(a.stato || '', b.stato || '')
        if (byLabel) return factor * byLabel
      }
      return numeroValore(b.numero) - numeroValore(a.numero)
    }
    const diff = sortCollator.compare(String(va), String(vb))
    return diff ? factor * diff : numeroValore(b.numero) - numeroValore(a.numero)
  })
}

function SortHeaderButton({ column, sort, onToggle }) {
  const active = sort?.key === column.key
  const name = column.title || column.label
  const state = active ? (sort.dir === 'asc' ? 'crescente' : 'decrescente') : 'non ordinata'
  return (
    <button
      type="button"
      onClick={() => onToggle(column.key)}
      title="Clicca per ordinare"
      aria-label={`Ordina per ${name}, attualmente ${state}`}
      className={`flex w-full min-w-0 items-center gap-1 pr-2 text-left font-semibold rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'text-gray-800' : 'hover:text-gray-800'}`}
    >
      <span className="truncate">{column.label}</span>
      <span aria-hidden="true" className={`shrink-0 text-[10px] leading-none ${active ? 'text-primary' : 'text-gray-300'}`}>
        {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    </button>
  )
}

export function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}')
  } catch {
    return {}
  }
}

export default function DocumentiPage() {
  const [documenti, setDocumenti] = useState([])
  const [sort, setSort] = useState(readSort)
  const [widths, setWidths] = useState(readWidths)
  const [search, setSearch] = useState('')
  const [filterTipo, setFilterTipo] = useState('')
  const [filterCategoria, setFilterCategoria] = useState('')
  const [filterStato, setFilterStato] = useState('')
  const [filterReparto, setFilterReparto] = useState('')
  const [filterLinea, setFilterLinea] = useState('')
  const [filterArchivio, setFilterArchivio] = useState('attivi')
  const [editingDoc, setEditingDoc] = useState(null)
  const [previewDoc, setPreviewDoc] = useState(null)
  const [quizDoc, setQuizDoc] = useState(null)
  const [versionDoc, setVersionDoc] = useState(null)
  const [historyDoc, setHistoryDoc] = useState(null)
  const [qrDoc, setQrDoc] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const deletePending = useRef(false)
  const [choiceOpen, setChoiceOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [sopOpen, setSopOpen] = useState(false)
  const [publishingDoc, setPublishingDoc] = useState(null)
  const [reportDoc, setReportDoc] = useState(null)
  const [reinvioDoc, setReinvioDoc] = useState(null)
  const [notice, setNotice] = useState('')
  const [nextOplNumber, setNextOplNumber] = useState('')
  const { items: categorie } = useConfigurations('categorie_documento')
  const user = readUser()
  const isAdmin = ['admin', 'administrator', 'amministratore'].includes(String(user.role || user.ruolo || '').toLowerCase())
  const archivio = filterArchivio === 'archiviati'

  useEffect(() => { load() }, [filterTipo, filterCategoria, filterStato, filterArchivio])

  useEffect(() => { writeSort(sort) }, [sort])

  function toggleSort(key) {
    setSort(prev => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  const load = async () => {
    try {
      const params = {}
      if (filterTipo) params.tipo = filterTipo
      if (filterCategoria) params.categoria = filterCategoria
      if (filterStato) params.stato = filterStato
      if (search) params.search = search
      if (archivio) params.archiviati = true
      const res = await api.get('/documenti/', { params })
      setDocumenti((res.data || []).filter(doc => doc.tipo === 'OPL' || doc.tipo === 'SOP'))
      if (isAdmin) {
        const next = await api.get('/documenti/next-number/OPL').catch(() => null)
        setNextOplNumber(next?.data?.numero || '')
      }
    } catch (err) {
      console.error(err)
    }
  }

  const reparti = [...new Set(documenti.map(doc => doc.reparto).filter(Boolean))].sort()
  const linee = [...new Set(documenti.filter(doc => !filterReparto || doc.reparto === filterReparto).map(doc => doc.linea).filter(Boolean))].sort()
  const visibili = documenti.filter(doc =>
    (!filterReparto || doc.reparto === filterReparto) && (!filterLinea || doc.linea === filterLinea)
  )
  const sorted = sortDocumenti(visibili, sort)

  const resizeColumn = (key, startX, startWidth) => {
    const move = event => {
      const width = Math.max(50, startWidth + event.clientX - startX)
      setWidths(current => ({ ...current, [key]: width }))
    }
    const stop = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setWidths(current => {
        localStorage.setItem(WIDTHS_KEY, JSON.stringify(current))
        return current
      })
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', stop)
  }

  const deleteDoc = async (doc) => {
    if (!isAdmin || deletePending.current) return
    if (!window.confirm(`Eliminare ${doc.tipo} ${numeroBreve(doc.numero)} - ${doc.titolo}?`)) return
    deletePending.current = true
    setDeleting(true)
    try {
      await api.delete(`/documenti/${doc._id}`)
      setPreviewDoc(null)
      await load()
    } catch (err) {
      alert(err.response?.status === 403 ? 'Non hai il permesso di eliminare questo documento.' : 'Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      deletePending.current = false
      setDeleting(false)
    }
  }

  const archivia = async (doc) => {
    if (!isAdmin) return
    const label = `${doc.tipo} ${numeroBreve(doc.numero)} - ${doc.titolo}`
    if (!window.confirm(`Archiviare ${label}?\n\nSparisce da questa lista e dalle letture da fare, ma resta nello storico. Le letture ancora aperte vengono chiuse.`)) return
    try {
      await api.post(`/documenti/${doc._id}/archivia`)
      setNotice(`${doc.tipo} ${numeroBreve(doc.numero)} archiviata. La trovi con il filtro "Archiviati".`)
      await load()
    } catch (err) {
      alert('Errore archiviazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  const ripristina = async (doc) => {
    if (!isAdmin) return
    try {
      await api.post(`/documenti/${doc._id}/ripristina`)
      setNotice(`${doc.tipo} ${numeroBreve(doc.numero)} ripristinata.`)
      await load()
    } catch (err) {
      alert('Errore ripristino: ' + (err.response?.data?.detail || err.message))
    }
  }

  const menuItems = doc => {
    const attivo = !doc.archiviato
    return [
      attivo && isAdmin && doc.pubblicata && doc.stato === 'Approvato' && {
        key: 'reinvia', label: 'Reinvia ai reparti', icon: <Send size={15} />,
        onClick: () => { setNotice(''); setReinvioDoc(doc) },
      },
      attivo && (doc.pubblicata
        ? { key: 'report', label: 'Report letture', icon: <BarChart3 size={15} />, onClick: () => setReportDoc(doc) }
        : { key: 'pubblica', label: 'Pubblica e assegna', icon: <Send size={15} />, onClick: () => setPublishingDoc(doc) }),
      attivo && { key: 'domande', label: 'Domande di verifica', icon: <QuestionIcon size={15} />, onClick: () => setQuizDoc(doc) },
      attivo && { key: 'versione', label: 'Carica nuova versione', icon: <Upload size={15} />, onClick: () => setVersionDoc(doc) },
      (doc.versioni_precedenti || []).length > 0 && { key: 'storico', label: 'Storico versioni', icon: <History size={15} />, onClick: () => setHistoryDoc(doc) },
      { key: 'qr', label: 'QR code', icon: <QrIcon size={15} />, onClick: () => setQrDoc(doc) },
      attivo && { key: 'modifica', label: 'Modifica dati', icon: <Edit2 size={15} />, onClick: () => setEditingDoc(doc) },
      isAdmin && { separator: true, key: 'sep' },
      isAdmin && (doc.archiviato
        ? { key: 'ripristina', label: 'Ripristina', icon: <RotateCcw size={15} />, onClick: () => ripristina(doc), tone: 'ok' }
        : { key: 'archivia', label: 'Archivia', icon: <Archive size={15} />, onClick: () => archivia(doc), tone: 'danger' }),
    ].filter(Boolean)
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-start gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Documenti</h1>
          {isAdmin && nextOplNumber && (
            <p className="text-sm text-gray-500 mt-1">Prossima codifica: <span className="font-semibold text-amber-700">{numeroBreve(nextOplNumber)}</span></p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {TEMPLATES.map(template => (
            <a
              key={template.href}
              href={template.href}
              download
              className="border border-gray-300 bg-white rounded-lg px-3 py-2 text-sm flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Download size={15} /> {template.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => setChoiceOpen(true)}
            className="bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-amber-800 font-medium"
          >
            <Plus size={18} /> Nuovo
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow p-3 mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Cerca"
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
          <option value="">OPL e SOP</option>
          <option value="OPL">OPL</option>
          <option value="SOP">SOP</option>
        </select>
        <select value={filterCategoria} onChange={(e) => setFilterCategoria(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
          <option value="">Tutte le categorie</option>
          {categorie.map(c => <option key={c._id || c.label} value={c.label}>{c.label}</option>)}
        </select>
        <select value={filterReparto} onChange={(e) => { setFilterReparto(e.target.value); setFilterLinea('') }} className="border rounded-lg px-3 py-2 text-sm">
          <option value="">Tutti i reparti</option>
          {reparti.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={filterLinea} onChange={(e) => setFilterLinea(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
          <option value="">Tutte le linee</option>
          {linee.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={filterStato} onChange={(e) => setFilterStato(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
          <option value="">Tutti gli stati</option>
          {STATI.map(s => <option key={s}>{s}</option>)}
        </select>
        <select value={filterArchivio} onChange={(e) => setFilterArchivio(e.target.value)} aria-label="Archivio" className="border rounded-lg px-3 py-2 text-sm">
          <option value="attivi">In uso</option>
          <option value="archiviati">Archiviati</option>
        </select>
      </div>

      {notice && <p role="status" className="mb-3 text-sm text-green-700">{notice}</p>}

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm table-fixed">
          <colgroup>
            {COLUMNS.map(column => <col key={column.key} style={{ width: widths[column.key] }} />)}
          </colgroup>
          <thead className="bg-gray-50">
            <tr className="text-left text-gray-500">
              {COLUMNS.map(column => (
                <th
                  key={column.key}
                  aria-sort={column.sortable ? (sort?.key === column.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                  className="p-3 relative select-none"
                >
                  {column.sortable
                    ? <SortHeaderButton column={column} sort={sort} onToggle={toggleSort} />
                    : <span className="font-semibold">{column.label}</span>}
                  {column.key !== 'azioni' && (
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Larghezza colonna ${column.title || column.label}`}
                      title="Trascina per ridimensionare. Doppio clic per ripristinare."
                      onMouseDown={event => {
                        event.preventDefault()
                        event.stopPropagation()
                        resizeColumn(column.key, event.clientX, event.currentTarget.parentElement.offsetWidth)
                      }}
                      onClick={event => event.stopPropagation()}
                      onDoubleClick={event => {
                        event.stopPropagation()
                        const next = { ...widths, [column.key]: DEFAULT_WIDTHS[column.key] }
                        setWidths(next)
                        localStorage.setItem(WIDTHS_KEY, JSON.stringify(next))
                      }}
                      className="absolute right-0 top-0 h-full w-2 cursor-col-resize hover:bg-amber-200"
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr><td colSpan={COLUMNS.length} className="text-center text-gray-400 py-8">{archivio ? 'Nessun documento archiviato' : 'Nessun documento'}</td></tr>
            ) : (
              sorted.map(doc => (
                <tr
                  key={doc._id}
                  className="border-t cursor-pointer hover:bg-gray-50 focus-within:bg-gray-50"
                  onClick={event => {
                    if (!event.target.closest('button, a')) setPreviewDoc(doc)
                  }}
                >
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      aria-label={`Apri ${doc.tipo} ${numeroBreve(doc.numero)}: ${doc.titolo}`}
                      className="font-mono text-primary font-bold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {numeroBreve(doc.numero)}
                    </button>
                  </td>
                  <td className="p-3 text-xs font-semibold text-gray-600">{doc.tipo}</td>
                  <td className="p-3 font-medium truncate" title={doc.titolo}>{doc.titolo}</td>
                  <td className="p-3 text-xs font-semibold text-gray-600">v{doc.versione || 1}</td>
                  <td className="p-3 text-xs truncate" title={doc.reparto || ''}>{doc.reparto || '-'}</td>
                  <td className="p-3 text-xs truncate" title={doc.linea || ''}>{doc.linea || '-'}</td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATO_BADGE[doc.stato] || STATO_BADGE.Bozza}`}>
                      {doc.stato}
                    </span>
                  </td>
                  <td className="p-3">
                    <AzioniMenu label={`Azioni per ${doc.tipo} ${numeroBreve(doc.numero)}`} items={menuItems(doc)} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {choiceOpen && (
        <OplChoiceModal
          onClose={() => setChoiceOpen(false)}
          onImport={() => { setChoiceOpen(false); setImportOpen(true) }}
          onSop={() => { setChoiceOpen(false); setSopOpen(true) }}
        />
      )}
      {importOpen && <OplImportModal onClose={() => setImportOpen(false)} onImported={load} />}
      {sopOpen && <SopImportModal onClose={() => setSopOpen(false)} onImported={load} />}
      {editingDoc && <EditModal doc={editingDoc} onClose={() => setEditingDoc(null)} onSaved={load} />}
      {previewDoc && (
        <PreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onDelete={isAdmin ? () => deleteDoc(previewDoc) : undefined}
          deleting={deleting}
        />
      )}
      {quizDoc && (
        <DocumentoQuizModal
          doc={quizDoc}
          onClose={() => setQuizDoc(null)}
          onSaved={() => setNotice(`Domande di ${quizDoc.tipo} ${numeroBreve(quizDoc.numero)} salvate.`)}
        />
      )}
      {versionDoc && (
        <NuovaVersioneModal
          doc={versionDoc}
          onClose={() => setVersionDoc(null)}
          onUploaded={result => {
            setNotice(`${versionDoc.tipo} ${numeroBreve(versionDoc.numero)}: caricata la v${result?.versione || (versionDoc.versione || 1) + 1}. Ora è Approvata: usa Pubblica e assegna per assegnare la lettura.`)
            setVersionDoc(null)
            load()
          }}
        />
      )}
      {historyDoc && <StoricoVersioniModal doc={historyDoc} onClose={() => setHistoryDoc(null)} />}
      {qrDoc && <DocumentoQrModal doc={qrDoc} onClose={() => setQrDoc(null)} />}
      {publishingDoc && <OplPublishModal documento={publishingDoc} onClose={() => setPublishingDoc(null)} onPublished={load} />}
      {reinvioDoc && <ReinvioModal doc={reinvioDoc} onClose={() => setReinvioDoc(null)} onSent={count => { setNotice(`Nuova lettura assegnata a ${count} destinatari.`); setReinvioDoc(null) }} />}
      {reportDoc && <OplReadReportModal documento={reportDoc} onClose={() => setReportDoc(null)} />}
    </div>
  )
}

function AzioniMenu({ label, items }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()

  const close = (focusButton = false) => {
    setOpen(false)
    setPos(null)
    if (focusButton) buttonRef.current?.focus()
  }

  useLayoutEffect(() => {
    if (!open) return
    const button = buttonRef.current
    const menu = menuRef.current
    if (!button || !menu) return
    const rect = button.getBoundingClientRect()
    const width = menu.offsetWidth
    const height = menu.offsetHeight
    const left = Math.min(Math.max(8, rect.right - width), Math.max(8, window.innerWidth - width - 8))
    let top = rect.bottom + 4
    if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4)
    setPos({ top, left })
  }, [open])

  useEffect(() => {
    if (!open || !pos) return undefined
    menuRef.current?.querySelector('[role="menuitem"]')?.focus()
    const outside = event => {
      if (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) return
      close()
    }
    const escape = event => { if (event.key === 'Escape') close(true) }
    const dismiss = event => {
      if (menuRef.current?.contains(event.target)) return
      close()
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [open, pos !== null])

  const onMenuKeyDown = event => {
    const nodes = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || [])
    if (!nodes.length) return
    const index = nodes.indexOf(document.activeElement)
    let next = null
    if (event.key === 'ArrowDown') next = nodes[(index + 1) % nodes.length]
    else if (event.key === 'ArrowUp') next = nodes[(index - 1 + nodes.length) % nodes.length]
    else if (event.key === 'Home') next = nodes[0]
    else if (event.key === 'End') next = nodes[nodes.length - 1]
    else if (event.key === 'Tab') { close(); return }
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }

  const toneClass = tone => (tone === 'danger' ? 'text-red-700 hover:bg-red-50 focus:bg-red-50' : tone === 'ok' ? 'text-green-700 hover:bg-green-50 focus:bg-green-50' : 'text-gray-800 hover:bg-gray-100 focus:bg-gray-100')

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={event => { event.stopPropagation(); if (open) close(); else setOpen(true) }}
        className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        Azioni <ChevronDown size={14} aria-hidden="true" className={open ? 'rotate-180' : ''} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          onClick={event => event.stopPropagation()}
          style={{ position: 'fixed', top: pos ? pos.top : 0, left: pos ? pos.left : 0, visibility: pos ? 'visible' : 'hidden', zIndex: 60 }}
          className="min-w-[13rem] max-w-[calc(100vw-16px)] rounded-lg border border-gray-200 bg-white py-1 shadow-xl"
        >
          {items.map(item => (
            item.separator
              ? <div key={item.key} role="separator" className="my-1 border-t border-gray-100" />
              : (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  onClick={() => { close(); item.onClick() }}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm focus:outline-none ${toneClass(item.tone)}`}
                >
                  <span className="shrink-0" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              )
          ))}
        </div>,
        document.body,
      )}
    </>
  )
}

export function OplChoiceModal({ onClose, onImport, onSop }) {
  const options = [
    { title: 'Importa OPL da Excel', text: 'Una o più OPL, salvate come immagine', onClick: onImport },
    { title: 'Importa SOP', text: 'Più file PowerPoint o PDF', onClick: onSop },
  ]
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="px-5 py-4 border-b flex justify-between items-center">
          <h2 className="font-bold text-gray-800">Nuovo documento</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {options.map(option => (
            <button
              key={option.title}
              type="button"
              onClick={option.onClick}
              className="border rounded-lg p-5 text-left hover:border-amber-600 hover:bg-amber-50"
            >
              <div className="font-semibold text-gray-800">{option.title}</div>
              <div className="text-xs text-gray-500 mt-1">{option.text}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PreviewModal({ doc, onClose, onDelete, deleting = false }) {
  const fileType = getFileType(doc.file_name)
  const canShow = fileType === 'pdf' || fileType === 'image'
  const [blobUrl, setBlobUrl] = useState(null)
  const [loading, setLoading] = useState(canShow)
  const [error, setError] = useState(null)
  const [fit, setFit] = useState(true)
  const originalLabel = doc.excel_file_id ? 'Excel' : doc.originale_file_id ? 'PowerPoint' : null

  useEffect(() => {
    if (!canShow) return undefined
    let url = null
    let cancelled = false
    api.get(`/documenti/${doc._id}/file`, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        url = URL.createObjectURL(res.data)
        setBlobUrl(url)
      })
      .catch(err => { if (!cancelled) setError(err.response?.data?.detail || err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc._id, canShow])

  let content
  if (loading) {
    content = <div className="h-full flex items-center justify-center text-gray-500">Caricamento...</div>
  } else if (error) {
    content = <div className="h-full flex items-center justify-center text-red-600 p-6">{error}</div>
  } else if (fileType === 'pdf' && blobUrl) {
    content = <iframe src={blobUrl} className="w-full h-full border-0" title={doc.titolo} />
  } else if (fileType === 'image' && blobUrl) {
    content = (
      <div className={`h-full p-2 flex justify-center ${fit ? 'items-center overflow-hidden' : 'items-start overflow-auto'}`}>
        <img
          src={blobUrl}
          alt={doc.titolo}
          onClick={() => setFit(value => !value)}
          className={fit ? 'max-w-full max-h-full object-contain cursor-zoom-in block' : 'w-full max-w-none cursor-zoom-out block'}
        />
      </div>
    )
  } else {
    content = <div className="h-full flex items-center justify-center text-gray-500">Anteprima non disponibile, usa Scarica</div>
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl h-[92vh] flex flex-col shadow-2xl">
        <div className="bg-primary text-white px-6 py-3 rounded-t-xl flex justify-between items-center">
          <div className="min-w-0">
            <div className="font-semibold truncate">{doc.tipo} {numeroBreve(doc.numero)} - {doc.titolo}</div>
            <div className="text-xs opacity-80">v{doc.versione || 1} • {doc.stato}</div>
          </div>
          <div className="flex gap-2 items-center flex-shrink-0">
            {fileType === 'image' && blobUrl && (
              <button
                type="button"
                onClick={() => setFit(value => !value)}
                className="bg-white text-gray-700 px-3 py-1.5 rounded text-sm flex items-center gap-1 hover:bg-gray-100"
              >
                {fit ? <ZoomIn size={16} /> : <ZoomOut size={16} />}
                {fit ? 'Ingrandisci' : 'Adatta'}
              </button>
            )}
            {originalLabel && (
              <button
                type="button"
                onClick={() => downloadBlob(`/documenti/${doc._id}/originale`, doc.file_name_originale || doc.numero)}
                className="bg-white text-green-700 px-3 py-1.5 rounded text-sm flex items-center gap-1 hover:bg-gray-100"
              >
                <FileSpreadsheet size={16} /> {originalLabel}
              </button>
            )}
            {!doc.originale_file_id && (
              <button
                type="button"
                onClick={() => downloadBlob(`/documenti/${doc._id}/file`, doc.file_name)}
                className="bg-white text-primary px-3 py-1.5 rounded text-sm flex items-center gap-1 hover:bg-gray-100"
              >
                <Download size={16} /> Scarica
              </button>
            )}
            <button type="button" onClick={onClose} disabled={deleting} aria-label="Chiudi anteprima" className="hover:bg-primary-light p-1.5 rounded disabled:opacity-50">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden bg-gray-100">{content}</div>
        {onDelete && (
          <div className="shrink-0 border-t px-4 py-2">
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 rounded px-2 py-1 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 size={16} /> {deleting ? 'Eliminazione...' : 'Elimina documento'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function EditModal({ doc, onClose, onSaved }) {
  const [form, setForm] = useState({
    titolo: doc.titolo || '',
    categoria: doc.categoria || '',
    reparto: doc.reparto || '',
    linea: doc.linea || '',
    macchina: doc.macchina || '',
    autore: doc.autore || '',
    autore_id: doc.autore_id || '',
    descrizione: doc.descrizione || '',
    stato: doc.stato || 'Bozza',
  })
  const [saving, setSaving] = useState(false)
  const approvato = doc.stato === 'Approvato'
  const [unlocked, setUnlocked] = useState(!approvato)
  const { items: categorie } = useConfigurations('categorie_documento')

  const save = async (stato) => {
    setSaving(true)
    try {
      await api.put(`/documenti/${doc._id}`, { ...form, stato })
      onSaved()
      onClose()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    save(approvato ? 'In Revisione' : form.stato)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="bg-primary text-white p-4 rounded-t-xl flex justify-between items-center sticky top-0">
          <h2 className="text-lg font-bold">{doc.tipo} {numeroBreve(doc.numero)} (v{doc.versione || 1})</h2>
          <button type="button" onClick={onClose} aria-label="Chiudi"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATO_BADGE[doc.stato] || STATO_BADGE.Bozza}`}>{doc.stato}</span>
            {approvato && !unlocked && (
              <button type="button" onClick={() => setUnlocked(true)} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50 flex items-center gap-2">
                <Edit2 size={14} /> Modifica
              </button>
            )}
            {approvato && unlocked && (
              <span className="text-xs text-amber-700">Al salvataggio il documento torna In Revisione</span>
            )}
          </div>
          <fieldset disabled={!unlocked} className="space-y-4 disabled:opacity-70">
            <DocumentFields form={form} setForm={setForm} categorie={categorie} />
          </fieldset>
          <p className="text-xs text-gray-500">Per sostituire il file usa il pulsante con la freccia verso l’alto (Nuova versione): la versione attuale resta nello storico.</p>
          <div className="flex justify-end gap-2 pt-4 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">{unlocked ? 'Annulla' : 'Chiudi'}</button>
            {unlocked && (
              <button type="submit" disabled={saving} className="px-6 py-2 border border-primary text-primary rounded-lg hover:bg-gray-50 disabled:opacity-50">
                {saving ? 'Salvo...' : 'Salva'}
              </button>
            )}
            {unlocked && (
              <button type="button" onClick={() => save('Approvato')} disabled={saving} className="px-6 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 disabled:opacity-50">
                Approva
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

function DocumentFields({ form, setForm, categorie }) {
  const [reparti, setReparti] = useState([])
  const set = (field, value) => setForm(current => ({ ...current, [field]: value }))

  useEffect(() => {
    api.get('/reparti/')
      .then(res => setReparti((res.data || []).filter(r => r.attivo !== false)))
      .catch(err => console.error('Errore reparti:', err))
  }, [])

  const linee = (reparti.find(r => r.nome === form.reparto)?.linee || []).filter(l => l.attivo !== false)
  const lineaSel = linee.find(l => l.nome === form.linea)
  const macchine = [
    ...(lineaSel?.macchine || []),
    ...(lineaSel?.aree || []).filter(a => a.attivo !== false).flatMap(a => a.macchine || []),
  ].filter(m => m.attivo !== false)

  const text = (label, field) => (
    <label className="block">
      <span className="block text-sm font-medium mb-1">{label}</span>
      <input value={form[field]} onChange={(e) => set(field, e.target.value)} className="w-full border rounded-lg px-3 py-2" />
    </label>
  )

  return (
    <>
      {text('Titolo', 'titolo')}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <SelectField
          label="Categoria"
          value={form.categoria}
          options={categorie.map(c => c.label)}
          onChange={value => set('categoria', value)}
        />
        <div>
            <span className="block text-sm font-medium mb-1">Autore</span>
            <UserPicker
              value={form.autore ? { id: form.autore_id || null, name: form.autore } : null}
              onChange={picked => setForm(current => ({ ...current, autore_id: picked?.id || '', autore: picked?.name || '' }))}
              mode="single"
              placeholder="Cerca autore..."
            />
          </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SelectField
          label="Reparto"
          value={form.reparto}
          options={reparti.map(r => r.nome)}
          onChange={value => setForm(current => ({ ...current, reparto: value, linea: '', macchina: '' }))}
        />
        <SelectField
          label="Linea"
          value={form.linea}
          options={linee.map(l => l.nome)}
          disabled={!form.reparto}
          onChange={value => setForm(current => ({ ...current, linea: value, macchina: '' }))}
        />
        <SelectField
          label="Macchina"
          value={form.macchina}
          options={[...new Set(macchine.map(m => m.nome))]}
          disabled={!form.linea}
          onChange={value => set('macchina', value)}
        />
      </div>
      <label className="block">
        <span className="block text-sm font-medium mb-1">Descrizione</span>
        <textarea value={form.descrizione} onChange={(e) => set('descrizione', e.target.value)} rows={2} className="w-full border rounded-lg px-3 py-2" />
      </label>
    </>
  )
}

function withCurrent(options, current) {
  return current && !options.includes(current) ? [current, ...options] : options
}

function SelectField({ label, value, options, onChange, disabled = false }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium mb-1">{label}</span>
      <select
        value={value || ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
      >
        <option value="">-- Seleziona --</option>
        {withCurrent(options, value).map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  )
}

function ReinvioModal({ doc, onClose, onSent }) {
  const [reparti, setReparti] = useState([])
  const [selected, setSelected] = useState([])
  const [scadenza, setScadenza] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState(null)
  const [historyBusy, setHistoryBusy] = useState(false)
  const pending = useRef(false)
  const request = useRef(null)

  useEffect(() => {
    let live = true
    api.get('/reparti/').then(res => {
      if (live) setReparti([...new Set((res.data || []).filter(r => r.attivo !== false && r.nome).map(r => r.nome))].sort((a, b) => a.localeCompare(b, 'it')))
    }).catch(() => { if (live) setError('Impossibile caricare i reparti.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])

  const errorText = err => typeof err.response?.data?.detail === 'string' ? err.response.data.detail : 'Operazione non riuscita. Riprova.'

  const send = async event => {
    event.preventDefault()
    if (pending.current || !selected.length || !scadenza) return
    const date = new Date(`${scadenza}T23:59:59`)
    if (!Number.isFinite(date.getTime()) || date <= new Date()) { setError('La scadenza deve essere futura.'); return }
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const payload = { reparti: [...selected].sort(), scadenza: date.toISOString(), versione: Number(doc.versione || 1) }
      const signature = JSON.stringify(payload)
      if (request.current?.signature !== signature) {
        const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
        bytes[6] = (bytes[6] & 15) | 64
        bytes[8] = (bytes[8] & 63) | 128
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
        const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
        request.current = { signature, id }
      }
      const res = await api.post(`/opl-letture/${doc._id}/reinvia`, { ...payload, richiesta_id: request.current.id })
      onSent(res.data.destinatari)
    } catch (err) { setError(errorText(err)) }
    finally { pending.current = false; setBusy(false) }
  }

  const loadHistory = async () => {
    if (history) { setHistory(null); return }
    setHistoryBusy(true)
    setError('')
    try { setHistory((await api.get(`/opl-letture/${doc._id}/storico-invii`)).data.items || []) }
    catch (err) { setError(errorText(err)) }
    finally { setHistoryBusy(false) }
  }

  const formatDate = value => value ? new Date(value).toLocaleString('it-IT') : '-'

  const rowText = row => {
    if (row.confirmed_at) return `Confermata: ${formatDate(row.confirmed_at)}`
    if (row.status === 'sostituita') return 'Sostituita da una nuova versione'
    if (row.status === 'annullata') return 'Annullata (documento archiviato)'
    return `Da leggere entro ${formatDate(row.scadenza)}`
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form aria-label="Reinvia ai reparti" onSubmit={send} className="max-h-[90vh] w-full max-w-xl overflow-auto rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h2 className="font-bold">Reinvia ai reparti</h2><p className="break-words text-sm text-gray-600">{doc.numero} · {doc.titolo} · v{doc.versione || 1}</p></div>
          <button type="button" aria-label="Chiudi" disabled={busy} onClick={onClose}><X size={18} /></button>
        </div>
        <p className="mt-3 text-sm text-gray-600">L’invio richiede una nuova conferma anche a chi ha già letto.</p>
        <fieldset disabled={busy || loading} className="mt-3 space-y-3">
          <legend className="text-sm font-semibold">Reparti</legend>
          <div className="max-h-44 space-y-1 overflow-auto rounded-lg border p-2">
            {loading ? <p className="text-sm">Caricamento…</p> : reparti.length ? reparti.map(nome => <label key={nome} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(nome)} onChange={e => setSelected(e.target.checked ? [...selected, nome] : selected.filter(item => item !== nome))} />{nome}</label>) : <p className="text-sm">Nessun reparto disponibile.</p>}
          </div>
          <label className="block text-sm">Scadenza<input required type="date" value={scadenza} onChange={e => setScadenza(e.target.value)} className="ml-2 rounded border p-1" /></label>
        </fieldset>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        {history && (
          <div className="mt-3 max-h-56 overflow-auto rounded-lg border p-2">
            {history.length ? history.map(batch => (
              <details key={batch.id} className="border-b py-1 text-sm">
                <summary className="cursor-pointer">{formatDate(batch.assigned_at)} · v{batch.version} · {batch.righe.filter(row => row.confirmed_at).length}/{batch.righe.length} conferme</summary>
                <ul className="space-y-1 py-2">
                  {batch.righe.map(row => <li key={row.id}>{row.nome || '-'} · {row.reparto || '-'} · {rowText(row)}</li>)}
                </ul>
              </details>
            )) : <p className="text-sm">Nessun invio registrato.</p>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <button type="button" disabled={historyBusy || busy} onClick={loadHistory} className="text-sm text-indigo-700 hover:underline">{historyBusy ? 'Caricamento…' : history ? 'Nascondi storico' : 'Storico invii'}</button>
          <button type="submit" disabled={busy || loading || !selected.length || !scadenza} className="rounded-lg bg-primary px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? 'Invio…' : 'Invia'}</button>
        </div>
      </form>
    </div>
  )
}
