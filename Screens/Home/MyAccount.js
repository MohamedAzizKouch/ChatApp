import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import firebase, { supabase } from "../../Config";

const database = firebase.database();
const auth = firebase.auth();
const ref_all_accounts = database.ref("allaccounts");

export default function MyAccount(props) {
  const userid = props.route.params.userid;

  // Sécurité
  if (!userid) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  const ref_my_account = ref_all_accounts.child(userid);

  const [Nom, setNom] = useState("");
  const [Pseudo, setPseudo] = useState("");
  const [Email, setEmail] = useState("");
  const [Numero, setNumero] = useState("");
  const [UrlImage, setUrlImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [newImage, setNewImage] = useState(false);

  useEffect(() => {
    const listener = (snapshot) => {
      const data = snapshot.val();
      if (!data) return;
      setNom(data.Nom || "");
      setPseudo(data.Pseudo || "");
      setEmail(data.Email || "");
      setNumero(data.Numero || "");
      setUrlImage(data.UrlImage || null);
      if (data.HistoryImages) setHistory(data.HistoryImages);
    };
    ref_my_account.on("value", listener);
    return () => ref_my_account.off("value", listener);
  }, [userid]);

  const compressImage = async (uri) => {
    const manipulatedImage = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 700 } }],
      { compress: 0.5, format: ImageManipulator.SaveFormat.JPEG }
    );
    return manipulatedImage.uri;
  };

  
  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert("Permission refusée", "Autorisez l'accès à la galerie.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.5,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (!result.canceled) {
        const compressedUri = await compressImage(result.assets[0].uri);
        setUrlImage(compressedUri);
        setNewImage(true);
      }
    } catch (error) {
      Alert.alert("Erreur", error.message);
    }
  };

  const uploadImageToSupabase = async (url) => {
    const response = await fetch(url);
    const blob = await response.blob();
    const arraybuffer = await new Response(blob).arrayBuffer();
    const filenameInSupabase = Date.now() + ".jpg";
    await supabase.storage.from("images").upload(filenameInSupabase, arraybuffer, { upsert: true });
    const { data } = supabase.storage.from("images").getPublicUrl(filenameInSupabase);
    return data.publicUrl;
  };

  const saveProfile = async () => {
    try {
      setLoading(true);
      let link = UrlImage;
      if (newImage && UrlImage) {
        link = await uploadImageToSupabase(UrlImage);
      }
      let newHistory = history || [];
      if (link && !newHistory.includes(link)) {
        newHistory.unshift(link);
        newHistory = newHistory.slice(0, 10);
      }
      await ref_all_accounts.child(userid).update({
        Nom,
        Pseudo,
        Numero,
        UrlImage: link,
        HistoryImages: newHistory,
      });
      setHistory(newHistory);
      setNewImage(false);
      Alert.alert("Succès", "Profil mis à jour");
    } catch (error) {
      Alert.alert("Erreur", error.message);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem("userid");
      await auth.signOut();
      props.setUserid(null);
    } catch (error) {
      Alert.alert("Erreur", error.message);
    }
  };

  return (
    <ImageBackground source={require("../../assets/Ws.png")} style={styles.container} blurRadius={2}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Mon Profil</Text>

        {/* Avatar avec badge galerie */}
        <TouchableOpacity onPress={pickImage} activeOpacity={0.8} style={styles.avatarWrapper}>
          <Image
            source={UrlImage ? { uri: UrlImage } : require("../../assets/profil.png")}
            style={styles.avatar}
          />
          <View style={styles.cameraBadge}>
            <Ionicons name="images" size={22} color="#fff" />
          </View>
        </TouchableOpacity>

        {/* Historique des photos */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.historyTitle}>📸 Dernières photos</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.historyScroll}>
              {history.map((img, index) => (
                <Image key={index} source={{ uri: img }} style={styles.historyImage} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Champs avec icônes */}
        <View style={styles.inputGroup}>
          <Ionicons name="person-outline" size={20} color="#fff" style={styles.inputIcon} />
          <TextInput
            value={Nom}
            onChangeText={setNom}
            placeholder="Nom complet"
            placeholderTextColor="#ccc"
            style={styles.input}
          />
        </View>

        <View style={styles.inputGroup}>
          <Ionicons name="at-outline" size={20} color="#fff" style={styles.inputIcon} />
          <TextInput
            value={Pseudo}
            onChangeText={setPseudo}
            placeholder="Pseudo"
            placeholderTextColor="#ccc"
            style={styles.input}
          />
        </View>

        <View style={styles.inputGroup}>
          <Ionicons name="mail-outline" size={20} color="#fff" style={styles.inputIcon} />
          <TextInput
            value={Email}
            editable={false}
            placeholder="Email"
            placeholderTextColor="#ccc"
            style={[styles.input, styles.inputDisabled]}
          />
        </View>

        <View style={styles.inputGroup}>
          <Ionicons name="call-outline" size={20} color="#fff" style={styles.inputIcon} />
          <TextInput
            value={Numero}
            onChangeText={setNumero}
            placeholder="Numéro de téléphone"
            placeholderTextColor="#ccc"
            keyboardType="phone-pad"
            style={styles.input}
          />
        </View>

        <TouchableOpacity style={styles.button} onPress={saveProfile} disabled={loading} activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Enregistrer les modifications</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={logout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.buttonText}>Déconnexion</Text>
        </TouchableOpacity>

        <View style={styles.footer} />
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 34,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 20,
    textShadowColor: "rgba(0,0,0,0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  avatarWrapper: {
    position: "relative",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    borderColor: "#fff",
    backgroundColor: "#fff",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 5,
    right: 5,
    backgroundColor: "#0055e0",
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  historySection: {
    width: "100%",
    marginVertical: 15,
  },
  historyTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 5,
  },
  historyScroll: {
    flexDirection: "row",
  },
  historyImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginRight: 12,
    borderWidth: 2,
    borderColor: "#fff",
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 18,
    marginVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    backdropFilter: "blur(5px)", 
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 55,
    color: "#fff",
    fontSize: 16,
  },
  inputDisabled: {
    opacity: 0.7,
  },
  button: {
    width: "100%",
    height: 55,
    backgroundColor: "#0055e0",
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
    shadowColor: "#0055e0",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  logoutButton: {
    flexDirection: "row",
    width: "100%",
    height: 55,
    backgroundColor: "#ff3b30",
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
    shadowColor: "#ff3b30",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  buttonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "700",
  },
  footer: {
    height: 30,
  },
});