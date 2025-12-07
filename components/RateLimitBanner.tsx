import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { rateLimitTracker } from '../services/rateLimitTracker';

export default function RateLimitBanner() {
  const [status, setStatus] = useState(rateLimitTracker.getStatus());

  useEffect(() => {
    const interval = setInterval(() => {
      setStatus(rateLimitTracker.getStatus());
    }, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const percentage = (status.requestCount / 2000) * 100;
  const isWarning = percentage > 80;
  const isBlocked = status.isBlocked;

  // Don't show if very few requests made
  if (status.requestCount < 10) return null;

  return (
    <View style={[
      styles.container,
      isBlocked && styles.blocked,
      isWarning && !isBlocked && styles.warning
    ]}>
      <Text style={styles.text}>
        {isBlocked ? '🔴' : isWarning ? '⚠️' : '🟢'} API: {status.requestCount}/2000
        {status.remaining < 100 && ` (${status.remaining} left)`}
      </Text>
      {isBlocked && (
        <Text style={styles.subText}>
          Rate limit hit. Resets in {Math.floor(status.resetIn / 60000)}m
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#2d2d2d',
    paddingVertical: 4,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  warning: {
    backgroundColor: '#ff9500',
  },
  blocked: {
    backgroundColor: '#ff3b30',
  },
  text: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  subText: {
    color: 'white',
    fontSize: 10,
    marginTop: 2,
  },
});
