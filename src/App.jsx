import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './features/supabase/SupabaseClient'
import LoginButton from './features/login/components/LoginButton'
import Layout from './Shared/Layout/Layout'
import Dashboard from './features/dashboard/Dashboard'
import './style.css'
import Bookings from './features/bookings/Bookings'
import TeamsPage from './features/teams/Teams'
import CalendarPage from './features/calendar/Calendar'
import Clients from './features/crm/Clients'

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  if (loading) return <p>Loading...</p>

  return (
    <Routes>
      <Route
        path="/"
        element={session ? <Navigate to="/dashboard" /> : <LoginButton />}
      />

      <Route element={session ? <Layout /> : <Navigate to="/" />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
         <Route path="/crm" element={<Clients />} />
        {/*<Route path="/tasks" element={<TeamsPage />} />
        <Route path="/packages" element={<TeamsPage />} />
        <Route path="/quotations" element={<TeamsPage />} />
        <Route path="/contracts" element={<TeamsPage />} />
        <Route path="/payments" element={<TeamsPage />} />
        <Route path="/studio-rooms" element={<TeamsPage />} />
        <Route path="/equipment" element={<TeamsPage />} />
        <Route path="/albums" element={<TeamsPage />} />
        <Route path="/reports" element={<TeamsPage />} />
        <Route path="/settings" element={<TeamsPage />} /> */}
      </Route>
    </Routes>
  )
}

export default App