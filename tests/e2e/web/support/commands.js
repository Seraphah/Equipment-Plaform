// Custom Cypress Commands for Equipment Platform

// Authentication commands
Cypress.Commands.add('login', (email, password) => {
  cy.session(
    [email, password],
    () => {
      cy.visit('/login');
      cy.get('[data-testid="email-input"]').type(email);
      cy.get('[data-testid="password-input"]').type(password);
      cy.get('[data-testid="login-button"]').click();
      cy.url().should('not.include', '/login');
      cy.get('[data-testid="user-menu"]').should('be.visible');
    },
    {
      validate() {
        // Validate that session is still valid
        cy.request('/api/auth/me').its('status').should('eq', 200);
      }
    }
  );
});

Cypress.Commands.add('logout', () => {
  cy.get('[data-testid="user-menu"]').click();
  cy.get('[data-testid="logout-button"]').click();
  cy.url().should('include', '/login');
});

// Equipment capture commands
Cypress.Commands.add('startEquipmentCapture', (equipmentType = 'excavator') => {
  cy.get('[data-testid="start-capture-button"]').click();
  cy.get(`[data-testid="equipment-type-${equipmentType}"]`).click();
  cy.get('[data-testid="start-capture-confirm"]').click();
});

Cypress.Commands.add('uploadEquipmentPhoto', (filePath, purposeCode) => {
  cy.get(`[data-testid="photo-upload-${purposeCode}"]`).attachFile(filePath);
  cy.get('[data-testid="photo-upload-confirm"]').click();
});

Cypress.Commands.add('fillEquipmentForm', (equipmentData) => {
  if (equipmentData.make) {
    cy.get('[data-testid="make-input"]').clear().type(equipmentData.make);
  }
  
  if (equipmentData.model) {
    cy.get('[data-testid="model-input"]').clear().type(equipmentData.model);
  }
  
  if (equipmentData.year) {
    cy.get('[data-testid="year-input"]').clear().type(equipmentData.year.toString());
  }
  
  if (equipmentData.hours) {
    cy.get('[data-testid="hours-input"]').clear().type(equipmentData.hours.toString());
  }
  
  if (equipmentData.serialNumber) {
    cy.get('[data-testid="serial-input"]').clear().type(equipmentData.serialNumber);
  }
  
  if (equipmentData.price) {
    cy.get('[data-testid="price-input"]').clear().type(equipmentData.price.toString());
  }
  
  if (equipmentData.location) {
    cy.get('[data-testid="location-input"]').clear().type(equipmentData.location);
  }
  
  if (equipmentData.condition) {
    cy.get('[data-testid="condition-select"]').select(equipmentData.condition);
  }
  
  if (equipmentData.description) {
    cy.get('[data-testid="description-textarea"]').clear().type(equipmentData.description);
  }
});

Cypress.Commands.add('submitEquipmentListing', () => {
  cy.get('[data-testid="submit-listing-button"]').click();
  cy.get('[data-testid="submission-success"]').should('be.visible');
});

// Navigation commands
Cypress.Commands.add('navigateToEquipmentGallery', () => {
  cy.visit('/');
  cy.get('[data-testid="equipment-gallery"]').should('be.visible');
});

Cypress.Commands.add('navigateToCapture', () => {
  cy.visit('/capture');
  cy.get('[data-testid="equipment-selection"]').should('be.visible');
});

// Search and filter commands
Cypress.Commands.add('searchEquipment', (query) => {
  cy.get('[data-testid="search-input"]').clear().type(query);
  cy.get('[data-testid="search-button"]').click();
});

Cypress.Commands.add('filterEquipment', (filters) => {
  if (filters.category) {
    cy.get('[data-testid="category-filter"]').select(filters.category);
  }
  
  if (filters.make) {
    cy.get('[data-testid="make-filter"]').select(filters.make);
  }
  
  if (filters.minPrice) {
    cy.get('[data-testid="min-price-filter"]').clear().type(filters.minPrice.toString());
  }
  
  if (filters.maxPrice) {
    cy.get('[data-testid="max-price-filter"]').clear().type(filters.maxPrice.toString());
  }
  
  if (filters.minYear) {
    cy.get('[data-testid="min-year-filter"]').clear().type(filters.minYear.toString());
  }
  
  if (filters.maxYear) {
    cy.get('[data-testid="max-year-filter"]').clear().type(filters.maxYear.toString());
  }
});

