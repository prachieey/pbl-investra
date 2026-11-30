// Comprehensive Automated Acceptance Verification Script for INVESTRA AI
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In-memory mock localStorage
const storage = {};
global.window = {
  localStorage: {
    getItem: (key) => storage[key] ?? null,
    setItem: (key, val) => {
      storage[key] = String(val);
    },
    removeItem: (key) => {
      delete storage[key];
    },
    clear: () => {
      Object.keys(storage).forEach((k) => delete storage[k]);
    },
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};
global.localStorage = global.window.localStorage;
global.CustomEvent = class {
  constructor(type, init) {
    this.type = type;
    this.detail = init?.detail;
  }
};

const appDir = path.resolve(__dirname, '../_legacy_vite_app');

console.log('====================================================');
console.log('🧪 RUNNING COMPREHENSIVE ACCEPTANCE TEST SUITE');
console.log('====================================================\n');

let passCount = 0;
let failCount = 0;

function report(condition, name, details = '') {
  if (condition) {
    passCount++;
    console.log(`✅ [CHECK ${passCount}] ${name}`);
    if (details) console.log(`   ${details}`);
  } else {
    failCount++;
    console.error(`❌ [CHECK FAIL] ${name}`);
    if (details) console.error(`   Details: ${details}`);
  }
}

async function runAcceptanceChecks() {
  const { STOCKS } = await import(path.join(appDir, 'src/data/stocks.js'));
  const {
    getProfiles,
    saveProfiles,
    addProfile,
    updateProfile,
    deleteProfile,
    clearAllProfiles,
    exportProfilesJSON,
    importProfilesJSON,
    validateProfile,
    getProfileDisplayName,
  } = await import(path.join(appDir, 'src/lib/profileStore.js'));

  const {
    getCalls,
    saveCalls,
    addCall,
    deleteCall,
    clearAllCalls,
    getAllEvaluatedCalls,
    getEvaluatedCallsByProfileId,
    getEvaluatedCallsBySymbol,
  } = await import(path.join(appDir, 'src/lib/callStore.js'));

  const { evaluateCall, calculateCallStats, validateCallPrices } = await import(
    path.join(appDir, 'src/lib/callEvaluator.js')
  );

  // ----------------------------------------------------
  // CHECK 1: Profiles tab starts empty & no hardcoded real names
  // ----------------------------------------------------
  clearAllProfiles();
  clearAllCalls();
  const initialProfiles = getProfiles();
  report(
    Array.isArray(initialProfiles) && initialProfiles.length === 0,
    'Acceptance Check 2: Profiles start completely EMPTY',
    `Initial count: ${initialProfiles.length}`
  );

  // Verify no hardcoded real names in profiles store
  const profileStoreSource = fs.readFileSync(path.join(appDir, 'src/lib/profileStore.js'), 'utf-8');
  report(
    !profileStoreSource.includes('Akshat') && !profileStoreSource.includes('Rachana') && !profileStoreSource.includes('Sharan'),
    'Safety Rule: Zero real influencer names hardcoded in profile store source'
  );

  // ----------------------------------------------------
  // CHECK 2: Add 3 Test Profiles with Validation
  // ----------------------------------------------------
  const p1Res = addProfile({
    displayName: 'Test Profile Alpha',
    anonymized: false,
    platform: 'YouTube',
    profileUrl: 'https://youtube.com/@testprofilealpha',
    followers: 150000,
    followersAsOf: '2026-10-15',
    followersSourceNote: 'Channel about page',
    specialty: 'Swing',
    sebiStatus: 'Not found on SEBI search',
    sebiCheckedOn: '2026-10-20',
    sebiSourceNote: 'Searched by name on sebi.gov.in',
    notes: 'Sample test observation for Alpha.',
  });

  const p2Res = addProfile({
    displayName: 'Test Profile Beta',
    anonymized: true, // Should show Finfluencer label
    platform: 'X',
    profileUrl: 'https://x.com/testprofilebeta',
    followers: 85000,
    followersAsOf: '2026-10-10',
    specialty: 'Intraday',
    sebiStatus: 'Registered',
    sebiRegNo: 'INH000012345',
    sebiCheckedOn: '2026-10-12',
    notes: 'Sample test observation for Beta.',
  });

  const p3Res = addProfile({
    displayName: 'Test Profile Gamma',
    anonymized: false,
    platform: 'Telegram',
    profileUrl: 'https://t.me/testprofilegamma',
    followers: 32000,
    followersAsOf: '2026-10-01',
    specialty: 'Options',
    sebiStatus: 'Not checked',
    notes: 'Sample test observation for Gamma.',
  });

  report(
    p1Res.ok && p2Res.ok && p3Res.ok && getProfiles().length === 3,
    'Acceptance Check 3A: Successfully created 3 test profiles',
    `Created IDs: ${p1Res.profile.id}, ${p2Res.profile.id}, ${p3Res.profile.id}`
  );

  // Validation: Reject invalid profile URL
  const invalidUrlRes = addProfile({
    displayName: 'Invalid URL Profile',
    profileUrl: 'not-a-valid-url',
  });
  report(
    invalidUrlRes.ok === false && invalidUrlRes.error.includes('valid http/https URL'),
    'Acceptance Check 3B: Validation rejects invalid profile URL',
    `Error returned: ${invalidUrlRes.error}`
  );

  // Validation: Reject future follower as-of date
  const futureDateRes = addProfile({
    displayName: 'Future Date Profile',
    profileUrl: 'https://example.com',
    followers: 1000,
    followersAsOf: '2099-01-01',
  });
  report(
    futureDateRes.ok === false && futureDateRes.error.includes('cannot be in the future'),
    'Acceptance Check 3C: Validation rejects future followers date',
    `Error returned: ${futureDateRes.error}`
  );

  // Anonymization test
  const allProfs = getProfiles();
  const betaDisplay = getProfileDisplayName(p2Res.profile, allProfs);
  report(
    betaDisplay.startsWith('Finfluencer'),
    'Acceptance Check 3D: Anonymize toggle correctly generates "Finfluencer" label',
    `DisplayName: "${p2Res.profile.displayName}" -> Rendered Label: "${betaDisplay}"`
  );

  // Edit Profile
  const editRes = updateProfile(p1Res.profile.id, {
    displayName: 'Test Profile Alpha Updated',
    followers: 175000,
  });
  const updatedAlpha = getProfiles().find((p) => p.id === p1Res.profile.id);
  report(
    editRes.ok && updatedAlpha.displayName === 'Test Profile Alpha Updated' && updatedAlpha.followers === 175000,
    'Acceptance Check 3E: Profile Edit updates successfully',
    `New Name: ${updatedAlpha.displayName}, Followers: ${updatedAlpha.followers}`
  );

  // Export & Import
  const exported = exportProfilesJSON();
  report(
    typeof exported === 'string' && exported.includes('Test Profile Alpha Updated'),
    'Acceptance Check 3F: Profile JSON Export works'
  );

  // Malformed Import Rejection
  const malformedImport = importProfilesJSON('[{ "broken": true }]');
  report(
    malformedImport.ok === false,
    'Acceptance Check 3G: Malformed JSON Import correctly rejected',
    `Rejection message: ${malformedImport.error}`
  );

  // Valid Import
  const validImportData = JSON.stringify([
    {
      displayName: 'Imported Test Creator',
      platform: 'YouTube',
      profileUrl: 'https://youtube.com/@imported',
      specialty: 'Swing',
      sebiStatus: 'Not checked',
      notes: 'Imported creator notes',
    },
  ]);
  const validImport = importProfilesJSON(validImportData);
  report(
    validImport.ok && validImport.count === 1 && getProfiles().length === 1,
    'Acceptance Check 3H: Valid JSON Import successfully processed',
    `Imported count: ${validImport.count}`
  );

  // Clear all
  clearAllProfiles();
  report(
    getProfiles().length === 0,
    'Acceptance Check 3I: Clear all profiles restores empty state'
  );

  // Re-add test profile for call testing
  const testProf = addProfile({
    displayName: 'Test Creator Pro',
    platform: 'YouTube',
    profileUrl: 'https://youtube.com/@testcreator',
    specialty: 'Swing',
    sebiStatus: 'Not checked',
  }).profile;

  // ----------------------------------------------------
  // CHECK 4: Test Trading Calls Evaluated against Real Closes
  // ----------------------------------------------------
  // A. BUY Target Hit Case:
  // RELIANCE on 2026-06-16 closed @ 1328.8. On 2026-06-17 it closed @ 1332.7.
  const buyTargetCall = addCall({
    profileId: testProf.id,
    symbol: 'RELIANCE',
    action: 'BUY',
    callDate: '2026-06-16',
    entryPrice: 1328.8,
    targetPrice: 1332.0,
    stopLossPrice: 1300.0,
    sourceUrl: 'https://youtube.com/watch?v=buy-target-test',
    notes: 'Test BUY target hit case',
  }).call;

  const eval1 = evaluateCall(buyTargetCall, STOCKS);
  report(
    eval1.status === 'Target hit' && eval1.isClosed === true && eval1.exitPrice === 1332.7 && eval1.returnPercent === 0.29,
    'Acceptance Check 4A: Real BUY Target Hit evaluated correctly',
    `Entry: ₹1328.8, Target: ₹1332.0 -> Hit on ${eval1.exitDate} @ close ₹${eval1.exitPrice} (Return: +${eval1.returnPercent}%, ${eval1.holdingDays} day)`
  );

  // B. BUY Stop-Loss Hit Case:
  // RELIANCE on 2026-06-16 entered @ 1328.8. Stop loss @ 1315.0. On 2026-06-19 closed @ 1309.5.
  const buyStopLossCall = addCall({
    profileId: testProf.id,
    symbol: 'RELIANCE',
    action: 'BUY',
    callDate: '2026-06-16',
    entryPrice: 1328.8,
    targetPrice: 1400.0,
    stopLossPrice: 1315.0,
    sourceUrl: 'https://youtube.com/watch?v=buy-sl-test',
    notes: 'Test BUY stop-loss hit case',
  }).call;

  const eval2 = evaluateCall(buyStopLossCall, STOCKS);
  report(
    eval2.status === 'Stop-loss hit' && eval2.isClosed === true && eval2.exitPrice === 1309.5 && eval2.returnPercent === -1.45,
    'Acceptance Check 4B: Real BUY Stop-Loss Hit evaluated correctly',
    `Entry: ₹1328.8, SL: ₹1315.0 -> Triggered on ${eval2.exitDate} @ close ₹${eval2.exitPrice} (Return: ${eval2.returnPercent}%, ${eval2.holdingDays} days)`
  );

  // C. BUY Open Case:
  // RELIANCE on 2026-10-22 entered @ 1184.5. Target 1500, Stop 1000. Closed 1190 on latest date 2026-10-23.
  const buyOpenCall = addCall({
    profileId: testProf.id,
    symbol: 'RELIANCE',
    action: 'BUY',
    callDate: '2026-10-22',
    entryPrice: 1184.5,
    targetPrice: 1500.0,
    stopLossPrice: 1000.0,
    sourceUrl: 'https://youtube.com/watch?v=buy-open-test',
    notes: 'Test BUY open case',
  }).call;

  const eval3 = evaluateCall(buyOpenCall, STOCKS);
  report(
    eval3.status === 'Open' && eval3.isOpen === true && eval3.exitPrice === 1190 && eval3.returnPercent === 0.46,
    'Acceptance Check 4C: Open Call evaluated against latest snapshot close',
    `Latest Close: ₹${eval3.exitPrice} on ${eval3.exitDate} (Unrealized Return: +${eval3.returnPercent}%)`
  );

  // D. Out-of-Range Date Case:
  const outOfRangeCall = addCall({
    profileId: testProf.id,
    symbol: 'RELIANCE',
    action: 'BUY',
    callDate: '2024-01-01',
    entryPrice: 1200,
    targetPrice: 1300,
    stopLossPrice: 1100,
    sourceUrl: 'https://youtube.com/watch?v=out-of-range-test',
    notes: 'Test out of range date',
  }).call;

  const eval4 = evaluateCall(outOfRangeCall, STOCKS);
  report(
    eval4.status === 'Not evaluable' && eval4.isEvaluable === false && eval4.exitPrice === null,
    'Acceptance Check 4D: Out-of-Range Date returns "Not evaluable"',
    `Reason: ${eval4.reason}`
  );

  // ----------------------------------------------------
  // CHECK 5: Profile Detail Stats & Profile Card Stats Agreement (Hit rate hidden < 5 closed)
  // ----------------------------------------------------
  const profCalls = getEvaluatedCallsByProfileId(testProf.id, STOCKS);
  const profStats = calculateCallStats(profCalls);
  report(
    profStats.totalCalls === 4 && profStats.closedCalls === 2 && profStats.canShowHitRate === false,
    'Acceptance Check 5A: Closed Hit Rate hidden when closed calls < 5 (Rule requirement)',
    `Total: ${profStats.totalCalls}, Closed: ${profStats.closedCalls}, canShowHitRate: ${profStats.canShowHitRate}`
  );

  // Simulate 3 more closed calls to reach 5 closed calls:
  const mockFiveCalls = [
    { evaluation: eval1 }, // +0.29%
    { evaluation: eval2 }, // -1.45%
    { evaluation: { status: 'Target hit', isClosed: true, isEvaluable: true, returnPercent: 4.2 } },
    { evaluation: { status: 'Target hit', isClosed: true, isEvaluable: true, returnPercent: 3.5 } },
    { evaluation: { status: 'Stop-loss hit', isClosed: true, isEvaluable: true, returnPercent: -2.0 } },
  ];
  const stats5 = calculateCallStats(mockFiveCalls);
  report(
    stats5.closedCalls === 5 && stats5.canShowHitRate === true && stats5.hitRate === 60.0,
    'Acceptance Check 5B: Closed Hit Rate displays with ≥ 5 closed calls (3/5 = 60.0%)',
    `Hit rate: ${stats5.hitRate}%, Avg Return: ${stats5.avgReturn}%`
  );

  // ----------------------------------------------------
  // CHECK 6: Stock Detail Tracked Calls Card Integration
  // ----------------------------------------------------
  const relCalls = getEvaluatedCallsBySymbol('RELIANCE', STOCKS);
  report(
    relCalls.length >= 3 && relCalls.every((c) => c.symbol === 'RELIANCE'),
    'Acceptance Check 7: Stock Detail receives user-entered calls for symbol',
    `Found ${relCalls.length} calls for RELIANCE`
  );

  const tcsCalls = getEvaluatedCallsBySymbol('TCS', STOCKS);
  report(
    tcsCalls.length === 0,
    'Acceptance Check 7B: Stock Detail hides tracked-calls card when symbol has 0 calls',
    `TCS calls count: ${tcsCalls.length} (Card will not render)`
  );

  // ----------------------------------------------------
  // CHECK 7: Corrupt localStorage Recovery
  // ----------------------------------------------------
  storage['investra_profiles_v1'] = 'INVALID_CORRUPT_JSON{{{';
  storage['investra_calls_v1'] = '{ "broken": [}';
  const recoveredProfiles = getProfiles();
  const recoveredCalls = getCalls();
  report(
    Array.isArray(recoveredProfiles) && recoveredProfiles.length === 0 &&
    Array.isArray(recoveredCalls) && recoveredCalls.length === 0,
    'Acceptance Check 8: Corrupt localStorage recovers safely without white screen',
    'Both profiles and calls return [] on corrupt JSON'
  );

  // ----------------------------------------------------
  // CLEANUP: Clean all test data so repository starts pristine
  // ----------------------------------------------------
  clearAllProfiles();
  clearAllCalls();
  report(
    getProfiles().length === 0 && getCalls().length === 0,
    'Cleanup: All test profiles and calls completely deleted',
    'LocalStorage is clean and pristine'
  );

  console.log('\n====================================================');
  console.log(`Results: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} acceptance checks.`);
  console.log('====================================================');

  if (failCount > 0) {
    process.exit(1);
  } else {
    console.log('🎉 ALL ACCEPTANCE CHECKS VERIFIED SUCCESSFULLY!\n');
  }
}

runAcceptanceChecks().catch((err) => {
  console.error('Test Suite Error:', err);
  process.exit(1);
});
