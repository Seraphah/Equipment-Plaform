/**
 * ESM Demo - showcasing full ESM support with top-level await
 */

import { EventBusService } from '../contexts/foundation/event-bus/src/index.js';
import { TelemetryService } from '../contexts/foundation/telemetry/src/index.js';
import { EquipmentCatalogService } from '../contexts/catalog/equipment-schema/src/index.js';
import { AuthModule } from '../contexts/identity-access/auth-module/src/index.js';
import { BrandTokensAPI } from '../contexts/foundation/brand-tokens/src/index.js';
import { StorageService } from '../contexts/foundation/storage-provider/src/index.js';

// Top-level await - only possible with native ESM
console.log('🚀 Initializing Equipment Trading Platform...');

// Initialize services
const eventBus = new EventBusService();
const telemetry = new TelemetryService();
const catalog = new EquipmentCatalogService();
const auth = new AuthModule();
const brandTokens = new BrandTokensAPI();
const storage = new StorageService();

// Initialize telemetry with OpenTelemetry
telemetry.initialize();

console.log('✅ Services initialized');

// Create a test tenant
const testTenant = 'tenant-demo-001';

// Create brand tokens for the tenant
const brandConfig = {
  tenantId: testTenant,
  name: 'Demo Construction Co',
  colors: {
    primary: '#ff6b35'
  },
  fonts: {
    base: 'Inter, sans-serif'
  }
};

const tokens = brandTokens.createTokens(brandConfig);
console.log('🎨 Brand tokens created:', tokens.name);

// Create a test user
const testUser = await auth.createUser(
  'demo@construction.com',
  'securepassword123',
  testTenant,
  ['user']
);

console.log('👤 Test user created:', testUser.email);

// Create test equipment
const equipmentData = {
  tenantId: testTenant,
  make: 'Caterpillar',
  model: '320D',
  year: 2020,
  category: 'excavator' as const,
  condition: 'excellent' as const,
  serialNumber: 'CAT2020001',
  hours: 1250,
  location: {
    country: 'Canada',
    region: 'Alberta',
    city: 'Calgary'
  },
  specifications: {},
  media: {
    photos: [],
    videos: [],
    documents: []
  },
  ownership: {
    ownerId: testUser.userId,
    ownerType: 'individual' as const,
    titleStatus: 'clear' as const
  },
  createdBy: testUser.userId
};

const equipment = await catalog.createEquipment(equipmentData);
console.log('🚜 Equipment created:', equipment.make, equipment.model);

// Start a distributed trace
const trace = telemetry.startTrace('demo-operation');
trace.setAttribute('tenant.id', testTenant);
trace.setAttribute('user.id', testUser.userId);
trace.setAttribute('equipment.id', equipment.equipmentId);

// Record some metrics
telemetry.recordBusinessEvent('equipment_created', 1, testTenant);
telemetry.recordAPIRequest('POST', '/equipment', 201, 150, testTenant);

// Get system health
const health = await telemetry.getSystemHealth();
console.log('📊 System health:', {
  telemetry: health.telemetry.initialized,
  activeTraces: health.traces.activeCount,
  totalMetrics: health.metrics.totalMetrics
});

// Finish the trace
trace.setStatus('ok');
trace.finish();

// Get event bus health
const eventBusHealth = await eventBus.getSystemHealth();
console.log('🚌 Event bus health:', {
  activeSubscriptions: eventBusHealth.eventBus.activeSubscriptions,
  totalEvents: eventBusHealth.eventStore.totalEvents
});

// Generate CSS from brand tokens
const css = brandTokens.generateCSS(tokens);
console.log('🎨 Generated CSS length:', css.length, 'characters');

console.log('✨ ESM Demo completed successfully!');

// Dynamic imports also work with ESM
const dynamicModule = await import('../shared/events/src/index.js');
console.log('📦 Dynamic import successful:', Object.keys(dynamicModule).length, 'exports');

// Cleanup
await telemetry.shutdown();