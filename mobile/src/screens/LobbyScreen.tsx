import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Share,
  Alert
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  COLORS,
  CATEGORIES_LIST,
  BUDGET_PRESETS,
  STARTING_PRICE_PRESETS,
  DEFAULT_INCREMENT_OPTIONS
} from '../theme';
import { PlayerSession, RoomState } from '../types';

interface Props {
  room: RoomState;
  session: PlayerSession;
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  busy: boolean;
  onConfigure: (config: Partial<{ budget: number; startingPrice: number; category: string; bidIncrements: number[] }>) => Promise<void>;
  onAddCustomCharacter: (character: {
    name: string;
    subtitle: string;
    description: string;
    powers: string;
    overallPower: number;
  }) => Promise<void>;
  onStartAuction: () => Promise<void>;
  onLeaveRoom: () => void;
}

export const LobbyScreen: React.FC<Props> = ({
  room,
  session,
  connectionStatus,
  busy,
  onConfigure,
  onAddCustomCharacter,
  onStartAuction,
  onLeaveRoom
}) => {
  const isHost = session.playerId === room.hostPlayerId;
  const [customBudget, setCustomBudget] = useState('');
  const [customStartPrice, setCustomStartPrice] = useState('');
  const [customInc, setCustomInc] = useState('');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [customCharOpen, setCustomCharOpen] = useState(false);

  // Custom character form
  const [ccName, setCcName] = useState('');
  const [ccSubtitle, setCcSubtitle] = useState('');
  const [ccDesc, setCcDesc] = useState('');
  const [ccPowers, setCcPowers] = useState('');
  const [ccPowerScore, setCcPowerScore] = useState('88');

  const copyRoomCode = async () => {
    await Clipboard.setStringAsync(room.roomCode);
    Alert.alert('Room ID Copied', `Share "${room.roomCode}" with your friends!`);
  };

  const shareInvite = async () => {
    try {
      await Share.share({
        message: `Join my AUCTION BATTLE room!\nRoom ID: ${room.roomCode}\nCategory: ${room.category}\nBudget: ₹${room.budget}`
      });
    } catch {
      // user cancelled
    }
  };

  const toggleIncrement = (inc: number) => {
    const exists = room.bidIncrements.includes(inc);
    let next: number[];
    if (exists) {
      if (room.bidIncrements.length === 1) {
        Alert.alert('Required', 'Keep at least one bidding button active.');
        return;
      }
      next = room.bidIncrements.filter((i) => i !== inc);
    } else {
      if (room.bidIncrements.length >= 6) {
        Alert.alert('Max 6 Buttons', 'Remove an increment before adding another.');
        return;
      }
      next = [...room.bidIncrements, inc].sort((a, b) => a - b);
    }
    onConfigure({ bidIncrements: next });
  };

  const applyCustomIncrement = () => {
    const val = parseInt(customInc, 10);
    if (!val || val < 1 || val > 10000) {
      Alert.alert('Invalid Increment', 'Enter a positive whole number.');
      return;
    }
    if (room.bidIncrements.includes(val)) {
      setCustomInc('');
      return;
    }
    if (room.bidIncrements.length >= 6) {
      Alert.alert('Max 6 Buttons', 'Remove one increment button before adding a custom one.');
      return;
    }
    const next = [...room.bidIncrements, val].sort((a, b) => a - b);
    setCustomInc('');
    onConfigure({ bidIncrements: next });
  };

  const applyCustomBudget = () => {
    const val = parseInt(customBudget, 10);
    if (!val || val < 5) {
      Alert.alert('Invalid Budget', 'Budget must be at least ₹5.');
      return;
    }
    setCustomBudget('');
    onConfigure({ budget: val });
  };

  const applyCustomStartPrice = () => {
    const val = parseInt(customStartPrice, 10);
    if (!val || val < 1 || val > room.budget) {
      Alert.alert('Invalid Starting Price', `Must be between ₹1 and ₹${room.budget}.`);
      return;
    }
    setCustomStartPrice('');
    onConfigure({ startingPrice: val });
  };

  const submitCustomChar = async () => {
    if (!ccName.trim()) {
      Alert.alert('Name Required', 'Enter a character name.');
      return;
    }
    await onAddCustomCharacter({
      name: ccName.trim(),
      subtitle: ccSubtitle.trim() || 'Custom Challenger',
      description: ccDesc.trim(),
      powers: ccPowers.trim() || 'Signature Power',
      overallPower: parseInt(ccPowerScore, 10) || 85
    });
    setCcName('');
    setCcSubtitle('');
    setCcDesc('');
    setCcPowers('');
    setCcPowerScore('88');
    setCustomCharOpen(false);
  };

  const connColor =
    connectionStatus === 'connected'
      ? COLORS.emerald
      : connectionStatus === 'connecting'
      ? COLORS.gold
      : COLORS.crimson;

  return (
    <LinearGradient colors={['#060913', '#0D152E', '#060913']} style={styles.root}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.leaveBtn} onPress={onLeaveRoom}>
          <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          <Text style={styles.leaveText}>Exit</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>AUCTION LOBBY</Text>
        <View style={styles.connPill}>
          <View style={[styles.dot, { backgroundColor: connColor }]} />
          <Text style={styles.connText}>{connectionStatus.toUpperCase()}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Room ID Card */}
        <LinearGradient colors={['#162242', '#0E172E']} style={styles.roomCard}>
          <View style={styles.roomTopRow}>
            <View>
              <Text style={styles.roomLabel}>ROOM ID</Text>
              <Text style={styles.roomCode}>{room.roomCode}</Text>
              <Text style={styles.hostInfo}>
                Host: <Text style={{ color: COLORS.gold, fontWeight: '800' }}>{room.hostName}</Text>
              </Text>
            </View>
            <View style={styles.roomBtns}>
              <TouchableOpacity style={styles.iconBtn} onPress={copyRoomCode}>
                <Ionicons name="copy-outline" size={20} color={COLORS.cyan} />
                <Text style={styles.iconBtnText}>Copy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={shareInvite}>
                <Ionicons name="share-social-outline" size={20} color={COLORS.gold} />
                <Text style={styles.iconBtnText}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.capacityBar}>
            <Text style={styles.capText}>
              Players Joined: <Text style={{ color: COLORS.cyanBright }}>{room.players.length}</Text> / {room.maxPlayers} Max
            </Text>
            <Text style={styles.capText}>
              Pool: <Text style={{ color: COLORS.gold }}>{room.totalCategoryCharacters} Characters</Text>
            </Text>
          </View>
        </LinearGradient>

        {/* Host Configuration Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="tune-variant" size={20} color={COLORS.gold} />
            <Text style={styles.sectionTitle}>
              {isHost ? 'HOST CONFIGURATION' : 'AUCTION RULES (HOST CONTROLLED)'}
            </Text>
          </View>

          {/* A. Player Budget */}
          <Text style={styles.fieldLabel}>A. PLAYER BUDGET (CURRENT: ₹{room.budget})</Text>
          <View style={styles.chipsRow}>
            {BUDGET_PRESETS.map((b) => (
              <TouchableOpacity
                key={b}
                disabled={!isHost}
                onPress={() => onConfigure({ budget: b })}
                style={[styles.choiceChip, room.budget === b && styles.choiceChipActive]}
              >
                <Text style={[styles.choiceText, room.budget === b && styles.choiceTextActive]}>
                  ₹{b}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {isHost && (
            <View style={styles.inlineInputRow}>
              <TextInput
                style={styles.inlineInput}
                placeholder="Custom budget (₹)"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                value={customBudget}
                onChangeText={setCustomBudget}
              />
              <TouchableOpacity style={styles.applyBtn} onPress={applyCustomBudget}>
                <Text style={styles.applyText}>SET</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* B. Category Selection */}
          <Text style={styles.fieldLabel}>B. CATEGORY SELECTION</Text>
          <TouchableOpacity
            disabled={!isHost}
            style={styles.dropdownBtn}
            onPress={() => setCatModalOpen(true)}
          >
            <Text style={styles.dropdownText}>{room.category}</Text>
            {isHost && <Ionicons name="chevron-down" size={20} color={COLORS.cyan} />}
          </TouchableOpacity>

          {isHost && (
            <TouchableOpacity
              style={styles.customCharBtn}
              onPress={() => setCustomCharOpen(true)}
            >
              <Ionicons name="add-circle-outline" size={18} color={COLORS.purple} />
              <Text style={styles.customCharText}>
                Add Custom Character ({room.customCharacters.length} added)
              </Text>
            </TouchableOpacity>
          )}

          {/* C. Bidding Buttons */}
          <Text style={styles.fieldLabel}>
            C. BIDDING BUTTONS ({room.bidIncrements.map((i) => `+${i}`).join('  ')})
          </Text>
          <View style={styles.chipsRow}>
            {Array.from(new Set([...DEFAULT_INCREMENT_OPTIONS, ...room.bidIncrements]))
              .sort((a, b) => a - b)
              .map((inc) => {
                const active = room.bidIncrements.includes(inc);
                return (
                  <TouchableOpacity
                    key={inc}
                    disabled={!isHost}
                    onPress={() => toggleIncrement(inc)}
                    style={[styles.choiceChip, active && styles.choiceChipCyan]}
                  >
                    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                      +{inc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>
          {isHost && (
            <View style={styles.inlineInputRow}>
              <TextInput
                style={styles.inlineInput}
                placeholder="Custom increment (e.g. 25)"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                value={customInc}
                onChangeText={setCustomInc}
              />
              <TouchableOpacity style={styles.applyBtn} onPress={applyCustomIncrement}>
                <Text style={styles.applyText}>ADD</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* D. Starting Price */}
          <Text style={styles.fieldLabel}>D. STARTING PRICE (CURRENT: ₹{room.startingPrice})</Text>
          <View style={styles.chipsRow}>
            {STARTING_PRICE_PRESETS.map((sp) => (
              <TouchableOpacity
                key={sp}
                disabled={!isHost}
                onPress={() => onConfigure({ startingPrice: sp })}
                style={[styles.choiceChip, room.startingPrice === sp && styles.choiceChipActive]}
              >
                <Text style={[styles.choiceText, room.startingPrice === sp && styles.choiceTextActive]}>
                  ₹{sp}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {isHost && (
            <View style={styles.inlineInputRow}>
              <TextInput
                style={styles.inlineInput}
                placeholder="Custom start price (₹)"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                value={customStartPrice}
                onChangeText={setCustomStartPrice}
              />
              <TouchableOpacity style={styles.applyBtn} onPress={applyCustomStartPrice}>
                <Text style={styles.applyText}>SET</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Players Roster */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={20} color={COLORS.cyan} />
            <Text style={styles.sectionTitle}>JOINED PLAYERS ({room.players.length}/{room.maxPlayers})</Text>
          </View>

          {room.players.map((p, idx) => (
            <View key={p.id} style={styles.playerRow}>
              <View style={styles.playerLeft}>
                <View
                  style={[
                    styles.onlineDot,
                    { backgroundColor: p.connected ? COLORS.emerald : COLORS.textMuted }
                  ]}
                />
                <Text style={styles.playerIndex}>{idx + 1}.</Text>
                <Text style={styles.playerName}>
                  {p.name} {p.id === session.playerId ? '(You)' : ''}
                </Text>
                {p.isHost && (
                  <View style={styles.hostBadge}>
                    <Text style={styles.hostBadgeText}>HOST</Text>
                  </View>
                )}
              </View>
              <Text style={styles.playerBudget}>₹{p.remainingBudget}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Bottom Start Auction Footer */}
      <View style={styles.footer}>
        {isHost ? (
          <TouchableOpacity onPress={onStartAuction} disabled={busy} activeOpacity={0.85}>
            <LinearGradient colors={['#22C55E', '#16A34A']} style={styles.startBtn}>
              <MaterialCommunityIcons name="play-circle" size={24} color="#060913" />
              <Text style={styles.startBtnText}>START AUCTION</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <View style={styles.waitingBox}>
            <Text style={styles.waitingText}>
              Waiting for Host ({room.hostName}) to start the auction...
            </Text>
          </View>
        )}
      </View>

      {/* Category Picker Modal */}
      <Modal visible={catModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Select Auction Category (16)</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {CATEGORIES_LIST.map((cat, index) => {
                const selected = room.category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catOption, selected && styles.catOptionActive]}
                    onPress={() => {
                      onConfigure({ category: cat });
                      setCatModalOpen(false);
                    }}
                  >
                    <Text style={styles.catIndex}>{index + 1}.</Text>
                    <Text style={[styles.catName, selected && { color: COLORS.gold }]}>{cat}</Text>
                    {selected && <Ionicons name="checkmark-circle" size={20} color={COLORS.gold} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setCatModalOpen(false)}>
              <Text style={styles.closeModalText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Custom Character Builder Modal */}
      <Modal visible={customCharOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Custom Character</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Character Name *"
              placeholderTextColor={COLORS.textMuted}
              value={ccName}
              onChangeText={setCcName}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Title / Alias (e.g. Cyber Legend)"
              placeholderTextColor={COLORS.textMuted}
              value={ccSubtitle}
              onChangeText={setCcSubtitle}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Powers (comma separated)"
              placeholderTextColor={COLORS.textMuted}
              value={ccPowers}
              onChangeText={setCcPowers}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Short Description"
              placeholderTextColor={COLORS.textMuted}
              value={ccDesc}
              onChangeText={setCcDesc}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Overall Power (10-100)"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              value={ccPowerScore}
              onChangeText={setCcPowerScore}
            />
            <View style={styles.modalRowBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setCustomCharOpen(false)}>
                <Text style={styles.closeModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={submitCustomChar}>
                <Text style={{ color: '#060913', fontWeight: '900' }}>ADD CHARACTER</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  leaveBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  leaveText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  headerTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  connPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  connText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '800' },
  scroll: { padding: 16, paddingBottom: 110, gap: 14 },
  roomCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.cyan,
    padding: 16
  },
  roomTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  roomLabel: { color: COLORS.cyan, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  roomCode: { color: COLORS.textPrimary, fontSize: 30, fontWeight: '900', letterSpacing: 4, marginVertical: 2 },
  hostInfo: { color: COLORS.textSecondary, fontSize: 13 },
  roomBtns: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2
  },
  iconBtnText: { color: COLORS.textPrimary, fontSize: 11, fontWeight: '700' },
  capacityBar: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  capText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  sectionCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '900', letterSpacing: 0.6 },
  fieldLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginTop: 12, marginBottom: 8 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    backgroundColor: '#0A1020',
    borderWidth: 1,
    borderColor: '#293548',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8
  },
  choiceChipActive: { backgroundColor: COLORS.gold, borderColor: COLORS.gold },
  choiceChipCyan: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  choiceText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '800' },
  choiceTextActive: { color: '#060913' },
  inlineInputRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  inlineInput: {
    flex: 1,
    backgroundColor: '#070C1A',
    borderWidth: 1,
    borderColor: '#293548',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.textPrimary,
    fontSize: 13
  },
  applyBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center'
  },
  applyText: { color: COLORS.cyan, fontWeight: '900', fontSize: 12 },
  dropdownBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#070C1A',
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  dropdownText: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  customCharBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.4)'
  },
  customCharText: { color: '#D8B4FE', fontSize: 12, fontWeight: '700' },
  playerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)'
  },
  playerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  playerIndex: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  playerName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  hostBadge: {
    backgroundColor: 'rgba(250, 204, 21, 0.18)',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1
  },
  hostBadgeText: { color: COLORS.gold, fontSize: 9, fontWeight: '900' },
  playerBudget: { color: COLORS.emerald, fontSize: 14, fontWeight: '900' },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: 'rgba(6, 9, 19, 0.96)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 15
  },
  startBtnText: { color: '#060913', fontSize: 17, fontWeight: '900', letterSpacing: 1 },
  waitingBox: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border
  },
  waitingText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3,6,15,0.85)',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#293548',
    padding: 18
  },
  modalTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '900', marginBottom: 12 },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 10
  },
  catOptionActive: { backgroundColor: 'rgba(250, 204, 21, 0.12)' },
  catIndex: { color: COLORS.textMuted, fontSize: 12, width: 24, fontWeight: '700' },
  catName: { flex: 1, color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  closeModalBtn: {
    marginTop: 12,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center'
  },
  closeModalText: { color: COLORS.textPrimary, fontWeight: '800' },
  modalInput: {
    backgroundColor: '#070C1A',
    borderWidth: 1,
    borderColor: '#293548',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    marginBottom: 10
  },
  modalRowBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center'
  },
  modalSave: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.gold,
    alignItems: 'center'
  }
});
