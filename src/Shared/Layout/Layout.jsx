// src/Shared/Layout/Layout.jsx
import { Outlet } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'

const Layout = () => {
  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <Sidebar studioName="Cinco Captures" role="Owner" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        <Header />
        <main style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default Layout