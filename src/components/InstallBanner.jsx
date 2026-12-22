import {createContext,useContext,useEffect,useState} from 'react'
import './InstallBanner.css'

const InstallContext=createContext(null),KEY='kiki-install-banner'
function dismissed(){try{return localStorage.getItem(KEY)==='1'}catch{return false}}
function remember(){try{localStorage.setItem(KEY,'1')}catch{}}

export function InstallProvider({children}){
  const [closed,setClosed]=useState(dismissed),[installed,setInstalled]=useState(false),[ios,setIOS]=useState(false),[prompt,setPrompt]=useState(null)
  useEffect(()=>{
    const mode=window.matchMedia('(display-mode: standalone)')
    const detect=()=>setInstalled(mode.matches||window.navigator.standalone===true)
    detect()
    setIOS(/iphone|ipad|ipod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1))
    function capture(e){e.preventDefault();setPrompt(e)}
    function finished(){setInstalled(true);setPrompt(null);remember()}
    window.addEventListener('beforeinstallprompt',capture)
    window.addEventListener('appinstalled',finished)
    mode.addEventListener?.('change',detect)
    return ()=>{window.removeEventListener('beforeinstallprompt',capture);window.removeEventListener('appinstalled',finished);mode.removeEventListener?.('change',detect)}
  },[])
  function close(){setClosed(true);remember()}
  async function install(){
    if(!prompt)return
    try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){setInstalled(true);remember()}}
    catch{/* The native prompt may no longer be available. */}
    finally{setPrompt(null)}
  }
  return <InstallContext.Provider value={{visible:!installed&&!closed&&(ios||!!prompt),ios,close,install}}>{children}</InstallContext.Provider>
}
function ShareIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2"/></svg>}
export default function InstallBanner(){
  const state=useContext(InstallContext),[expanded,setExpanded]=useState(false)
  if(!state?.visible)return null
  return <section className="kiki-install-inline" aria-label="Instalar Kiki Fragancia">
    <div className="kiki-install-row"><img src="/icon-192.png" alt="" width="44" height="44"/>
    <div className="kiki-install-copy"><strong>Kiki, siempre a mano</strong><p>Accede a la tienda desde tu pantalla de inicio.</p></div>
    {state.ios?<button className="kiki-install-action" type="button" aria-expanded={expanded} aria-controls="kiki-install-instructions" onClick={()=>setExpanded(v=>!v)}>{expanded?'Ocultar':'Cómo instalar'} <span aria-hidden="true">{expanded?'−':'+'}</span></button>:<button className="kiki-install-action" type="button" onClick={state.install}>Instalar</button>}
    <button className="kiki-install-dismiss" type="button" aria-label="No mostrar el aviso de instalación" onClick={state.close}>×</button></div>
    {state.ios&&expanded&&<ol id="kiki-install-instructions" className="kiki-install-steps"><li><ShareIcon/> <span>Abre el menú <strong>Compartir</strong> de tu navegador.</span></li><li><span aria-hidden="true" className="kiki-install-add-icon">+</span><span>Selecciona <strong>Añadir a pantalla de inicio</strong> y confirma. Si no aparece, prueba desde Safari.</span></li></ol>}
  </section>
}
