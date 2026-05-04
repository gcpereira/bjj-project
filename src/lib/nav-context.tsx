import { createContext, useContext } from 'react'

type NavContextValue = { role: 'master' | 'student' | null }

export const NavContext = createContext<NavContextValue>({ role: null })
export const useNav = () => useContext(NavContext)
