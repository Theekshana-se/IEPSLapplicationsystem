const { spawn } = require('child_process');
const path = require('path');

const scripts = [
    { name: '1. Member Numbering System', file: 'test_member_id.js' },
    { name: '2. SMTP Email Management', file: 'test_smtp_email.js' },
    { name: '3. Events & Certificates', file: 'test_events.js' },
    { name: '4. Payment Gateway & Receipts', file: 'test_payment_gateway.js' },
    { name: '5. News & Publications', file: 'test_news.js' }
];

function runScript(script) {
    return new Promise((resolve) => {
        const fullPath = path.join(__dirname, script.file);
        const child = spawn('node', [fullPath], {
            cwd: path.resolve(__dirname, '..'),
            stdio: 'inherit'
        });

        child.on('close', (code) => {
            resolve({ name: script.name, code });
        });
    });
}

async function main() {
    console.log('#################################################################');
    console.log('   IEPSL FULL SYSTEM VERIFICATION SUITE - ALL 5 MODULES          ');
    console.log('#################################################################\n');

    const results = [];

    for (const script of scripts) {
        const res = await runScript(script);
        results.push(res);
        console.log('\n-----------------------------------------------------------------\n');
    }

    console.log('#################################################################');
    console.log('                      FINAL TEST SUMMARY                         ');
    console.log('#################################################################\n');

    let allOk = true;
    for (const r of results) {
        const passed = r.code === 0;
        if (!passed) allOk = false;
        console.log(`   ${passed ? '✅ [PASS]' : '❌ [FAIL]'} ${r.name}`);
    }

    console.log('\n#################################################################');
    if (allOk) {
        console.log('   🎉 ALL 5 SYSTEM MODULES VERIFIED & WORKING PERFECTLY!        ');
    } else {
        console.log('   ⚠️ SOME MODULES FAILED VERIFICATION. CHECK LOGS ABOVE.       ');
    }
    console.log('#################################################################\n');

    process.exit(allOk ? 0 : 1);
}

main();
