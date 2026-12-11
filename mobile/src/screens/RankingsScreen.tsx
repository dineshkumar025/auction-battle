import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { PlayerSession, RoomState } from '../types';

interface Props {
  room: RoomState;
  session: PlayerSession;
  onExitToHome: () => void;
}

export const RankingsScreen: React.FC<Props> = ({ room, session, onExitToHome }) => {
  const [viewHistory, setViewHistory] = useState(false);
  const rankings = room.finalRankings;

  if (!rankings) {
    return (
      <View style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: COLORS.textPrimary }}>Calculating Final Power Rankings...</Text>
      </View>
    );
  }

  const awards = rankings.awards;

  return (
    <LinearGradient colors={['#060913', '#0D152E', '#060913']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🏆 FINAL AUCTION RANKINGS</Text>
        <TouchableOpacity style={styles.homeBtn} onPress={onExitToHome}>
          <Ionicons name="home" size={16} color="#060913" />
          <Text style={styles.homeBtnText}>HOME</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, !viewHistory && styles.toggleActive]}
          onPress={() => setViewHistory(false)}
        >
          <Text style={[styles.toggleText, !viewHistory && styles.toggleTextActive]}>
            LEADERBOARD & AWARDS
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, viewHistory && styles.toggleActive]}
          onPress={() => setViewHistory(true)}
        >
          <Text style={[styles.toggleText, viewHistory && styles.toggleTextActive]}>
            AUCTION HISTORY ({room.purchases.length})
          </Text>
        </TouchableOpacity>
      </View>

      {!viewHistory ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Winner Explanation Card */}
          <LinearGradient colors={['#292007', '#131A2D']} style={styles.winnerCard}>
            <View style={styles.winnerRow}>
              <MaterialCommunityIcons name="trophy-award" size={38} color={COLORS.gold} />
              <View style={{ flex: 1 }}>
                <Text style={styles.winnerBadge}>CHAMPION • {rankings.category.toUpperCase()}</Text>
                <Text style={styles.winnerName}>
                  {rankings.leaderboard[0]?.playerName || 'Winner'} — {rankings.leaderboard[0]?.totalPower || 0} Power
                </Text>
              </View>
            </View>
            <Text style={styles.explanation}>{rankings.winnerExplanation}</Text>
          </LinearGradient>

          {/* Special Awards */}
          <Text style={styles.sectionTitle}>SPECIAL AWARDS</Text>
          <View style={styles.awardsGrid}>
            {awards.bestOverallTeam && (
              <View style={styles.awardCard}>
                <Text style={styles.awardLabel}>BEST OVERALL TEAM</Text>
                <Text style={styles.awardVal}>{awards.bestOverallTeam.playerName}</Text>
                <Text style={styles.awardSub}>
                  {awards.bestOverallTeam.totalPower} Power ({awards.bestOverallTeam.totalCharacters} picks)
                </Text>
              </View>
            )}

            {awards.strongestCharacter && (
              <View style={styles.awardCard}>
                <Text style={styles.awardLabel}>STRONGEST CHARACTER</Text>
                <Text style={styles.awardVal}>{awards.strongestCharacter.characterName}</Text>
                <Text style={styles.awardSub}>
                  {awards.strongestCharacter.overallPower} PWR • {awards.strongestCharacter.ownerName}
                </Text>
              </View>
            )}

            {awards.bestBargain && (
              <View style={styles.awardCard}>
                <Text style={styles.awardLabel}>BEST BARGAIN</Text>
                <Text style={styles.awardVal}>{awards.bestBargain.characterName}</Text>
                <Text style={styles.awardSub}>
                  {awards.bestBargain.overallPower} PWR for ₹{awards.bestBargain.price} ({awards.bestBargain.ownerName})
                </Text>
              </View>
            )}

            {awards.mostBalancedTeam && (
              <View style={styles.awardCard}>
                <Text style={styles.awardLabel}>MOST BALANCED TEAM</Text>
                <Text style={styles.awardVal}>{awards.mostBalancedTeam.playerName}</Text>
                <Text style={styles.awardSub}>
                  Balance Score: {awards.mostBalancedTeam.balanceScore}/100
                </Text>
              </View>
            )}

            {awards.mostExpensivePurchase && (
              <View style={styles.awardCard}>
                <Text style={styles.awardLabel}>MOST EXPENSIVE PURCHASE</Text>
                <Text style={styles.awardVal}>{awards.mostExpensivePurchase.characterName}</Text>
                <Text style={styles.awardSub}>
                  ₹{awards.mostExpensivePurchase.price} by {awards.mostExpensivePurchase.ownerName}
                </Text>
              </View>
            )}
          </View>

          {/* Full Leaderboard */}
          <Text style={styles.sectionTitle}>FINAL LEADERBOARD</Text>
          {rankings.leaderboard.map((entry) => {
            const isMe = entry.playerId === session.playerId;
            return (
              <View
                key={entry.playerId}
                style={[styles.rankCard, entry.rank === 1 && styles.rankCardFirst, isMe && styles.rankCardMe]}
              >
                <View style={styles.rankTop}>
                  <View style={styles.rankLeft}>
                    <View
                      style={[
                        styles.rankNumBox,
                        entry.rank === 1 && { backgroundColor: COLORS.gold },
                        entry.rank === 2 && { backgroundColor: '#CBD5E1' },
                        entry.rank === 3 && { backgroundColor: '#D97706' }
                      ]}
                    >
                      <Text style={styles.rankNum}>{entry.rank}</Text>
                    </View>
                    <View>
                      <Text style={styles.rankName}>
                        {entry.playerName} {isMe ? '(You)' : ''}
                      </Text>
                      <Text style={styles.rankBest}>
                        Best: {entry.bestCharacter ? `${entry.bestCharacter.name} (${entry.bestCharacter.overallPower})` : 'None'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.rankPower}>{entry.totalPower} Power</Text>
                    <Text style={styles.rankSub}>
                      {entry.totalCharacters} chars • Spent ₹{entry.moneySpent}
                    </Text>
                  </View>
                </View>

                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownItem}>Base: {entry.basePower}</Text>
                  <Text style={styles.breakdownItem}>Synergy: +{entry.synergyBonus}</Text>
                  <Text style={styles.breakdownItem}>Balance: +{entry.balanceBonus}</Text>
                  <Text style={styles.breakdownItem}>Left: ₹{entry.remainingBudget}</Text>
                </View>

                {entry.synergyLabels.length > 0 && (
                  <View style={styles.synRow}>
                    {entry.synergyLabels.map((s) => (
                      <View key={s} style={styles.synTag}>
                        <Text style={styles.synText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {entry.characters.length > 0 && (
                  <View style={styles.charsRow}>
                    {entry.characters.map((c) => (
                      <View key={c.id} style={styles.charChip}>
                        <Text style={styles.charChipText}>
                          {c.name} ({c.overallPower}) • ₹{c.price}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {room.purchases.map((item) => (
            <View key={item.id} style={styles.historyItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyName}>
                  #{item.auctionOrder} {item.character.name} ({item.character.overallPower} PWR)
                </Text>
                <Text style={styles.historyMeta}>Start ₹{item.startingPrice}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  style={{
                    color: item.status === 'SOLD' ? COLORS.emerald : COLORS.textMuted,
                    fontWeight: '900',
                    fontSize: 12
                  }}
                >
                  {item.status}
                </Text>
                {item.status === 'SOLD' && (
                  <Text style={styles.historyWinner}>
                    {item.winnerName} • ₹{item.finalPrice}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerTitle: { color: COLORS.gold, fontSize: 17, fontWeight: '900', letterSpacing: 0.8 },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  homeBtnText: { color: '#060913', fontSize: 12, fontWeight: '900' },
  toggleRow: { flexDirection: 'row', padding: 10, gap: 8 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    alignItems: 'center'
  },
  toggleActive: { backgroundColor: COLORS.gold },
  toggleText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '900' },
  toggleTextActive: { color: '#060913' },
  scroll: { padding: 14, paddingBottom: 40, gap: 12 },
  winnerCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    padding: 16
  },
  winnerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  winnerBadge: { color: COLORS.gold, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  winnerName: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '900', marginTop: 2 },
  explanation: { color: '#E2E8F0', fontSize: 13.5, lineHeight: 20 },
  sectionTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  awardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  awardCard: {
    width: '48%',
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: '#263452',
    borderRadius: 14,
    padding: 12
  },
  awardLabel: { color: COLORS.cyan, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
  awardVal: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '900', marginTop: 4 },
  awardSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  rankCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8
  },
  rankCardFirst: { borderColor: COLORS.gold, borderWidth: 1.5 },
  rankCardMe: { backgroundColor: '#121E3A' },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rankLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  rankNumBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center'
  },
  rankNum: { color: '#060913', fontSize: 15, fontWeight: '900' },
  rankName: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '900' },
  rankBest: { color: COLORS.textSecondary, fontSize: 11.5, marginTop: 1 },
  rankPower: { color: COLORS.gold, fontSize: 17, fontWeight: '900' },
  rankSub: { color: COLORS.textSecondary, fontSize: 11 },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#090F20',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  breakdownItem: { color: '#CBD5E1', fontSize: 11, fontWeight: '700' },
  synRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  synTag: {
    backgroundColor: 'rgba(168, 85, 247, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.purple,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  synText: { color: '#E9D5FF', fontSize: 10.5, fontWeight: '800' },
  charsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  charChip: {
    backgroundColor: '#0A1020',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#263452'
  },
  charChipText: { color: COLORS.textPrimary, fontSize: 11, fontWeight: '700' },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12
  },
  historyName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  historyMeta: { color: COLORS.textSecondary, fontSize: 11.5 },
  historyWinner: { color: COLORS.gold, fontSize: 12, fontWeight: '800', marginTop: 2 }
});
