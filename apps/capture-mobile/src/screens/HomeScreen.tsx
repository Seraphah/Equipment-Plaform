import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useCaptureStore } from '../stores/captureStore';
import { useAppStore } from '../stores/appStore';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { sessions, currentSession, setCurrentSession } = useCaptureStore();
  const { isOnline } = useAppStore();

  const activeSessions = sessions.filter(s => s.status === 'active');
  const completedSessions = sessions.filter(s => s.status === 'completed');

  const handleStartNewCapture = () => {
    if (currentSession && currentSession.status === 'active') {
      Alert.alert(
        'Active Session',
        'You have an active capture session. Would you like to continue with it or start a new one?',
        [
          {
            text: 'Continue Current',
            onPress: () => navigation.navigate('EquipmentSelection'),
          },
          {
            text: 'Start New',
            onPress: () => {
              setCurrentSession(undefined);
              navigation.navigate('EquipmentSelection');
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } else {
      navigation.navigate('EquipmentSelection');
    }
  };

  const handleContinueSession = (session: any) => {
    setCurrentSession(session);
    if (session.mediaItems.length === 0) {
      navigation.navigate('EquipmentSelection');
    } else {
      // Navigate to form or continue capture based on progress
      navigation.navigate('Form', {
        sessionId: session.id,
        equipmentCategory: session.equipmentCategory,
      });
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Connection Status */}
      <View style={[styles.statusCard, isOnline ? styles.onlineCard : styles.offlineCard]}>
        <Icon 
          name={isOnline ? 'wifi' : 'wifi-off'} 
          size={24} 
          color={isOnline ? '#10b981' : '#ef4444'} 
        />
        <Text style={styles.statusText}>
          {isOnline ? 'Online - Auto sync enabled' : 'Offline - Data saved locally'}
        </Text>
      </View>

      {/* Main Action */}
      <TouchableOpacity style={styles.primaryButton} onPress={handleStartNewCapture}>
        <Icon name="add-a-photo" size={32} color="#ffffff" />
        <Text style={styles.primaryButtonText}>Start New Capture</Text>
        <Text style={styles.primaryButtonSubtext}>Add equipment photos and details</Text>
      </TouchableOpacity>

      {/* Current Session */}
      {currentSession && currentSession.status === 'active' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Continue Current Session</Text>
          <TouchableOpacity 
            style={styles.sessionCard}
            onPress={() => handleContinueSession(currentSession)}
          >
            <View style={styles.sessionHeader}>
              <Text style={styles.sessionTitle}>
                {currentSession.equipmentCategory.toUpperCase()} Capture
              </Text>
              <View style={styles.progressBadge}>
                <Text style={styles.progressText}>
                  {currentSession.progress.capturedPhotos}/{currentSession.progress.requiredPhotos}
                </Text>
              </View>
            </View>
            <Text style={styles.sessionSubtitle}>
              Started {new Date(currentSession.startedAt).toLocaleDateString()}
            </Text>
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill,
                  { 
                    width: `${(currentSession.progress.capturedPhotos / currentSession.progress.requiredPhotos) * 100}%` 
                  }
                ]} 
              />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Active Sessions */}
      {activeSessions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Sessions ({activeSessions.length})</Text>
          {activeSessions.slice(0, 3).map((session) => (
            <TouchableOpacity 
              key={session.id}
              style={styles.sessionCard}
              onPress={() => handleContinueSession(session)}
            >
              <View style={styles.sessionHeader}>
                <Text style={styles.sessionTitle}>
                  {session.equipmentCategory.toUpperCase()} Capture
                </Text>
                <Icon name="chevron-right" size={20} color="#6b7280" />
              </View>
              <Text style={styles.sessionSubtitle}>
                {session.progress.capturedPhotos} of {session.progress.requiredPhotos} photos
              </Text>
            </TouchableOpacity>
          ))}
          {activeSessions.length > 3 && (
            <TouchableOpacity style={styles.viewAllButton}>
              <Text style={styles.viewAllText}>
                View all {activeSessions.length} active sessions
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Recent Completed */}
      {completedSessions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recently Completed</Text>
          {completedSessions.slice(0, 2).map((session) => (
            <View key={session.id} style={styles.completedCard}>
              <Icon name="check-circle" size={20} color="#10b981" />
              <View style={styles.completedContent}>
                <Text style={styles.completedTitle}>
                  {session.equipmentCategory.toUpperCase()} Capture
                </Text>
                <Text style={styles.completedSubtitle}>
                  Completed {session.completedAt ? new Date(session.completedAt).toLocaleDateString() : 'Recently'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction}>
            <Icon name="drafts" size={24} color="#2563eb" />
            <Text style={styles.quickActionText}>View Drafts</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickAction}>
            <Icon name="sync" size={24} color="#2563eb" />
            <Text style={styles.quickActionText}>Sync Data</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickAction}>
            <Icon name="help" size={24} color="#2563eb" />
            <Text style={styles.quickActionText}>Help Guide</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Statistics */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{sessions.length}</Text>
            <Text style={styles.statLabel}>Total Sessions</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {sessions.reduce((sum, s) => sum + s.mediaItems.length, 0)}
            </Text>
            <Text style={styles.statLabel}>Photos Captured</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{completedSessions.length}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
  },
  onlineCard: {
    backgroundColor: '#ecfdf5',
    borderColor: '#10b981',
    borderWidth: 1,
  },
  offlineCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
    borderWidth: 1,
  },
  statusText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
  },
  primaryButtonSubtext: {
    color: '#dbeafe',
    fontSize: 14,
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  sessionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  sessionSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  progressBadge: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  completedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  completedContent: {
    marginLeft: 12,
    flex: 1,
  },
  completedTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  completedSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  viewAllButton: {
    padding: 12,
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '500',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 4,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginHorizontal: 4,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
});