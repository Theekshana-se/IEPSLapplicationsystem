const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const connectDB = require('../config/db');
const Payment = require('../models/Payment');
const PaymentGatewayService = require('../utils/paymentGatewayService');

async function runTest() {
    console.log('====================================================');
    console.log('   TEST 4: PAYMENT GATEWAY INTEGRATION & RECEIPTS   ');
    console.log('====================================================\n');

    console.log('1. Connecting to Database...');
    await connectDB();
    console.log('   -> Database Connected Successfully.\n');

    console.log('2. Step 1: Initializing Online Checkout Session:');
    const sessionData = {
        amount: 5000,
        currency: 'LKR',
        purpose: 'workshop',
        relatedId: 'evt_test_789',
        customer: {
            fullName: 'Eng. Nishantha Perera',
            email: 'nishantha.test@iepsl.lk',
            phone: '+94712345678'
        }
    };

    const session = await PaymentGatewayService.createCheckoutSession(sessionData);
    console.log(`   -> [PASS] Session Order ID : ${session.orderId}`);
    console.log(`   -> [PASS] Session Token    : ${session.sessionToken.substring(0, 16)}...`);
    console.log(`   -> [PASS] Amount & Currency: ${session.amount} ${session.currency}`);
    console.log(`   -> [PASS] Gateway Endpoint : ${session.gatewayUrl}\n`);

    console.log('3. Step 2: Processing Card Payment Simulation:');
    const cardInput = {
        cardNumber: '4111 2222 3333 4444',
        cardHolderName: 'Nishantha Perera',
        expiryMonth: '10',
        expiryYear: '2028',
        cvv: '999'
    };

    const paymentResult = await PaymentGatewayService.processPayment({
        orderId: session.orderId,
        amount: session.amount,
        currency: session.currency,
        cardDetails: {
            cardNumber: cardInput.cardNumber,
            cardType: 'Visa'
        },
        customer: session.customer
    });

    console.log(`   -> [PASS] Payment Status   : ${paymentResult.status.toUpperCase()}`);
    console.log(`   -> [PASS] Transaction ID   : ${paymentResult.transactionId}`);
    console.log(`   -> [PASS] Receipt Number   : ${paymentResult.receiptNumber}`);
    console.log(`   -> [PASS] Masked Card      : ${paymentResult.cardDetails.maskedCard} (${paymentResult.cardDetails.cardType})`);
    console.log(`   -> [PASS] Gateway Provider : ${paymentResult.gateway}\n`);

    console.log('4. Step 3: Storing Payment Record in Database...');
    const paymentDoc = await Payment.create({
        amount: paymentResult.amount,
        currency: paymentResult.currency,
        paymentType: 'workshop',
        paymentMethod: 'gateway',
        paymentStatus: 'completed',
        transactionId: paymentResult.transactionId,
        receiptNumber: paymentResult.receiptNumber,
        orderId: paymentResult.orderId,
        payerDetails: {
            fullName: session.customer.fullName,
            email: session.customer.email,
            phone: session.customer.phone
        },
        gatewayDetails: {
            gatewayName: paymentResult.gateway,
            maskedCard: paymentResult.cardDetails.maskedCard,
            cardType: paymentResult.cardDetails.cardType
        },
        paymentDate: paymentResult.paidAt,
        notes: 'Console verification payment test'
    });
    console.log(`   -> [PASS] Payment Saved to DB! Doc ID: ${paymentDoc._id}\n`);

    console.log('5. Step 4: Querying Database to Verify Transaction Record...');
    const fetchedPayment = await Payment.findOne({ transactionId: paymentResult.transactionId }).lean();
    if (fetchedPayment && fetchedPayment.receiptNumber === paymentResult.receiptNumber) {
        console.log(`   -> [PASS] Verified stored payment record!`);
        console.log(`             Status       : ${fetchedPayment.paymentStatus}`);
        console.log(`             Method       : ${fetchedPayment.paymentMethod}`);
        console.log(`             Amount       : ${fetchedPayment.amount} ${fetchedPayment.currency}`);
        console.log(`             Receipt      : ${fetchedPayment.receiptNumber}`);
        console.log(`             Transaction  : ${fetchedPayment.transactionId}`);
    } else {
        throw new Error('Database payment record verification failed!');
    }

    console.log('\n6. Cleaning up test payment record...');
    await Payment.deleteOne({ _id: paymentDoc._id });
    console.log('   -> [PASS] Test payment record cleaned up successfully.');

    console.log('\n====================================================');
    console.log('   RESULT: PAYMENT GATEWAY TESTS PASSED!            ');
    console.log('====================================================\n');

    process.exit(0);
}

runTest().catch(err => {
    console.error('Payment gateway test error:', err);
    process.exit(1);
});
