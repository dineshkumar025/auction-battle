import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Modal,
  Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { PlayerSession, RoomState, SoldResult } from '../types';
import { CharacterCard } from '../components/CharacterCard';

interface Props {
  room: RoomState;
  session: PlayerSession;
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  busy: boolean;
  soldModal: SoldResult | null;
  onDismissSoldModal: () => void;
  onPlaceBid: (opts: { increment?: number; isOpeningBid?: boolean }) => Promise<void>;
  onPause: () => Promise<void>;
  onResume: () => Promise<void>;
  onConfirmWinner: () => Promise<void>;
  onSkipCharacter: () => Promise<void>;
  onNextCharacter: () => Promise<void>;
  onFinishAuction: () => Promise<void>;
  onLeaveRoom: () => void;
}

export const AuctionScreen: React.FC<Props> = ({
  room,
  session,
  connectionStatus,
  busy,
  soldModal,
  onDismissSoldModal,
  onPlaceBid,
  onPause,
  onResume,
  onConfirmWinner,
  onSkipCharacter,
  onNextCharacter,
  onFinishAuction,
  onLeaveRoom
}) => {
  const [tab, setTab] = useState<'stage' | 'teams' | 'history'>('stage');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const soldScaleAnim = useRef(new Animated.Value(0.6)).current;

  const isHost = session.playerId === room.hostPlayerId;
  const me = useMemo(
    () => room.players.find((p) => p.id === session.playerId),
    [room.players, session.playerId]
  );
  const myBudget = me?.remainingBudget ?? 0;
  const isHighestBidder = room.highestBidderId === session.playerId;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.09, duration: 130, useNativeDriver: true }),
      Animated.spring(pulseAnim, { toValue: 1, friction: 4, useNativeDriver: true })
    ]).start();
  }, [room.currentBid, room.highestBidderId, pulseAnim]);

  useEffect(() => {
    if (soldModal) {
      soldScaleAnim.setValue(0.6);
      Animated.spring(soldScaleAnim, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    }
  }, [soldModal, soldScaleAnim]);

  const currentCharBids = useMemo(() => {
    if (!room.currentCharacter) return [];
    return room.bids
      .filter((b) => b.characterId === room.currentCharacter?.id)
      .slice()
      .reverse();
  }, [room.bids, room.currentCharacter]);

  const minNextBid =
    room.highestBidderId === null
      ? room.startingPrice
      : room.currentBid + Math.min(...room.bidIncrements);

  const insufficientFunds = myBudget < minNextBid;

  const confirmFinishPrompt = () => {
    Alert.alert(
      'Finish Auction?',
      'This will end bidding and compute the Final Team Power Rankings for everyone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Finish Now', style: 'destructive', onPress: onFinishAuction }
      ]
    );
  };

  const myPurchases = useMemo(
    () => room.purchases.filter((p) => p.status === 'SOLD' && p.winnerId === session.playerId),
    [room.purchases, session.playerId]
  );

  const myTotalPower = useMemo(
    () => myPurchases.reduce((sum, p) => sum + (p.character.overallPower || 0), 0),
    [myPurchases]
  );

  const connColor =
    connectionStatus === 'connected'
      ? COLORS.emerald
      : connectionStatus === 'connecting'
      ? COLORS.gold
      : COLORS.crimson;

  return (
    <LinearGradient colors={['#060913', '#0B1328', '#060913']} style={styles.root}>
      {/* Top Status Header */}
      <View style={styles.topHeader}>
        <View style={styles.topLeft}>
          <TouchableOpacity onPress={onLeaveRoom} style={styles.backIcon}>
            <Ionicons name="exit-outline" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <View>
            <View style={styles.roomBadgeRow}>
              <View style={[styles.connDot, { backgroundColor: connColor }]} />
              <Text style={styles.roomTitle}>ROOM {room.roomCode}</Text>
            </View>
            <Text style={styles.catSub}>
              {room.category} • {room.remainingCharactersCount} left
            </Text>
          </View>
        </View>

        <View style={styles.budgetPill}>
          <Text style={styles.budgetLabel}>MY BUDGET</Text>
          <Text style={styles.budgetVal}>₹{myBudget}</Text>
        </View>
      </View>

      {/* Navigation Tabs */}
      <View style={styles.tabBar}>
        {[
          { id: 'stage', label: 'LIVE STAGE', icon: 'flash' },
          { id: 'teams', label: `TEAMS (${room.players.length})`, icon: 'people' },
          { id: 'history', label: `HISTORY (${room.purchases.length})`, icon: 'time' }
        ].map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setTab(t.id as any)}
            >
              <Ionicons
                name={t.icon as any}
                size={15}
                color={active ? '#060913' : COLORS.textSecondary}
              />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* TAB 1: LIVE AUCTION STAGE */}
      {tab === 'stage' && (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Status Banner */}
          {room.status === 'PAUSED' && (
            <View style={styles.pausedBanner}>
              <Ionicons name="pause-circle" size={18} color="#060913" />
              <Text style={styles.pausedText}>AUCTION PAUSED BY HOST</Text>
            </View>
          )}
          {room.status === 'SOLD_WAIT' && (
            <View style={styles.soldWaitBanner}>
              <MaterialCommunityIcons name="gavel" size={18} color="#060913" />
              <Text style={styles.pausedText}>
                ROUND COMPLETE • WAITING FOR HOST TO DRAW NEXT CHARACTER
              </Text>
            </View>
          )}

          {/* Current Character Card */}
          {room.currentCharacter && <CharacterCard character={room.currentCharacter} />}

          {/* Live Bid Board */}
          <LinearGradient colors={['#111B36', '#0A1022']} style={styles.bidBoard}>
            <View style={styles.bidTopStats}>
              <View style={styles.bidStatBox}>
                <Text style={styles.bidMiniLabel}>STARTING PRICE</Text>
                <Text style={styles.startPriceText}>₹{room.startingPrice}</Text>
              </View>

              <Animated.View style={[styles.bidCenterBox, { transform: [{ scale: pulseAnim }] }]}>
                <Text style={styles.bidMiniLabel}>CURRENT BID</Text>
                <Text style={styles.currentBidText}>₹{room.currentBid}</Text>
              </Animated.View>

              <View style={styles.bidStatBox}>
                <Text style={styles.bidMiniLabel}>HIGHEST BIDDER</Text>
                <Text
                  style={[
                    styles.highestBidderText,
                    isHighestBidder && { color: COLORS.emerald }
                  ]}
                  numberOfLines={1}
                >
                  {room.highestBidderName
                    ? isHighestBidder
                      ? `${room.highestBidderName} (YOU)`
                      : room.highestBidderName
                    : 'No Bids Yet'}
                </Text>
              </View>
            </View>

            {room.latestBidderName && (
              <View style={styles.latestTicker}>
                <View style={styles.liveDot} />
                <Text style={styles.latestText}>
                  Latest bid placed by <Text style={{ color: COLORS.gold, fontWeight: '800' }}>{room.latestBidderName}</Text>
                </Text>
              </View>
            )}
          </LinearGradient>

          {/* Bidding Controls */}
          <View style={styles.biddingPanel}>
            {isHighestBidder && room.status === 'LIVE' && (
              <View style={styles.winningCallout}>
                <Ionicons name="trophy" size={16} color={COLORS.emerald} />
                <Text style={styles.winningText}>
                  You are currently the Highest Bidder! Wait for rivals or Host confirmation.
                </Text>
              </View>
            )}

            {insufficientFunds && !isHighestBidder && room.status === 'LIVE' && (
              <View style={styles.lowFundsCallout}>
                <Ionicons name="alert-circle" size={16} color={COLORS.crimson} />
                <Text style={styles.lowFundsText}>
                  Insufficient budget (₹{myBudget}) for minimum bid ₹{minNextBid}.
                </Text>
              </View>
            )}

            {/* Opening Bid button when no bidder yet */}
            {room.highestBidderId === null && (
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={room.status !== 'LIVE' || busy || myBudget < room.startingPrice}
                onPress={() => onPlaceBid({ isOpeningBid: true })}
                style={[
                  styles.openBidBtn,
                  (room.status !== 'LIVE' || myBudget < room.startingPrice) && styles.btnDisabled
                ]}
              >
                <Text style={styles.openBidText}>
                  BID STARTING PRICE (₹{room.startingPrice})
                </Text>
              </TouchableOpacity>
            )}

            {/* Increment Buttons */}
            <View style={styles.incGrid}>
              {room.bidIncrements.map((inc) => {
                const targetBid = room.currentBid + inc;
                const disabled =
                  room.status !== 'LIVE' ||
                  busy ||
                  isHighestBidder ||
                  targetBid > myBudget;

                return (
                  <TouchableOpacity
                    key={inc}
                    activeOpacity={0.8}
                    disabled={disabled}
                    onPress={() => onPlaceBid({ increment: inc })}
                    style={[styles.incBtn, disabled && styles.btnDisabled]}
                  >
                    <Text style={styles.incPlus}>+{inc}</Text>
                    <Text style={styles.incTarget}>→ ₹{targetBid}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Player Budgets Strip */}
          <View style={styles.stripCard}>
            <Text style={styles.stripTitle}>PLAYER REMAINING BUDGETS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stripScroll}>
              {room.players.map((p) => {
                const leading = p.id === room.highestBidderId;
                return (
                  <View
                    key={p.id}
                    style={[styles.miniPlayerChip, leading && styles.miniPlayerLeading]}
                  >
                    <Text style={styles.miniName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.miniBudget}>₹{p.remainingBudget}</Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* Live Bid Feed */}
          {currentCharBids.length > 0 && (
            <View style={styles.stripCard}>
              <Text style={styles.stripTitle}>LIVE BID FEED</Text>
              {currentCharBids.slice(0, 5).map((b) => (
                <View key={b.id} style={styles.feedRow}>
                  <Text style={styles.feedPlayer}>{b.playerName}</Text>
                  <Text style={styles.feedInc}>
                    {b.incrementAmount > 0 ? `+${b.incrementAmount}` : 'OPEN'}
                  </Text>
                  <Text style={styles.feedAmount}>₹{b.bidAmount}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Host Controls */}
          {isHost && (
            <View style={styles.hostPanel}>
              <View style={styles.hostHeader}>
                <MaterialCommunityIcons name="crown" size={18} color={COLORS.gold} />
                <Text style={styles.hostPanelTitle}>HOST CONTROLS</Text>
              </View>

              {room.status === 'SOLD_WAIT' ? (
                <View style={styles.hostGrid}>
                  <TouchableOpacity
                    style={[styles.hostBtn, { backgroundColor: COLORS.emerald, flex: 1.5 }]}
                    onPress={onNextCharacter}
                    disabled={busy}
                  >
                    <Ionicons name="play-skip-forward" size={18} color="#060913" />
                    <Text style={styles.hostBtnDark}>NEXT CHARACTER</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.hostBtn, { backgroundColor: COLORS.crimson }]}
                    onPress={confirmFinishPrompt}
                    disabled={busy}
                  >
                    <Ionicons name="flag" size={16} color="#F8FAFC" />
                    <Text style={styles.hostBtnLight}>FINISH</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.hostGrid}>
                  <TouchableOpacity
                    style={[
                      styles.hostBtn,
                      { backgroundColor: COLORS.gold },
                      !room.highestBidderId && styles.btnDisabled
                    ]}
                    disabled={!room.highestBidderId || busy}
                    onPress={onConfirmWinner}
                  >
                    <MaterialCommunityIcons name="gavel" size={18} color="#060913" />
                    <Text style={styles.hostBtnDark}>CONFIRM WINNER</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.hostBtn, { backgroundColor: '#334155' }]}
                    disabled={busy}
                    onPress={onSkipCharacter}
                  >
                    <Ionicons name="play-forward" size={16} color="#F8FAFC" />
                    <Text style={styles.hostBtnLight}>SKIP</Text>
                  </TouchableOpacity>

                  {room.status === 'LIVE' ? (
                    <TouchableOpacity
                      style={[styles.hostBtn, { backgroundColor: COLORS.orange }]}
                      disabled={busy}
                      onPress={onPause}
                    >
                      <Ionicons name="pause" size={16} color="#060913" />
                      <Text style={styles.hostBtnDark}>PAUSE</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.hostBtn, { backgroundColor: COLORS.cyan }]}
                      disabled={busy}
                      onPress={onResume}
                    >
                      <Ionicons name="play" size={16} color="#060913" />
                      <Text style={styles.hostBtnDark}>RESUME</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.hostBtn, { backgroundColor: COLORS.crimson }]}
                    disabled={busy}
                    onPress={confirmFinishPrompt}
                  >
                    <Ionicons name="flag" size={16} color="#F8FAFC" />
                    <Text style={styles.hostBtnLight}>FINISH</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* TAB 2: MY DASHBOARD & ALL PLAYERS */}
      {tab === 'teams' && (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* My Dashboard */}
          <LinearGradient colors={['#132242', '#0B1328']} style={styles.myDashCard}>
            <Text style={styles.dashHeading}>PLAYER: {session.playerName.toUpperCase()}</Text>
            <View style={styles.dashStatsRow}>
              <View style={styles.dashMetric}>
                <Text style={styles.dashMetricLabel}>INITIAL</Text>
                <Text style={styles.dashMetricVal}>₹{me?.initialBudget ?? room.budget}</Text>
              </View>
              <View style={styles.dashMetric}>
                <Text style={styles.dashMetricLabel}>REMAINING</Text>
                <Text style={[styles.dashMetricVal, { color: COLORS.emerald }]}>₹{myBudget}</Text>
              </View>
              <View style={styles.dashMetric}>
                <Text style={styles.dashMetricLabel}>SPENT</Text>
                <Text style={[styles.dashMetricVal, { color: COLORS.gold }]}>
                  ₹{(me?.initialBudget ?? room.budget) - myBudget}
                </Text>
              </View>
              <View style={styles.dashMetric}>
                <Text style={styles.dashMetricLabel}>POWER</Text>
                <Text style={[styles.dashMetricVal, { color: COLORS.cyan }]}>{myTotalPower}</Text>
              </View>
            </View>

            <Text style={styles.subHeading}>MY CHARACTERS ({myPurchases.length})</Text>
            {myPurchases.length === 0 ? (
              <Text style={styles.emptyText}>You have not purchased any characters yet.</Text>
            ) : (
              myPurchases.map((p, i) => (
                <View key={p.id} style={styles.ownedRow}>
                  <Text style={styles.ownedName}>
                    {i + 1}. {p.character.name} ({p.character.overallPower} PWR)
                  </Text>
                  <Text style={styles.ownedPrice}>₹{p.finalPrice}</Text>
                </View>
              ))
            )}
          </LinearGradient>

          {/* All Players Collections */}
          <Text style={styles.sectionHeading}>ALL PLAYERS' COLLECTIONS</Text>
          {room.players.map((player) => {
            const pPurchases = room.purchases.filter(
              (pu) => pu.status === 'SOLD' && pu.winnerId === player.id
            );
            const spent = player.initialBudget - player.remainingBudget;
            const rawPower = pPurchases.reduce((s, pu) => s + (pu.character.overallPower || 0), 0);
            return (
              <View key={player.id} style={styles.teamCard}>
                <View style={styles.teamHeader}>
                  <View style={styles.teamNameRow}>
                    <Text style={styles.teamName}>
                      {player.name} {player.isHost ? '👑' : ''}
                    </Text>
                    <Text style={styles.teamSub}>
                      {pPurchases.length} Picks • {rawPower} PWR
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.teamRemain}>₹{player.remainingBudget} left</Text>
                    <Text style={styles.teamSpent}>Spent ₹{spent}</Text>
                  </View>
                </View>

                {pPurchases.length > 0 && (
                  <View style={styles.teamChips}>
                    {pPurchases.map((pu) => (
                      <View key={pu.id} style={styles.teamCharChip}>
                        <Text style={styles.teamCharText}>
                          {pu.character.name} • ₹{pu.finalPrice}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* TAB 3: AUCTION HISTORY */}
      {tab === 'history' && (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionHeading}>AUCTION HISTORY</Text>
          {room.purchases.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No characters have been auctioned yet.</Text>
            </View>
          ) : (
            room.purchases
              .slice()
              .reverse()
              .map((item) => {
                const itemBids = room.bids.filter((b) => b.characterId === item.character.id);
                const isExpanded = expandedHistoryId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.85}
                    onPress={() => setExpandedHistoryId(isExpanded ? null : item.id)}
                    style={styles.historyCard}
                  >
                    <View style={styles.historyTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyChar}>
                          #{item.auctionOrder} {item.character.name}
                        </Text>
                        <Text style={styles.historyMeta}>
                          Start: ₹{item.startingPrice} • Power: {item.character.overallPower}
                        </Text>
                      </View>

                      <View style={{ alignItems: 'flex-end' }}>
                        <View
                          style={[
                            styles.statusTag,
                            {
                              backgroundColor:
                                item.status === 'SOLD'
                                  ? 'rgba(34, 197, 94, 0.18)'
                                  : 'rgba(148, 163, 184, 0.18)'
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusTagText,
                              { color: item.status === 'SOLD' ? COLORS.emerald : COLORS.textSecondary }
                            ]}
                          >
                            {item.status}
                          </Text>
                        </View>
                        {item.status === 'SOLD' && (
                          <Text style={styles.historyWinner}>
                            {item.winnerName} • ₹{item.finalPrice}
                          </Text>
                        )}
                      </View>
                    </View>

                    {isExpanded && (
                      <View style={styles.bidsBreakdown}>
                        <Text style={styles.bidsTitle}>ALL BIDS ({itemBids.length})</Text>
                        {itemBids.length === 0 ? (
                          <Text style={styles.emptyText}>No bids were placed.</Text>
                        ) : (
                          itemBids.map((b) => (
                            <View key={b.id} style={styles.feedRow}>
                              <Text style={styles.feedPlayer}>{b.playerName}</Text>
                              <Text style={styles.feedInc}>
                                {b.incrementAmount > 0 ? `+${b.incrementAmount}` : 'OPEN'}
                              </Text>
                              <Text style={styles.feedAmount}>₹{b.bidAmount}</Text>
                            </View>
                          ))
                        )}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })
          )}
        </ScrollView>
      )}

      {/* SOLD! Celebration Modal */}
      <Modal visible={Boolean(soldModal)} transparent animationType="fade">
        <View style={styles.soldBackdrop}>
          <Animated.View style={[styles.soldModalCard, { transform: [{ scale: soldScaleAnim }] }]}>
            <LinearGradient colors={['#1E293B', '#090F22']} style={styles.soldInner}>
              <MaterialCommunityIcons name="gavel" size={48} color={COLORS.gold} />
              <Text style={styles.soldBanner}>{soldModal?.character.name.toUpperCase()} SOLD!</Text>

              <View style={styles.soldDetails}>
                <View style={styles.soldRow}>
                  <Text style={styles.soldKey}>Winner</Text>
                  <Text style={styles.soldValGold}>{soldModal?.winnerName}</Text>
                </View>
                <View style={styles.soldRow}>
                  <Text style={styles.soldKey}>Final Price</Text>
                  <Text style={styles.soldValCyan}>₹{soldModal?.finalPrice}</Text>
                </View>
                <View style={styles.soldRow}>
                  <Text style={styles.soldKey}>Remaining Budget</Text>
                  <Text style={styles.soldValGreen}>₹{soldModal?.remainingBudget}</Text>
                </View>
              </View>

              {isHost ? (
                <TouchableOpacity
                  style={styles.soldNextBtn}
                  onPress={() => {
                    onDismissSoldModal();
                    onNextCharacter();
                  }}
                >
                  <Text style={styles.soldNextText}>NEXT CHARACTER →</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.soldCloseBtn} onPress={onDismissSoldModal}>
                  <Text style={styles.soldCloseText}>CONTINUE</Text>
                </TouchableOpacity>
              )}
            </LinearGradient>
          </Animated.View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backIcon: { padding: 4 },
  roomBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  connDot: { width: 8, height: 8, borderRadius: 4 },
  roomTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  catSub: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  budgetPill: {
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignItems: 'flex-end'
  },
  budgetLabel: { color: '#86EFAC', fontSize: 9, fontWeight: '800' },
  budgetVal: { color: COLORS.emerald, fontSize: 16, fontWeight: '900' },
  tabBar: {
    flexDirection: 'row',
    padding: 8,
    gap: 8,
    backgroundColor: '#070B17'
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard
  },
  tabBtnActive: { backgroundColor: COLORS.cyan },
  tabText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '800' },
  tabTextActive: { color: '#060913' },
  scroll: { padding: 14, paddingBottom: 40, gap: 12 },
  pausedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    borderRadius: 10,
    paddingVertical: 8
  },
  soldWaitBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10
  },
  pausedText: { color: '#060913', fontSize: 11.5, fontWeight: '900' },
  bidBoard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#263452',
    padding: 14
  },
  bidTopStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bidStatBox: { flex: 1, alignItems: 'center' },
  bidCenterBox: {
    flex: 1.1,
    alignItems: 'center',
    backgroundColor: 'rgba(250, 204, 21, 0.1)',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 14,
    paddingVertical: 8
  },
  bidMiniLabel: { color: COLORS.textSecondary, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6 },
  startPriceText: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '900', marginTop: 2 },
  currentBidText: { color: COLORS.gold, fontSize: 28, fontWeight: '900' },
  highestBidderText: { color: COLORS.cyan, fontSize: 14, fontWeight: '900', marginTop: 4 },
  latestTicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)'
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.emerald },
  latestText: { color: COLORS.textSecondary, fontSize: 12 },
  biddingPanel: { gap: 10 },
  winningCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 12,
    padding: 10
  },
  winningText: { color: '#86EFAC', fontSize: 12, fontWeight: '700', flex: 1 },
  lowFundsCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.crimson,
    borderRadius: 12,
    padding: 10
  },
  lowFundsText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700', flex: 1 },
  openBidBtn: {
    backgroundColor: COLORS.emerald,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center'
  },
  openBidText: { color: '#060913', fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  incGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  incBtn: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: '#162447',
    borderWidth: 1.5,
    borderColor: COLORS.cyan,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center'
  },
  incPlus: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '900' },
  incTarget: { color: COLORS.cyan, fontSize: 11, fontWeight: '800', marginTop: 2 },
  btnDisabled: { opacity: 0.35 },
  stripCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12
  },
  stripTitle: { color: COLORS.textSecondary, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  stripScroll: { gap: 8 },
  miniPlayerChip: {
    backgroundColor: '#0A1020',
    borderWidth: 1,
    borderColor: '#263452',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    minWidth: 82
  },
  miniPlayerLeading: { borderColor: COLORS.gold, backgroundColor: 'rgba(250, 204, 21, 0.12)' },
  miniName: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  miniBudget: { color: COLORS.emerald, fontSize: 13, fontWeight: '900', marginTop: 2 },
  feedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)'
  },
  feedPlayer: { color: COLORS.textPrimary, fontSize: 12.5, fontWeight: '700', flex: 1 },
  feedInc: { color: COLORS.cyan, fontSize: 12, fontWeight: '800', width: 52 },
  feedAmount: { color: COLORS.gold, fontSize: 13, fontWeight: '900' },
  hostPanel: {
    backgroundColor: '#121A30',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    padding: 14
  },
  hostHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  hostPanelTitle: { color: COLORS.gold, fontSize: 12.5, fontWeight: '900', letterSpacing: 0.8 },
  hostGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minWidth: '47%',
    flex: 1
  },
  hostBtnDark: { color: '#060913', fontSize: 12.5, fontWeight: '900' },
  hostBtnLight: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '900' },
  myDashCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.cyan,
    padding: 16
  },
  dashHeading: { color: COLORS.cyan, fontSize: 14, fontWeight: '900', letterSpacing: 0.8 },
  dashStatsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 14 },
  dashMetric: { alignItems: 'center' },
  dashMetricLabel: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '800' },
  dashMetricVal: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '900', marginTop: 2 },
  subHeading: { color: COLORS.gold, fontSize: 12, fontWeight: '900', marginBottom: 8 },
  ownedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)'
  },
  ownedName: { color: COLORS.textPrimary, fontSize: 13.5, fontWeight: '700' },
  ownedPrice: { color: COLORS.gold, fontSize: 13.5, fontWeight: '900' },
  sectionHeading: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '900', letterSpacing: 0.8, marginTop: 6 },
  teamCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13
  },
  teamHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  teamNameRow: { gap: 2 },
  teamName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '900' },
  teamSub: { color: COLORS.textSecondary, fontSize: 11.5 },
  teamRemain: { color: COLORS.emerald, fontSize: 13.5, fontWeight: '900' },
  teamSpent: { color: COLORS.textMuted, fontSize: 11 },
  teamChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  teamCharChip: {
    backgroundColor: '#0A1020',
    borderWidth: 1,
    borderColor: '#263452',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  teamCharText: { color: '#CBD5E1', fontSize: 11, fontWeight: '700' },
  emptyCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center'
  },
  emptyText: { color: COLORS.textMuted, fontSize: 12.5 },
  historyCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13
  },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyChar: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '900' },
  historyMeta: { color: COLORS.textSecondary, fontSize: 11.5, marginTop: 2 },
  statusTag: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  statusTagText: { fontSize: 10, fontWeight: '900' },
  historyWinner: { color: COLORS.gold, fontSize: 12.5, fontWeight: '800', marginTop: 4 },
  bidsBreakdown: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)'
  },
  bidsTitle: { color: COLORS.cyan, fontSize: 10.5, fontWeight: '800', marginBottom: 4 },
  soldBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 15, 0.88)',
    justifyContent: 'center',
    padding: 22
  },
  soldModalCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.gold
  },
  soldInner: { padding: 24, alignItems: 'center' },
  soldBanner: {
    color: COLORS.gold,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 10,
    letterSpacing: 1
  },
  soldDetails: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderRadius: 16,
    padding: 16,
    marginVertical: 18,
    gap: 10
  },
  soldRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  soldKey: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  soldValGold: { color: COLORS.gold, fontSize: 17, fontWeight: '900' },
  soldValCyan: { color: COLORS.cyan, fontSize: 18, fontWeight: '900' },
  soldValGreen: { color: COLORS.emerald, fontSize: 16, fontWeight: '900' },
  soldNextBtn: {
    width: '100%',
    backgroundColor: COLORS.emerald,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center'
  },
  soldNextText: { color: '#060913', fontSize: 15, fontWeight: '900' },
  soldCloseBtn: {
    width: '100%',
    backgroundColor: COLORS.cyan,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center'
  },
  soldCloseText: { color: '#060913', fontSize: 15, fontWeight: '900' }
});
