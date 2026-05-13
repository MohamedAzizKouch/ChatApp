import React, { useState } from 'react';

import {
  ActivityIndicator,
  Image,
  ImageBackground,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
import firebase from '../Config';
import AsyncStorage from '@react-native-async-storage/async-storage';

const auth = firebase.auth();

export default function Auth(props) {

  const { setUserid } = props;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const login = async () => {

    if (!email.trim() || !password.trim()) {
      alert("Veuillez remplir tous les champs");
      return;
    }

    try {
      setLoading(true);

      const res = await auth.signInWithEmailAndPassword(email, password);
      const userid = res.user.uid;

      await AsyncStorage.setItem("userid", userid);

      
      setUserid(userid);

    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../assets/Ws.png')}
      style={styles.container}
      blurRadius={2}
    >
      <StatusBar style="light" />

      <View style={styles.overlay}>

        <Image
          source={require('../assets/logo.png')}
          style={styles.logo}
        />

        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>Login to continue</Text>

        <TextInput
          value={email}
          onChangeText={setEmail}
          keyboardType='email-address'
          autoCapitalize='none'
          placeholder='Email'
          placeholderTextColor="#999"
          style={styles.input}
        />

        <View style={styles.passwordContainer}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            placeholder='Password'
            placeholderTextColor="#999"
            style={styles.passwordInput}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <Text style={styles.showText}>
              {showPassword ? "🙈" : "👁"}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.loginBtn}
          onPress={login}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.loginText}>LOGIN</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => props.navigation.navigate("SignUp")}>
          <Text style={styles.signupText}>
            Don't have an account ? Create one
          </Text>
        </TouchableOpacity>

      </View>

    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  overlay: { width: '90%', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 25, padding: 25, alignItems: 'center' },
  logo: { width: 90, height: 90, borderRadius: 45, marginBottom: 15, borderWidth: 3, borderColor: '#fff' },
  title: { fontSize: 30, fontWeight: 'bold', color: '#fff' },
  subtitle: { color: '#ddd', marginTop: 5, marginBottom: 25 },
  input: { width: '100%', height: 55, backgroundColor: '#fff', borderRadius: 15, paddingHorizontal: 15, marginBottom: 15 },
  passwordContainer: { width: '100%', height: 55, backgroundColor: '#fff', borderRadius: 15, paddingHorizontal: 15, marginBottom: 20, flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1 },
  showText: { fontSize: 20 },
  loginBtn: { width: '100%', height: 55, backgroundColor: '#0055e0', borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  loginText: { color: '#fff', fontWeight: 'bold' },
  signupText: { marginTop: 20, color: '#fff' },
});