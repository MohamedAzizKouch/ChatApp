import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  ImageBackground,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import firebase from "../../Config";

const database = firebase.database();
const ref_all_accounts = database.ref("allaccounts");

export default function ListAccount(props) {
  const userid = props.route?.params?.userid;

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [data, setData] = useState([]);
  const [search, setSearch] = useState("");
  const [hiddenContacts, setHiddenContacts] = useState([]);

  // Charger contacts masqués
  useEffect(() => {
    if (!userid) return;
    const refHidden = ref_all_accounts.child(userid).child("hiddenContacts");
    refHidden.on("value", (snapshot) => {
      const hidden = snapshot.val() || [];
      setHiddenContacts(hidden);
    });
    return () => refHidden.off();
  }, [userid]);

  // Charger tous les comptes (sauf soi-même et masqués)
  useEffect(() => {
    ref_all_accounts.on("value", (snapshot) => {
      let d = [];
      snapshot.forEach((one_account) => {
        const user = one_account.val();
        user.Id = one_account.key;
        if (user.Id !== userid && !hiddenContacts.includes(user.Id)) {
          d.push(user);
        }
      });
      setData(d);
    });
    return () => ref_all_accounts.off();
  }, [hiddenContacts, userid]);

  const filteredData = data.filter((item) => {
    const text = `${item.Nom} ${item.Pseudo} ${item.Email}`.toLowerCase();
    return text.includes(search.toLowerCase());
  });

  const makeCall = (phone) => phone && Linking.openURL(`tel:${phone}`);
  const sendSMS = (phone) => phone && Linking.openURL(`sms:${phone}`);
  const sendEmail = (email) => email && Linking.openURL(`mailto:${email}`);

  const goToChat = (user) => {
    setIsModalVisible(false);
    props.navigation.navigate("Chat", { currentid: userid, secondid: user.Id });
  };

  const hideContact = (user) => {
    Alert.alert(
      "Masquer le contact",
      `Voulez-vous masquer ${user.Nom} ? Vous ne le verrez plus dans la liste.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Masquer",
          style: "destructive",
          onPress: async () => {
            try {
              const refHidden = ref_all_accounts.child(userid).child("hiddenContacts");
              const snapshot = await refHidden.once("value");
              const currentHidden = snapshot.val() || [];
              if (!currentHidden.includes(user.Id)) {
                await refHidden.set([...currentHidden, user.Id]);
              }
              Alert.alert("Succès", "Contact masqué.");
            } catch (error) {
              Alert.alert("Erreur", error.message);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity activeOpacity={0.7} onLongPress={() => hideContact(item)} delayLongPress={500}>
      <View style={styles.card}>
        <TouchableOpacity onPress={() => { setSelectedUser(item); setIsModalVisible(true); }}>
          <Image
            style={styles.avatar}
            source={item.UrlImage ? { uri: item.UrlImage } : require("../../assets/profil.png")}
          />
        </TouchableOpacity>
        <View style={styles.infoContainer}>
          <Text style={styles.name} numberOfLines={1}>{item.Nom}</Text>
          <Text style={styles.email} numberOfLines={1}>{item.Email}</Text>
        </View>
        <View style={styles.actionButtons}>
          <TouchableOpacity style={[styles.iconBtn, styles.callIcon]} onPress={() => makeCall(item.Numero)}>
            <Ionicons name="call-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconBtn, styles.chatIcon]} onPress={() => goToChat(item)}>
            <Ionicons name="chatbubble-outline" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  const ActionBtn = ({ icon, label, color, onPress }) => (
    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: color }]} onPress={onPress} activeOpacity={0.8}>
      <Ionicons name={icon} size={28} color="#fff" />
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ImageBackground style={styles.container} source={require("../../assets/Ws.png")} blurRadius={2}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Contacts</Text>
          <TouchableOpacity style={styles.hiddenBtn} onPress={() => props.navigation.navigate("HiddenContacts", { userid })}>
            <Ionicons name="eye-off-outline" size={28} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrapper}>
          <Ionicons name="search-outline" size={20} color="#ccc" style={styles.searchIcon} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un contact..."
            placeholderTextColor="#aaa"
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={20} color="#ccc" />
            </TouchableOpacity>
          )}
        </View>

        <FlatList
          data={filteredData}
          renderItem={renderItem}
          keyExtractor={(item) => item.Id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color="#aaa" />
              <Text style={styles.emptyText}>Aucun contact trouvé</Text>
            </View>
          }
        />
      </SafeAreaView>

      <Modal visible={isModalVisible} animationType="slide" transparent onRequestClose={() => setIsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Image
              source={selectedUser?.UrlImage ? { uri: selectedUser.UrlImage } : require("../../assets/profil.png")}
              style={styles.modalImage}
            />
            <Text style={styles.modalName}>{selectedUser?.Nom}</Text>
            {selectedUser?.Pseudo ? <Text style={styles.modalPseudo}>@{selectedUser.Pseudo}</Text> : null}
            <Text style={styles.modalEmail}>{selectedUser?.Email}</Text>
            <Text style={styles.modalPhone}>{selectedUser?.Numero || "Pas de numéro"}</Text>
            <View style={styles.actionsRow}>
              <ActionBtn icon="call-outline" label="Appel" color="#00c851" onPress={() => makeCall(selectedUser?.Numero)} />
              <ActionBtn icon="chatbubble-outline" label="SMS" color="#ff9500" onPress={() => sendSMS(selectedUser?.Numero)} />
              <ActionBtn icon="mail-outline" label="Email" color="#5856d6" onPress={() => sendEmail(selectedUser?.Email)} />
              <ActionBtn icon="chatbubbles-outline" label="Chat" color="#0055e0" onPress={() => selectedUser && goToChat(selectedUser)} />
            </View>
            <Pressable onPress={() => setIsModalVisible(false)} style={styles.closeBtn}>
              <Text style={styles.closeText}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  safeArea: { flex: 1 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10, marginBottom: 16 },
  title: { fontSize: 32, fontWeight: "bold", color: "#fff", textShadowColor: "rgba(0,0,0,0.2)", textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 4 },
  hiddenBtn: { padding: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 30 },
  searchWrapper: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 28, paddingHorizontal: 16, marginBottom: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, height: 50, color: "#fff", fontSize: 16 },
  listContent: { paddingBottom: 20 },
  card: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 24, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  avatar: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: "#fff", marginRight: 14 },
  infoContainer: { flex: 1, justifyContent: "center" },
  name: { fontSize: 17, fontWeight: "700", color: "#fff" },
  email: { fontSize: 13, color: "#ddd", marginTop: 4 },
  actionButtons: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center" },
  callIcon: { backgroundColor: "#00c851" },
  chatIcon: { backgroundColor: "#0055e0" },
  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 80 },
  emptyText: { color: "#ccc", fontSize: 16, marginTop: 12 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#fff", borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, alignItems: "center", paddingBottom: 32 },
  modalImage: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: "#0055e0", marginBottom: 12 },
  modalName: { fontSize: 22, fontWeight: "bold", color: "#111" },
  modalPseudo: { fontSize: 14, color: "#0055e0", marginTop: 2 },
  modalEmail: { color: "#555", marginTop: 4, fontSize: 14 },
  modalPhone: { color: "#555", marginTop: 2, fontSize: 14, marginBottom: 20 },
  actionsRow: { flexDirection: "row", justifyContent: "space-around", width: "100%", marginBottom: 24 },
  actionBtn: { width: 70, height: 70, borderRadius: 20, justifyContent: "center", alignItems: "center" },
  actionLabel: { color: "#fff", fontSize: 11, fontWeight: "600", marginTop: 4 },
  closeBtn: { width: "100%", height: 50, backgroundColor: "#ff3b30", borderRadius: 25, justifyContent: "center", alignItems: "center" },
  closeText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
});