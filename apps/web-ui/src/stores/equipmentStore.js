import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

const useEquipmentStore = create(
  devtools(
    persist(
      (set, get) => ({
        // State
        equipment: [],
        loading: false,
        error: null,
        filters: {},
        selectedEquipment: null,
        
        // Mock data for development
        mockEquipment: [
          {
            id: '1',
            make: 'CATERPILLAR',
            model: '320D',
            year: 2018,
            category: 'excavator',
            hours: 3250,
            price: 185000,
            serialNumber: 'CAT320D12345',
            location: 'Calgary, AB',
            condition: 'Good',
            status: 'available',
            description: 'Well-maintained excavator with recent service. Perfect for construction and earthmoving.',
            isFeatured: true,
            images: [
              { url: '/images/cat-320d-1.jpg', purpose: 'front_left' },
              { url: '/images/cat-320d-2.jpg', purpose: 'front_right' }
            ],
            qualityScore: {
              overall: 85,
              completeness: 90,
              accuracy: 85,
              consistency: 80
            },
            createdAt: new Date('2024-01-15').toISOString(),
            metadata: {
              seller: 'ABC Equipment',
              sellerRating: 4.8,
              viewCount: 142
            }
          },
          {
            id: '2',
            make: 'JOHN DEERE',
            model: '544K',
            year: 2020,
            category: 'wheelLoader',
            hours: 1850,
            price: 295000,
            serialNumber: 'JD544K67890',
            location: 'Edmonton, AB',
            condition: 'Excellent',
            status: 'available',
            description: 'Low-hour wheel loader with full maintenance records. Includes bucket and forks.',
            isFeatured: false,
            images: [
              { url: '/images/jd-544k-1.jpg', purpose: 'front_left' },
              { url: '/images/jd-544k-2.jpg', purpose: 'operator_station' }
            ],
            qualityScore: {
              overall: 92,
              completeness: 95,
              accuracy: 90,
              consistency: 91
            },
            createdAt: new Date('2024-01-10').toISOString(),
            metadata: {
              seller: 'Prairie Equipment',
              sellerRating: 4.6,
              viewCount: 89
            }
          },
          {
            id: '3',
            make: 'KOMATSU',
            model: 'D65PX',
            year: 2017,
            category: 'dozer',
            hours: 4200,
            price: 225000,
            serialNumber: 'KOM65PX11111',
            location: 'Vancouver, BC',
            condition: 'Good',
            status: 'pending',
            description: 'Reliable dozer with GPS ready capabilities. Recent undercarriage work completed.',
            isFeatured: false,
            images: [
              { url: '/images/komatsu-d65-1.jpg', purpose: 'front_left' }
            ],
            qualityScore: {
              overall: 78,
              completeness: 75,
              accuracy: 85,
              consistency: 75
            },
            createdAt: new Date('2024-01-08').toISOString(),
            metadata: {
              seller: 'West Coast Heavy',
              sellerRating: 4.4,
              viewCount: 67
            }
          },
          {
            id: '4',
            make: 'LIEBHERR',
            model: 'LTM 1060',
            year: 2019,
            category: 'crane',
            hours: 2100,
            price: 850000,
            serialNumber: 'LIE1060ABCD',
            location: 'Toronto, ON',
            condition: 'Excellent',
            status: 'available',
            description: 'Mobile crane with excellent lifting capacity. Full inspection records available.',
            isFeatured: true,
            images: [
              { url: '/images/liebherr-1060-1.jpg', purpose: 'front_left' },
              { url: '/images/liebherr-1060-2.jpg', purpose: 'boom_extension' },
              { url: '/images/liebherr-1060-3.jpg', purpose: 'load_chart' }
            ],
            qualityScore: {
              overall: 95,
              completeness: 98,
              accuracy: 95,
              consistency: 92
            },
            createdAt: new Date('2024-01-12').toISOString(),
            metadata: {
              seller: 'Eastern Cranes Ltd',
              sellerRating: 4.9,
              viewCount: 234
            }
          },
          {
            id: '5',
            make: 'VOLVO',
            model: 'ECR88D',
            year: 2021,
            category: 'excavator',
            hours: 890,
            price: 195000,
            serialNumber: 'VOL88DXXXX',
            location: 'Montreal, QC',
            condition: 'Excellent',
            status: 'available',
            description: 'Nearly new compact excavator with low hours. Perfect for tight spaces and urban work.',
            isFeatured: false,
            images: [
              { url: '/images/volvo-ecr88-1.jpg', purpose: 'front_left' },
              { url: '/images/volvo-ecr88-2.jpg', purpose: 'undercarriage' }
            ],
            qualityScore: {
              overall: 88,
              completeness: 85,
              accuracy: 92,
              consistency: 87
            },
            createdAt: new Date('2024-01-14').toISOString(),
            metadata: {
              seller: 'Quebec Equipment',
              sellerRating: 4.7,
              viewCount: 156
            }
          }
        ],

        // Actions
        fetchEquipment: async () => {
          set({ loading: true, error: null });
          
          try {
            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // In development, use mock data
            const equipment = get().mockEquipment;
            
            set({ 
              equipment, 
              loading: false,
              error: null 
            });
          } catch (error) {
            set({ 
              loading: false, 
              error: error.message || 'Failed to fetch equipment' 
            });
          }
        },

        addEquipment: (newEquipment) => {
          const equipment = get().equipment;
          set({ 
            equipment: [newEquipment, ...equipment]
          });
        },

        updateEquipment: (id, updates) => {
          const equipment = get().equipment;
          const updatedEquipment = equipment.map(item => 
            item.id === id ? { ...item, ...updates } : item
          );
          set({ equipment: updatedEquipment });
        },

        deleteEquipment: (id) => {
          const equipment = get().equipment;
          const filteredEquipment = equipment.filter(item => item.id !== id);
          set({ equipment: filteredEquipment });
        },

        setFilters: (newFilters) => {
          set({ filters: newFilters });
        },

        clearFilters: () => {
          set({ filters: {} });
        },

        setSelectedEquipment: (equipment) => {
          set({ selectedEquipment: equipment });
        },

        // Search functionality
        searchEquipment: async (query) => {
          set({ loading: true });
          
          try {
            // Simulate search API
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const allEquipment = get().mockEquipment;
            const filtered = allEquipment.filter(item =>
              item.make.toLowerCase().includes(query.toLowerCase()) ||
              item.model.toLowerCase().includes(query.toLowerCase()) ||
              item.location.toLowerCase().includes(query.toLowerCase()) ||
              item.description.toLowerCase().includes(query.toLowerCase())
            );
            
            set({ 
              equipment: filtered,
              loading: false 
            });
          } catch (error) {
            set({ 
              loading: false,
              error: error.message 
            });
          }
        },

        // Statistics
        getStatistics: () => {
          const equipment = get().equipment;
          
          return {
            total: equipment.length,
            available: equipment.filter(e => e.status === 'available').length,
            pending: equipment.filter(e => e.status === 'pending').length,
            averagePrice: equipment.reduce((sum, e) => sum + (e.price || 0), 0) / equipment.length,
            byCategory: equipment.reduce((acc, e) => {
              acc[e.category] = (acc[e.category] || 0) + 1;
              return acc;
            }, {}),
            byMake: equipment.reduce((acc, e) => {
              acc[e.make] = (acc[e.make] || 0) + 1;
              return acc;
            }, {})
          };
        }
      }),
      {
        name: 'equipment-store',
        partialize: (state) => ({ 
          filters: state.filters,
          selectedEquipment: state.selectedEquipment
        }),
      }
    ),
    {
      name: 'equipment-store',
    }
  )
);

export { useEquipmentStore };