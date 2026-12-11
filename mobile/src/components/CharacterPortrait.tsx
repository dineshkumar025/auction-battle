import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle, Polygon, Rect, Line, Path } from 'react-native-svg';

interface Props {
  emblem: string;
  accentColor: string;
  overallPower: number;
  category: string;
  size?: number;
}

function getTier(power: number): { label: string; color: string } {
  if (power >= 95) return { label: 'S+', color: '#FACC15' };
  if (power >= 90) return { label: 'S', color: '#38BDF8' };
  if (power >= 84) return { label: 'A+', color: '#A855F7' };
  return { label: 'A', color: '#22C55E' };
}

export const CharacterPortrait: React.FC<Props> = ({
  emblem,
  accentColor,
  overallPower,
  category,
  size = 104
}) => {
  const tier = getTier(overallPower);
  const isSports = category.includes('Cricket') || category.includes('Football');

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <RadialGradient id="aura" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={accentColor} stopOpacity="0.65" />
            <Stop offset="65%" stopColor={accentColor} stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#060913" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Outer glow */}
        <Circle cx="60" cy="60" r="58" fill="url(#aura)" />

        {/* Hex / Shield crest */}
        <Polygon
          points="60,8 104,32 104,84 60,112 16,84 16,32"
          fill="#0B1224"
          stroke={accentColor}
          strokeWidth="3"
        />

        {/* Inner tactical ring */}
        <Circle
          cx="60"
          cy="58"
          r="32"
          fill="#111C35"
          stroke={accentColor}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />

        {/* Silhouette shoulders + emblem lines */}
        {isSports ? (
          <>
            <Circle cx="60" cy="48" r="11" fill={accentColor} fillOpacity="0.25" />
            <Path
              d="M38 82 C38 66, 82 66, 82 82"
              fill={accentColor}
              fillOpacity="0.22"
            />
          </>
        ) : (
          <>
            <Line x1="26" y1="36" x2="94" y2="36" stroke={accentColor} strokeOpacity="0.25" strokeWidth="1" />
            <Line x1="26" y1="84" x2="94" y2="84" stroke={accentColor} strokeOpacity="0.25" strokeWidth="1" />
            <Rect
              x="36"
              y="36"
              width="48"
              height="44"
              rx="10"
              fill={accentColor}
              fillOpacity="0.16"
            />
          </>
        )}
      </Svg>

      <View style={styles.emblemOverlay}>
        <Text style={[styles.emblemText, { fontSize: size * 0.27, color: '#F8FAFC' }]}>
          {emblem}
        </Text>
      </View>

      <View style={[styles.tierBadge, { backgroundColor: tier.color }]}>
        <Text style={styles.tierText}>{tier.label}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  emblemOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center'
  },
  emblemText: {
    fontWeight: '900',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6
  },
  tierBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#060913'
  },
  tierText: {
    color: '#060913',
    fontSize: 10,
    fontWeight: '900'
  }
});
