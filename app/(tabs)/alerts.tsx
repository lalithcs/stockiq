import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  initDatabase,
  getPriceAlerts,
  addPriceAlert,
  deleteAlert,
  markAlertTriggered,
} from '../../services/database';

interface PriceAlert {
  id: number;
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  isTriggered: boolean;
  createdAt: string;
}

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [newAlert, setNewAlert] = useState({
    symbol: '',
    targetPrice: '',
    condition: 'above' as 'above' | 'below',
  });

  useEffect(() => {
    initDatabase();
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    try {
      const alertsData = await getPriceAlerts();
      setAlerts(alertsData);
    } catch (error) {
      console.error('Failed to load alerts:', error);
      Alert.alert('Error', 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAlert = async () => {
    if (!newAlert.symbol || !newAlert.targetPrice) {
      Alert.alert('Missing Information', 'Please fill all fields');
      return;
    }

    const price = parseFloat(newAlert.targetPrice);
    if (isNaN(price) || price <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid target price');
      return;
    }

    try {
      await addPriceAlert({
        symbol: newAlert.symbol.toUpperCase(),
        targetPrice: price,
        condition: newAlert.condition,
      });
      
      Alert.alert('Success', 'Alert created successfully!');
      setModalVisible(false);
      setNewAlert({ symbol: '', targetPrice: '', condition: 'above' });
      loadAlerts();
    } catch (error) {
      console.error('Failed to add alert:', error);
      Alert.alert('Error', 'Failed to create alert');
    }
  };

  const handleDeleteAlert = (id: number) => {
    Alert.alert(
      'Delete Alert',
      'Are you sure you want to delete this alert?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteAlert(id);
            loadAlerts();
          },
        },
      ]
    );
  };

  const renderAlert = ({ item }: { item: PriceAlert }) => {
    const isTriggered = Boolean(item.isTriggered);
    return (
      <View style={[
        styles.alertCard,
        isTriggered ? styles.alertCardTriggered : null
      ]}>
        <View style={styles.alertContent}>
          <View style={styles.alertHeader}>
            <Text style={styles.symbol}>{item.symbol}</Text>
            {isTriggered && (
              <View style={styles.triggeredBadge}>
                <Text style={styles.triggeredText}>Triggered</Text>
              </View>
            )}
          </View>
        
        <View style={styles.alertDetails}>
          <Ionicons
            name={item.condition === 'above' ? 'arrow-up-circle' : 'arrow-down-circle'}
            size={24}
            color={item.condition === 'above' ? '#4caf50' : '#f44336'}
            style={{ marginRight: 10 }}
          />
          <Text style={styles.alertText}>
            Alert when price goes {item.condition} ₹{item.targetPrice.toFixed(2)}
          </Text>
        </View>
        
        <Text style={styles.createdAt}>
          Created: {new Date(item.createdAt).toLocaleDateString()}
        </Text>
      </View>
      
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleDeleteAlert(item.id)}
      >
        <Ionicons name="trash-outline" size={22} color="#ff4444" />
      </TouchableOpacity>
    </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Price Alerts</Text>
        <TouchableOpacity
          style={styles.addHeaderButton}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={24} color="#667eea" />
        </TouchableOpacity>
      </View>

      {alerts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="notifications-outline" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Price Alerts</Text>
          <Text style={styles.emptyText}>
            Create alerts to get notified when stocks reach your target price
          </Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.emptyButtonText}>Create Alert</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={alerts}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderAlert}
          contentContainerStyle={styles.listContainer}
        />
      )}

      {/* Add Alert Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Alert</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Stock Symbol</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., RELIANCE.NS"
                value={newAlert.symbol}
                onChangeText={(text) => setNewAlert({ ...newAlert, symbol: text })}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Target Price (₹)</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter target price"
                value={newAlert.targetPrice}
                onChangeText={(text) => setNewAlert({ ...newAlert, targetPrice: text })}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Condition</Text>
              <View style={styles.conditionButtons}>
                <TouchableOpacity
                  style={[
                    styles.conditionButton,
                    { marginRight: 10 },
                    newAlert.condition === 'above' ? styles.conditionButtonActive : null,
                  ]}
                  onPress={() => setNewAlert({ ...newAlert, condition: 'above' })}
                >
                  <Ionicons
                    name="arrow-up"
                    size={20}
                    color={newAlert.condition === 'above' ? '#fff' : '#667eea'}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={[
                    styles.conditionButtonText,
                    newAlert.condition === 'above' ? styles.conditionButtonTextActive : null,
                  ]}>
                    Above
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.conditionButton,
                    newAlert.condition === 'below' ? styles.conditionButtonActive : null,
                  ]}
                  onPress={() => setNewAlert({ ...newAlert, condition: 'below' })}
                >
                  <Ionicons
                    name="arrow-down"
                    size={20}
                    color={newAlert.condition === 'below' ? '#fff' : '#667eea'}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={[
                    styles.conditionButtonText,
                    newAlert.condition === 'below' ? styles.conditionButtonTextActive : null,
                  ]}>
                    Below
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity style={styles.createButton} onPress={handleAddAlert}>
              <Text style={styles.createButtonText}>Create Alert</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  addHeaderButton: {
    padding: 8,
  },
  listContainer: {
    padding: 15,
  },
  alertCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  alertCardTriggered: {
    backgroundColor: '#fff9e6',
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
  },
  alertContent: {
    flex: 1,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  symbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  triggeredBadge: {
    backgroundColor: '#ffc107',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  triggeredText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  alertDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  createdAt: {
    fontSize: 12,
    color: '#999',
  },
  deleteButton: {
    padding: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
  },
  emptyButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    color: '#333',
  },
  conditionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  conditionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#667eea',
  },
  conditionButtonActive: {
    backgroundColor: '#667eea',
  },
  conditionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#667eea',
  },
  conditionButtonTextActive: {
    color: '#fff',
  },
  createButton: {
    backgroundColor: '#667eea',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
