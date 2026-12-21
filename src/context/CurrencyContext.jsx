import { createContext, useContext } from 'react'

// Legacy context compatibility. The catalogue now shows both currencies;
// stale browser preferences no longer disable offers or change display.
const CurrencyContext = createContext({ currency: 'usd', setCurrency: () => {} })
export function CurrencyProvider({ children }) {
  return <CurrencyContext.Provider value={{ currency: 'usd', setCurrency: () => {} }}>{children}</CurrencyContext.Provider>
}
export function useCurrency() { return useContext(CurrencyContext) }
