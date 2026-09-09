const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');

async function runTest() {
    console.log('====================================================');
    console.log('   TEST 3: EVENTS MODULE & CERTIFICATES FLOW        ');
    console.log('====================================================\n');

    console.log('1. Connecting to Database...');
    await connectDB();
    console.log('   -> Database Connected Successfully.\n');

    console.log('2. Querying Existing Events in System:');
    const events = await Event.find().lean();
    console.log(`   Total events found: ${events.length}`);
    const typesCount = {};
    events.forEach(e => {
        typesCount[e.eventType] = (typesCount[e.eventType] || 0) + 1;
        console.log(`   - [${e.eventType.padEnd(14)}] "${e.title}" | Paid: ${e.isPaid ? 'LKR ' + e.fee : 'Free'}`);
    });
    console.log('\n   Event Types Summary:', JSON.stringify(typesCount));

    console.log('\n3. Creating a New Test Event (Paid Workshop with Certificate)...');
    const testEvent = await Event.create({
        title: 'IEPSL Carbon Accounting & ESG Workshop (Console Test)',
        eventType: 'paid_workshop',
        category: 'Professional Workshop',
        description: 'Hands-on console automated test for paid workshop registration and certificate.',
        content: 'Comprehensive testing of registration flow, payment tracking, attendance marking, and certificate generation.',
        startDate: new Date(Date.now() + 86400000 * 7), // 7 days from now
        endDate: new Date(Date.now() + 86400000 * 8),
        registrationDeadline: new Date(Date.now() + 86400000 * 5),
        locationType: 'online',
        venueOrLink: 'https://zoom.us/j/test-meeting-console',
        isPaid: true,
        fee: 3500,
        currency: 'LKR',
        certificateAvailable: true,
        status: 'published',
        organizer: 'IEPSL Secretariat'
    });
    console.log(`   -> [PASS] Event Created! ID: ${testEvent._id}, Title: "${testEvent.title}"`);

    console.log('\n4. Registering a Participant for the Event...');
    const testReg = await EventRegistration.create({
        event: testEvent._id,
        participant: {
            fullName: 'Dr. Kasun Wickramasinghe',
            email: 'kasun.test@iepsl.lk',
            phone: '+94771234567',
            nicNumber: '198512345678',
            organization: 'Central Environmental Authority',
            designation: 'Senior Environmental Officer',
            isMember: true,
            membershipId: 'M-000030'
        },
        registrationStatus: 'confirmed',
        paymentStatus: 'paid',
        paymentMethod: 'gateway',
        amountPaid: 3500,
        attendance: 'registered'
    });
    console.log(`   -> [PASS] Participant Registered! Reg ID: ${testReg._id}, Status: ${testReg.registrationStatus}`);

    console.log('\n5. Marking Attendance...');
    testReg.attendance = 'attended';
    testReg.attendedAt = new Date();
    await testReg.save();
    console.log(`   -> [PASS] Attendance Updated: Status = "${testReg.attendance}", Attended At = ${testReg.attendedAt.toISOString()}`);

    console.log('\n6. Generating & Issuing Participation Certificate...');
    const certYear = new Date().getFullYear();
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const certId = `IEPSL-CERT-${certYear}-${randomCode}`;

    testReg.certificateIssued = true;
    testReg.certificateId = certId;
    testReg.certificateIssuedAt = new Date();
    await testReg.save();
    console.log(`   -> [PASS] Certificate Issued! ID: ${certId}`);
    console.log(`   -> Verification URL: http://localhost:5173/certificate/${certId}`);

    console.log('\n7. Verifying Certificate Query in Database:');
    const verified = await EventRegistration.findOne({ certificateId: certId }).populate('event').lean();
    if (verified && verified.certificateId === certId) {
        console.log(`   -> [PASS] Verified Certificate record for "${verified.participant.fullName}" for event "${verified.event.title}"`);
    } else {
        throw new Error('Certificate verification query failed!');
    }

    console.log('\n8. Cleaning up test event & registration records...');
    await EventRegistration.deleteOne({ _id: testReg._id });
    await Event.deleteOne({ _id: testEvent._id });
    console.log('   -> [PASS] Test records cleaned up successfully.');

    console.log('\n====================================================');
    console.log('   RESULT: EVENTS & CERTIFICATE TESTS PASSED!       ');
    console.log('====================================================\n');

    process.exit(0);
}

runTest().catch(err => {
    console.error('Events test execution error:', err);
    process.exit(1);
});
