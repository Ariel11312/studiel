import { useEffect, useState } from 'react'
import { supabase } from './features/supabase/SupabaseClient'
import LoginButton from './features/login/components/LoginButton'
import './style.css'

function App() {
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

  if (!session) {
    return <LoginButton />
  }

  const meta = session.user.user_metadata || {}
  const fullName = meta.full_name || meta.name || ''
  const firstName = meta.given_name || fullName.split(' ')[0] || ''
  const lastName = meta.family_name || fullName.split(' ').slice(1).join(' ') || ''

  return (
    <div className="login-container">
      {meta.avatar_url && (
        <img
          src={meta.avatar_url}
          alt="Profile"
          style={{ width: 64, height: 64, borderRadius: '50%', marginBottom: 16 }}
        />
      )}
      <h2>Welcome, {firstName}!</h2>
      <p>{firstName} {lastName}</p>
      {session.user.email && <p>{session.user.email}</p>}
      <button
        className="login-btn facebook-btn"
        onClick={() => supabase.auth.signOut()}
      >
        Sign out
      </button>
    </div>
  )
}

export default App