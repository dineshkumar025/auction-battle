import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Character } from '../types';
import { COLORS } from '../theme';
import { CharacterPortrait } from './CharacterPortrait';

interface Props {
  character: Character;
  compact?: boolean;
}

const STAT_META: Array<{ key: keyof Character['stats']; label: string; color: string }> = [
  { key: 'strength', label: 'STR', color: '#EF4444' },
  { key: 'speed', label: 'SPD', color: '#38BDF8' },
  { key: 'intelligence', label: 'INT', color: '#A855F7' },
  { key: 'durability', label: 'DUR', color: '#22C55E' },
  { key: 'combat', label: 'CMB', color: '#F97316' },
  { key: 'special', label: 'SPL', color: '#FACC15' }
];

export const CharacterCard: React.FC<Props> = ({ character, compact = false }) => {
  const accent = character.accentColor || COLORS.cyan;

  return (
    <LinearGradient
      colors={['#111B33', '#0B1120']}
      style={[styles.card, { borderColor: accent }]}
    >
      <View style={styles.headerRow}>
        <CharacterPortrait
          emblem={character.emblem}
          accentColor={accent}
          overallPower={character.overallPower}
          category={character.category}
          size={compact ? 78 : 96}
        />

        <View style={styles.titleCol}>
          <View style={styles.topTagRow}>
            <View style={[styles.catBadge, { borderColor: accent }]}>
              <Text style={[styles.catText, { color: accent }]}>{character.category.toUpperCase()}</Text>
            </View>
            <View style={styles.powerPill}>
              <Text style={styles.powerLabel}>PWR </Text>
              <Text style={styles.powerNum}>{character.overallPower}</Text>
            </View>
          </View>

          <Text style={styles.name} numberOfLines={2}>
            {character.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {character.subtitle}
          </Text>
        </View>
      </View>

      {!compact && (
        <>
          <Text style={styles.description}>{character.description}</Text>

          <View style={styles.powersWrap}>
            {character.powers.map((power, i) => (
              <View key={i} style={styles.powerTag}>
                <Text style={styles.powerTagText}>{power}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      <View style={styles.statsGrid}>
        {STAT_META.map((item) => {
          const val = character.stats?.[item.key] ?? 70;
          return (
            <View key={item.key} style={styles.statRow}>
              <Text style={styles.statLabel}>{item.label}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${val}%`, backgroundColor: item.color }]} />
              </View>
              <Text style={styles.statValue}>{val}</Text>
            </View>
          );
        })}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 6
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  titleCol: {
    flex: 1
  },
  topTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  catBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.8)'
  },
  catText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  powerPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
    borderWidth: 1,
    borderColor: '#FACC15',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  powerLabel: {
    color: '#FDE047',
    fontSize: 10,
    fontWeight: '800'
  },
  powerNum: {
    color: '#FACC15',
    fontSize: 15,
    fontWeight: '900'
  },
  name: {
    color: COLORS.textPrimary,
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0.3
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2
  },
  description: {
    color: '#CBD5E1',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 10
  },
  powersWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10
  },
  powerTag: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3
  },
  powerTagText: {
    color: '#BAE6FD',
    fontSize: 11,
    fontWeight: '700'
  },
  statsGrid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 7
  },
  statRow: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '800',
    width: 28
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1E293B',
    overflow: 'hidden'
  },
  barFill: {
    height: '100%',
    borderRadius: 4
  },
  statValue: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    width: 24,
    textAlign: 'right'
  }
});
