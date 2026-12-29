import {createContext,useContext,useState,useEffect,useRef,useCallback} from 'react'
import {useAuth} from './AuthContext'
import {wishlistScope,cleanWishlistIds,wishlistView,readGuestWishlist,writeGuestWishlist} from '../lib/wishlist-state'
const getSupabase=()=>import('../lib/supabaseClient').then(m=>m.supabase)
const WishlistContext=createContext(null)
const empty={scope:'loading',ids:[],status:'loading',error:''}

export function WishlistProvider({children}) {
  const {session}=useAuth()
  const scope=wishlistScope(session)
  const scopeRef=useRef(scope)
  scopeRef.current=scope
  const [snapshot,setSnapshot]=useState(empty)
  const snapshotRef=useRef(empty)
  const [drawerOpen,setDrawerOpen]=useState(false)
  const [authModalOpen,setAuthModalOpen]=useState(false)
  const [revision,setRevision]=useState(0)
  const [busyScope,setBusyScope]=useState(null)
  const operation=useRef(null)
  const publish=useCallback(next=>{
    if(scopeRef.current!==next.scope)return
    snapshotRef.current=next
    setSnapshot(next)
  },[])
  useEffect(()=>{
    let cancelled=false
    publish({scope,ids:[],status:'loading',error:''})
    if (scope==='loading') return
    if (scope==='guest'){
      publish({scope,ids:readGuestWishlist(localStorage),status:'ready',error:''})
      return
    }
    const id=scope.slice(5)
    async function load(){
      try{
        const supabase=await getSupabase()
        if(cancelled||scopeRef.current!==scope)return
        const {data,error}=await supabase.from('wishlists').select('product_id').eq('user_id',id)
        if(error)throw error
        if(!cancelled)publish({scope,ids:cleanWishlistIds((data||[]).map(row=>row.product_id)),status:'ready',error:''})
      }catch{if(!cancelled)publish({scope,ids:[],status:'error',error:'No se pudieron cargar tus favoritos. Intenta de nuevo.'})}
    }
    load()
    return ()=>{cancelled=true}
  },[scope,revision,publish])

  async function change(kind,id){
    const current=wishlistView(scope,snapshotRef.current)
    if(scopeRef.current!==scope||current.status!=='ready'||operation.current?.scope===scope)return
    const token={scope}
    operation.current=token
    setBusyScope(scope)
    let next=current.ids
    try{
      if(kind==='clear')next=[]
      else if(kind==='import')next=cleanWishlistIds([...current.ids,...readGuestWishlist(localStorage)])
      else {
        if(!cleanWishlistIds([id]).length)return
        next=current.ids.includes(id)?current.ids.filter(x=>x!==id):[...current.ids,id]
      }
      if(scope==='guest'){
        if(!writeGuestWishlist(localStorage,next))throw Error('storage')
      }else{
        const userId=scope.slice(5)
        const supabase=await getSupabase()
        if(scopeRef.current!==scope)return
        const {data:auth,error:authError}=await supabase.auth.getSession()
        if(authError||auth?.session?.user?.id!==userId||scopeRef.current!==scope)return
        let result
        if(kind==='clear')result=await supabase.from('wishlists').delete().eq('user_id',userId)
        else if(kind==='import'){
          const additions=next.filter(value=>!current.ids.includes(value))
          if(additions.length)result=await supabase.from('wishlists').upsert(additions.map(product_id=>({user_id:userId,product_id})))
        }else if(next.includes(id))result=await supabase.from('wishlists').upsert({user_id:userId,product_id:id})
        else result=await supabase.from('wishlists').delete().eq('user_id',userId).eq('product_id',id)
        if(result?.error)throw result.error
      }
      publish({scope,ids:next,status:'ready',error:''})
    }catch{publish({...current,error:'No pudimos actualizar tus favoritos. Intenta de nuevo.'})}
    finally{
      if(operation.current===token){operation.current=null;setBusyScope(null)}
    }
  }
  const view=wishlistView(scope,snapshot)
  const ids=view.ids
  const guestCount=scope.startsWith('user:')?readGuestWishlist(localStorage).filter(id=>!ids.includes(id)).length:0
  return <WishlistContext.Provider value={{
    ids,toggle:id=>change('toggle',id),clear:()=>change('clear'),importGuest:()=>change('import'),guestCount,
    busy:busyScope===scope,status:view.status,error:view.error,retry:()=>setRevision(n=>n+1),
    isWishlisted:id=>ids.includes(id),drawerOpen,setDrawerOpen,authModalOpen,setAuthModalOpen,
  }}>{children}</WishlistContext.Provider>
}
export const useWishlist=()=>useContext(WishlistContext)
