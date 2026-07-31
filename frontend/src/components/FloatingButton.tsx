import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

type FloatingButtonProps = {
  mode: 'classical' | 'quantum';
  onPress: () => void;
};

export default function FloatingButton({ mode, onPress }: FloatingButtonProps) {
  const quantumActive = mode === 'quantum';

  return (
    <Pressable
      onPress={onPress}
      style={[styles.button, quantumActive ? styles.quantum : styles.classical]}
    >
      <Text style={styles.buttonText}>
        {quantumActive ? 'Quantum Mode On' : 'Switch to Quantum'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 16,
    bottom: 190,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  classical: {
    backgroundColor: '#1149B7',
  },
  quantum: {
    backgroundColor: '#00A96E',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.3,
  },
});
