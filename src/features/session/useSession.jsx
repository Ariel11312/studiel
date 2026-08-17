// src/features/session/useSession.jsx
import { useEffect, useState } from 'react'
import { supabase } from '../supabase/SupabaseClient'

export function useSession() {
  const [session, setSession] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const meta = session?.user?.user_metadata || {}
  const fullName = meta.full_name || meta.name || session?.user?.email || ''
  const avatarUrl = meta.avatar_url || meta.picture || null

  return { session, meta, fullName, avatarUrl }
}