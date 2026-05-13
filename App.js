import React, { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Home from "./Screens/Home";
import Auth from "./Screens/Auth";
import SignUp from "./Screens/SignUp";
import Chat from "./Screens/Chat";
import HiddenContacts from "./Screens/HiddenContacts";
const Stack = createNativeStackNavigator();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [userid, setUserid] = useState(null);

  useEffect(() => {
    checkLogin();
  }, []);

  const checkLogin = async () => {
    try {
      const id = await AsyncStorage.getItem("userid");
      setUserid(id);
    } catch (error) {
      console.log(error);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {userid ? (
            <>
              <Stack.Screen name="Home">
                {(props) => <Home {...props} setUserid={setUserid} userid={userid} />}
              </Stack.Screen>
              <Stack.Screen name="Chat" component={Chat} />
              <Stack.Screen name="HiddenContacts" component={HiddenContacts} />
            </>
          ) : (
            <>
              <Stack.Screen name="Auth">
                {(props) => <Auth {...props} setUserid={setUserid} />}
              </Stack.Screen>
              <Stack.Screen name="SignUp">
                {(props) => <SignUp {...props} setUserid={setUserid} />}
              </Stack.Screen>
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}