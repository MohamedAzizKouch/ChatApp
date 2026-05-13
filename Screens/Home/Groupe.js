import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import * as ImagePicker from "expo-image-picker";

import firebase from "../../Config";
import { supabase } from "../../Config";

const database = firebase.database();
const ref_forum = database.ref("ForumPosts");
const ref_comptes = database.ref("allaccounts");

export default function Groupe(props) {
  const userid = props.route?.params?.userid || "";

  const [posts, setPosts] = useState([]);
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [search, setSearch] = useState("");

  const [profiles, setProfiles] = useState({});

  const [commentModal, setCommentModal] = useState(false);
  const [activePost, setActivePost] = useState(null);
  const [commentText, setCommentText] = useState("");

  const flatRef = useRef(null);

  // Load users profiles
  useEffect(() => {
    ref_comptes.on("value", (snapshot) => {
      let map = {};
      snapshot.forEach((item) => {
        map[item.key] = {
          nom: item.val()?.Nom || "Inconnu",
          image: item.val()?.UrlImage || null,
        };
      });
      setProfiles(map);
    });
    return () => ref_comptes.off();
  }, []);

  // Load forum posts
  useEffect(() => {
    ref_forum.on("value", (snapshot) => {
      let data = [];
      snapshot.forEach((item) => {
        data.unshift({
          key: item.key,
          ...item.val(),
        });
      });
      setPosts(data);
    });
    return () => ref_forum.off();
  }, []);

  // Search filter
  const filteredPosts = search.trim()
    ? posts.filter((p) => (p.text || "").toLowerCase().includes(search.toLowerCase()))
    : posts;

  // Pick image from gallery
  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission refusée", "Autorisez l'accès à la galerie.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (!result.canceled) {
        setImage(result.assets[0].uri);
      }
    } catch (e) {
      console.log(e);
    }
  };

  // Upload image to Supabase
  const uploadImage = async (uri) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileName = Date.now() + ".jpg";
      if (Platform.OS === "web") {
        const { error } = await supabase.storage
          .from("images")
          .upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
        if (error) {
          console.log(error);
          return null;
        }
      } else {
        const arrayBuffer = await new Response(blob).arrayBuffer();
        const { error } = await supabase.storage
          .from("images")
          .upload(fileName, arrayBuffer, { contentType: "image/jpeg", upsert: true });
        if (error) {
          console.log(error);
          return null;
        }
      }
      const { data } = supabase.storage.from("images").getPublicUrl(fileName);
      return data.publicUrl;
    } catch (e) {
      console.log(e);
      return null;
    }
  };

  // Create a new post
  const createPost = async () => {
    if (!text.trim() && !image) {
      Alert.alert("Erreur", "Le post ne peut pas être vide.");
      return;
    }
    try {
      let imageUrl = null;
      if (image) {
        imageUrl = await uploadImage(image);
        if (!imageUrl) {
          Alert.alert("Erreur", "Impossible d'envoyer l'image.");
          return;
        }
      }
      const id = ref_forum.push().key;
      await ref_forum.child(id).set({
        userId: userid,
        text: text.trim(),
        image: imageUrl,
        time: new Date().toLocaleString(),
        likes: {},
        comments: {},
      });
      setText("");
      setImage(null);
      Alert.alert("Succès", "Post publié !");
    } catch (e) {
      console.log(e);
      Alert.alert("Erreur", "Impossible de publier.");
    }
  };

  // Delete post
  const deletePost = (postId, postUserId) => {
    if (postUserId !== userid) {
      if (Platform.OS === "web") {
        window.alert("Vous ne pouvez supprimer que vos propres posts.");
      } else {
        Alert.alert("Interdit", "Vous ne pouvez supprimer que vos propres posts.");
      }
      return;
    }
    if (Platform.OS === "web") {
      const confirmed = window.confirm("Voulez-vous supprimer ce post ?");
      if (confirmed) {
        ref_forum.child(postId).remove().catch((e) => {
          console.log(e);
          window.alert("Suppression impossible");
        });
      }
    } else {
      Alert.alert(
        "Supprimer",
        "Voulez-vous supprimer ce post ?",
        [
          { text: "Annuler", style: "cancel" },
          {
            text: "Supprimer",
            style: "destructive",
            onPress: async () => {
              try {
                await ref_forum.child(postId).remove();
              } catch (e) {
                console.log(e);
                Alert.alert("Erreur", "Suppression impossible");
              }
            },
          },
        ]
      );
    }
  };

  const editPost = (postId, currentText) => {
    Alert.prompt(
      "Modifier le post",
      "Nouveau texte :",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Modifier",
          onPress: (newText) => {
            if (newText && newText.trim()) {
              ref_forum.child(postId).update({
                text: newText.trim(),
                edited: true,
                editedAt: new Date().toLocaleString(),
              });
            }
          },
        },
      ],
      "plain-text",
      currentText
    );
  };

  // Like / unlike
  const likePost = (postId, likes) => {
    const ref = ref_forum.child(postId).child("likes");
    if (likes && likes[userid]) {
      ref.child(userid).remove();
    } else {
      ref.child(userid).set(true);
    }
  };

  const openComments = (post) => {
    setActivePost(post);
    setCommentModal(true);
  };

  const submitComment = () => {
    if (!commentText.trim()) return;
    const ref = ref_forum.child(activePost.key).child("comments");
    const id = ref.push().key;
    ref.child(id).set({
      userId: userid,
      text: commentText.trim(),
      time: new Date().toLocaleString(),
    });
    setCommentText("");
  };

  const deleteComment = (postId, commentId, commentUserId) => {
    if (commentUserId !== userid) return;
    ref_forum.child(postId).child("comments").child(commentId).remove();
  };

  
  const editComment = (postId, commentId, currentText) => {
    Alert.prompt(
      "Modifier le commentaire",
      "Nouveau texte :",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Modifier",
          onPress: (newText) => {
            if (newText && newText.trim()) {
              ref_forum.child(postId).child("comments").child(commentId).update({
                text: newText.trim(),
                edited: true,
                editedAt: new Date().toLocaleString(),
              });
            }
          },
        },
      ],
      "plain-text",
      currentText
    );
  };

  
  const activePostLive = activePost ? posts.find((p) => p.key === activePost.key) : null;
  const commentsList = activePostLive?.comments
    ? Object.entries(activePostLive.comments).map(([k, v]) => ({ key: k, ...v }))
    : [];

  
  const renderItem = ({ item }) => {
    const likeCount = item.likes ? Object.keys(item.likes).length : 0;
    const commentCount = item.comments ? Object.keys(item.comments).length : 0;
    const isLiked = item.likes && item.likes[userid];
    const isOwner = item.userId === userid;

    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Image
            source={
              profiles[item.userId]?.image
                ? { uri: profiles[item.userId].image }
                : require("../../assets/profil.png")
            }
            style={styles.avatar}
          />
          <Text style={styles.user}>{profiles[item.userId]?.nom || "..."}</Text>
          {isOwner && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity onPress={() => editPost(item.key, item.text)}>
                <Text style={styles.editIcon}>✏️</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deletePost(item.key, item.userId)}>
                <Text style={styles.deleteIcon}>🗑</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {item.text ? (
          <Text style={styles.postText}>
            {item.text}
            {item.edited && <Text style={styles.editedBadge}> (modifié)</Text>}
          </Text>
        ) : null}
        {item.image ? <Image source={{ uri: item.image }} style={styles.postImage} /> : null}

        <View style={styles.actions}>
          <TouchableOpacity onPress={() => likePost(item.key, item.likes)}>
            <Text style={[styles.actionBtn, isLiked && { color: "red" }]}>❤️ {likeCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => openComments(item)}>
            <Text style={styles.actionBtn}>💬 {commentCount}</Text>
          </TouchableOpacity>
          <Text style={styles.time}>{item.time}</Text>
        </View>
      </View>
    );
  };

  
  const renderComment = ({ item }) => {
    const isMine = item.userId === userid;
    const userProfile = profiles[item.userId] || { nom: "?", image: null };

    return (
      <View style={styles.commentCard}>
        <Image
          source={
            userProfile.image
              ? { uri: userProfile.image }
              : require("../../assets/profil.png")
          }
          style={styles.commentAvatar}
        />
        <View style={styles.commentContent}>
          <View style={styles.commentHeader}>
            <Text style={styles.commentUserName}>{userProfile.nom}</Text>
            <Text style={styles.commentTime}>{item.time}</Text>
          </View>
          <Text style={styles.commentText}>
            {item.text}
            {item.edited && <Text style={styles.editedBadge}> (modifié)</Text>}
          </Text>
        </View>
        {isMine && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TouchableOpacity onPress={() => editComment(activePost.key, item.key, item.text)}>
              <Text style={styles.editCommentIcon}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deleteComment(activePost.key, item.key, item.userId)}>
              <Text style={styles.deleteCommentIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  // ─────────────────────────────────────────
  // UI
  // ─────────────────────────────────────────
  return (
    <ImageBackground source={require("../../assets/Ws.png")} style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Search bar */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un post..."
            placeholderTextColor="#aaa"
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Text style={{ color: "#aaa", fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Create post area */}
        <View style={styles.inputBox}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Écrire quelque chose..."
            placeholderTextColor="#aaa"
            style={styles.input}
            multiline
          />
          <View style={styles.row}>
            <TouchableOpacity onPress={pickImage}>
              <Text style={styles.btn}>📷</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.postButton} onPress={createPost}>
              <Text style={styles.postButtonText}>Publier</Text>
            </TouchableOpacity>
          </View>
          {image && (
            <View>
              <Image source={{ uri: image }} style={styles.preview} />
              <TouchableOpacity style={styles.removeImage} onPress={() => setImage(null)}>
                <Text style={{ color: "#fff", fontWeight: "bold" }}>✕</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Posts list */}
        <FlatList
          ref={flatRef}
          data={filteredPosts}
          renderItem={renderItem}
          keyExtractor={(item) => item.key}
          ListEmptyComponent={<Text style={styles.empty}>Aucun post trouvé.</Text>}
        />

        {/* ─── COMMENTS MODAL (improved design) ─── */}
        <Modal visible={commentModal} animationType="slide" onRequestClose={() => setCommentModal(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: "#f8f9fc" }}>
            <View style={styles.commentModalHeader}>
              <TouchableOpacity onPress={() => setCommentModal(false)}>
                <Text style={styles.commentModalBack}>← Retour</Text>
              </TouchableOpacity>
              <Text style={styles.commentModalTitle}>Commentaires</Text>
              <View style={{ width: 60 }} />
            </View>

            {activePostLive && (
              <View style={styles.originalPostPreview}>
                {activePostLive.text ? (
                  <Text style={styles.originalPostText}>
                    {activePostLive.text}
                    {activePostLive.edited && <Text style={styles.editedBadge}> (modifié)</Text>}
                  </Text>
                ) : null}
                {activePostLive.image ? (
                  <Image source={{ uri: activePostLive.image }} style={styles.originalPostImage} />
                ) : null}
              </View>
            )}

            <FlatList
              data={commentsList}
              renderItem={renderComment}
              keyExtractor={(item) => item.key}
              contentContainerStyle={styles.commentsList}
              ListEmptyComponent={
                <View style={styles.emptyComments}>
                  <Text style={styles.emptyCommentsText}>💬 Aucun commentaire pour l'instant</Text>
                  <Text style={styles.emptyCommentsSub}>Soyez le premier à réagir !</Text>
                </View>
              }
            />

            <View style={styles.commentInputContainer}>
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Écrire un commentaire..."
                placeholderTextColor="#999"
                style={styles.commentInputField}
                multiline
              />
              <TouchableOpacity
                style={[styles.commentSendButton, !commentText.trim() && styles.commentSendButtonDisabled]}
                onPress={submitComment}
                disabled={!commentText.trim()}
              >
                <Text style={styles.commentSendText}>Envoyer</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

// ─────────────────────────────────────────
// Styles (including new edit styles)
// ─────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, padding: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0005",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  searchIcon: { fontSize: 16, marginRight: 6 },
  searchInput: { flex: 1, color: "#fff", fontSize: 15 },
  inputBox: { backgroundColor: "#0005", padding: 10, borderRadius: 12, marginBottom: 10 },
  input: { color: "#fff", fontSize: 16, minHeight: 40 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  btn: { color: "#fff", fontSize: 24 },
  postButton: { backgroundColor: "#4A90E2", paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20 },
  postButtonText: { color: "#fff", fontWeight: "bold" },
  preview: { width: "100%", height: 180, marginTop: 10, borderRadius: 10 },
  removeImage: { position: "absolute", top: 14, right: 6, backgroundColor: "#0007", borderRadius: 12, padding: 4 },
  card: { backgroundColor: "#fff", borderRadius: 14, padding: 12, marginBottom: 10, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4, elevation: 3 },
  header: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  user: { marginLeft: 10, fontWeight: "bold", flex: 1 },
  editIcon: { fontSize: 18, color: "#4A90E2", marginRight: 8 },
  deleteIcon: { fontSize: 18, color: "#ff3b30" },
  postText: { marginTop: 10, fontSize: 15 },
  postImage: { width: "100%", height: 200, marginTop: 10, borderRadius: 10 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  actionBtn: { fontSize: 16, color: "#555" },
  time: { fontSize: 12, color: "gray" },
  empty: { textAlign: "center", color: "#fff", marginTop: 30, fontSize: 15 },

  // Comment Modal styles
  commentModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  commentModalBack: { fontSize: 16, color: "#0055e0", fontWeight: "500" },
  commentModalTitle: { fontSize: 18, fontWeight: "700", color: "#111" },
  originalPostPreview: {
    backgroundColor: "#f1f3f7",
    margin: 16,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e0e4ec",
  },
  originalPostText: { fontSize: 14, color: "#333", lineHeight: 20 },
  originalPostImage: { width: "100%", height: 180, borderRadius: 14, marginTop: 10 },
  commentsList: { paddingHorizontal: 16, paddingBottom: 16 },
  commentCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    alignItems: "flex-start",
  },
  commentAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
  commentContent: { flex: 1 },
  commentHeader: { flexDirection: "row", alignItems: "baseline", marginBottom: 4, flexWrap: "wrap" },
  commentUserName: { fontWeight: "bold", fontSize: 14, color: "#0055e0", marginRight: 10 },
  commentTime: { fontSize: 11, color: "#999" },
  commentText: { fontSize: 14, color: "#222", lineHeight: 20 },
  editCommentIcon: { fontSize: 16, color: "#4A90E2", marginRight: 8 },
  deleteCommentIcon: { fontSize: 18, color: "#ff3b30" },
  editedBadge: { fontSize: 12, color: "#999", fontStyle: "italic" },
  emptyComments: { alignItems: "center", marginTop: 60 },
  emptyCommentsText: { fontSize: 16, color: "#888", marginBottom: 8 },
  emptyCommentsSub: { fontSize: 13, color: "#aaa" },
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    gap: 10,
  },
  commentInputField: {
    flex: 1,
    backgroundColor: "#f2f4f8",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 80,
  },
  commentSendButton: { backgroundColor: "#0055e0", borderRadius: 28, paddingHorizontal: 18, paddingVertical: 10 },
  commentSendButtonDisabled: { backgroundColor: "#ccc" },
  commentSendText: { color: "#fff", fontWeight: "600", fontSize: 14 },
});