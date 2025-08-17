import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  TextInput,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useCaptureStore } from '../stores/captureStore';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface EquipmentType {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
  requiredPhotos: number;
  formType: string;
}

const EQUIPMENT_TYPES: EquipmentType[] = [
  {
    id: 'excavator',
    name: 'Excavator',
    category: 'excavator',
    icon: 'construction',
    description: 'Track or wheel excavators, mini excavators',
    requiredPhotos: 9,
    formType: '1',
  },
  {
    id: 'wheelLoader',
    name: 'Wheel Loader',
    category: 'wheelLoader',
    icon: 'agriculture',
    description: 'Front-end loaders, wheel loaders',
    requiredPhotos: 8,
    formType: '2',
  },
  {
    id: 'dozer',
    name: 'Dozer',
    category: 'dozer',
    icon: 'terrain',
    description: 'Bulldozers, crawler dozers',
    requiredPhotos: 8,
    formType: '3',
  },
  {
    id: 'crane',
    name: 'Crane',
    category: 'crane',
    icon: 'construction',
    description: 'Mobile cranes, tower cranes, rough terrain',
    requiredPhotos: 10,
    formType: '7',
  },
  {
    id: 'motorGrader',
    name: 'Motor Grader',
    category: 'motorGrader',
    icon: 'road',
    description: 'Road graders, motor graders',
    requiredPhotos: 7,
    formType: '4',
  },
  {
    id: 'compactor',
    name: 'Compactor',
    category: 'compactor',
    icon: 'compress',
    description: 'Soil compactors, asphalt rollers',
    requiredPhotos: 7,
    formType: '5',
  },
  {
    id: 'telehandler',
    name: 'Telehandler',
    category: 'telehandler',
    icon: 'elevator',
    description: 'Telescopic handlers, reach forklifts',
    requiredPhotos: 8,
    formType: '6',
  },
  {
    id: 'skidSteer',
    name: 'Skid Steer',
    category: 'skidSteer',
    icon: 'precision_manufacturing',
    description: 'Skid steer loaders, compact loaders',
    requiredPhotos: 7,
    formType: '9',
  },
];

export function EquipmentSelectionScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { createSession, currentSession } = useCaptureStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<EquipmentType | null>(null);

  const filteredTypes = EQUIPMENT_TYPES.filter(type =>
    type.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    type.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectEquipment = (equipmentType: EquipmentType) => {
    if (currentSession && currentSession.status === 'active') {
      // Continue with existing session
      navigation.navigate('Capture', {
        equipmentId: currentSession.equipmentId,
        equipmentCategory: equipmentType.category,
        purposeCode: 'front_left', // Start with first required photo
      });
    } else {
      // Create new session
      const session = createSession(
        `${equipmentType.category}_${Date.now()}`,
        equipmentType.category
      );
      
      navigation.navigate('Capture', {
        equipmentId: session.equipmentId,
        equipmentCategory: equipmentType.category,
        purposeCode: 'front_left',
      });
    }
  };

  const renderEquipmentCard = (equipmentType: EquipmentType) => (
    <TouchableOpacity
      key={equipmentType.id}
      style={[
        styles.equipmentCard,
        selectedType?.id === equipmentType.id && styles.selectedCard
      ]}
      onPress={() => setSelectedType(equipmentType)}
    >
      <View style={styles.cardHeader}>
        <Icon 
          name={equipmentType.icon} 
          size={32} 
          color="#2563eb" 
        />
        <View style={styles.photoCountBadge}>
          <Text style={styles.photoCountText}>
            {equipmentType.requiredPhotos} photos
          </Text>
        </View>
      </View>
      
      <Text style={styles.equipmentName}>{equipmentType.name}</Text>
      <Text style={styles.equipmentDescription}>
        {equipmentType.description}
      </Text>
      
      {selectedType?.id === equipmentType.id && (
        <TouchableOpacity 
          style={styles.selectButton}
          onPress={() => handleSelectEquipment(equipmentType)}
        >
          <Text style={styles.selectButtonText}>Start Capture</Text>
          <Icon name="arrow-forward" size={20} color="#ffffff" />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Icon name="search" size={20} color="#6b7280" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search equipment types..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#9ca3af"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity 
            onPress={() => setSearchQuery('')}
            style={styles.clearButton}
          >
            <Icon name="clear" size={20} color="#6b7280" />
          </TouchableOpacity>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.instructionsCard}>
        <Icon name="info" size={20} color="#2563eb" />
        <View style={styles.instructionsContent}>
          <Text style={styles.instructionsTitle}>Getting Started</Text>
          <Text style={styles.instructionsText}>
            Select your equipment type to begin the photo capture process. 
            Each type has specific photo requirements for accurate listing.
          </Text>
        </View>
      </View>

      {/* Equipment Grid */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredTypes.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="search-off" size={48} color="#9ca3af" />
            <Text style={styles.emptyTitle}>No Results Found</Text>
            <Text style={styles.emptyText}>
              Try adjusting your search or browse all equipment types
            </Text>
            <TouchableOpacity 
              style={styles.clearSearchButton}
              onPress={() => setSearchQuery('')}
            >
              <Text style={styles.clearSearchText}>Clear Search</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.equipmentGrid}>
            {filteredTypes.map(renderEquipmentCard)}
          </View>
        )}
      </ScrollView>

      {/* Quick Actions */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity style={styles.quickActionButton}>
          <Icon name="history" size={20} color="#6b7280" />
          <Text style={styles.quickActionText}>Recent</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickActionButton}>
          <Icon name="help-outline" size={20} color="#6b7280" />
          <Text style={styles.quickActionText}>Help</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickActionButton}>
          <Icon name="tune" size={20} color="#6b7280" />
          <Text style={styles.quickActionText}>Custom</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    margin: 16,
    borderRadius: 8,
    paddingHorizontal: 12,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 16,
    color: '#1f2937',
  },
  clearButton: {
    padding: 4,
  },
  instructionsCard: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    margin: 16,
    marginTop: 0,
    padding: 12,
    borderRadius: 8,
    borderColor: '#dbeafe',
    borderWidth: 1,
  },
  instructionsContent: {
    flex: 1,
    marginLeft: 8,
  },
  instructionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e40af',
    marginBottom: 2,
  },
  instructionsText: {
    fontSize: 12,
    color: '#374151',
    lineHeight: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 0,
  },
  equipmentGrid: {
    gap: 12,
  },
  equipmentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  selectedCard: {
    borderColor: '#2563eb',
    borderWidth: 2,
    backgroundColor: '#eff6ff',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  photoCountBadge: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  photoCountText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6b7280',
  },
  equipmentName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  equipmentDescription: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 18,
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  selectButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  clearSearchButton: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  clearSearchText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  quickActionsContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopColor: '#e5e7eb',
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  quickActionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  quickActionText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
});