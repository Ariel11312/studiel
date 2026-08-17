import { useState } from 'react'
import { useSession } from '../../features/session/useSession'
import ProfileModal from './components/ProfileModal'
import './Header.css'

const Header = () => {
    const { fullName, avatarUrl } = useSession()
    const [showModal, setShowModal] = useState(false)

    const safeName = fullName || ''

    // Helper function to get greeting based on local time
    const getGreetingTime = () => {
        const hour = new Date().getHours()
        if (hour >= 5 && hour < 12) return 'morning'
        if (hour >= 12 && hour < 18) return 'afternoon'
        return 'evening'
    }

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

    const firstName = safeName.split(' ')[0] || 'there'
    const greetingTime = getGreetingTime()

    return (
        <>
            <header className="header">
                <div className="greetings">
                    <span className="greetTitle">Good {greetingTime}, {firstName}! 👋</span>
                    <p className="subGreet">Here's what's happening with your studio today.</p>
                </div>

                <div className="searchBar">
                    <input
                        className="searchInput"
                        type="text"
                        placeholder="Search bookings, clients, packages..."
                    />
                    <svg
                        className="searchIcon"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                </div>

                <div className="headerActions">
                    <button className="iconBtn" aria-label="Messages">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                        </svg>
                        <span className="badgeDot" />
                    </button>
                    <button className="iconBtn" aria-label="Notifications">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 01-3.46 0" />
                        </svg>
                        <span className="badgeCount">10</span>
                    </button>

                    <button className="avatar-btn" onClick={() => setShowModal(true)}>
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="Avatar" className="avatar-img" />
                        ) : (
                            <div className="avatar-fallback">{initials || '?'}</div>
                        )}
                        <div className="userInfo">
                            <p className="userName">{truncateName(toTitleCase(safeName))}</p>
                            <p className="userRole">Owner</p>
                        </div>
                    </button>
                </div>
            </header>

            {showModal && (
                <ProfileModal
                    fullName={safeName}
                    avatarUrl={avatarUrl}
                    onClose={() => setShowModal(false)}
                />
            )}
        </>
    )
}

export default Header