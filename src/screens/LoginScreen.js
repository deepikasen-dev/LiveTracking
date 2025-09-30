import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert } from 'react-native';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { signInWithGoogle } from '../firebaseConfig';
import saveUserSession from '../saveUserSession';

export default function LoginScreen({ navigation }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');


    const saveUser = async (user, displayName) => {
        await firestore().collection('users').doc(user.uid).set({
            uid: user.uid,
            name: displayName || name || 'User',
            email: user.email || email || '',
        }, { merge: true });
    };


    const handleEmailSignUp = async () => {
        try {
            if (!email || !password) { Alert.alert('Enter email and password'); return; }
            const res = await auth().createUserWithEmailAndPassword(email, password);
            console.log(res, "res");
            console.log(res.user, "res.user");
            await saveUserSession(res.user);
            await saveUser(res.user, name);
            navigation.replace('Home');
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    const handleEmailSignIn = async () => {
        try {
            if (!email || !password) { Alert.alert('Enter email and password'); return; }
            const res = await auth().signInWithEmailAndPassword(email, password);
            await saveUser(res.user, name);
            await saveUserSession(res.user);
            navigation.replace('Home');
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };


    const handleGoogle = async () => {
        try {
            console.log("signing with google.....");

            const res = await signInWithGoogle();
            console.log(res, "res");
            console.log(res.user, "res.user");

            if (res?.user) {
                await saveUser(res.user, res.user.displayName);
                console.log(res.user, res.user.displayName, " res.user, res.user.displayName");

                navigation.replace('Home');
            }
        } catch (err) {
            Alert.alert('Google sign in failed');
        }
    };


    return (
        <View style={styles.container}>
            <Text style={styles.title}>Welcome</Text>


            <TextInput placeholder="Name (optional)" value={name} onChangeText={setName} style={styles.input} />
            <TextInput placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" />
            <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />


            <Button title="Sign up (email)" onPress={handleEmailSignUp} />
            <View style={{ height: 10 }} />
            <Button title="Sign in (email)" onPress={handleEmailSignIn} />
            <View style={{ height: 10 }} />
            <Button title="Sign in with Google" onPress={handleGoogle} />
        </View>
    );

}
const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', padding: 20 },
    title: { fontSize: 24, fontWeight: '700', marginBottom: 20, textAlign: 'center' },
    input: { borderWidth: 1, borderRadius: 6, padding: 10, marginVertical: 6 }
});