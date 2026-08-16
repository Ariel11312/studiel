import { supabase } from '../../supabase/SupabaseClient'
import './LoginButton.css'

function LoginButton() {
  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/dashboard'
      }
    })
  }

  const signInWithFacebook = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: {
        redirectTo: window.location.origin + '/dashboard'
      }
    })
  }

  return (
    <div className="login-container">
      <h2>Welcome</h2>
      <p>Sign in to continue</p>
      <button className="login-btn google-btn" onClick={signInWithGoogle}>
        Continue with Google
      </button>
      <button className="login-btn facebook-btn" onClick={signInWithFacebook}>
        Continue with Facebook
      </button>
    </div>
  )
}

export default LoginButton