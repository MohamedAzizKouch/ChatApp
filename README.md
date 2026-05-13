# 📱 ChatApp — React Native & Firebase

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
  <img src="https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white" />
  <img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" />
</p>

A full-featured mobile chat application built with **React Native (Expo)**, **Firebase Realtime Database**, and **Supabase Storage**.

---

## ✨ Features

### 🔐 Authentication & Persistence
- Sign up / Sign in with **Firebase Auth**
- Session maintained via **AsyncStorage** — stays logged in on relaunch

### 💬 Messaging
- Send **text**, **images** (camera & gallery), and **GPS location**
- Record and play **voice messages** (`expo-av`)
- **React** to messages with emojis
- **Delete** your own messages
- **Read receipts** (double checkmark)
- **Full-screen image** preview in a modal
- **Shared media gallery** within each conversation

### 👥 Contacts
- Dynamic **search** by name, pseudo, or email
- **Direct call** button on each contact card
- Modal with quick actions: **Call**, **SMS**, **Email**, **Chat**
- **Hide / restore** contacts (long press)

### 👤 My Profile
- Update **profile photo** from gallery or camera
- Edit **name**, **pseudo**, **phone number** — email is read-only
- **Photo history** — last 10 profile pictures displayed

### 🌍 Forum
- Create posts with **text and/or image**
- **Like** and **comment** on posts
- **Edit** and **delete** your own posts and comments (with "edited" indicator)
- **Search** posts by keyword

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Framework | React Native + Expo |
| Navigation | React Navigation v6 |
| Auth & Database | Firebase (Auth + Realtime Database) |
| Storage | Supabase Storage |
| Media | expo-image-picker, expo-av, expo-image-manipulator |
| Persistence | @react-native-async-storage/async-storage |

---

## 🚀 Getting Started

### Prerequisites
- Node.js ≥ 18
- Expo CLI : `npm install -g expo-cli`
- A Firebase project with Realtime Database enabled
- A Supabase project with a public `images` bucket

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/MohamedAzizKouch/ChatApp.git
cd ChatApp

# 2. Install dependencies
npm install

# 3. Configure Firebase & Supabase
# Edit Config/index.js with your credentials

# 4. Start the development server
npx expo start
```

### Configuration

Create or edit `Config/index.js` with your Firebase and Supabase credentials:

```js
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/database';
import { createClient } from '@supabase/supabase-js';

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  databaseURL: "YOUR_DATABASE_URL",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

export const supabase = createClient('YOUR_SUPABASE_URL', 'YOUR_SUPABASE_ANON_KEY');

export default firebase;
```

---

## 📁 Project Structure

```
├── App.js                  # Root — auth state & navigation
├── Config/
│   └── index.js            # Firebase & Supabase config
├── Screens/
│   ├── Auth.js             # Login screen
│   ├── SignUp.js           # Registration screen
│   ├── Home.js             # Bottom tab navigator
│   ├── Chat.js             # Messaging screen
│   └── Home/
│       ├── MyAccount.js        # Profile screen
│       ├── ListAccount.js      # Contacts screen
        ├── HiddenContacts.js   # HiddenContacts screen
│       └── Groupe.js           # Forum screen
├── assets/                 # Images and icons
└── app.json                # Expo config
```

---

## 🔒 Security

`Config/index.js` is listed in `.gitignore` and will never be pushed to GitHub.  
Use `Config/index.example.js` as a template when cloning on a new machine.

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 🙋 Author

Made by **[Mohamed Aziz Kouch](https://github.com/MohamedAzizKouch)**