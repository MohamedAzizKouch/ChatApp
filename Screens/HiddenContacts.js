import React, { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  ImageBackground,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import firebase from "../Config";

const database = firebase.database();
const ref_all_accounts = database.ref("allaccounts");

export default function HiddenContacts(props) {
  const userid = props.route.params.userid;
  const [hiddenUserIds, setHiddenUserIds] = useState([]);
  const [hiddenUsersData, setHiddenUsersData] = useState([]);

  useEffect(() => {
    const refHidden = ref_all_accounts.child(userid).child("hiddenContacts");
    const listener = refHidden.on("value", async (snapshot) => {
      const ids = snapshot.val() || [];
      setHiddenUserIds(ids);
      const users = [];
      for (let id of ids) {
        const snap = await ref_all_accounts.child(id).once("value");
        const user = snap.val();
        if (user) {
          user.Id = id;
          users.push(user);
        }
      }
      setHiddenUsersData(users);
    });
    return () => refHidden.off("value", listener);
  }, [userid]);

  const restoreContact = async (userId) => {
    Alert.alert(
      "Restaurer le contact",
      "Ce contact réapparaîtra dans votre liste.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Restaurer",
          onPress: async () => {
            const refHidden = ref_all_accounts.child(userid).child("hiddenContacts");
            const newList = hiddenUserIds.filter((id) => id !== userId);
            await refHidden.set(newList);
            Alert.alert("Succès", "Contact restauré.");
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <Image
        source={
          item.UrlImage ? { uri: item.UrlImage } : require("../assets/profil.png")
        }
        style={styles.avatar}
      />
      <View style={styles.info}>
        <Text style={styles.name}>{item.Nom}</Text>
        <Text style={styles.email}>{item.Email}</Text>
      </View>
      <TouchableOpacity style={styles.restoreBtn} onPress={() => restoreContact(item.Id)}>
        <Ionicons name="refresh-outline" size={24} color="#fff" />
        <Text style={styles.restoreText}>Restaurer</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ImageBackground source={require("../assets/Ws.png")} style={styles.container} blurRadius={2}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => props.navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>Contacts masqués</Text>
        </View>
        {hiddenUsersData.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="eye-off-outline" size={64} color="#aaa" />
            <Text style={styles.emptyText}>Aucun contact masqué</Text>
          </View>
        ) : (
          <FlatList
            data={hiddenUsersData}
            renderItem={renderItem}
            keyExtractor={(item) => item.Id}
            contentContainerStyle={styles.list}
          />
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginTop: 10, marginBottom: 20 },
  backBtn: { padding: 8 },
  title: { fontSize: 24, fontWeight: "bold", color: "#fff", marginLeft: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 20 },
  card: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 18, padding: 12, marginBottom: 12 },
  avatar: { width: 54, height: 54, borderRadius: 27, marginRight: 12, borderWidth: 2, borderColor: "#fff" },
  info: { flex: 1 },
  name: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  email: { color: "#ddd", fontSize: 13 },
  restoreBtn: { backgroundColor: "#0055e0", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 6 },
  restoreText: { color: "#fff", fontWeight: "600" },
  empty: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { color: "#ccc", marginTop: 12, fontSize: 16 },
});