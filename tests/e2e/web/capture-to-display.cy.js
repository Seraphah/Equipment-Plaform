// E2E Test: Complete Equipment Capture to Display Flow

describe('Equipment Capture to Display Flow', () => {
  beforeEach(() => {
    // Setup test environment
    cy.clearLocalStorage();
    cy.task('seedDatabase');
    
    // Login as test user
    cy.login(Cypress.env('TEST_USER_EMAIL'), Cypress.env('TEST_USER_PASSWORD'));
    
    // Ensure service worker is ready
    cy.waitForServiceWorker();
  });

  describe('Complete Excavator Flow', { tags: '@smoke @critical' }, () => {
    it('should complete full excavator capture and display workflow', () => {
      const testEquipment = {
        type: 'excavator',
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        hours: 2500,
        serialNumber: 'CAT320D12345TEST',
        price: 185000,
        location: 'Calgary, AB',
        condition: 'Good',
        description: 'Well-maintained excavator with recent service history. Perfect for construction work.'
      };

      // Step 1: Navigate to capture interface
      cy.visit('/');
      cy.get('[data-testid="start-capture-button"]').should('be.visible').click();
      
      // Step 2: Select equipment type
      cy.url().should('include', '/capture/select');
      cy.get('[data-testid="equipment-selection"]').should('be.visible');
      cy.get(`[data-testid="equipment-type-${testEquipment.type}"]`).click();
      cy.get('[data-testid="start-capture-confirm"]').click();

      // Step 3: Photo capture workflow
      cy.url().should('include', '/capture/photos');
      
      // Upload required photos
      const requiredPhotos = [
        'front_left', 'front_right', 'rear_left', 'rear_right',
        'operator_station', 'serial_plate', 'hour_meter', 'bucket_teeth', 'track_condition'
      ];
      
      requiredPhotos.forEach((purpose, index) => {
        cy.get(`[data-testid="photo-slot-${purpose}"]`).should('be.visible');
        cy.get(`[data-testid="photo-upload-${purpose}"]`)
          .attachFile(`test-images/excavator-${purpose}.jpg`);
        
        // Verify upload progress
        cy.get(`[data-testid="upload-progress-${purpose}"]`).should('be.visible');
        cy.get(`[data-testid="photo-preview-${purpose}"]`).should('be.visible');
      });

      // Check capture progress
      cy.get('[data-testid="capture-progress"]').should('contain.text', '9/9');
      cy.get('[data-testid="continue-to-form"]').should('be.enabled').click();

      // Step 4: Equipment form completion
      cy.url().should('include', '/capture/form');
      cy.fillEquipmentForm(testEquipment);
      
      // Validate form data
      cy.get('[data-testid="validate-data-button"]').click();
      cy.get('[data-testid="validation-results"]').should('be.visible');
      cy.get('[data-testid="quality-score"]').should('contain.text', '%');
      
      // Check for duplicates
      cy.checkForDuplicates();
      
      // Step 5: Review and submit
      cy.get('[data-testid="review-listing-button"]').click();
      cy.url().should('include', '/capture/review');
      
      // Verify all data is displayed correctly
      cy.get('[data-testid="review-make"]').should('contain.text', testEquipment.make);
      cy.get('[data-testid="review-model"]').should('contain.text', testEquipment.model);
      cy.get('[data-testid="review-year"]').should('contain.text', testEquipment.year);
      cy.get('[data-testid="review-photos"]').should('contain.text', '9 photos');
      
      // Submit listing
      cy.submitEquipmentListing();
      
      // Step 6: Verify listing appears in gallery
      cy.navigateToEquipmentGallery();
      cy.searchEquipment(testEquipment.serialNumber);
      cy.shouldHaveEquipmentCard(testEquipment);
      
      // Step 7: View detailed listing
      cy.get('[data-testid="equipment-card"]').first().click();
      cy.url().should('include', '/equipment/');
      
      // Verify all details are displayed
      cy.get('[data-testid="equipment-title"]')
        .should('contain.text', `${testEquipment.year} ${testEquipment.make} ${testEquipment.model}`);
      cy.get('[data-testid="equipment-price"]').should('contain.text', '$185,000');
      cy.get('[data-testid="equipment-hours"]').should('contain.text', '2,500');
      cy.get('[data-testid="equipment-serial"]').should('contain.text', testEquipment.serialNumber);
      cy.get('[data-testid="equipment-description"]').should('contain.text', testEquipment.description);
      
      // Verify photo gallery
      cy.get('[data-testid="photo-gallery"]').should('be.visible');
      cy.get('[data-testid="photo-thumbnail"]').should('have.length.gte', 9);
    });
  });

  describe('Offline Capture Flow', { tags: '@offline' }, () => {
    it('should work offline and sync when back online', () => {
      const testEquipment = {
        type: 'wheelLoader',
        make: 'JOHN DEERE',
        model: '544K',
        year: 2019,
        hours: 1800,
        serialNumber: 'JD544KOFFLINETEST',
        price: 295000,
        location: 'Edmonton, AB',
        condition: 'Excellent'
      };

      // Start capture process
      cy.visit('/');
      cy.startEquipmentCapture(testEquipment.type);
      
      // Go offline during photo upload
      cy.goOffline();
      cy.shouldShowOfflineIndicator();
      
      // Continue with offline photo uploads
      const photos = ['front_left', 'front_right', 'operator_station', 'serial_plate'];
      photos.forEach(purpose => {
        cy.uploadEquipmentPhoto(`test-images/wheelloader-${purpose}.jpg`, purpose);
      });
      
      // Fill form while offline
      cy.get('[data-testid="continue-to-form"]').click();
      cy.fillEquipmentForm(testEquipment);
      
      // Save as draft (offline)
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="draft-saved-message"]').should('be.visible');
      
      // Verify offline queue
      cy.get('[data-testid="offline-indicator"]').should('contain.text', 'pending');
      
      // Go back online
      cy.goOnline();
      
      // Wait for sync
      cy.get('[data-testid="sync-progress"]').should('be.visible');
      cy.get('[data-testid="sync-complete"]').should('be.visible', { timeout: 30000 });
      
      // Verify data was synced
      cy.navigateToEquipmentGallery();
      cy.searchEquipment(testEquipment.serialNumber);
      cy.shouldHaveEquipmentCard(testEquipment);
    });
  });

  describe('Data Quality Validation', { tags: '@quality' }, () => {
    it('should validate data quality and handle errors gracefully', () => {
      const invalidEquipment = {
        type: 'excavator',
        make: 'INVALID_MAKE_WITH_NUMBERS_123',
        model: '', // Missing required field
        year: 2025, // Invalid future year
        hours: -100, // Invalid negative hours
        serialNumber: '123', // Too short
        price: 'not_a_number', // Invalid price format
        location: ''
      };

      // Start capture
      cy.startEquipmentCapture(invalidEquipment.type);
      
      // Upload minimal photos
      cy.uploadEquipmentPhoto('test-images/excavator-front_left.jpg', 'front_left');
      cy.get('[data-testid="continue-to-form"]').click();
      
      // Fill form with invalid data
      cy.fillEquipmentForm(invalidEquipment);
      
      // Trigger validation
      cy.validateDataQuality(invalidEquipment);
      
      // Check validation errors
      const expectedErrors = [
        'Model is required',
        'Year cannot be in the future', 
        'Hours cannot be negative',
        'Serial number too short',
        'Invalid price format'
      ];
      
      cy.shouldShowValidationErrors(expectedErrors);
      
      // Verify quality score is low
      cy.get('[data-testid="quality-score"]').invoke('text').then((text) => {
        const score = parseInt(text.match(/\d+/)[0]);
        expect(score).to.be.lessThan(50);
      });
      
      // Verify submission is blocked
      cy.get('[data-testid="submit-listing-button"]').should('be.disabled');
      
      // Fix errors and retry
      const validEquipment = {
        model: '320D',
        year: 2020,
        hours: 2500,
        serialNumber: 'CAT320DVALID123',
        price: 185000,
        location: 'Calgary, AB'
      };
      
      cy.fillEquipmentForm(validEquipment);
      cy.validateDataQuality(validEquipment);
      
      // Verify quality improved
      cy.get('[data-testid="quality-score"]').invoke('text').then((text) => {
        const score = parseInt(text.match(/\d+/)[0]);
        expect(score).to.be.greaterThan(80);
      });
      
      cy.get('[data-testid="submit-listing-button"]').should('be.enabled');
    });
  });

  describe('Performance Tests', { tags: '@performance' }, () => {
    it('should meet performance benchmarks', () => {
      // Measure page load times
      cy.visit('/');
      cy.measurePageLoad('Home');
      
      cy.navigateToCapture();
      cy.measurePageLoad('Capture');
      
      cy.navigateToEquipmentGallery();
      cy.measurePageLoad('Gallery');
      
      // Test large image upload performance
      cy.startEquipmentCapture('excavator');
      
      const startTime = Date.now();
      cy.uploadEquipmentPhoto('test-images/large-excavator-image.jpg', 'front_left');
      
      cy.get('[data-testid="upload-complete-front_left"]').should('be.visible');
      
      cy.window().then(() => {
        const uploadTime = Date.now() - startTime;
        cy.log(`Large image upload time: ${uploadTime}ms`);
        expect(uploadTime).to.be.lessThan(10000); // 10 second threshold
      });
      
      // Test search performance with large dataset
      cy.navigateToEquipmentGallery();
      cy.task('seedDatabase', { count: 100 }); // Seed with 100 equipment items
      
      const searchStartTime = Date.now();
      cy.searchEquipment('CATERPILLAR');
      cy.get('[data-testid="search-results"]').should('be.visible');
      
      cy.window().then(() => {
        const searchTime = Date.now() - searchStartTime;
        cy.log(`Search time: ${searchTime}ms`);
        expect(searchTime).to.be.lessThan(2000); // 2 second threshold
      });
    });
  });

  describe('Error Handling', { tags: '@error-handling' }, () => {
    it('should handle network errors gracefully', () => {
      // Mock network failure
      cy.mockApiResponse('POST', '/api/equipment', { message: 'Network error' }, 500);
      
      // Attempt submission
      cy.startEquipmentCapture('excavator');
      cy.uploadEquipmentPhoto('test-images/excavator-front_left.jpg', 'front_left');
      cy.get('[data-testid="continue-to-form"]').click();
      
      cy.fillEquipmentForm({
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        hours: 2500,
        serialNumber: 'CATERRORTEST123'
      });
      
      cy.get('[data-testid="submit-listing-button"]').click();
      
      // Verify error handling
      cy.get('[data-testid="submission-error"]').should('be.visible');
      cy.get('[data-testid="retry-button"]').should('be.visible');
      cy.get('[data-testid="save-draft-button"]').should('be.visible');
      
      // Test retry functionality
      cy.mockApiResponse('POST', '/api/equipment', { id: 'test-123', status: 'success' }, 200);
      cy.get('[data-testid="retry-button"]').click();
      cy.get('[data-testid="submission-success"]').should('be.visible');
    });

    it('should handle file upload errors', () => {
      cy.startEquipmentCapture('excavator');
      
      // Mock upload failure
      cy.mockApiResponse('POST', '/api/media/upload', { message: 'Upload failed' }, 400);
      
      // Attempt upload
      cy.uploadEquipmentPhoto('test-images/excavator-front_left.jpg', 'front_left');
      
      // Verify error handling
      cy.get('[data-testid="upload-error-front_left"]').should('be.visible');
      cy.get('[data-testid="retry-upload-front_left"]').should('be.visible');
      
      // Test retry
      cy.mockApiResponse('POST', '/api/media/upload', { 
        id: 'upload-123', 
        url: '/uploads/test.jpg' 
      }, 200);
      
      cy.get('[data-testid="retry-upload-front_left"]').click();
      cy.get('[data-testid="photo-preview-front_left"]').should('be.visible');
    });
  });

  afterEach(() => {
    // Cleanup test data
    cy.task('cleanupTestData');
  });
});