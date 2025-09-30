import React from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';


export default function HomeScreen({ navigation }) {
    const handleLogout = async () => {
        await auth().signOut();
        await AsyncStorage.removeItem('user');
        navigation.replace('Login');
    };


    return (
        <View style={styles.container}>
            <Text style={styles.title}>Home</Text>
            <Button title="Friends" onPress={() => navigation.navigate('Friends')} />
            <View style={{ height: 10 }} />
            <Button title="Logout" onPress={handleLogout} />
        </View>
    );
}


const styles = StyleSheet.create({ container: { flex: 1, justifyContent: 'center', padding: 20 }, title: { fontSize: 20, marginBottom: 20 } });