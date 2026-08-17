import { useState } from 'react'
import { useSession } from '../../session/useSession'
import ProfileModal from '../../../Shared/Layout/components/ProfileModal'

const DashboardHeader = () => {
  const { fullName, avatarUrl } = useSession()
  const [showModal, setShowModal] = useState(false)

  return (
    <>
      <div className="dashboard-header">
        <h2>Dashboard</h2>
        <button
          className="avatar-btn"
          onClick={() => setShowModal(true)}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="avatar-img" />
          ) : (
            <div className="avatar-fallback">
              {fullName.charAt(0).toUpperCase()}
            </div>
          )}
        </button>
      </div>

      {showModal && (
        <ProfileModal
          fullName={fullName}
          avatarUrl={avatarUrl}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  )
}

export default DashboardHeader