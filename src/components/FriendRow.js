// src/components/FriendRow.js
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import useLocationSharing from '../utils/useLocationSharing';

export default function FriendRow({ friendId, navigation }) {
    const [friend, setFriend] = useState(null);
    const [friendSharingWithMe, setFriendSharingWithMe] = useState(false);
    const [userSharingWithFriend, setUserSharingWithFriend] = useState(false);

    const user = auth().currentUser;
    const { startShare, stopShare } = useLocationSharing(user.uid);

    // Fetch friend info
    useEffect(() => {
        const unsubFriend = firestore()
            .collection('users')
            .doc(friendId)
            .onSnapshot(doc => setFriend(doc.data()));

        // Listen if friend is sharing with me
        const unsubFriendLive = firestore()
            .collection('liveLocations')
            .doc(friendId)
            .onSnapshot(doc => {
                const data = doc.data();
                setFriendSharingWithMe(data?.sharedWith?.[user.uid] ?? false);
            });

        // Listen if I am sharing with this friend
        const unsubUserLive = firestore()
            .collection('liveLocations')
            .doc(user.uid)
            .onSnapshot(doc => {
                const data = doc.data();
                setUserSharingWithFriend(data?.sharedWith?.[friendId] ?? false);
            });

        return () => {
            unsubFriend();
            unsubFriendLive();
            unsubUserLive();
        };
    }, [friendId]);

    const viewLocation = () => {
        if (!friend) return;
        navigation.navigate("Live", {
            friendId: friend.uid,
            friendName: friend.name,
            mode: 'single',
        });
    };

    return (
        <View style={styles.row}>
            <Text>{friend ? friend.name : 'Loading...'}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                    onPress={viewLocation}
                    disabled={!friendSharingWithMe}
                    style={[
                        styles.btn,
                        { backgroundColor: friendSharingWithMe ? '#28a745' : '#ccc' },
                    ]}
                >
                    <Text style={{ color: '#fff' }}>View</Text>
                </TouchableOpacity>

                {!userSharingWithFriend ? (
                    <TouchableOpacity onPress={() => startShare(friend.uid)} style={styles.btn}>
                        <Text style={{ color: '#fff' }}>Share</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        onPress={() => stopShare(friend.uid)}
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
