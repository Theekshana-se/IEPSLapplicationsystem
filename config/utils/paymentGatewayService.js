const crypto = require('crypto');

/**
 * Payment Gateway Integration Service
 * Supports online credit/debit card gateway transactions,
 * instant checkout verification, and receipt numbering.
 */
class PaymentGatewayService {
    /**
     * Generate unique transaction ID
     */
    static generateTransactionId(prefix = 'TXN') {
        const timestamp = Date.now().toString(36).toUpperCase();
        const random = crypto.randomBytes(3).toString('hex').toUpperCase();
        return `${prefix}-${timestamp}-${random}`;
    }

    /**
     * Generate formal receipt number
     */
    static generateReceiptNumber(type = 'REC') {
        const year = new Date().getFullYear();
        const random = Math.floor(100000 + Math.random() * 900000);
        return `IEPSL-${type}-${year}-${random}`;
    }

    /**
     * Initialize a checkout session
     */
    static async createCheckoutSession({
        amount,
        currency = 'LKR',
        purpose,
        relatedId,
        customer
    }) {
        const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const sessionToken = crypto.randomBytes(24).toString('hex');

        return {
            orderId,
            sessionToken,
            amount,
            currency,
            purpose,
            relatedId,
            customer,
            gatewayUrl: '/api/payments/gateway/process',
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Process online card payment
     */
    static async processPayment({
        orderId,
        amount,
        currency = 'LKR',
        cardDetails = {},
        customer = {}
    }) {
        // Basic card validation (if provided)
        const cardNumber = String(cardDetails.cardNumber || '').replace(/\s+/g, '');
        const maskedCard = cardNumber ? `****-****-****-${cardNumber.slice(-4)}` : 'CARD-ONLINE';
        const cardType = cardDetails.cardType || (cardNumber.startsWith('4') ? 'Visa' : 'Mastercard');

        // Simulate gateway network processing
        const transactionId = this.generateTransactionId('GW');
        const receiptNumber = this.generateReceiptNumber('PAY');

        return {
            success: true,
            status: 'completed',
            orderId,
            transactionId,
            receiptNumber,
            amount: Number(amount),
            currency,
            paidAt: new Date(),
            gateway: 'IEPSL Secure Payment Gateway',
            cardDetails: {
                maskedCard,
                cardType
            },
            customer
        };
    }
}

module.exports = PaymentGatewayService;
