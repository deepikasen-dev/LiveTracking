// src/screens/LiveLocationScreen.js
import React, { useEffect, useRef, useState } from 'react';
import { View, Button, Alert, Platform, PermissionsAndroid } from 'react-native';
import MapView, { Marker, AnimatedRegion } from 'react-native-maps';
import Geolocation from 'react-native-geolocation-service';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

export default function LiveLocationScreen({ route }) {
    const { friendId, friendName } = route.params;
    const user = auth().currentUser;

    // States for friend & user locations
    const [friendLocation, setFriendLocation] = useState(null);
    const [userLocation, setUserLocation] = useState(null);


    const mapRef = useRef(null); // 🔹 for animating camera

    // Animated coordinates for smooth marker movement
    const coordinateFriend = useRef(
        new AnimatedRegion({
            latitude: 28.6139,
            longitude: 77.2090,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
        })
    ).current;

    const coordinateUser = useRef(
        new AnimatedRegion({
            latitude: 28.6139,
            longitude: 77.2090,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
        })
    ).current;

    const watchIdRef = useRef(null); // track live watchPosition

    // 🔹 Listen for friend & user live location updates
    useEffect(() => {
        console.log('Subscribing to live locations for friend:', friendId);

        const unsubFriend = firestore()
            .collection('liveLocations')
            .doc(friendId)
            .onSnapshot(doc => {
                const data = doc.data();
                console.log('Friend liveLocation snapshot:', data);

                if (data && data.sharing) {
                    const { latitude, longitude } = data;
                    setFriendLocation({ latitude, longitude });

                    coordinateFriend.timing({ latitude, longitude, duration: 500, useNativeDriver: false }).start();

                    // 🔹 Center map on friend's location the first time
                    if (mapRef.current) {
                        mapRef.current.animateToRegion({
                            latitude,
                            longitude,
                            latitudeDelta: 0.01,
                            longitudeDelta: 0.01,
                        }, 1000);
                    }
                } else {
                    setFriendLocation(null);
                }

            });

        const unsubUser = firestore()
            .collection('liveLocations')
            .doc(user.uid)
            .onSnapshot(doc => {
                const data = doc.data();
                console.log('User liveLocation snapshot:', data);

                if (data && data.sharing) {
                    const { latitude, longitude } = data;
                    setUserLocation({ latitude, longitude });
                    coordinateUser.timing({ latitude, longitude, duration: 500, useNativeDriver: false }).start();
                } else {
                    setUserLocation(null);
                }
            });

        return () => {
            console.log('Unsubscribing from liveLocations');
            unsubFriend();
            unsubUser();
        };
    }, []);

    // Cleanup on unmount → stop watching
    useEffect(() => {
        return () => {
            stopSharing();
        };
    }, []);

    // 🔑 Request Android permissions
    const requestPermission = async () => {
        if (Platform.OS !== 'android') return false;

        try {
            const fine = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                {
                    title: 'Location Permission',
                    message: 'We need location for live tracking',
                    buttonNeutral: 'Ask Me Later',
                    buttonNegative: 'Cancel',
                    buttonPositive: 'OK',
                }
            );

            console.log('Fine location permission:', fine);
            if (fine !== PermissionsAndroid.RESULTS.GRANTED) {
                Alert.alert('Permission denied');
                return false;
            }

            // Background location for SDK 29+
            if (Platform.Version >= 29) {
                const bg = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
                    {
                        title: 'Background Location Permission',
                        message: 'Allow background location so friends can track you even if the app is closed',
                        buttonNeutral: 'Ask Me Later',
                        buttonNegative: 'Cancel',
                        buttonPositive: 'OK',
                    }
                );
                console.log('Background location permission:', bg);
                if (bg !== PermissionsAndroid.RESULTS.GRANTED) {
                    Alert.alert('Background location permission denied');
                    return false;
                }
            }

            return true;
        } catch (err) {
            console.log('Permission error:', err);
            return false;
        }
    };

    // 🚀 Start sharing user location
    const startShare = async () => {
        console.log('Start share clicked');
        const permissionGranted = await requestPermission();
        if (!permissionGranted) return;

        // Prevent duplicate watchers
        if (watchIdRef.current !== null) {
            console.log('Already sharing, watchIdRef:', watchIdRef.current);
            Alert.alert('Already sharing', 'Your location is already being shared');
            return;
        }

        // Start watching position
        watchIdRef.current = Geolocation.watchPosition(
            async pos => {
                const { latitude, longitude } = pos.coords;
                console.log('Updating user location:', latitude, longitude);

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
                    console.log('Firestore update error:', err);
                }
            },
            e => {
                console.log('Location watch error:', e);
                Alert.alert('Location Error', e.message);
            },
            { enableHighAccuracy: true, distanceFilter: 10, interval: 5000 }
        );

        Alert.alert('Sharing started', 'Your location is now shared');
    };

    // 🛑 Stop sharing user location
    const stopSharing = async () => {
        console.log('Stop sharing clicked');
        if (watchIdRef.current !== null) {
            Geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }

        try {
            await firestore().collection('liveLocations').doc(user.uid).update({ sharing: false });
            console.log('User sharing stopped in Firestore');
        } catch (err) {
            console.log('Error stopping sharing:', err);
        }
    };

    return (
        <View style={{ flex: 1 }}>
            <MapView
                style={{ flex: 1 }}
                initialRegion={{
                    latitude: 28.6139,
                    longitude: 77.2090,
                    latitudeDelta: 0.05,
                    longitudeDelta: 0.05,
                }}
            >
                {friendLocation && (
                    <Marker.Animated
                        coordinate={coordinateFriend}
                        title={`${friendName} is here` || "Friend is here"}
                        pinColor="green"
                    />
                )}


                {userLocation && (
                    <Marker.Animated
                        coordinate={coordinateUser}
                        title="You"
                        pinColor="blue"
                    />
                )}
            </MapView>

            <View style={{ position: 'absolute', top: 16, left: 16 }}>
                <Button title="Start Sharing" onPress={startShare} />
            </View>

            <View style={{ position: 'absolute', top: 16, right: 16 }}>
                <Button title="Stop Sharing" onPress={stopSharing} />
            </View>
        </View>
    );
}
