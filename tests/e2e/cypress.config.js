const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://localhost:3000',
    viewportWidth: 1280,
    viewportHeight: 720,
    specPattern: 'web/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'web/support/e2e.js',
    fixturesFolder: 'shared/fixtures',
    screenshotsFolder: 'web/screenshots',
    videosFolder: 'web/videos',
    downloadsFolder: 'web/downloads',
    
    // Test settings
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 30000,
    pageLoadTimeout: 30000,
    
    // Retry settings
    retries: {
      runMode: 2,
      openMode: 0
    },
    
    // Video and screenshot settings
    video: true,
    videoCompression: 32,
    screenshotOnRunFailure: true,
    
    // Environment variables
    env: {
      // Test user credentials
      TEST_USER_EMAIL: 'test@equipmentplatform.com',
      TEST_USER_PASSWORD: 'TestPassword123!',
      
      // API endpoints
      API_BASE_URL: 'http://localhost:8000/api',
      
      // Feature flags
      ENABLE_OFFLINE_TESTS: true,
      ENABLE_MOBILE_TESTS: true,
      
      // Test data
      TEST_TENANT_ID: 'test-tenant-123',
      TEST_EQUIPMENT_ID: 'test-equipment-456'
    },
    
    setupNodeEvents(on, config) {
      // Plugin setup
      require('cypress-grep/src/plugin')(config);
      
      // Task definitions
      on('task', {
        // Database seeding
        seedDatabase() {
          // TODO: Implement database seeding
          return null;
        },
        
        // Clean up test data
        cleanupTestData() {
          // TODO: Implement cleanup
          return null;
        },
        
        // Generate test images
        generateTestImage(options) {
          // TODO: Generate test images for upload testing
          return null;
        },
        
        // Mock API responses
        mockApiResponse(endpoint, response) {
          // TODO: Setup API mocking
          return null;
        }
      });
      
      // Browser launch options
      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.name === 'chrome') {
          // Add Chrome flags for testing
          launchOptions.args.push('--disable-dev-shm-usage');
          launchOptions.args.push('--no-sandbox');
          launchOptions.args.push('--disable-gpu');
        }
        
        return launchOptions;
      });
      
      return config;
    },
  },
  
  component: {
    devServer: {
      framework: 'react',
      bundler: 'vite',
    },
    specPattern: 'web/component/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'web/support/component.js'
  }
});