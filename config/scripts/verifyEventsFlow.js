require('../config/env');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const PaymentGatewayService = require('../utils/paymentGatewayService');

async function test() {
    await connectDB();
    const event = await Event.findOne({ eventType: 'paid_workshop' });
    console.log('Found event:', event.title);

    // Simulate gateway payment
    const paymentResult = await PaymentGatewayService.processPayment({
        orderId: EVT--,
        amount: event.fee,
        currency: 'LKR',
        customer: { fullName: 'Test Environmentalist', email: 'test.env@iepsl.local', phone: '0771234567' }
    });

    console.log('Payment processed:', paymentResult.transactionId, paymentResult.receiptNumber);

    // Clean any old test registration
    await EventRegistration.deleteMany({ 'participant.email': 'test.env@iepsl.local' });

    // Register
    const reg = await EventRegistration.create({
        event: event._id,
        participant: {
            fullName: 'Test Environmentalist',
            email: 'test.env@iepsl.local',
            phone: '0771234567',
            organization: 'Green Energy Lanka',
            designation: 'Sustainability Officer'
        },
        registrationStatus: 'confirmed',
        paymentStatus: 'paid',
        paymentMethod: 'gateway',
        amountPaid: event.fee,
        attendance: 'attended',
        attendedAt: new Date(),
        certificateIssued: true,
        certificateId: IEPSL-CERT-2026-9999,
        certificateIssuedAt: new Date()
    });

    console.log('Registered and issued certificate:', reg.certificateId);
    process.exit(0);
}

test().catch(err => {
    console.error(err);
    process.exit(1);
});
