import { supabase } from '../../../features/supabase/SupabaseClient'

const ProfileModal = ({ fullName, avatarUrl, onClose }) => {
  const handleLogout = async () => {
    await supabase.auth.signOut()
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {avatarUrl ? (
          <img src={avatarUrl} alt="Avatar" className="modal-avatar" />
        ) : (
          <div className="modal-avatar-fallback">
            {fullName.charAt(0).toUpperCase()}
          </div>
        )}
        <p className="modal-name">{fullName}</p>
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  )
}

export default ProfileModal