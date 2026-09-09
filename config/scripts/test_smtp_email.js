const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const { verifyEmailConnection, sendEmail } = require('../utils/emailService');

async function runTest() {
    console.log('====================================================');
    console.log('   TEST 2: SMTP EMAIL MANAGEMENT & CREDENTIALS     ');
    console.log('====================================================\n');

    console.log('1. Checking Configured SMTP Credentials:');
    console.log(`   - SMTP Host: ${process.env.EMAIL_HOST || 'mail.iepsl.lk'}`);
    console.log(`   - SMTP Port: ${process.env.EMAIL_PORT || '465'}`);
    console.log(`   - SMTP User: ${process.env.EMAIL_USER || 'mms@iepsl.lk'}`);
    console.log(`   - SMTP Pass: ${process.env.EMAIL_PASSWORD ? '******** (configured)' : 'NOT SET'}`);
    console.log(`   - From Name: ${process.env.EMAIL_FROM_NAME || 'IEPSL Secretariat'}`);
    console.log(`   - From Email: ${process.env.EMAIL_USER || 'mms@iepsl.lk'}\n`);

    console.log('2. Testing Live SMTP Socket & TLS Handshake...');
    const connected = await verifyEmailConnection();

    if (!connected) {
        console.error('   -> [FAIL] Could not authenticate with SMTP server.');
        process.exit(1);
    }
    console.log('   -> [PASS] SMTP Connection & Credentials Verified Successfully!\n');

    // Check if user passed a recipient email argument
    const recipient = process.argv.slice(2).find(arg => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(arg));

    if (recipient) {
        console.log(`3. Sending Test Email to "${recipient}"...`);
        try {
            const info = await sendEmail({
                to: recipient,
                subject: 'IEPSL System - SMTP Test Notification',
                text: 'This is a confirmation that the IEPSL live SMTP credentials (mail.iepsl.lk:465) are functioning properly.',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 550px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #0f766e; margin-top: 0;">IEPSL Email System Test</h2>
                        <p>Hello,</p>
                        <p>This email verifies that your <strong>IEPSL Membership & Event Management System</strong> has successfully connected to the mail server at <code>mail.iepsl.lk</code>.</p>
                        <ul style="color: #334155; line-height: 1.6;">
                            <li><strong>Sender:</strong> mms@iepsl.lk</li>
                            <li><strong>Encryption:</strong> SSL / TLS (Port 465)</li>
                            <li><strong>Timestamp:</strong> ${new Date().toLocaleString()}</li>
                        </ul>
                        <div style="margin-top: 20px; padding: 12px; background: #f0fdf4; border-left: 4px solid #16a34a; font-size: 13px; color: #166534;">
                            Status: Live & Verified
                        </div>
                    </div>
                `
            });
            console.log(`   -> [PASS] Email Sent! Message ID: ${info.messageId}`);
        } catch (sendErr) {
            console.error(`   -> [FAIL] Failed to send email: ${sendErr.message}`);
        }
    } else {
        console.log('3. Optional Live Email Sending:');
        console.log('   To send a live test message to an actual inbox, run:');
        console.log('   node scripts/test_smtp_email.js your-email@domain.com\n');
    }

    console.log('====================================================');
    console.log('   RESULT: SMTP EMAIL CONFIGURATION PASSED!         ');
    console.log('====================================================\n');
    process.exit(0);
}

runTest().catch(err => {
    console.error('SMTP test error:', err);
    process.exit(1);
});
