import { useState } from 'react'
import api from '../services/api'
import { getDeviceToken } from '../services/badgeReader'

export default function BadgeClaimForm({ uid, onAuthenticated, onCancel }) {
  const [upn, setUpn] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!upn.trim() || !password) {
      setError('Inserisci utente e password')
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await api.post(
        '/badges/claim',
        { uid, upn: upn.trim(), password },
        { headers: { 'X-Device-Token': getDeviceToken() || '' } }
      )
      onAuthenticated(res.data)
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Associazione non riuscita')
    } finally {
      setPassword('')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <p className="font-semibold text-gray-900">Badge non associato</p>
        <p className="text-sm text-gray-600">Accedi una volta con il tuo utente Windows per collegarlo.</p>
      </div>
      {error && <div role="alert" className="bg-red-50 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>}
      <div>
        <label htmlFor="claim-upn" className="block text-sm font-medium text-gray-700 mb-1">Utente aziendale</label>
        <input id="claim-upn" type="text" value={upn} onChange={event => setUpn(event.target.value)} placeholder="nome.cognome@lindt.com" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary" />
      </div>
      <div>
        <label htmlFor="claim-password" className="block text-sm font-medium text-gray-700 mb-1">Password Windows</label>
        <input id="claim-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary" />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} disabled={saving} className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">Annulla</button>
        <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-light disabled:opacity-50">{saving ? 'Collegamento...' : 'Collega badge ed entra'}</button>
      </div>
    </form>
  )
}
