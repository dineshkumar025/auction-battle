import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppSettings, DEFAULT_SETTINGS, STORAGE_KEYS } from './src/config';
import { socketClient } from './src/services/socketClient';
import { PlayerSession, RoomState, SoldResult } from './src/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { LobbyScreen } from './src/screens/LobbyScreen';
import { AuctionScreen } from './src/screens/AuctionScreen';
import { RankingsScreen } from './src/screens/RankingsScreen';
import { COLORS } from './src/theme';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [playerName, setPlayerName] = useState('');
  const [savedSession, setSavedSession] = useState<PlayerSession | null>(null);
  const [session, setSession] = useState<PlayerSession | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting');
  const [busy, setBusy] = useState(false);
  const [soldModal, setSoldModal] = useState<SoldResult | null>(null);

  const sessionRef = useRef<PlayerSession | null>(null);
  sessionRef.current = session;
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;

  // Load persisted preferences & session
  useEffect(() => {
    (async () => {
      try {
        const [rawSettings, rawName, rawSession] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.SETTINGS),
          AsyncStorage.getItem(STORAGE_KEYS.PLAYER_NAME),
          AsyncStorage.getItem(STORAGE_KEYS.SESSION)
        ]);
        if (rawSettings) {
          setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
        }
        if (rawName) setPlayerName(rawName);
        if (rawSession) setSavedSession(JSON.parse(rawSession));
      } catch {
        // ignore storage errors
      }
    })();
  }, []);

  const persistSession = useCallback(async (next: PlayerSession | null) => {
    setSession(next);
    setSavedSession(next);
    try {
      if (next) {
        await AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(next));
      } else {
        await AsyncStorage.removeItem(STORAGE_KEYS.SESSION);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleChangePlayerName = useCallback((name: string) => {
    setPlayerName(name);
    AsyncStorage.setItem(STORAGE_KEYS.PLAYER_NAME, name).catch(() => {});
  }, []);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next)).catch(() => {});
  }, []);

  // Connect & subscribe to real-time Socket.IO events
  useEffect(() => {
    setConnectionStatus('connecting');
    const socket = socketClient.connect(settings.serverUrl);

    const onConnect = async () => {
      setConnectionStatus('connected');
      const active = sessionRef.current;
      if (active) {
        try {
          const res = await socketClient.emitAck<{ room: RoomState; session: PlayerSession }>(
            'room:reconnect',
            {
              roomCode: active.roomCode,
              playerId: active.playerId,
              reconnectToken: active.reconnectToken
            }
          );
          if (res.ok) {
            setRoom(res.room);
          }
        } catch {
          // ignore silent reconnect failure
        }
      }
    };

    const onDisconnect = () => {
      setConnectionStatus('disconnected');
    };

    const onConnectError = () => {
      setConnectionStatus('disconnected');
    };

    const onRoomUpdated = (payload: { room: RoomState; event?: string }) => {
      if (payload?.room) {
        setRoom(payload.room);
        if (payload.event === 'NEXT_CHARACTER' || payload.event === 'AUCTION_FINISHED') {
          setSoldModal(null);
        }
      }
    };

    const onBidAccepted = (payload: { room: RoomState }) => {
      if (payload?.room) {
        setRoom(payload.room);
        if (settingsRef.current.hapticsEnabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      }
    };

    const onCharacterSold = (payload: { room: RoomState; soldResult: SoldResult }) => {
      if (payload?.room) {
        setRoom(payload.room);
      }
      if (payload?.soldResult && settingsRef.current.celebrationEffects) {
        setSoldModal(payload.soldResult);
      }
      if (settingsRef.current.hapticsEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    };

    const onCharacterSkipped = (payload: { room: RoomState }) => {
      if (payload?.room) {
        setRoom(payload.room);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('room:updated', onRoomUpdated);
    socket.on('auction:bid_accepted', onBidAccepted);
    socket.on('auction:character_sold', onCharacterSold);
    socket.on('auction:character_skipped', onCharacterSkipped);

    if (socket.connected) {
      setConnectionStatus('connected');
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('room:updated', onRoomUpdated);
      socket.off('auction:bid_accepted', onBidAccepted);
      socket.off('auction:character_sold', onCharacterSold);
      socket.off('auction:character_skipped', onCharacterSkipped);
    };
  }, [settings.serverUrl]);

  const runAction = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    try {
      return await fn();
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Unexpected error occurred.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (name: string) => {
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState; session: PlayerSession }>(
        'room:create',
        { playerName: name }
      );
      if (!res.ok) throw new Error(res.error || 'Could not create room.');
      await persistSession(res.session);
      setRoom(res.room);
    });
  };

  const handleJoinRoom = async (roomCode: string, name: string) => {
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState; session: PlayerSession }>(
        'room:join',
        { roomCode, playerName: name }
      );
      if (!res.ok) throw new Error(res.error || 'Could not join room.');
      await persistSession(res.session);
      setRoom(res.room);
    });
  };

  const handleRejoinSaved = async () => {
    if (!savedSession) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState; session: PlayerSession }>(
        'room:reconnect',
        {
          roomCode: savedSession.roomCode,
          playerId: savedSession.playerId,
          reconnectToken: savedSession.reconnectToken
        }
      );
      if (!res.ok) {
        await persistSession(null);
        throw new Error(res.error || 'Session expired.');
      }
      setSession(res.session);
      setRoom(res.room);
    });
  };

  const handleConfigure = async (
    config: Partial<{ budget: number; startingPrice: number; category: string; bidIncrements: number[] }>
  ) => {
    if (!room || !session) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState }>('room:configure', {
        roomCode: room.roomCode,
        playerId: session.playerId,
        config
      });
      if (!res.ok) throw new Error(res.error || 'Failed to update configuration.');
      setRoom(res.room);
    });
  };

  const handleAddCustomCharacter = async (character: {
    name: string;
    subtitle: string;
    description: string;
    powers: string;
    overallPower: number;
  }) => {
    if (!room || !session) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState }>('custom:add_character', {
        roomCode: room.roomCode,
        playerId: session.playerId,
        character
      });
      if (!res.ok) throw new Error(res.error || 'Failed to add custom character.');
      setRoom(res.room);
    });
  };

  const handleStartAuction = async () => {
    if (!room || !session) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState }>('auction:start', {
        roomCode: room.roomCode,
        playerId: session.playerId
      });
      if (!res.ok) throw new Error(res.error || 'Failed to start auction.');
      setRoom(res.room);
    });
  };

  const handlePlaceBid = async (opts: { increment?: number; isOpeningBid?: boolean }) => {
    if (!room || !session) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState }>('auction:bid', {
        roomCode: room.roomCode,
        playerId: session.playerId,
        increment: opts.increment,
        isOpeningBid: opts.isOpeningBid,
        expectedSequence: room.bidSequence
      });
      if (!res.ok) throw new Error(res.error || 'Bid rejected.');
      setRoom(res.room);
    });
  };

  const handleHostAction = async (event: string) => {
    if (!room || !session) return;
    await runAction(async () => {
      const res = await socketClient.emitAck<{ room: RoomState }>(event, {
        roomCode: room.roomCode,
        playerId: session.playerId
      });
      if (!res.ok) throw new Error(res.error || 'Host action failed.');
      setRoom(res.room);
    });
  };

  const handleLeaveRoom = () => {
    Alert.alert('Leave Room?', 'You can rejoin later using the active session banner.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Exit to Home',
        onPress: () => {
          setSoldModal(null);
          setRoom(null);
        }
      }
    ]);
  };

  const handleExitFromRankings = () => {
    setSoldModal(null);
    setRoom(null);
    persistSession(null);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgDeep} />

        {!room || !session ? (
          <HomeScreen
            playerName={playerName}
            onChangePlayerName={handleChangePlayerName}
            savedSession={savedSession}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            connectionStatus={connectionStatus}
            busy={busy}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onRejoinSaved={handleRejoinSaved}
            onClearSavedSession={() => persistSession(null)}
          />
        ) : room.status === 'LOBBY' ? (
          <LobbyScreen
            room={room}
            session={session}
            connectionStatus={connectionStatus}
            busy={busy}
            onConfigure={handleConfigure}
            onAddCustomCharacter={handleAddCustomCharacter}
            onStartAuction={handleStartAuction}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : room.status === 'FINISHED' ? (
          <RankingsScreen
            room={room}
            session={session}
            onExitToHome={handleExitFromRankings}
          />
        ) : (
          <AuctionScreen
            room={room}
            session={session}
            connectionStatus={connectionStatus}
            busy={busy}
            soldModal={soldModal}
            onDismissSoldModal={() => setSoldModal(null)}
            onPlaceBid={handlePlaceBid}
            onPause={() => handleHostAction('auction:pause')}
            onResume={() => handleHostAction('auction:resume')}
            onConfirmWinner={() => handleHostAction('auction:confirm_winner')}
            onSkipCharacter={() => handleHostAction('auction:skip_character')}
            onNextCharacter={() => handleHostAction('auction:next_character')}
            onFinishAuction={() => handleHostAction('auction:finish')}
            onLeaveRoom={handleLeaveRoom}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgDeep
  }
});
