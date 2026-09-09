const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const connectDB = require('../config/db');
const Member = require('../models/Member');
const bcrypt = require('bcryptjs');
const { sendEmail } = require('../utils/emailService');

async function seedAndTest() {
    console.log('====================================================');
    console.log('   SEEDING MEMBER & TESTING LIVE EMAIL DELIVERY    ');
    console.log('====================================================\n');

    console.log('1. Connecting to Database...');
    await connectDB();
    console.log('   -> Database Connected Successfully.\n');

    const email = 'nayanajiththeekshana40@gmail.com';

    console.log(`2. Seeding Member with Email: ${email}...`);
    // Clean any old records with this email
    await Member.deleteMany({ 'personalDetails.personalEmail': email });

    const hash = await bcrypt.hash('password123', 10);

    const newMember = await Member.create({
        personalDetails: {
            fullName: 'Theekshana Nayanajith',
            nameWithInitials: 'T. Nayanajith',
            personalEmail: email,
            mobileNumber: '0771234567',
            nicNumber: '199512345678',
            residentialAddress: 'No. 120, High Level Road, Colombo',
            dateOfBirth: new Date('1995-06-15'),
            district: 'Colombo',
            gender: 'male'
        },
        password: hash,
        status: 'pending',
        registrationProgress: 100,
        submittedAt: new Date()
    });

    console.log('   -> [PASS] Member created in database with "pending" status!');
    console.log(`             Doc ID : ${newMember._id}`);
    console.log(`             Name   : ${newMember.personalDetails.fullName}`);
    console.log(`             Email  : ${newMember.personalDetails.personalEmail}`);
    console.log(`             NIC    : ${newMember.personalDetails.nicNumber}`);
    console.log(`             Status : ${newMember.status}\n`);

    console.log('3. Sending Live Verification Email to nayanajiththeekshana40@gmail.com...');
    console.log('   - Server: mail.iepsl.lk:465 (SSL)');
    console.log('   - From  : mms@iepsl.lk\n');

    const result = await sendEmail({
        to: email,
        subject: 'IEPSL System - Live Email Delivery Confirmation',
        text: 'Hello Theekshana Nayanajith, this test email confirms that the IEPSL live SMTP mail service (mail.iepsl.lk) is successfully delivering emails to your address.',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;">
                <div style="text-align: center; margin-bottom: 20px;">
                    <h2 style="color: #0d9488; margin: 0;">Institute of Environmental Professionals Sri Lanka</h2>
                    <p style="color: #64748b; font-size: 14px; margin: 4px 0;">Members Management System</p>
                </div>
                <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border-left: 4px solid #0d9488;">
                    <h3 style="margin-top: 0; color: #1e293b;">Live Email Delivery Confirmed!</h3>
                    <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                        Hello <strong>Theekshana Nayanajith</strong>,
                    </p>
                    <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                        This email confirms that the <strong>IEPSL production SMTP mail server</strong> (<code>mail.iepsl.lk:465</code>) is active and successfully delivering notifications to your inbox.
                    </p>
                    <div style="background: #ffffff; padding: 12px; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 13px; color: #475569; margin: 12px 0;">
                        <div><strong>Sender:</strong> mms@iepsl.lk</div>
                        <div><strong>Recipient:</strong> ${email}</div>
                        <div><strong>Timestamp:</strong> ${new Date().toISOString()}</div>
                        <div><strong>Application Status:</strong> Pending Membership Application Seeded in System</div>
                    </div>
                </div>
                <p style="color: #64748b; font-size: 13px; margin-top: 20px;">
                    Your pending membership application is now visible in the Admin Portal under <strong>Pending Registrations</strong>.
                    When approved by an administrator, you will receive a second automated email with your official category-based Membership ID (e.g., M-XXXXXX).
                </p>
            </div>
        `
    });

    console.log(`   -> [PASS] Live email dispatched successfully!`);
    console.log(`             Message ID: ${result.messageId}\n`);

    console.log('====================================================');
    console.log('   MEMBER SEEDED & TEST EMAIL SENT SUCCESSFULLY!    ');
    console.log('====================================================\n');

    process.exit(0);
}

seedAndTest().catch(err => {
    console.error('Error during seeding or email sending:', err);
    process.exit(1);
});
