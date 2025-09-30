// src/components/FriendRow.js
import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet, PermissionsAndroid, Platform, Linking } from 'react-native';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import Geolocation from '@react-native-community/geolocation';

export default function FriendRow({ friendId, navigation }) {
    const [friend, setFriend] = useState(null);
    const [friendSharing, setFriendSharing] = useState(false);
    const [userSharing, setUserSharing] = useState(false);
    const user = auth().currentUser;

    const watchIdRef = useRef(null);

    useEffect(() => {
        const unsubFriend = firestore()
            .collection('users')
            .doc(friendId)
            .onSnapshot(d => setFriend(d.data()));

        const unsubFriendLive = firestore()
            .collection('liveLocations')
            .doc(friendId)
            .onSnapshot(doc => setFriendSharing(doc.data()?.sharing ?? false));

        const unsubUserLive = firestore()
            .collection('liveLocations')
            .doc(user.uid)
            .onSnapshot(doc => setUserSharing(doc.data()?.sharing ?? false));

        return () => {
            unsubFriend();
            unsubFriendLive();
            unsubUserLive();
            if (watchIdRef.current !== null) {
                Geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
        };
    }, [friendId, user.uid]);
    // Utility to request permissions
    const requestLocationPermission = async () => {
        if (Platform.OS === 'android') {
            // Step 1: Fine + Coarse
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

            // Step 2: Background location (Android 10+)
            if (Platform.Version >= 29) {
                const bgGranted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION
                );
                if (bgGranted !== PermissionsAndroid.RESULTS.GRANTED) {
                    Alert.alert(
                        'Background Permission',
                        'To share location in background, enable background location in settings.',
                        [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Open Settings', onPress: () => Linking.openSettings() },
                        ]
                    );
                }
            }
        } else {
            // iOS
            const status = await Geolocation.requestAuthorization('whenInUse'); // or 'always'
            if (status !== 'granted') {
                Alert.alert('Permission denied', 'Location permission is required.');
                return false;
            }
        }

        return true;
    };

    // Robust startShare function
    const startShare = async () => {
        console.log("starting share...");

        const permissionGranted = await requestLocationPermission();
        if (!permissionGranted || !user?.uid) return;

        // Single initial fix
        Geolocation.getCurrentPosition(
            async (pos) => {
                console.log('Initial position:', pos.coords);

                const { latitude, longitude } = pos.coords;

                // Save first fix
                try {
                    console.log(latitude, longitude);
                    
                    await firestore()
                        .collection('liveLocations')
                        .doc(user.uid)
                        .set({
                            latitude,
                            longitude,
                            sharing: true,
                            updatedAt: Date.now(),
                        });
                } catch (err) {
                    console.log('Firestore error (initial):', err);
                }

                // Start watching after first fix
                watchIdRef.current = Geolocation.watchPosition(
                    async (position) => {
                        console.log("inside watchPosition");
                        
                        const { latitude, longitude } = position.coords;
                        console.log('Updating location:', latitude, longitude);

                        try {
                            await firestore()
                                .collection('liveLocations')
                                .doc(user.uid)
                                .set({
                                    latitude,
                                    longitude,
                                    sharing: true,
                                    updatedAt: Date.now(),
                                });
                        } catch (err) {
                            console.log('Firestore error (watch):', err);
                        }
                    },
                    (err) => {
                        console.log('Watch error code:', err.code, 'message:', err.message);
                        if (err.code === 2) {
                            Alert.alert(
                                'GPS is off',
                                'Please enable location services to share location.',
                                [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Open Settings', onPress: () => Linking.openSettings() },
                                ]
                            );
                        }
                    },
                    {
                        enableHighAccuracy: true,
                        distanceFilter: 10,
                        interval: 15000,
                        fastestInterval: 2000,
                    }
                );

                Alert.alert('Sharing started', 'You are now sharing your location.');
            },
            (err) => {
                console.log('GPS error code:', err.code, 'message:', err.message);

                if (err.code === 2) {
                    Alert.alert(
                        'GPS is off',
                        'Please enable location services to share location.',
                        [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Open Settings', onPress: () => Linking.openSettings() },
                        ]
                    );
                } else if (err.code === 3) {
                    Alert.alert(
                        'Timeout',
                        'Could not fetch your location. Try moving outdoors or enable High Accuracy mode.'
                    );
                } else {
                    Alert.alert('Error', 'Unable to get your location.');
                }
            },
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 1000 }
        );
    };




    const stopShare = async () => {
        if (watchIdRef.current !== null) {
            Geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
        try {
            await firestore().collection('liveLocations').doc(user.uid).update({ sharing: false });
            Alert.alert('Stopped Sharing', 'Your location sharing stopped');
        } catch (err) {
            console.log('Stop share error:', err);
        }
    };

    const viewLocation = () => {
        navigation.navigate("Live", {
            friendId: friend.uid,
            friendName: friend.name
        });
    };

    return (
        <View style={styles.row}>
            <Text>{friend ? friend.name : 'Loading...'}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                    onPress={viewLocation}
                    disabled={!friendSharing}
                    style={[
                        styles.btn,
                        { backgroundColor: friendSharing ? '#28a745' : '#ccc' },
                    ]}
                >
                    <Text style={{ color: '#fff' }}>View</Text>
                </TouchableOpacity>
                
                {!userSharing ? (
                    <TouchableOpacity onPress={startShare} style={styles.btn}>
                        <Text style={{ color: '#fff' }}>Share</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        onPress={stopShare}
                        style={[styles.btn, { backgroundColor: '#dc3545' }]}
                    >
                        <Text style={{ color: '#fff' }}>Stop</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
        borderBottomWidth: 1,
    },
    btn: { backgroundColor: '#007bff', padding: 8, borderRadius: 6, marginLeft: 4 },
});
