import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
  Image,
  Easing,
} from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Compass, Plane, ShieldCheck, MapPin } from 'lucide-react-native';
import { COLORS } from '../../constants/colors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ModernSplashScreenProps {
  onFinish?: () => void;
  minDurationMs?: number;
}

export const ModernSplashScreen: React.FC<ModernSplashScreenProps> = ({
  onFinish,
  minDurationMs = 2400,
}) => {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Initializing offline travel vaults...');
  const [currentStep, setCurrentStep] = useState(1);

  // Animation values
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.75)).current;
  const logoFade = useRef(new Animated.Value(0)).current;

  // Radar pulse animation
  const ring1Scale = useRef(new Animated.Value(0.8)).current;
  const ring1Opacity = useRef(new Animated.Value(0.7)).current;
  const ring2Scale = useRef(new Animated.Value(0.8)).current;
  const ring2Opacity = useRef(new Animated.Value(0.7)).current;

  // Orbit rotation
  const orbitSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Entrance animation
    Animated.parallel([
      Animated.timing(logoFade, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Continuous Radar Pulses
    const pulseRing = (scaleVal: Animated.Value, opacityVal: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scaleVal, {
              toValue: 1.55,
              duration: 2200,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(opacityVal, {
              toValue: 0,
              duration: 2200,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(scaleVal, {
              toValue: 0.8,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(opacityVal, {
              toValue: 0.7,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();
    };

    pulseRing(ring1Scale, ring1Opacity, 0);
    pulseRing(ring2Scale, ring2Opacity, 1100);

    // 3. Orbit Rotation
    Animated.loop(
      Animated.timing(orbitSpin, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    // 4. Progress Timer & Telemetry Step Sequencer
    const startTime = Date.now();
    const intervalTime = 25;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const rawProgress = Math.min(Math.round((elapsed / minDurationMs) * 100), 100);
      setProgress(rawProgress);

      if (rawProgress < 28) {
        setStatusText('Initializing offline travel vaults...');
        setCurrentStep(1);
      } else if (rawProgress < 58) {
        setStatusText('Calibrating currency & expense engines...');
        setCurrentStep(2);
      } else if (rawProgress < 86) {
        setStatusText('Loading offline maps & itinerary cache...');
        setCurrentStep(3);
      } else {
        setStatusText('Journey Ready • Welcome to TripMate');
        setCurrentStep(4);
      }

      if (rawProgress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          handleExit();
        }, 220);
      }
    }, intervalTime);

    return () => clearInterval(interval);
  }, []);

  const handleExit = () => {
    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.08,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (onFinish) onFinish();
    });
  };

  const handleSkip = () => {
    setProgress(100);
    handleExit();
  };

  const spinInterpolation = orbitSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
      pointerEvents="auto"
    >
      {/* Ambient Neon Glow Orbs */}
      <View style={styles.ambientOrbTop} />
      <View style={styles.ambientOrbBottom} />

      {/* Skip Button Top Right */}
      <TouchableOpacity
        onPress={handleSkip}
        activeOpacity={0.7}
        style={styles.skipButton}
      >
        <Text style={styles.skipText}>Skip</Text>
        <Text style={styles.skipArrow}>→</Text>
      </TouchableOpacity>

      {/* Main Center Stage */}
      <View style={styles.centerStage}>
        {/* Radar Rings & Emblem Orbit Stage */}
        <View style={styles.radarWrapper}>
          {/* Outer Pulsing Radar Ring 1 */}
          <Animated.View
            style={[
              styles.radarRing,
              {
                transform: [{ scale: ring1Scale }],
                opacity: ring1Opacity,
              },
            ]}
          />

          {/* Outer Pulsing Radar Ring 2 */}
          <Animated.View
            style={[
              styles.radarRing,
              {
                transform: [{ scale: ring2Scale }],
                opacity: ring2Opacity,
              },
            ]}
          />

          {/* Orbiting Satellite Element */}
          <Animated.View
            style={[
              styles.orbitTrack,
              {
                transform: [{ rotate: spinInterpolation }],
              },
            ]}
          >
            <View style={styles.satelliteIcon}>
              <Plane size={13} color="#FFFFFF" />
            </View>
          </Animated.View>

          {/* Central Logo Container */}
          <Animated.View
            style={[
              styles.logoBox,
              {
                opacity: logoFade,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={require('../../../assets/images/app-logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </Animated.View>
        </View>

        {/* Dynamic Glowing Flight Path SVG */}
        <View style={styles.svgFlightPathContainer}>
          <Svg width={SCREEN_WIDTH * 0.75} height={46} viewBox="0 0 280 46" fill="none">
            <Defs>
              <LinearGradient id="flightGlow" x1="0" y1="0" x2="280" y2="0">
                <Stop offset="0" stopColor="#10B981" stopOpacity="0.2" />
                <Stop offset="0.5" stopColor="#22C55E" stopOpacity="0.9" />
                <Stop offset="1" stopColor="#38BDF8" stopOpacity="0.2" />
              </LinearGradient>
            </Defs>

            {/* Dotted Route Trajectory */}
            <Path
              d="M 10 23 Q 75 4 140 23 T 270 23"
              stroke="rgba(34, 197, 94, 0.22)"
              strokeWidth="2"
              strokeDasharray="4,4"
            />

            {/* Glowing Illuminated Progress Curve */}
            <Path
              d="M 10 23 Q 75 4 140 23 T 270 23"
              stroke="url(#flightGlow)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="280"
              strokeDashoffset={280 - (progress / 100) * 280}
            />

            {/* Departure Origin Dot */}
            <Circle cx={12} cy={23} r={3} fill="#10B981" />
            {/* Destination Target Dot */}
            <Circle cx={268} cy={23} r={3} fill="#38BDF8" />
          </Svg>
        </View>

        {/* App Title & Tagline */}
        <Animated.View style={[styles.titleContainer, { opacity: logoFade }]}>
          <Text style={styles.brandTitle}>
            Trip<Text style={styles.brandTitleAccent}>Mate</Text>
          </Text>
          <Text style={styles.brandSubtitle}>
            SMART TRAVEL & GROUP EXPENSE VAULT
          </Text>
        </Animated.View>

        {/* High-Tech Fluid Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressBar,
                { width: `${progress}%` },
              ]}
            />
          </View>

          {/* Telemetry Status Ticker & Percentage */}
          <View style={styles.telemetryRow}>
            <View style={styles.statusGroup}>
              <View style={styles.telemetryDot} />
              <Text style={styles.statusText} numberOfLines={1}>
                {statusText}
              </Text>
            </View>
            <Text style={styles.percentageText}>{progress}%</Text>
          </View>
        </View>
      </View>

      {/* Footer Pill Badges */}
      <View style={styles.footerContainer}>
        <View style={styles.featureBadge}>
          <ShieldCheck size={13} color="#34D399" />
          <Text style={styles.featureText}>100% Offline & Private Storage</Text>
        </View>
        <Text style={styles.versionLabel}>TripMate Mobile v1.0.0</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#041710',
    zIndex: 999999,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 55,
  },
  ambientOrbTop: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.15,
    left: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  ambientOrbBottom: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.12,
    right: -40,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(56, 189, 248, 0.10)',
  },
  skipButton: {
    position: 'absolute',
    top: 50,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
    zIndex: 20,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34D399',
  },
  skipArrow: {
    fontSize: 12,
    color: '#34D399',
    opacity: 0.8,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 28,
  },
  radarWrapper: {
    width: 170,
    height: 170,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  radarRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1.5,
    borderColor: 'rgba(34, 197, 94, 0.45)',
  },
  orbitTrack: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(56, 189, 248, 0.35)',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  satelliteIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#16834A',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -12,
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 6,
  },
  logoBox: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: 'rgba(34, 197, 94, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  logoImg: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
  },
  svgFlightPathContainer: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 4,
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 26,
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  brandTitleAccent: {
    color: '#22C55E',
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(167, 243, 208, 0.75)',
    letterSpacing: 2,
    marginTop: 4,
  },
  progressContainer: {
    width: '100%',
    maxWidth: 320,
    gap: 8,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#22C55E',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  telemetryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  statusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    gap: 6,
  },
  telemetryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  statusText: {
    fontSize: 11,
    color: 'rgba(209, 250, 229, 0.85)',
    fontWeight: '500',
    fontFamily: 'monospace',
  },
  percentageText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'monospace',
  },
  footerContainer: {
    alignItems: 'center',
    gap: 6,
  },
  featureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(22, 131, 74, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  featureText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D1FAE5',
  },
  versionLabel: {
    fontSize: 10,
    color: 'rgba(156, 163, 175, 0.6)',
    fontWeight: '500',
  },
});
