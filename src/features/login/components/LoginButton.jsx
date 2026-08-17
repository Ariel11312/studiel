import { useEffect } from 'react'
import { supabase } from '../../supabase/SupabaseClient'
import './LoginButton.css'

function LoginButton() {
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          await ensureProfileExists(session.user)
        }
      }
    )

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  const ensureProfileExists = async (user) => {
    // Check if a profile row already exists for this user
    const { data: existingProfile, error: fetchError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .single()

    // PGRST116 = no rows found, which is expected for a new user
    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('Error checking profile:', fetchError)
      return
    }

    if (!existingProfile) {
      const { error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          email: user.email,
          role: 'user'
        })

      if (insertError) {
        console.error('Error creating profile:', insertError)
      } else {
        console.log('Profile created for new user:', user.email)
      }
    }
  }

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