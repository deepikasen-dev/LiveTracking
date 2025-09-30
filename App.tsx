import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import FriendsScreen from './src/screens/FriendsScreen';
import LiveLocationScreen from './src/screens/LiveLocationScreen';
import { ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';



const Stack = createStackNavigator();


export default function App() {
  const [ user, setUser ] = useState( null );
  const [ loading, setLoading ] = useState( true );

  useEffect( () => {
    const loadUser = async () => {
      try {
        const savedUser = await AsyncStorage.getItem( 'user' );
        if ( savedUser ) setUser( JSON.parse( savedUser ) );
      } catch ( e ) {
        console.log( e );
      } finally {
        setLoading( false );
      }
    };
    loadUser();
  }, [] );
  if ( loading ) return <ActivityIndicator size="large" />;
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName={user?"Home":"Login"}>
        <Stack.Screen name="Login" component={ LoginScreen } options={ { headerShown: false } } />
        <Stack.Screen name="Home" component={ HomeScreen } />
        <Stack.Screen name="Friends" component={ FriendsScreen } />
        <Stack.Screen name="Live" component={ LiveLocationScreen } />
      </Stack.Navigator>
    </NavigationContainer>
  );
}



