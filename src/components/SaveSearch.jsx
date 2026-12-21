import {useState} from 'react'
import {Link} from 'react-router-dom'
import './SaveSearch.css'
import {cleanSearch,cleanSavedSearches,addSavedSearch} from '../lib/customer-discovery'
import {updateCustomerMetadata} from '../lib/customer-metadata'
export default function SaveSearch({session,query}){
  const [open,setOpen]=useState(false),[name,setName]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const sanitized=cleanSearch(query)
  if(!session||!sanitized)return null
  async function submit(e){
    e.preventDefault()
    if(busy||!name.trim())return
    setBusy(true);setMessage('')
    try{
      const saved=cleanSavedSearches(session.user.user_metadata?.kiki_saved_searches_v1)
      if(saved.length>=8&&!saved.some(s=>s.query===sanitized)){setMessage('Tienes 8 búsquedas guardadas. Elimina una desde Mi cuenta para guardar otra.');return}
      await updateCustomerMetadata(session.user.id,{kiki_saved_searches_v1:addSavedSearch(saved,name,sanitized)})
      setOpen(false);setName('');setMessage('Búsqueda guardada.')
    }catch{setMessage('No se pudo guardar. Inténtalo de nuevo.')}
    finally{setBusy(false)}
  }
  return <div className="kf-save-search">
    {!open?<button type="button" onClick={()=>{setOpen(true);setMessage('')}}>Guardar búsqueda</button>:<form onSubmit={submit}><label>Nombre de la búsqueda<input autoFocus value={name} maxLength={48} onChange={e=>setName(e.target.value)} placeholder="Ej. Dulces de menos de $60" required/></label><button type="submit" disabled={busy||!name.trim()}>{busy?'Guardando…':'Guardar'}</button><button type="button" disabled={busy} onClick={()=>setOpen(false)}>Cancelar</button></form>}
    {message&&<p role="status">{message}</p>}<Link to="/mi-cuenta#busquedas">Mis búsquedas</Link>
  </div>
}
