import {createContext,useContext,useCallback,useEffect,useState} from 'react'
import {useAuth} from './AuthContext'
import {recordRecent} from '../lib/personalization'
const Context=createContext({ids:[],record:()=>{},clear:()=>{}})
export function RecentViewsProvider({children}){
 const {session,loading}=useAuth(),scope=loading?'loading':session?.user?.id||'guest'
 const [state,setState]=useState({scope,ids:[]})
 useEffect(()=>setState(prev=>prev.scope===scope?prev:{scope,ids:[]}),[scope])
 const record=useCallback(id=>{if(scope!=='loading')setState(prev=>({scope,ids:recordRecent(prev.scope===scope?prev.ids:[],id)}))},[scope])
 const clear=useCallback(()=>setState({scope,ids:[]}),[scope])
 return <Context.Provider value={{ids:state.scope===scope?state.ids:[],record,clear}}>{children}</Context.Provider>
}
export const useRecentViews=()=>useContext(Context)
