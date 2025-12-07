import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface EditHoldingModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (quantity: number, buyPrice: number) => void;
  onDelete: () => void;
  holding: {
    symbol: string;
    company_name: string;
    quantity: number;
    buy_price: number;
    currentPrice?: number;
  } | null;
}

export default function EditHoldingModal({
  visible,
  onClose,
  onSave,
  onDelete,
  holding,
}: EditHoldingModalProps) {
  const [quantity, setQuantity] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [mode, setMode] = useState<'edit' | 'buy' | 'sell'>('edit');

  useEffect(() => {
    if (holding) {
      setQuantity(holding.quantity.toString());
      setBuyPrice(holding.buy_price.toString());
      setMode('edit');
    }
  }, [holding]);

  const handleSave = () => {
    const qty = parseFloat(quantity);
    const price = parseFloat(buyPrice);

    if (isNaN(qty) || qty <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity greater than 0');
      return;
    }

    if (isNaN(price) || price <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid price greater than 0');
      return;
    }

    onSave(qty, price);
    onClose();
  };

  const handleBuyMore = () => {
    if (!holding) return;

    const additionalQty = parseFloat(quantity);
    const newBuyPrice = parseFloat(buyPrice);

    if (isNaN(additionalQty) || additionalQty <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity to buy');
      return;
    }

    if (isNaN(newBuyPrice) || newBuyPrice <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid buy price');
      return;
    }

    // Calculate new average price
    const currentValue = holding.quantity * holding.buy_price;
    const newValue = additionalQty * newBuyPrice;
    const totalQuantity = holding.quantity + additionalQty;
    const averagePrice = (currentValue + newValue) / totalQuantity;

    Alert.alert(
      'Confirm Purchase',
      `Buy ${additionalQty} shares at ₹${newBuyPrice.toFixed(2)}\n\n` +
      `Current: ${holding.quantity} @ ₹${holding.buy_price.toFixed(2)}\n` +
      `New Total: ${totalQuantity.toFixed(2)} @ ₹${averagePrice.toFixed(2)} (avg)`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () => {
            onSave(totalQuantity, averagePrice);
            onClose();
          },
        },
      ]
    );
  };

  const handleSell = () => {
    if (!holding) return;

    const sellQty = parseFloat(quantity);

    if (isNaN(sellQty) || sellQty <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity to sell');
      return;
    }

    if (sellQty > holding.quantity) {
      Alert.alert('Invalid Quantity', `You only have ${holding.quantity} shares to sell`);
      return;
    }

    const remainingQty = holding.quantity - sellQty;

    if (remainingQty === 0) {
      Alert.alert(
        'Sell All Shares',
        `Sell all ${sellQty} shares?\nThis will remove the stock from your portfolio.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sell All',
            style: 'destructive',
            onPress: () => {
              onDelete();
              onClose();
            },
          },
        ]
      );
    } else {
      const sellPrice = holding.currentPrice || holding.buy_price;
      const profit = (sellPrice - holding.buy_price) * sellQty;
      
      Alert.alert(
        'Confirm Sale',
        `Sell ${sellQty} shares at ₹${sellPrice.toFixed(2)}\n\n` +
        `Remaining: ${remainingQty.toFixed(2)} shares\n` +
        `Profit/Loss: ₹${profit.toFixed(2)} (${((profit / (holding.buy_price * sellQty)) * 100).toFixed(2)}%)`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sell',
            onPress: () => {
              onSave(remainingQty, holding.buy_price);
              onClose();
            },
          },
        ]
      );
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Remove Stock',
      `Are you sure you want to remove ${holding?.company_name} from your portfolio?\n\nThis action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            onDelete();
            onClose();
          },
        },
      ]
    );
  };

  if (!holding) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.backdrop} onTouchEnd={onClose} />
        <View style={styles.modal}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>{holding.company_name}</Text>
              <Text style={styles.symbol}>{holding.symbol}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Mode Selector */}
          <View style={styles.modeSelector}>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'edit' && styles.modeButtonActive]}
              onPress={() => setMode('edit')}
            >
              <Text style={[styles.modeText, mode === 'edit' && styles.modeTextActive]}>
                Edit
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'buy' && styles.modeButtonActive]}
              onPress={() => {
                setMode('buy');
                setQuantity('');
                setBuyPrice(holding.currentPrice?.toString() || holding.buy_price.toString());
              }}
            >
              <Text style={[styles.modeText, mode === 'buy' && styles.modeTextActive]}>
                Buy More
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'sell' && styles.modeButtonActive]}
              onPress={() => {
                setMode('sell');
                setQuantity('');
              }}
            >
              <Text style={[styles.modeText, mode === 'sell' && styles.modeTextActive]}>
                Sell
              </Text>
            </TouchableOpacity>
          </View>

          {/* Current Holdings Info */}
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Current Holdings:</Text>
              <Text style={styles.infoValue}>{holding.quantity} shares</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Avg Buy Price:</Text>
              <Text style={styles.infoValue}>₹{holding.buy_price.toFixed(2)}</Text>
            </View>
            {holding.currentPrice && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Current Price:</Text>
                <Text style={styles.infoValue}>₹{holding.currentPrice.toFixed(2)}</Text>
              </View>
            )}
          </View>

          {/* Input Fields */}
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {mode === 'buy' ? 'Quantity to Buy' : mode === 'sell' ? 'Quantity to Sell' : 'Total Quantity'}
              </Text>
              <TextInput
                style={styles.input}
                value={quantity}
                onChangeText={setQuantity}
                placeholder="Enter quantity"
                keyboardType="decimal-pad"
              />
            </View>

            {mode !== 'sell' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  {mode === 'buy' ? 'Buy Price per Share' : 'Avg Price per Share'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={buyPrice}
                  onChangeText={setBuyPrice}
                  placeholder="Enter price"
                  keyboardType="decimal-pad"
                />
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actions}>
            {mode === 'edit' && (
              <>
                <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
                  <Ionicons name="trash-outline" size={20} color="#fff" />
                  <Text style={styles.deleteButtonText}>Remove Stock</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                  <Ionicons name="save-outline" size={20} color="#fff" />
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                </TouchableOpacity>
              </>
            )}
            {mode === 'buy' && (
              <TouchableOpacity style={styles.buyButton} onPress={handleBuyMore}>
                <Ionicons name="arrow-up-circle-outline" size={20} color="#fff" />
                <Text style={styles.buyButtonText}>Confirm Buy</Text>
              </TouchableOpacity>
            )}
            {mode === 'sell' && (
              <TouchableOpacity style={styles.sellButton} onPress={handleSell}>
                <Ionicons name="arrow-down-circle-outline" size={20} color="#fff" />
                <Text style={styles.sellButtonText}>Confirm Sell</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  symbol: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  closeButton: {
    padding: 4,
  },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  modeButtonActive: {
    backgroundColor: '#667eea',
  },
  modeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  modeTextActive: {
    color: '#fff',
  },
  infoCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  form: {
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#667eea',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  buyButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  buyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sellButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f97316',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  sellButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
