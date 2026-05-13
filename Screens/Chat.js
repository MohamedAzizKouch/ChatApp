import * as ImageManipulator from "expo-image-manipulator";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Dimensions,
  FlatList,
  Image,
  ImageBackground,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";

import firebase from "../Config";
import { supabase } from "../Config";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useAudioRecorder, AudioModule, RecordingPresets, createAudioPlayer } from "expo-audio";

const database = firebase.database();
const ref_all_messages = database.ref("Allmessages");

const EMOJIS = ["❤️", "😂", "👍", "😮", "😢", "🔥"];
const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function Chat(props) {
  const insets = useSafeAreaInsets();

  const currentid = props.route.params?.currentid;
  const secondid = props.route.params?.secondid;

  if (!currentid || !secondid) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <Text style={{ color: "red", marginBottom: 20 }}>Erreur : utilisateur non identifié</Text>
        <Button title="Retour" onPress={() => props.navigation.goBack()} />
      </View>
    );
  }

  const [data, setData] = useState([]);
  const [message, setMessage] = useState("");
  const [secondUser, setSecondUser] = useState(null);
  const [secondistyping, setSecondIstyping] = useState(false);
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [emojiPickerKey, setEmojiPickerKey] = useState(null);
  const [mediaModalVisible, setMediaModalVisible] = useState(false);
  const [sharedMedia, setSharedMedia] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [playingKey, setPlayingKey] = useState(null);
  const playerRef = useRef(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const flatListRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        if (playerRef.current) {
          playerRef.current.pause();
          playerRef.current = null;
        }
      } catch (e) {}
    };
  }, []);

  const iddiscussion = currentid > secondid ? currentid + secondid : secondid + currentid;
  const ref_chat = ref_all_messages.child(iddiscussion).child("chat");
  const ref_my_typing = ref_all_messages.child(iddiscussion).child(currentid + "istyping");
  const ref_second_istyping = ref_all_messages.child(iddiscussion).child(secondid + "istyping");

  // Listeners
  useEffect(() => {
    database.ref("allaccounts").child(secondid).on("value", (snap) => {
      setSecondUser(snap.val());
    });
    ref_chat.on("value", (snap) => {
      let arr = [];
      snap.forEach((m) => {
        arr.push({ ...m.val(), _key: m.key });
      });
      setData(arr);
      setSharedMedia(arr.filter((m) => m.type === "image"));
    });
    ref_second_istyping.on("value", (snap) => {
      setSecondIstyping(!!snap.val());
    });
    return () => {
      ref_chat.off();
      ref_second_istyping.off();
      database.ref("allaccounts").child(secondid).off();
    };
  }, []);

  // Marquer comme lu
  const markMessagesAsRead = () => {
    if (!data.length) return;
    data.forEach((msg) => {
      if (msg.idsender === secondid && (!msg.readBy || !msg.readBy[currentid])) {
        ref_chat.child(msg._key).child("readBy").child(currentid).set(true);
      }
    });
  };

  useFocusEffect(
    React.useCallback(() => {
      markMessagesAsRead();
    }, [data, currentid])
  );

  // Supprimer un message (uniquement par l'auteur)
  const deleteMessage = (msgKey) => {
    Alert.alert(
      "Supprimer le message",
      "Voulez-vous supprimer ce message ? Cette action est irréversible.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => ref_chat.child(msgKey).remove(),
        },
      ]
    );
  };

  // Gestion de l'appui long sur un message
  const handleLongPress = (item) => {
    if (item.idsender === currentid) {
      // Message de l'utilisateur courant : options Réagir + Supprimer
      Alert.alert(
        "Options du message",
        "Que voulez-vous faire ?",
        [
          { text: "Annuler", style: "cancel" },
          {
            text: "Réagir",
            onPress: () =>
              setEmojiPickerKey(emojiPickerKey === item._key ? null : item._key),
          },
          {
            text: "Supprimer",
            style: "destructive",
            onPress: () => deleteMessage(item._key),
          },
        ]
      );
    } else {
      // Message de l'autre : seulement réagir
      setEmojiPickerKey(emojiPickerKey === item._key ? null : item._key);
    }
  };

  const compressImage = async (uri) => {
    const res = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 800 } }],
      { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG }
    );
    return res.uri;
  };

  const uploadImage = async (uri) => {
    const blob = await (await fetch(uri)).blob();
    const arr = await new Response(blob).arrayBuffer();
    const name = Date.now() + ".jpg";
    await supabase.storage.from("images").upload(name, arr, { upsert: true });
    return supabase.storage.from("images").getPublicUrl(name).data.publicUrl;
  };

  const uploadAudio = async (uri) => {
    const blob = await (await fetch(uri)).blob();
    const arr = await new Response(blob).arrayBuffer();
    const name = Date.now() + ".m4a";
    await supabase.storage.from("audios").upload(name, arr, { upsert: true });
    return supabase.storage.from("audios").getPublicUrl(name).data.publicUrl;
  };

  const sendMessage = () => {
    if (!message.trim()) return;
    const key = ref_chat.push().key;
    ref_chat.child(key).set({
      idsender: currentid,
      idreceiver: secondid,
      message: message.trim(),
      type: "text",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
    setMessage("");
    ref_my_typing.set(false);
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission refusée", "Autorisez l'accès à la caméra.");
      return;
    }
    let res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!res.canceled) {
      const uri = await compressImage(res.assets[0].uri);
      const link = await uploadImage(uri);
      const key = ref_chat.push().key;
      ref_chat.child(key).set({
        idsender: currentid,
        idreceiver: secondid,
        message: link,
        type: "image",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    }
  };

  const pickImage = async () => {
    let res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!res.canceled) {
      const uri = await compressImage(res.assets[0].uri);
      const link = await uploadImage(uri);
      const key = ref_chat.push().key;
      ref_chat.child(key).set({
        idsender: currentid,
        idreceiver: secondid,
        message: link,
        type: "image",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    }
  };

  const sendLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission refusée", "Autorisez l'accès à la localisation.");
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});
    const url = "https://www.google.com/maps?q=" + loc.coords.latitude + "," + loc.coords.longitude;
    const key = ref_chat.push().key;
    ref_chat.child(key).set({
      idsender: currentid,
      idreceiver: secondid,
      message: url,
      type: "location",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  };

  const startRecording = async () => {
    try {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission refusée", "Autorisez l'accès au microphone.");
        return;
      }
      await audioRecorder.prepareToRecordAsync(RecordingPresets.HIGH_QUALITY);
      audioRecorder.record();
      setIsRecording(true);
    } catch (e) {
      Alert.alert("Erreur", "Impossible de démarrer l'enregistrement.");
    }
  };

  const stopRecording = async () => {
    try {
      await audioRecorder.stop();
      setIsRecording(false);
      const uri = audioRecorder.uri;
      if (!uri) {
        Alert.alert("Erreur", "Aucun audio enregistré.");
        return;
      }
      const link = await uploadAudio(uri);
      const key = ref_chat.push().key;
      ref_chat.child(key).set({
        idsender: currentid,
        idreceiver: secondid,
        message: link,
        type: "audio",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch (e) {
      setIsRecording(false);
      Alert.alert("Erreur", "Impossible d'envoyer l'audio.");
    }
  };

  const playAudio = async (msgKey, uri) => {
    try {
      if (playingKey === msgKey && playerRef.current) {
        playerRef.current.pause();
        playerRef.current = null;
        setPlayingKey(null);
        return;
      }
      if (playerRef.current) {
        playerRef.current.pause();
        playerRef.current = null;
      }
      const player = createAudioPlayer({ uri });
      playerRef.current = player;
      setPlayingKey(msgKey);
      player.play();
    } catch (e) {
      console.log(e);
      Alert.alert("Erreur", "Impossible de lire l'audio.");
    }
  };

  const addReaction = (msgKey, emoji) => {
    ref_chat.child(msgKey).child("reactions").child(currentid).set(emoji);
    setEmojiPickerKey(null);
  };

  const renderItem = ({ item }) => {
    const isMe = item.idsender === currentid;
    const reactions = item.reactions ? Object.values(item.reactions) : [];

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onLongPress={() => handleLongPress(item)}
      >
        <View style={[styles.msgWrap, isMe ? styles.right : styles.left]}>
          <View style={[styles.bubble, isMe ? styles.me : styles.other]}>
            {item.type === "text" && <Text style={styles.msgText}>{item.message}</Text>}
            {item.type === "image" && (
              <TouchableOpacity onPress={() => { setSelectedImage(item.message); setImageModalVisible(true); }}>
                <Image source={{ uri: item.message }} style={styles.img} />
              </TouchableOpacity>
            )}
            {item.type === "location" && (
              <TouchableOpacity style={styles.locationBubble} onPress={() => Linking.openURL(item.message)}>
                <Text style={styles.locationIcon}>📍</Text>
                <Text style={styles.locationText}>Voir ma position</Text>
              </TouchableOpacity>
            )}
            {item.type === "audio" && (
              <TouchableOpacity style={styles.audioBubble} onPress={() => playAudio(item._key, item.message)}>
                <Text style={styles.audioIcon}>{playingKey === item._key ? "⏸" : "▶️"}</Text>
                <View style={styles.audioWave}>
                  {[...Array(8)].map((_, i) => (
                    <View key={i} style={[styles.waveBar, { height: 6 + Math.random() * 14 }, playingKey === item._key && styles.waveBarActive]} />
                  ))}
                </View>
                <Text style={styles.audioLabel}>Audio</Text>
              </TouchableOpacity>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={styles.time}>{item.time}</Text>
              {isMe && (
                <View style={{ marginLeft: 6 }}>
                  {item.readBy && item.readBy[secondid] ? (
                    <Text style={{ color: '#34B7F1', fontSize: 12 }}>✓✓</Text>
                  ) : (
                    <Text style={{ color: '#9e9e9e', fontSize: 12 }}>✓</Text>
                  )}
                </View>
              )}
            </View>
          </View>

          {emojiPickerKey === item._key && (
            <View style={[styles.emojiPicker, isMe ? styles.emojiRight : styles.emojiLeft]}>
              {EMOJIS.map((e) => (
                <TouchableOpacity key={e} onPress={() => addReaction(item._key, e)}>
                  <Text style={styles.emojiBtn}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {reactions.length > 0 && (
            <View style={[styles.reactionsRow, isMe ? styles.right : styles.left]}>
              {[...new Set(reactions)].map((e, i) => (
                <Text key={i} style={styles.reactionBadge}>{e}</Text>
              ))}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#ECE5DD" }}>
      <StatusBar barStyle="light-content" backgroundColor="#075E54" />
      <View style={[styles.headerContainer, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => props.navigation.goBack()}>
            <Text style={styles.backArrow}>‹</Text>
          </TouchableOpacity>
          <View style={styles.avatarContainer}>
            {secondUser?.UrlImage ? (
              <Image source={{ uri: secondUser.UrlImage }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>{(secondUser?.Nom || "?")[0].toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.onlineDot} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>{secondUser?.Nom || "Chat"}</Text>
            {secondistyping ? <Text style={styles.typingText}>en train d'écrire…</Text> : <Text style={styles.onlineText}>en ligne</Text>}
          </View>
          <TouchableOpacity style={styles.mediaBtn} onPress={() => setMediaModalVisible(true)}>
            <Text style={styles.mediaBtnIcon}>🖼</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ImageBackground source={require("../assets/Ws.png")} style={{ flex: 1 }}>
        <FlatList
          ref={flatListRef}
          data={data}
          renderItem={renderItem}
          keyExtractor={(i) => i._key}
          contentContainerStyle={{ paddingVertical: 10 }}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />
      </ImageBackground>

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 6 }]}>
        <TextInput
          value={message}
          onChangeText={(t) => { setMessage(t); ref_my_typing.set(t.length > 0); }}
          style={styles.inputBox}
          placeholder="Message…"
          placeholderTextColor="#999"
          multiline
        />
        {message.trim().length > 0 ? (
          <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
            <Text style={styles.sendIcon}>➤</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.actionBtns}>
            <TouchableOpacity style={styles.iconBtn} onPress={isRecording ? stopRecording : startRecording}>
              <Text style={styles.iconText}>{isRecording ? "⏹" : "🎙"}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={takePhoto}>
              <Text style={styles.iconText}>📷</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={pickImage}>
              <Text style={styles.iconText}>🖼</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={sendLocation}>
              <Text style={styles.iconText}>📍</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Modal visible={imageModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setImageModalVisible(false)}>
            <Text style={styles.modalCloseText}>✕</Text>
          </TouchableOpacity>
          <Image source={{ uri: selectedImage }} style={styles.fullImage} resizeMode="contain" />
        </View>
      </Modal>

      <Modal visible={mediaModalVisible} animationType="slide">
        <View style={[styles.mediaModal, { paddingTop: insets.top }]}>
          <View style={styles.mediaHeader}>
            <Text style={styles.mediaTitle}>Médias partagés</Text>
            <TouchableOpacity onPress={() => setMediaModalVisible(false)}>
              <Text style={styles.mediaClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.mediaGrid}>
            {sharedMedia.length === 0 ? (
              <Text style={styles.noMedia}>Aucun média partagé</Text>
            ) : (
              sharedMedia.map((m) => (
                <TouchableOpacity key={m._key} onPress={() => { setSelectedImage(m.message); setMediaModalVisible(false); setImageModalVisible(true); }}>
                  <Image source={{ uri: m.message }} style={styles.mediaThumb} />
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

// Styles 
const styles = StyleSheet.create({
  headerContainer: { backgroundColor: "#075E54", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 6 },
  headerRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 10 },
  backBtn: { width: 36, height: 36, justifyContent: "center", alignItems: "center" },
  backArrow: { color: "#fff", fontSize: 34, lineHeight: 36, fontWeight: "300" },
  avatarContainer: { position: "relative", marginRight: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: "rgba(255,255,255,0.4)" },
  avatarPlaceholder: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#128C7E", justifyContent: "center", alignItems: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.3)" },
  avatarInitial: { color: "#fff", fontSize: 18, fontWeight: "700" },
  onlineDot: { position: "absolute", bottom: 1, right: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: "#4ADE80", borderWidth: 2, borderColor: "#075E54" },
  headerInfo: { flex: 1 },
  headerName: { color: "#fff", fontSize: 17, fontWeight: "700", letterSpacing: 0.2 },
  typingText: { color: "#A7F3D0", fontSize: 13, fontStyle: "italic" },
  onlineText: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  mediaBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.12)", justifyContent: "center", alignItems: "center" },
  mediaBtnIcon: { fontSize: 18 },
  msgWrap: { marginHorizontal: 8, marginVertical: 3 },
  left: { alignItems: "flex-start" },
  right: { alignItems: "flex-end" },
  bubble: { padding: 10, borderRadius: 14, maxWidth: "78%", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 2, elevation: 1 },
  me: { backgroundColor: "#DCF8C6", borderBottomRightRadius: 4 },
  other: { backgroundColor: "#fff", borderBottomLeftRadius: 4 },
  msgText: { fontSize: 15, color: "#111", lineHeight: 20 },
  img: { width: 200, height: 160, borderRadius: 10 },
  time: { fontSize: 11, color: "#888", marginTop: 4 },
  locationBubble: { flexDirection: "row", alignItems: "center", gap: 6 },
  locationIcon: { fontSize: 20 },
  locationText: { fontSize: 14, color: "#128C7E", fontWeight: "600", textDecorationLine: "underline" },
  audioBubble: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 160 },
  audioIcon: { fontSize: 22 },
  audioWave: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2, height: 24 },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: "#128C7E", opacity: 0.5 },
  waveBarActive: { opacity: 1, backgroundColor: "#075E54" },
  audioLabel: { fontSize: 12, color: "#555" },
  emojiPicker: { flexDirection: "row", backgroundColor: "#fff", borderRadius: 24, paddingHorizontal: 8, paddingVertical: 5, marginTop: 4, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4, gap: 4 },
  emojiLeft: { alignSelf: "flex-start" },
  emojiRight: { alignSelf: "flex-end" },
  emojiBtn: { fontSize: 22 },
  reactionsRow: { flexDirection: "row", marginTop: 2, gap: 2 },
  reactionBadge: { fontSize: 16, backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 4, paddingVertical: 1, overflow: "hidden" },
  inputBar: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 8, paddingTop: 8, backgroundColor: "#F0F0F0", borderTopWidth: 1, borderTopColor: "#ddd", gap: 6 },
  inputBox: { flex: 1, backgroundColor: "#fff", borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, maxHeight: 100, borderWidth: 1, borderColor: "#E0E0E0", color: "#111" },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#25D366", justifyContent: "center", alignItems: "center" },
  sendIcon: { color: "#fff", fontSize: 18 },
  actionBtns: { flexDirection: "row", gap: 2, alignItems: "center" },
  iconBtn: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  iconText: { fontSize: 22 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center", alignItems: "center" },
  modalClose: { position: "absolute", top: 60, right: 20, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center", zIndex: 10 },
  modalCloseText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  fullImage: { width: SCREEN_WIDTH - 20, height: SCREEN_WIDTH - 20 },
  mediaModal: { flex: 1, backgroundColor: "#fff" },
  mediaHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eee", backgroundColor: "#fff" },
  mediaTitle: { fontSize: 17, fontWeight: "700", color: "#111" },
  mediaClose: { fontSize: 20, color: "#555", fontWeight: "600" },
  mediaGrid: { flexDirection: "row", flexWrap: "wrap", padding: 4, gap: 4 },
  mediaThumb: { width: (SCREEN_WIDTH - 24) / 3, height: (SCREEN_WIDTH - 24) / 3, borderRadius: 6 },
  noMedia: { textAlign: "center", color: "#999", fontSize: 15, marginTop: 40, width: "100%" },
});