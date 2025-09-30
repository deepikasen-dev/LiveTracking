// src/screens/LiveLocationScreen.js
import React, { useEffect, useRef, useState } from 'react';
import { View, Button, Alert } from 'react-native';
import MapView, { Marker, AnimatedRegion } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import Geolocation from '@react-native-community/geolocation';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { GOOGLE_MAPS_APIKEY } from '../firebaseConfig';

export default function LiveLocationScreen({ route }) {
    const { friendId, friendName, mode } = route.params || {};
    const user = auth().currentUser;

    const mapRef = useRef(null);

    const [userLocation, setUserLocation] = useState(null);
    const [friendLocation, setFriendLocation] = useState(null);
    const [showPath, setShowPath] = useState(false);
    const [allFriendsLocations, setAllFriendsLocations] = useState([]);

    const coordinateUser = useRef(
        new AnimatedRegion({ latitude: 28.6139, longitude: 77.2090, latitudeDelta: 0.01, longitudeDelta: 0.01 })
    ).current;

    const coordinateFriend = useRef(
        new AnimatedRegion({ latitude: 28.6139, longitude: 77.2090, latitudeDelta: 0.01, longitudeDelta: 0.01 })
    ).current;

    // Fetch user's current location
    useEffect(() => {
        Geolocation.getCurrentPosition(
            pos => {
                const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                setUserLocation(coords);
                coordinateUser.timing(coords).start();
            },
            err => console.log('Error fetching user location:', err),
            { enableHighAccuracy: true }
        );
    }, []);

    // Subscribe to Firestore locations
    useEffect(() => {
        let unsubFriend, unsubUser, unsubAll;

        if (mode === 'allFriends') {
            unsubAll = firestore()
                .collection('liveLocations')
                .where('sharing', '==', true)
                .onSnapshot(snapshot => {
                    const locations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    setAllFriendsLocations(locations);
                });
        } else if (friendId) {
            // Single friend
            unsubFriend = firestore()
                .collection('liveLocations')
                .doc(friendId)
                .onSnapshot(doc => {
                    const data = doc.data();
                    if (data?.sharedWith?.[user.uid]) {
                        const coords = { latitude: data.latitude, longitude: data.longitude };
                        setFriendLocation(coords);
                        coordinateFriend.timing(coords).start();
                        if (mapRef.current) {
                            mapRef.current.animateToRegion({ ...coords, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 1000);
                        }
                    } else {
                        setFriendLocation(null);
                    }
                });

            unsubUser = firestore()
                .collection('liveLocations')
                .doc(user.uid)
                .onSnapshot(doc => {
                    const data = doc.data();
                    if (data?.sharedWith?.[friendId]) {
                        const coords = { latitude: data.latitude, longitude: data.longitude };
                        setUserLocation(coords);
                        coordinateUser.timing(coords).start();
                    }
                });
        }

        return () => {
            unsubFriend && unsubFriend();
            unsubUser && unsubUser();
            unsubAll && unsubAll();
        };
    }, [friendId, mode]);
    

    return (
        <View style={{ flex: 1 }}>
            <MapView
                ref={mapRef}
                style={{ flex: 1 }}
                region={
                    friendLocation
                        ? { ...friendLocation, latitudeDelta: 0.01, longitudeDelta: 0.01 }
                        : userLocation
                            ? { ...userLocation, latitudeDelta: 0.01, longitudeDelta: 0.01 }
                            : { latitude: 28.6139, longitude: 77.2090, latitudeDelta: 0.05, longitudeDelta: 0.05 }
                }
            >
                {/* All friends mode */}
                {mode === 'allFriends' &&
                    allFriendsLocations.map(f => (
                        <Marker.Animated
                            key={f.id}
                            coordinate={{ latitude: f.latitude, longitude: f.longitude }}
                            title={f.id}
                            pinColor="green"
                        />
                    ))}

                {/* Single friend mode */}
                {friendLocation && mode !== 'allFriends' && (
                    <Marker.Animated
                        coordinate={coordinateFriend}
                        title={`${friendName} is here`}
                        pinColor="green"
                    />
                )}

                {/* Current user */}
                {userLocation && (
                    <Marker.Animated
                        coordinate={coordinateUser}
                        title="You"
                        pinColor="blue"
                    />
                )}

                {/* Path */}
                {showPath && friendLocation && userLocation && (
                    <MapViewDirections
                        origin={userLocation}
                        destination={friendLocation}
                        apikey={GOOGLE_MAPS_APIKEY}
                        strokeWidth={4}
                        strokeColor="blue"
                        onReady={result => {
                            Alert.alert('Path Info', `Distance: ${result.distance.toFixed(2)} km\nDuration: ${result.duration.toFixed(2)} min`);
                        }}
                    />
                )}
            </MapView>

            {/* Buttons */}
            {friendId && (
                <View style={{ position: 'absolute', bottom: 16, left: 16 }}>
                    <Button title={showPath ? "Hide Path" : "Path to Friend"} onPress={() => setShowPath(!showPath)} />
                </View>
            )}
        </View>
    );
}
