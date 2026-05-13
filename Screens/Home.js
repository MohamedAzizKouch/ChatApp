import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import MyAccount from './Home/MyAccount';
import ListAccount from './Home/ListAccount';
import Groupe from './Home/Groupe';

const Tab = createBottomTabNavigator();

export default function Home(props) {
  const userid = props.userid;          
  const setUserid = props.setUserid;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#0055e0',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 0,
          height: 65,
          paddingBottom: 10,
          paddingTop: 8,
          shadowColor: '#000',
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -3 },
          elevation: 15,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          if (route.name === 'MyAccount') {
            iconName = focused ? 'person' : 'person-outline';
          } else if (route.name === 'ListAccount') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'Groupe') {
            iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
          }
          return <Ionicons name={iconName} size={24} color={color} />;
        },
      })}
    >
      <Tab.Screen name="MyAccount" options={{ tabBarLabel: 'Mon Profil' }}>
        {(tabProps) => (
          <MyAccount
            {...tabProps}
            route={{ ...tabProps.route, params: { userid } }}
            setUserid={setUserid}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="ListAccount"
        component={ListAccount}
        initialParams={{ userid }}
        options={{ tabBarLabel: 'Contacts' }}
      />

      <Tab.Screen
        name="Groupe"
        component={Groupe}
        initialParams={{ userid }}
        options={{ tabBarLabel: 'Forum' }}
      />
    </Tab.Navigator>
  );
}