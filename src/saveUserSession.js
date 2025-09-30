import AsyncStorage from '@react-native-async-storage/async-storage';

export default async function saveUserSession(user) {
    try {
        // user = { uid, email, displayName } or whatever you need
        await AsyncStorage.setItem('user', JSON.stringify(user));
    } catch (e) {
        console.log('Failed to save user session', e);
    }
}
