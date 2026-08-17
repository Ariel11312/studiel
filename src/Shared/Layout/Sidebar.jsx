import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useSession } from '../../features/session/useSession'
import {
  Home,
  Users,
  Calendar,
  CalendarDays,
  CheckSquare,
  Package,
  FileText,
  FileSignature,
  CreditCard,
  UsersRound,
  Grid3x3,
  Camera,
  Image,
  FileBarChart,
  Settings,
  ChevronUp,
} from 'lucide-react'
import './Sidebar.css'

const operationsLinks = [
  { to: '/crm', label: 'CRM', icon: Users },
  { to: '/bookings', label: 'Bookings', icon: Calendar },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/packages', label: 'Packages', icon: Package },
  { to: '/quotations', label: 'Quotations', icon: FileText },
  { to: '/contracts', label: 'Contracts', icon: FileSignature },
  { to: '/payments', label: 'Payments', icon: CreditCard },
]

const studioLinks = [
  { to: '/teams', label: 'Teams', icon: UsersRound },
  { to: '/studio-rooms', label: 'Studio Rooms', icon: Grid3x3 },
  { to: '/equipment', label: 'Equipment', icon: Camera },
  { to: '/albums', label: 'Albums', icon: Image },
]

const analyticsLinks = [
  { to: '/reports', label: 'Reports', icon: FileBarChart },
]

const settingsLinks = [
  { to: '/settings', label: 'Settings', icon: Settings },
]

const NavSection = ({ title, links }) => (
  <div className="navSection">
    {title && <p className="sectionLabel">{title}</p>}
    {links.map(({ to, label, icon: Icon }) => (
      <NavLink
        key={to}
        to={to}
        className={({ isActive }) =>
          `navItem${isActive ? ' navItem--active' : ''}`
        }
      >
        <Icon size={18} strokeWidth={1.8} />
        <span>{label}</span>
      </NavLink>
    ))}
  </div>
)

const Sidebar = () => {
  const { fullName, avatarUrl } = useSession()
  const [showUserMenu, setShowUserMenu] = useState(false)

  const safeName = fullName || ''

  const toTitleCase = (str) => {
    if (!str) return ''
    return str
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  const truncateName = (str, maxLength = 15) => {
    if (!str) return ''
    if (str.length > maxLength) {
      return str.slice(0, maxLength) + '...'
    }
    return str
  }

  const initials = safeName
    .split(' ')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('')

  return (
    <aside className="sidebar">
      <div className="sidebarTop">
        <h1 className="logo">Studiel</h1>
        <p className="tagline">
          Run your creative business.
          <br />
          All in one place.
        </p>

        <NavSection
          title={null}
          links={[{ to: '/dashboard', label: 'Dashboard', icon: Home }]}
        />

        <NavSection title="OPERATIONS" links={operationsLinks} />
        <NavSection title="STUDIO" links={studioLinks} />
        <NavSection title="ANALYTICS" links={analyticsLinks} />
        <NavSection title="SETTINGS" links={settingsLinks} />
      </div>

      <button className="userCard" onClick={() => setShowUserMenu((v) => !v)}>
        {avatarUrl ? (
          <img src={avatarUrl} alt="Avatar" className="userAvatarImg" />
        ) : (
          <div className="userAvatar">{initials || '?'}</div>
        )}
        <div className="userMeta">
          <p className="userCardName">
            {truncateName(toTitleCase(safeName)) || 'Guest'}
          </p>
          <p className="userCardRole">Owner</p>
        </div>
        <ChevronUp
          size={16}
          className={`chevron${showUserMenu ? ' chevron--open' : ''}`}
        />
      </button>
    </aside>
  )
}

export default Sidebar