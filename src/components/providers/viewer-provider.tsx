"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

export type ViewerState = {
  user: {
    id: string
    name: string | null
    email: string | null
    avatarUrl: string | null
    isStaff: boolean
    isAdvisor: boolean
  } | null
  cartCount: number
  wishlistIds: string[]
  unreadNotifications: number
}

type ViewerContextValue = ViewerState & {
  loaded: boolean
  refresh: () => Promise<void>
  /** Optimistic local updates, reconciled by the next refresh */
  setWishlisted: (artworkId: string, on: boolean) => void
  setCartCount: (n: number) => void
  isWishlisted: (artworkId: string) => boolean
}

const EMPTY: ViewerState = { user: null, cartCount: 0, wishlistIds: [], unreadNotifications: 0 }
const ViewerContext = createContext<ViewerContextValue | null>(null)

export function ViewerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ViewerState>(EMPTY)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/viewer", { cache: "no-store", credentials: "same-origin" })
      if (res.ok) setState(await res.json())
    } catch {
      // offline or transient error: keep last known state
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    // Subscribing to server state: fetch on mount and whenever the window regains focus
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
    const onFocus = () => void refresh()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [refresh])

  const value = useMemo<ViewerContextValue>(() => {
    const wishlist = new Set(state.wishlistIds)
    return {
      ...state,
      loaded,
      refresh,
      setWishlisted: (id, on) =>
        setState((s) => ({ ...s, wishlistIds: on ? [...new Set([...s.wishlistIds, id])] : s.wishlistIds.filter((x) => x !== id) })),
      setCartCount: (n) => setState((s) => ({ ...s, cartCount: n })),
      isWishlisted: (id) => wishlist.has(id),
    }
  }, [state, loaded, refresh])

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>
}

export function useViewer() {
  const ctx = useContext(ViewerContext)
  if (!ctx) throw new Error("useViewer must be used inside <ViewerProvider>")
  return ctx
}
