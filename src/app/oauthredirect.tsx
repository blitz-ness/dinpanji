import { useRouter } from 'expo-router';
import { useEffect } from 'react';

/**
 * Google sign-in on phones returns through app.dinpanji:/oauthredirect. The
 * sign-in code handles the result; this route only steps back to the screen
 * the person signed in from, instead of showing a "page not found" screen.
 */
export default function OAuthRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/prefs/data');
  }, [router]);
  return null;
}
