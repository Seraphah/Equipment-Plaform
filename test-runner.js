#!/usr/bin/env node

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import chalk from 'chalk';

const MODULES_TO_TEST = [
  'contexts/valuation/data-quality-module',
  'contexts/catalog/content-moderation', 
  'contexts/catalog/media-intake',
  'contexts/foundation/storage-provider',
  'contexts/foundation/event-bus',
  'shared/state-management'
];

const WEB_APP_PATH = 'apps/web-ui';
const E2E_PATH = 'tests/e2e';

async function runCommand(command, args, cwd = process.cwd()) {
  return new Promise((resolve, reject) => {
    console.log(chalk.blue(`Running: ${command} ${args.join(' ')} in ${cwd}`));
    
    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: true
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(code);
      } else {
        reject(new Error(`Command failed with code ${code}`));
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

async function testModule(modulePath) {
  const fullPath = join(process.cwd(), modulePath);
  
  if (!existsSync(join(fullPath, 'package.json'))) {
    console.log(chalk.yellow(`⚠️  Skipping ${modulePath} - no package.json found`));
    return { success: true, skipped: true };
  }

  try {
    console.log(chalk.cyan(`\n🧪 Testing module: ${modulePath}`));
    
    // Check if vitest config exists or test files exist
    const hasTests = existsSync(join(fullPath, 'tests')) || 
                    existsSync(join(fullPath, '__tests__')) ||
                    existsSync(join(fullPath, 'src/__tests__'));
    
    if (!hasTests) {
      console.log(chalk.yellow(`⚠️  No tests found for ${modulePath}`));
      return { success: true, skipped: true };
    }

    // Install dependencies if node_modules doesn't exist
    if (!existsSync(join(fullPath, 'node_modules'))) {
      console.log(chalk.blue(`📦 Installing dependencies for ${modulePath}`));
      await runCommand('pnpm', ['install'], fullPath);
    }

    // Run tests
    await runCommand('pnpm', ['test', '--run'], fullPath);
    
    console.log(chalk.green(`✅ ${modulePath} tests passed`));
    return { success: true };
    
  } catch (error) {
    console.log(chalk.red(`❌ ${modulePath} tests failed: ${error.message}`));
    return { success: false, error: error.message };
  }
}

async function testWebApp() {
  const webAppPath = join(process.cwd(), WEB_APP_PATH);
  
  if (!existsSync(join(webAppPath, 'package.json'))) {
    console.log(chalk.yellow(`⚠️  Web app not found at ${WEB_APP_PATH}`));
    return { success: true, skipped: true };
  }

  try {
    console.log(chalk.cyan(`\n🌐 Testing web application`));
    
    // Install dependencies
    if (!existsSync(join(webAppPath, 'node_modules'))) {
      console.log(chalk.blue(`📦 Installing web app dependencies`));
      await runCommand('pnpm', ['install'], webAppPath);
    }

    // Build the app
    console.log(chalk.blue(`🔨 Building web application`));
    await runCommand('pnpm', ['build'], webAppPath);
    
    console.log(chalk.green(`✅ Web app build successful`));
    return { success: true };
    
  } catch (error) {
    console.log(chalk.red(`❌ Web app build failed: ${error.message}`));
    return { success: false, error: error.message };
  }
}

async function lintCheck() {
  try {
    console.log(chalk.cyan(`\n🔍 Running lint checks`));
    
    // Check if we have ESLint config
    if (existsSync('.eslintrc.js') || existsSync('.eslintrc.json') || existsSync('eslint.config.js')) {
      await runCommand('pnpm', ['lint']);
      console.log(chalk.green(`✅ Lint checks passed`));
    } else {
      console.log(chalk.yellow(`⚠️  No ESLint config found, skipping lint`));
    }
    
    return { success: true };
    
  } catch (error) {
    console.log(chalk.red(`❌ Lint checks failed: ${error.message}`));
    return { success: false, error: error.message };
  }
}

async function typeCheck() {
  try {
    console.log(chalk.cyan(`\n📝 Running TypeScript checks`));
    
    // Check if we have TypeScript config
    if (existsSync('tsconfig.json')) {
      await runCommand('pnpm', ['typecheck']);
      console.log(chalk.green(`✅ TypeScript checks passed`));
    } else {
      console.log(chalk.yellow(`⚠️  No tsconfig.json found, skipping TypeScript checks`));
    }
    
    return { success: true };
    
  } catch (error) {
    console.log(chalk.red(`❌ TypeScript checks failed: ${error.message}`));
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log(chalk.bold.blue('\n🚀 Equipment Platform M1 Test Suite\n'));
  
  const results = {
    modules: [],
    webApp: null,
    lint: null,
    typeCheck: null
  };

  // Test each module
  for (const modulePath of MODULES_TO_TEST) {
    const result = await testModule(modulePath);
    results.modules.push({ path: modulePath, ...result });
  }

  // Test web application
  results.webApp = await testWebApp();
  
  // Run lint checks
  results.lint = await lintCheck();
  
  // Run type checks
  results.typeCheck = await typeCheck();

  // Print summary
  console.log(chalk.bold.blue('\n📊 Test Results Summary\n'));
  
  console.log(chalk.bold('Module Tests:'));
  results.modules.forEach(result => {
    if (result.skipped) {
      console.log(chalk.yellow(`  ⚠️  ${result.path} - Skipped`));
    } else if (result.success) {
      console.log(chalk.green(`  ✅ ${result.path} - Passed`));
    } else {
      console.log(chalk.red(`  ❌ ${result.path} - Failed: ${result.error}`));
    }
  });

  if (results.webApp) {
    if (results.webApp.skipped) {
      console.log(chalk.yellow(`  ⚠️  Web App - Skipped`));
    } else if (results.webApp.success) {
      console.log(chalk.green(`  ✅ Web App - Passed`));
    } else {
      console.log(chalk.red(`  ❌ Web App - Failed: ${results.webApp.error}`));
    }
  }

  if (results.lint) {
    if (results.lint.success) {
      console.log(chalk.green(`  ✅ Lint Checks - Passed`));
    } else {
      console.log(chalk.red(`  ❌ Lint Checks - Failed`));
    }
  }

  if (results.typeCheck) {
    if (results.typeCheck.success) {
      console.log(chalk.green(`  ✅ TypeScript - Passed`));
    } else {
      console.log(chalk.red(`  ❌ TypeScript - Failed`));
    }
  }

  // Calculate overall success
  const modulesFailed = results.modules.filter(r => !r.success && !r.skipped).length;
  const webAppFailed = results.webApp && !results.webApp.success && !results.webApp.skipped;
  const lintFailed = results.lint && !results.lint.success;
  const typeFailed = results.typeCheck && !results.typeCheck.success;

  const totalFailed = modulesFailed + (webAppFailed ? 1 : 0) + (lintFailed ? 1 : 0) + (typeFailed ? 1 : 0);
  
  console.log(chalk.bold('\n📈 Overall Result:'));
  if (totalFailed === 0) {
    console.log(chalk.bold.green('🎉 All tests passed! M1 implementation is working correctly.'));
    process.exit(0);
  } else {
    console.log(chalk.bold.red(`💥 ${totalFailed} test suite(s) failed. Please fix the issues before proceeding.`));
    process.exit(1);
  }
}

// Handle errors
process.on('unhandledRejection', (error) => {
  console.error(chalk.red('Unhandled rejection:'), error);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error(chalk.red('Uncaught exception:'), error);
  process.exit(1);
});

// Run the test suite
main().catch(error => {
  console.error(chalk.red('Test runner failed:'), error);
  process.exit(1);
});