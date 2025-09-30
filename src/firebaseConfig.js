// firebaseConfig.js
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import auth from '@react-native-firebase/auth';


// Replace with your webClientId from Firebase console
export const GOOGLE_WEB_CLIENT_ID = '884772996886-2dae4q21h8oncs7eppi59m0hlgukm5pc.apps.googleusercontent.com';
export const GOOGLE_MAPS_APIKEY = 'AIzaSyCOoTao-N8eobID8R2uBmLv-ozL9ynFE24';


GoogleSignin.configure({
  webClientId: GOOGLE_WEB_CLIENT_ID,
  offlineAccess: true,
});


export async function signInWithGoogle() {
  try {
    // 1. Sign in with Google
    const userInfo = await GoogleSignin.signIn();
    console.log('Google user info:', userInfo);

    // 2. Extract idToken
    const { idToken } = userInfo;
    if (!idToken) throw new Error('idToken is undefined — check your webClientId and SHA keys');
    console.log('idToken:', idToken);

    // 3. Create Firebase credential
    const googleCredential = auth.GoogleAuthProvider.credential(idToken);
    console.log('googleCredential:', googleCredential);

    // 4. Sign in with Firebase
    return auth().signInWithCredential(googleCredential);
  } catch (err) {
    console.log('Google sign in error', err);
    throw err;
  }
}
