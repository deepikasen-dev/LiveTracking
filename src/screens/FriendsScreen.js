import React, { useEffect, useState } from 'react';
import { View, TextInput, Button, FlatList, Text, Alert, StyleSheet } from 'react-native';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import FriendRow from '../components/FriendRow'; // ✅ Import FriendRow

export default function FriendsScreen({ navigation }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [friends, setFriends] = useState([]);
    const user = auth().currentUser;

    //to fetch all friends id
    useEffect(() => {
        console.log('Fetching friends for user:', user.uid);
        const unsub = firestore()
            .collection('friends')
            .doc(user.uid)
            .collection('list')
            .onSnapshot(snap => {
                const arr = snap.docs.map(d => d.id);
                console.log('Friends updated:', arr);
                setFriends(arr);
            });
        return () => unsub();
    }, []);

    const searchUsers = async () => {
        if (!query) return Alert.alert('Enter an email to search');
        console.log('Searching user:', query);
        const snap = await firestore()
            .collection('users')
            .where('email', '==', query)
            .get();
        const users = snap.docs.map(d => d.data());
        console.log('Search results:', users);
        setResults(users);
    };

    const addFriend = async friend => {
        if (friend.uid === user.uid) return Alert.alert('Cannot add yourself');
        console.log('Adding friend:', friend.uid);
        await firestore()
            .collection('friends')
            .doc(user.uid)
            .collection('list')
            .doc(friend.uid)
            .set({ friendId: friend.uid });

        await firestore()
            .collection('friends')
            .doc(friend.uid)
            .collection('list')
            .doc(user.uid)
            .set({ friendId: user.uid });

        Alert.alert('Friend added');
        
    };

    return (
        <View style={{ flex: 1, padding: 16 }}>
            <TextInput
                placeholder="Search by email"
                value={query}
                onChangeText={setQuery}
                style={styles.input}
            />
            <Button title="Search" onPress={searchUsers} />

            <FlatList
                data={results}
                keyExtractor={item => item.uid}
                renderItem={({ item }) => (
                    <View style={styles.row}>
                        <Text>{item.name} ({item.email})</Text>
                        <Button title="Add" onPress={() => addFriend(item)} />
                    </View>
                )}
            />

            <Text style={{ fontWeight: '700', marginTop: 16 }}>Your Friends</Text>
            <FlatList
                data={friends}
                keyExtractor={item => item}
                renderItem={({ item }) => <FriendRow friendId={item} navigation={navigation} />}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    input: { borderWidth: 1, padding: 8, borderRadius: 6, marginBottom: 8 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1 },
});