// Offline testing commands
Cypress.Commands.add('goOffline', () => {
  cy.window().then((win) => {
    win.navigator.serviceWorker.ready.then((registration) => {
      // Simulate offline
      cy.wrap(win).its('navigator.onLine').should('be.true');
      win.dispatchEvent(new Event('offline'));
    });
  });
});

Cypress.Commands.add('goOnline', () => {
  cy.window().then((win) => {
    win.dispatchEvent(new Event('online'));
    cy.wrap(win).its('navigator.onLine').should('be.true');
  });
});

Cypress.Commands.add('waitForServiceWorker', () => {
  cy.window().then((win) => {
    return win.navigator.serviceWorker.ready;
  });
});

// Data quality testing commands
Cypress.Commands.add('validateDataQuality', (equipmentData) => {
  // Trigger validation
  cy.get('[data-testid="validate-data-button"]').click();
  
  // Check validation results
  cy.get('[data-testid="validation-results"]').should('be.visible');
  cy.get('[data-testid="quality-score"]').should('contain.text', '%');
});

Cypress.Commands.add('checkForDuplicates', () => {
  cy.get('[data-testid="check-duplicates-button"]').click();
  cy.get('[data-testid="duplicate-results"]').should('be.visible');
});

// Media upload commands
Cypress.Commands.add('uploadMultiplePhotos', (filePaths, equipmentType) => {
  const purposes = {
    excavator: ['front_left', 'front_right', 'rear_left', 'rear_right', 'operator_station', 'serial_plate', 'hour_meter'],
    wheelLoader: ['front_left', 'front_right', 'rear_left', 'rear_right', 'operator_station', 'serial_plate', 'hour_meter', 'tire_tread'],
    dozer: ['front_left', 'front_right', 'rear_left', 'rear_right', 'operator_station', 'serial_plate', 'hour_meter', 'blade_edge']
  };
  
  const requiredPurposes = purposes[equipmentType] || purposes.excavator;
  
  filePaths.forEach((filePath, index) => {
    if (index < requiredPurposes.length) {
      cy.uploadEquipmentPhoto(filePath, requiredPurposes[index]);
    }
  });
});

// Assertion helpers
Cypress.Commands.add('shouldHaveEquipmentCard', (equipmentData) => {
  cy.get('[data-testid="equipment-card"]').should('contain.text', equipmentData.make);
  cy.get('[data-testid="equipment-card"]').should('contain.text', equipmentData.model);
  if (equipmentData.price) {
    cy.get('[data-testid="equipment-card"]').should('contain.text', equipmentData.price.toString());
  }
});

Cypress.Commands.add('shouldShowValidationErrors', (expectedErrors = []) => {
  cy.get('[data-testid="validation-errors"]').should('be.visible');
  expectedErrors.forEach(error => {
    cy.get('[data-testid="validation-errors"]').should('contain.text', error);
  });
});

Cypress.Commands.add('shouldShowOfflineIndicator', () => {
  cy.get('[data-testid="offline-indicator"]').should('be.visible');
  cy.get('[data-testid="offline-indicator"]').should('contain.text', 'offline');
});

// Performance testing
Cypress.Commands.add('measurePageLoad', (pageName) => {
  cy.window().then((win) => {
    const startTime = win.performance.now();
    cy.wrap(startTime).as('startTime');
  });
  
  cy.get('[data-testid="page-loaded"]').should('be.visible');
  
  cy.window().then((win) => {
    cy.get('@startTime').then((startTime) => {
      const loadTime = win.performance.now() - startTime;
      cy.log(`${pageName} load time: ${loadTime.toFixed(2)}ms`);
      expect(loadTime).to.be.lessThan(3000); // 3 second threshold
    });
  });
});

// API mocking
Cypress.Commands.add('mockApiResponse', (method, url, response, statusCode = 200) => {
  cy.intercept(method, url, {
    statusCode,
    body: response
  }).as('mockedRequest');
});

// Local storage helpers
Cypress.Commands.add('clearLocalStorage', () => {
  cy.window().then((win) => {
    win.localStorage.clear();
    win.sessionStorage.clear();
  });
});

Cypress.Commands.add('setLocalStorageItem', (key, value) => {
  cy.window().then((win) => {
    win.localStorage.setItem(key, JSON.stringify(value));
  });
});

// Wait for network idle
Cypress.Commands.add('waitForNetworkIdle', (timeout = 2000) => {
  let requestCount = 0;
  
  cy.intercept('**', (req) => {
    requestCount++;
    req.continue((res) => {
      requestCount--;
    });
  });
  
  cy.wait(timeout).then(() => {
    expect(requestCount).to.equal(0);
  });
});