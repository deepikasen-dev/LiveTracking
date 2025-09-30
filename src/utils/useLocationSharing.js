// src/utils/useLocationSharing.js
import { useRef } from 'react';
import { Alert, PermissionsAndroid, Platform, Linking } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import firestore from '@react-native-firebase/firestore';

export default function useLocationSharing(userId) {
    const watchRefs = useRef({}); // track multiple watches per friend

    const requestLocationPermission = async () => {
        if (Platform.OS === 'android') {
            const granted = await PermissionsAndroid.requestMultiple([
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
            ]);
            const fineGranted = granted['android.permission.ACCESS_FINE_LOCATION'] === PermissionsAndroid.RESULTS.GRANTED;
            const coarseGranted = granted['android.permission.ACCESS_COARSE_LOCATION'] === PermissionsAndroid.RESULTS.GRANTED;
            if (!fineGranted && !coarseGranted) {
                Alert.alert('Permission denied', 'Location access is required.');
                return false;
            }
            if (Platform.Version >= 29) {
                const bgGranted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION
                );
                if (bgGranted !== PermissionsAndroid.RESULTS.GRANTED) {
                    Alert.alert(
                        'Background Permission',
                        'Enable background location in settings for continuous tracking.',
                        [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Open Settings', onPress: () => Linking.openSettings() },
                        ]
                    );
                }
            }
        } else {
            const status = await Geolocation.requestAuthorization('whenInUse');
            if (status !== 'granted') {
                Alert.alert('Permission denied', 'Location is required.');
                return false;
            }
        }
        return true;
    };

    // Start sharing with a specific friend
    const startShare = async (friendId) => {
        if (!userId || !friendId) return;
        const granted = await requestLocationPermission();
        if (!granted) return;

        // Initial position
        Geolocation.getCurrentPosition(
            async pos => {
                const { latitude, longitude } = pos.coords;

                await firestore()
                    .collection('liveLocations')
                    .doc(userId)
                    .set({
                        sharedWith: { [friendId]: true },
                        latitude,
                        longitude,
                        updatedAt: Date.now(),
                    }, { merge: true });

                // Start watch for this friend
                if (!watchRefs.current[friendId]) {
                    watchRefs.current[friendId] = Geolocation.watchPosition(
                        async position => {
                            const { latitude, longitude } = position.coords;
                            await firestore()
                                .collection('liveLocations')
                                .doc(userId)
                                .set({
                                    sharedWith: { [friendId]: true },
                                    latitude,
                                    longitude,
                                    updatedAt: Date.now(),
                                }, { merge: true });
                        },
                        err => console.log('Watch error:', err),
                        { enableHighAccuracy: true, distanceFilter: 10, interval: 5000 }
                    );
                }

                Alert.alert('Sharing started', `You are now sharing location with this friend.`);
            },
            err => console.log('Initial GPS error:', err),
            { enableHighAccuracy: true, timeout: 30000, maximumAge: 1000 }
        );
    };

    // Stop sharing with a specific friend
    const stopShare = async (friendId) => {
        if (!userId || !friendId) return;

        if (watchRefs.current[friendId]) {
            Geolocation.clearWatch(watchRefs.current[friendId]);
            delete watchRefs.current[friendId];
        }

        try {
            await firestore()
                .collection('liveLocations')
                .doc(userId)
                .set({
                    sharedWith: { [friendId]: false },
                }, { merge: true });
            Alert.alert('Stopped Sharing', `You stopped sharing location with this friend.`);
        } catch (err) {
            console.log('Stop share error:', err);
        }
    };

    return { startShare, stopShare };
}
