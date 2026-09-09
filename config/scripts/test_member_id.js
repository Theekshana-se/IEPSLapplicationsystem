const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const connectDB = require('../config/db');
const Member = require('../models/Member');
const MemberCategory = require('../models/MemberCategory');
const generateMembershipId = require('../utils/generateMembershipId');

async function runTest() {
    console.log('====================================================');
    console.log('   TEST 1: CATEGORY-BASED MEMBER NUMBERING SYSTEM   ');
    console.log('====================================================\n');

    console.log('1. Connecting to MongoDB Atlas...');
    await connectDB();
    console.log('   -> Database Connected Successfully.\n');

    console.log('2. Checking Member Categories in Database:');
    const categories = await MemberCategory.find().lean();
    categories.forEach(cat => {
        console.log(`   - [${cat.prefix || 'M'}] ${cat.name.padEnd(20)} | Example: ${cat.prefix || 'M'}-011250`);
    });
    console.log('');

    console.log('3. Testing generateMembershipId for required categories:');
    const testCases = [
        { name: 'Member', expectedPrefix: 'M', example: 'M-011250' },
        { name: 'Corporate Member', expectedPrefix: 'C', example: 'C-011251' },
        { name: 'Associate Member', expectedPrefix: 'A', example: 'A-011252' },
        { name: 'Student Member', expectedPrefix: 'S', example: 'S-011253' },
        { name: 'Fellow Member', expectedPrefix: 'F', example: 'F-011254' }
    ];

    let allPassed = true;

    for (const tc of testCases) {
        const generatedId = await generateMembershipId(tc.name);
        const formatRegex = new RegExp(`^${tc.expectedPrefix}-\\d{6}$`);
        const isValid = formatRegex.test(generatedId);

        if (!isValid) allPassed = false;

        console.log(`   * Category: ${tc.name.padEnd(18)} -> Generated ID: ${generatedId.padEnd(12)} [${isValid ? 'PASS' : 'FAIL'}] (Target: ${tc.example})`);
    }

    console.log('\n4. Verifying ID Format Specifications:');
    console.log('   - Prefix format: 1 letter category indicator followed by a hyphen (-)');
    console.log('   - Number format: 6-digit zero-padded sequential number (e.g. 000030)');
    console.log('   - Regex test: ^[A-Z]-\\d{6}$');

    console.log('\n5. Checking Highest Existing IDs in Database:');
    for (const prefix of ['M', 'C', 'A', 'S', 'F']) {
        const regex = new RegExp(`^${prefix}-?\\d+`, 'i');
        const count = await Member.countDocuments({ membershipId: { $regex: regex } });
        console.log(`   - Prefix [${prefix}]: ${count} existing members found in database.`);
    }

    console.log('\n====================================================');
    if (allPassed) {
        console.log('   RESULT: ALL MEMBER NUMBERING TESTS PASSED!       ');
    } else {
        console.log('   RESULT: SOME TESTS FAILED!                       ');
    }
    console.log('====================================================\n');

    process.exit(allPassed ? 0 : 1);
}

runTest().catch(err => {
    console.error('Test execution error:', err);
    process.exit(1);
});
