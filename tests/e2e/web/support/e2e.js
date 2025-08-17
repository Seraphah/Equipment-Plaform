// Cypress E2E Support File

import './commands';
import 'cypress-file-upload';
import 'cypress-real-events';
import 'cypress-grep';

// Global before hook
before(() => {
  // Setup test environment
  cy.task('seedDatabase');
});

// Global after hook  
after(() => {
  // Cleanup test data
  cy.task('cleanupTestData');
});

// Handle uncaught exceptions
Cypress.on('uncaught:exception', (err, runnable) => {
  // Prevent Cypress from failing on certain errors
  if (err.message.includes('ResizeObserver loop limit exceeded')) {
    return false;
  }
  
  if (err.message.includes('Non-Error promise rejection captured')) {
    return false;
  }
  
  // Let other errors fail the test
  return true;
});

// Global configuration
Cypress.config('defaultCommandTimeout', 10000);
Cypress.config('requestTimeout', 10000);
Cypress.config('responseTimeout', 30000);