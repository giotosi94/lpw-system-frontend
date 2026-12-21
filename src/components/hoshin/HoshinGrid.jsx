import { Link } from 'react-router-dom'
import { calcolaSpan, campiVisibili, mappaPilastri, siglaCanonica, valoreCampo } from './hoshinUtils'

export const HOSHIN_CSS = `
.hk-scroll{overflow-x:auto;padding-bottom:4px}
.hk-table{border-collapse:collapse;min-width:1100px;width:100%;background:#fff;color:#000;font-family:Calibri,Carlito,Arial,sans-serif;font-size:12px;border:2px solid #000}
.hk-table th,.hk-table td{border:1px solid #000;padding:4px 6px;text-align:center;vertical-align:middle;line-height:1.25;overflow-wrap:break-word}
.hk-table thead th{background:#ccb062;font-weight:700}
.hk-table td.hk-ba{font-weight:800;font-size:17px;min-width:92px}
.hk-table td.hk-kb{font-size:13px;min-width:96px}
.hk-table td.hk-ko{font-weight:700;font-size:13px;min-width:110px}
.hk-table td.hk-oa{min-width:96px}
.hk-table td.hk-st{min-width:150px}
.hk-table td.hk-v3{min-width:170px}
.hk-table td.hk-va{min-width:150px;background:#f5efe0}
.hk-table td.hk-pi{min-width:58px;font-weight:600}
.hk-table td.hk-ow{min-width:90px}
.hk-table td.hk-kpi{text-align:left;min-width:220px}
.hk-table td.hk-val{min-width:68px;white-space:nowrap}
.hk-table td.hk-unico{color:#374151}
.hk-pi a{color:#1f4e9c;text-decoration:underline}
.hk-nota{position:relative}
.hk-nota::after{content:"";position:absolute;top:0;right:0;border-style:solid;border-width:0 7px 7px 0;border-color:transparent #d92323 transparent transparent}
.hk-nota-btn{cursor:help}
.hk-lead{width:44px;min-width:44px;background:#fafafa}
.hk-lead input{width:16px;height:16px;cursor:pointer;vertical-align:middle}
.hk-warn{display:inline-block;margin-left:4px;color:#b45309;font-weight:900;cursor:help}
.hk-skip td:not(.hk-lead){opacity:.38}
.hk-actions{white-space:nowrap;width:136px;min-width:136px;padding:3px 4px!important;background:#fafafa}
.hk-actions button{display:inline-block;width:24px;height:24px;padding:0;margin:0 1px;border:0;border-radius:6px;background:transparent;color:#4b5563;cursor:pointer;line-height:1;vertical-align:middle}
.hk-actions button svg{display:inline-block;vertical-align:middle}
.hk-actions button:hover:not(:disabled),.hk-actions button:focus-visible{background:#e5e7eb;color:#111;outline:none}
.hk-actions button:disabled{opacity:.3;cursor:default}
.hk-actions button.hk-del{color:#dc2626}
.hk-actions button.hk-del:hover{background:#fee2e2}
.hk-empty{height:60px;color:#6b7280;font-style:italic}
`

function Nota({ testo, children }) {
  if (!testo) return children
  return (
    <span className="hk-nota-btn" title={testo}>
      {children}
      <span className="sr-only"> (nota: {testo})</span>
    </span>
  )
}

function Pilastri({ row, mappa, link }) {
  const sigle = row.pilastri || []
  return sigle.map((sigla, indice) => {
    const pillar = link ? mappa.get(siglaCanonica(sigla)) : null
    return (
      <span key={`${sigla}-${indice}`}>
        {indice > 0 && ', '}
        {pillar ? <Link to={`/pillars/${pillar._id}?tab=hoshin`} title={`Apri il pilastro ${pillar.sigla}`}>{sigla}</Link> : sigla}
      </span>
    )
  })
}

export default function HoshinGrid({ righe, config, pillars = [], ariaLabel, emptyText, renderActions, lead, linkPilastri = false }) {
  const colonne = config.colonne || []
  const visibili = campiVisibili(righe)
  const keys = visibili.map(campo => campo.key)
  const spans = calcolaSpan(righe, keys)
  const mappa = mappaPilastri(pillars)
  const totale = visibili.length + 1 + colonne.length + (lead ? 1 : 0) + (renderActions ? 1 : 0)
  return (
    <div className="hk-scroll">
      <style>{HOSHIN_CSS}</style>
      <table className="hk-table" aria-label={ariaLabel}>
        <thead>
          <tr>
            {lead && <th className="hk-lead">{lead.header}</th>}
            {visibili.map(campo => (
              <th key={campo.key} style={{ fontSize: campo.size }}>{campo.header || config.vision_label || 'Strategy Vision'}</th>
            ))}
            <th style={{ fontSize: 11 }}>CONTROL ITEMS (KPI)</th>
            {colonne.map(colonna => <th key={colonna.id}>{colonna.label}</th>)}
            {renderActions && <th className="hk-actions"><span className="sr-only">Azioni</span></th>}
          </tr>
        </thead>
        <tbody>
          {righe.length === 0 && (
            <tr><td colSpan={totale} className="hk-empty">{emptyText}</td></tr>
          )}
          {righe.map((row, indice) => {
            const note = row.note || {}
            const valori = row.valori || {}
            const saltata = lead && lead.isSkipped && lead.isSkipped(row, indice)
            return (
              <tr key={row._id} className={saltata ? 'hk-skip' : undefined}>
                {lead && <td className="hk-lead">{lead.cell(row, indice)}</td>}
                {visibili.map(campo => {
                  const span = spans[indice][campo.key]
                  if (span === 0) return null
                  const nota = note[campo.key]
                  return (
                    <td key={campo.key} rowSpan={span > 1 ? span : undefined} className={`${campo.cls}${nota ? ' hk-nota' : ''}`}>
                      <Nota testo={nota}>
                        {campo.key === 'pilastri' ? <Pilastri row={row} mappa={mappa} link={linkPilastri} /> : valoreCampo(row, campo.key)}
                      </Nota>
                    </td>
                  )
                })}
                <td className={`hk-kpi${note.kpi ? ' hk-nota' : ''}`}><Nota testo={note.kpi}>{row.kpi}</Nota></td>
                {row.testo_unico && colonne.length > 0 ? (
                  <td colSpan={colonne.length} className="hk-unico">{row.testo_unico}</td>
                ) : colonne.map(colonna => {
                  const valore = valori[colonna.id] || {}
                  return (
                    <td key={colonna.id} className={`hk-val${valore.nota ? ' hk-nota' : ''}`}>
                      <Nota testo={valore.nota}>{valore.t || ''}</Nota>
                    </td>
                  )
                })}
                {renderActions && <td className="hk-actions">{renderActions(row, indice)}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

