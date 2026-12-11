import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Switch,
  ActivityIndicator,
  Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { AppSettings } from '../config';
import { PlayerSession } from '../types';

interface Props {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  savedSession: PlayerSession | null;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  busy: boolean;
  onCreateRoom: (name: string) => Promise<void>;
  onJoinRoom: (roomCode: string, name: string) => Promise<void>;
  onRejoinSaved: () => Promise<void>;
  onClearSavedSession: () => void;
}

export const HomeScreen: React.FC<Props> = ({
  playerName,
  onChangePlayerName,
  savedSession,
  settings,
  onUpdateSettings,
  connectionStatus,
  busy,
  onCreateRoom,
  onJoinRoom,
  onRejoinSaved,
  onClearSavedSession
}) => {
  const [modal, setModal] = useState<'create' | 'join' | 'howto' | 'settings' | null>(null);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [serverDraft, setServerDraft] = useState(settings.serverUrl);
  const [testingPing, setTestingPing] = useState(false);

  const handleCreate = async () => {
    if (!playerName.trim()) {
      Alert.alert('Name Required', 'Please enter your player name.');
      return;
    }
    await onCreateRoom(playerName.trim());
    setModal(null);
  };

  const handleJoin = async () => {
    if (!playerName.trim()) {
      Alert.alert('Name Required', 'Please enter your player name.');
      return;
    }
    if (!roomCodeInput.trim()) {
      Alert.alert('Room ID Required', 'Please enter the 6-character Room ID.');
      return;
    }
    await onJoinRoom(roomCodeInput.trim().toUpperCase(), playerName.trim());
    setModal(null);
  };

  const testBackendHealth = async () => {
    setTestingPing(true);
    try {
      const url = serverDraft.trim().replace(/\/+$/, '');
      const res = await fetch(`${url}/health`);
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        Alert.alert(
          'Server Connected',
          `Online & Healthy!\nDB Mode: ${data.db?.mode || 'ready'}\nActive Rooms: ${data.activeRooms ?? 0}`
        );
      } else {
        Alert.alert('Server Error', 'Server responded unexpectedly.');
      }
    } catch (err: any) {
      Alert.alert('Connection Failed', err?.message || 'Could not reach server.');
    } finally {
      setTestingPing(false);
    }
  };

  const saveSettings = () => {
    onUpdateSettings({
      ...settings,
      serverUrl: serverDraft.trim() || settings.serverUrl
    });
    setModal(null);
  };

  const statusColor =
    connectionStatus === 'connected'
      ? COLORS.emerald
      : connectionStatus === 'connecting'
      ? COLORS.gold
      : COLORS.crimson;

  return (
    <LinearGradient colors={['#060913', '#0B132B', '#060913']} style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Connection Status Pill */}
        <View style={styles.topRow}>
          <View style={styles.statusPill}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={styles.statusText}>
              {connectionStatus === 'connected'
                ? 'ONLINE SERVER READY'
                : connectionStatus === 'connecting'
                ? 'CONNECTING...'
                : 'OFFLINE / RETRYING'}
            </Text>
          </View>
        </View>

        {/* Hero Branding */}
        <View style={styles.hero}>
          <LinearGradient colors={['#1E293B', '#0F172A']} style={styles.emblemBox}>
            <MaterialCommunityIcons name="gavel" size={44} color={COLORS.gold} />
          </LinearGradient>
          <Text style={styles.title}>AUCTION BATTLE</Text>
          <Text style={styles.tagline}>
            IPL-Style Real-Time Multiplayer Character Auction • Up to 20 Players
          </Text>
        </View>

        {/* Rejoin Banner if active session exists */}
        {savedSession && (
          <View style={styles.rejoinCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rejoinTitle}>Active Session Found</Text>
              <Text style={styles.rejoinSub}>
                Room {savedSession.roomCode} • Playing as {savedSession.playerName}
              </Text>
            </View>
            <TouchableOpacity style={styles.rejoinBtn} onPress={onRejoinSaved} disabled={busy}>
              <Text style={styles.rejoinBtnText}>REJOIN</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.clearBtn} onPress={onClearSavedSession}>
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {/* Primary Action Buttons */}
        <View style={styles.menuGroup}>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => setModal('create')}
            disabled={busy}
          >
            <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.primaryCta}>
              <MaterialCommunityIcons name="crown" size={26} color="#060913" />
              <View style={styles.ctaTexts}>
                <Text style={styles.primaryCtaTitle}>CREATE ROOM</Text>
                <Text style={styles.primaryCtaSub}>Host a room & configure rules for up to 20 players</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#060913" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => setModal('join')}
            disabled={busy}
          >
            <LinearGradient colors={['#0284C7', '#1D4ED8']} style={styles.secondaryCta}>
              <Ionicons name="enter-outline" size={26} color="#F8FAFC" />
              <View style={styles.ctaTexts}>
                <Text style={styles.secondaryCtaTitle}>JOIN ROOM</Text>
                <Text style={styles.secondaryCtaSub}>Enter a Room ID shared by your Host</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#F8FAFC" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Utility Grid */}
        <View style={styles.utilityRow}>
          <TouchableOpacity style={styles.utilityCard} onPress={() => setModal('howto')}>
            <Ionicons name="book-outline" size={24} color={COLORS.cyan} />
            <Text style={styles.utilityLabel}>HOW TO PLAY</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.utilityCard}
            onPress={() => {
              setServerDraft(settings.serverUrl);
              setModal('settings');
            }}
          >
            <Ionicons name="settings-outline" size={24} color={COLORS.gold} />
            <Text style={styles.utilityLabel}>SETTINGS</Text>
          </TouchableOpacity>
        </View>

        {/* Feature Highlights */}
        <View style={styles.highlights}>
          <Text style={styles.highlightHeading}>ARENA FEATURES</Text>
          <View style={styles.chipRow}>
            {['16 Categories', '210+ Characters', 'Live Bidding', 'Team Synergies', 'Smart Rankings'].map(
              (tag) => (
                <View key={tag} style={styles.chip}>
                  <Text style={styles.chipText}>{tag}</Text>
                </View>
              )
            )}
          </View>
        </View>
      </ScrollView>

      {/* CREATE ROOM MODAL */}
      <Modal visible={modal === 'create'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Auction Room</Text>
            <Text style={styles.modalDesc}>
              You will become the Host and receive a unique Room ID to share with up to 19 friends.
            </Text>

            <Text style={styles.inputLabel}>YOUR PLAYER NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Dinesh"
              placeholderTextColor={COLORS.textMuted}
              value={playerName}
              onChangeText={onChangePlayerName}
              maxLength={24}
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtnGold} onPress={handleCreate} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color="#060913" />
                ) : (
                  <Text style={styles.confirmTextDark}>CREATE ROOM</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* JOIN ROOM MODAL */}
      <Modal visible={modal === 'join'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Join Auction Room</Text>
            <Text style={styles.modalDesc}>Enter your name and the 6-character Room ID from the Host.</Text>

            <Text style={styles.inputLabel}>YOUR PLAYER NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Rahul"
              placeholderTextColor={COLORS.textMuted}
              value={playerName}
              onChangeText={onChangePlayerName}
              maxLength={24}
            />

            <Text style={styles.inputLabel}>ROOM ID</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              placeholder="e.g. A7K9P2"
              placeholderTextColor={COLORS.textMuted}
              value={roomCodeInput}
              onChangeText={(t) => setRoomCodeInput(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={8}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtnCyan} onPress={handleJoin} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color="#060913" />
                ) : (
                  <Text style={styles.confirmTextDark}>JOIN ROOM</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* HOW TO PLAY MODAL */}
      <Modal visible={modal === 'howto'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '84%' }]}>
            <Text style={styles.modalTitle}>How to Play Auction Battle</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                ['1. Create or Join a Room', 'One player creates a room as Host and shares the 6-digit Room ID. Up to 20 players can join from any location over the internet.'],
                ['2. Host Configuration', 'Host sets equal budgets (₹20 to ₹500 or custom), chooses from 16 categories (Marvel, DC, TFI, Anime, Cricket, Football, Custom), sets starting price and bid increments (+1 to +5 or custom).'],
                ['3. Live Bidding', 'When the Host starts, a random character appears with stats and power score. Tap +1..+5 buttons to outbid rivals in real time. You cannot outbid yourself or exceed your remaining budget.'],
                ['4. Sold & Progression', 'Host taps Confirm Winner to award the character and deduct the price, then taps Next Character. No character appears twice in the same auction.'],
                ['5. Final Power Rankings', 'When finished, our ranking engine scores teams using character power, role balance, and category synergies—crowning the strongest team and special award winners!']
              ].map(([heading, body]) => (
                <View key={heading} style={styles.howItem}>
                  <Text style={styles.howHeading}>{heading}</Text>
                  <Text style={styles.howBody}>{body}</Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={[styles.confirmBtnCyan, { marginTop: 12 }]} onPress={() => setModal(null)}>
              <Text style={styles.confirmTextDark}>GOT IT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* SETTINGS MODAL */}
      <Modal visible={modal === 'settings'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Settings</Text>

            <View style={styles.settingRow}>
              <View>
                <Text style={styles.settingLabel}>Haptic Vibration</Text>
                <Text style={styles.settingSub}>Tactile feedback on bids & sold hammer</Text>
              </View>
              <Switch
                value={settings.hapticsEnabled}
                onValueChange={(v) => onUpdateSettings({ ...settings, hapticsEnabled: v })}
                trackColor={{ false: '#334155', true: COLORS.cyan }}
              />
            </View>

            <View style={styles.settingRow}>
              <View>
                <Text style={styles.settingLabel}>Celebration Effects</Text>
                <Text style={styles.settingSub}>Show animated SOLD! trophy modal</Text>
              </View>
              <Switch
                value={settings.celebrationEffects}
                onValueChange={(v) => onUpdateSettings({ ...settings, celebrationEffects: v })}
                trackColor={{ false: '#334155', true: COLORS.gold }}
              />
            </View>

            <Text style={styles.inputLabel}>PRODUCTION SERVER URL</Text>
            <TextInput
              style={styles.input}
              value={serverDraft}
              onChangeText={setServerDraft}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="https://..."
              placeholderTextColor={COLORS.textMuted}
            />

            <TouchableOpacity
              style={styles.pingBtn}
              onPress={testBackendHealth}
              disabled={testingPing}
            >
              <Text style={styles.pingText}>
                {testingPing ? 'Testing Connection...' : 'Test Server Connection'}
              </Text>
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtnGold} onPress={saveSettings}>
                <Text style={styles.confirmTextDark}>SAVE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  topRow: { alignItems: 'flex-end', marginTop: 6 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  hero: { alignItems: 'center', marginTop: 22, marginBottom: 24 },
  emblemBox: {
    width: 84,
    height: 84,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2.2
  },
  tagline: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19
  },
  rejoinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 14,
    padding: 12,
    marginBottom: 18,
    gap: 8
  },
  rejoinTitle: { color: COLORS.emerald, fontSize: 13, fontWeight: '800' },
  rejoinSub: { color: COLORS.textPrimary, fontSize: 12, marginTop: 2 },
  rejoinBtn: {
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10
  },
  rejoinBtnText: { color: '#060913', fontWeight: '900', fontSize: 12 },
  clearBtn: { padding: 4 },
  menuGroup: { gap: 14 },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 18,
    gap: 14
  },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#60A5FA'
  },
  ctaTexts: { flex: 1 },
  primaryCtaTitle: { color: '#060913', fontSize: 18, fontWeight: '900', letterSpacing: 0.8 },
  primaryCtaSub: { color: '#1E293B', fontSize: 12, fontWeight: '600', marginTop: 2 },
  secondaryCtaTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '900', letterSpacing: 0.8 },
  secondaryCtaSub: { color: '#DBEAFE', fontSize: 12, fontWeight: '500', marginTop: 2 },
  utilityRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  utilityCard: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 8
  },
  utilityLabel: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.6 },
  highlights: {
    marginTop: 24,
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14
  },
  highlightHeading: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: COLORS.bgCardAlt,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#263452'
  },
  chipText: { color: COLORS.cyan, fontSize: 11, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 15, 0.85)',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#263452',
    padding: 20
  },
  modalTitle: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '900', marginBottom: 6 },
  modalDesc: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 14 },
  inputLabel: { color: COLORS.cyan, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: '#070C1A',
    borderWidth: 1,
    borderColor: '#293548',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600'
  },
  codeInput: { fontSize: 20, fontWeight: '900', letterSpacing: 4, textAlign: 'center' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center'
  },
  cancelText: { color: COLORS.textSecondary, fontWeight: '800', fontSize: 14 },
  confirmBtnGold: {
    flex: 1.4,
    backgroundColor: COLORS.gold,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  confirmBtnCyan: {
    flex: 1.4,
    backgroundColor: COLORS.cyan,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  confirmTextDark: { color: '#060913', fontWeight: '900', fontSize: 14, letterSpacing: 0.6 },
  howItem: { marginBottom: 12, backgroundColor: '#0A1020', padding: 12, borderRadius: 12 },
  howHeading: { color: COLORS.gold, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  howBody: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 18 },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  settingLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  settingSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  pingBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cyan,
    alignItems: 'center'
  },
  pingText: { color: COLORS.cyan, fontWeight: '800', fontSize: 13 }
});
