const nodemailer = require('nodemailer');

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatReadableDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Create reusable transporter
const createTransporter = () => {
    const isPlaceholder =
        !process.env.EMAIL_HOST ||
        !process.env.EMAIL_USER ||
        !process.env.EMAIL_PASSWORD ||
        process.env.EMAIL_USER === 'your-email@gmail.com' ||
        process.env.EMAIL_PASSWORD === 'your-app-password';

    if (isPlaceholder) {
        throw new Error('Email service is not configured. Replace the placeholder EMAIL_USER and EMAIL_PASSWORD values.');
    }

    return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT) || 587,
        secure: String(process.env.EMAIL_PORT) === '465',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        }
    });
};

// Send email
const sendEmail = async (options) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `${process.env.EMAIL_FROM_NAME || 'IEPSL'} <${process.env.EMAIL_USER}>`,
            to: options.to,
            subject: options.subject,
            text: options.text,
            html: options.html
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent:', info.messageId);
        return info;
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
};

// Email templates
const emailTemplates = {
    welcome: (memberName) => ({
        subject: 'Welcome to IEPSL - Registration Received',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #008080;">Welcome to IEPSL!</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>Thank you for registering with the Institute of Environmental Professionals Sri Lanka (IEPSL).</p>
        <p>Your registration has been received and is currently under review by our team.</p>
        <p>You will receive an email notification once your application has been processed.</p>
        <p>If you have any questions, please don't hesitate to contact us.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    approved: (memberName, membershipId) => ({
        subject: 'IEPSL Membership Approved',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Congratulations! Your Membership is Approved</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>We are pleased to inform you that your IEPSL membership application has been approved!</p>
        <p><strong>Your Membership ID:</strong> ${escapeHtml(membershipId)}</p>
        <p>You can now access all member benefits and services.</p>
        <p>Login to your account to view and share your digital membership card and profile.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    rejected: (memberName, reason) => ({
        subject: 'IEPSL Membership Application Update',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #ef4444;">Membership Application Status</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>Thank you for your interest in IEPSL membership.</p>
        <p>After careful review, we regret to inform you that your application could not be approved at this time.</p>
        ${reason ? `<div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; margin: 16px 0;"><p style="margin: 0; color: #991b1b;"><strong>Reason:</strong> ${escapeHtml(reason)}</p></div>` : ''}
        <p>You can also view this update in your member portal dashboard and notifications.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    paymentReceived: (memberName, amount, receiptNumber, details = {}) => ({
        subject: `Payment Received${details.paymentYear ? ` (${details.paymentYear})` : ''} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #008080;">Payment Details Received</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>We have recorded your payment submission with the details below:</p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; padding: 16px; margin: 16px 0; border-radius: 6px;">
          <p style="margin: 4px 0;"><strong>Amount:</strong> LKR ${Number(amount || 0).toLocaleString()}</p>
          ${details.paymentYear ? `<p style="margin: 4px 0;"><strong>Membership Year:</strong> ${escapeHtml(details.paymentYear)}</p>` : ''}
          ${details.paymentType ? `<p style="margin: 4px 0;"><strong>Payment Type:</strong> ${escapeHtml(details.paymentType)}</p>` : ''}
          ${details.paymentMethod ? `<p style="margin: 4px 0;"><strong>Method:</strong> ${escapeHtml(String(details.paymentMethod).replace('_', ' '))}</p>` : ''}
          <p style="margin: 4px 0;"><strong>Reference / Receipt:</strong> ${escapeHtml(receiptNumber || details.transactionId || 'Pending Verification')}</p>
          ${details.paidAt ? `<p style="margin: 4px 0;"><strong>Payment Date:</strong> ${escapeHtml(formatReadableDate(details.paidAt))}</p>` : ''}
          ${details.notes ? `<p style="margin: 8px 0 0 0;"><strong>Member Note / Description:</strong> ${escapeHtml(details.notes)}</p>` : ''}
        </div>
        <p>Your payment is currently awaiting verification by our administration team.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    paymentVerified: (memberName, amount, paymentYear, details = {}) => ({
        subject: `IEPSL Payment Verified${paymentYear ? ` - ${paymentYear}` : ''}`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Payment Verified</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>Your payment of <strong>LKR ${Number(amount || 0).toLocaleString()}</strong> has been verified successfully.</p>
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 16px; margin: 16px 0; border-radius: 6px;">
          ${paymentYear ? `<p style="margin: 4px 0;"><strong>Membership Year:</strong> ${escapeHtml(paymentYear)}</p>` : ''}
          ${details.paymentMethod ? `<p style="margin: 4px 0;"><strong>Method:</strong> ${escapeHtml(String(details.paymentMethod).replace('_', ' '))}</p>` : ''}
          ${details.receiptNumber ? `<p style="margin: 4px 0;"><strong>Receipt Number:</strong> ${escapeHtml(details.receiptNumber)}</p>` : ''}
          ${details.transactionId ? `<p style="margin: 4px 0;"><strong>Transaction Ref:</strong> ${escapeHtml(details.transactionId)}</p>` : ''}
          ${details.notes ? `<p style="margin: 4px 0;"><strong>Your Description:</strong> ${escapeHtml(details.notes)}</p>` : ''}
          ${details.verificationNotes ? `<p style="margin: 4px 0;"><strong>Admin Note:</strong> ${escapeHtml(details.verificationNotes)}</p>` : ''}
        </div>
        <p>Thank you for keeping your membership in good standing.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    paymentIssue: ({ memberName, amount, paymentYear, paymentMethod, transactionId, receiptNumber, notes, issueDescription }) => ({
        subject: `Action Required: Payment Verification Issue${paymentYear ? ` (${paymentYear})` : ''} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #ef4444;">Payment Verification Issue</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>We reviewed your recent payment submission and found an issue that requires your attention before it can be approved.</p>
        <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 0 0 8px 0; color: #991b1b;"><strong>Issue Description from Admin:</strong></p>
          <p style="margin: 0; color: #7f1d1d;">${escapeHtml(issueDescription || 'Please check your payment proof and resubmit.')}</p>
        </div>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; padding: 16px; margin: 16px 0; border-radius: 6px;">
          <p style="margin: 4px 0;"><strong>Amount Submitted:</strong> LKR ${Number(amount || 0).toLocaleString()}</p>
          ${paymentYear ? `<p style="margin: 4px 0;"><strong>Membership Year:</strong> ${escapeHtml(paymentYear)}</p>` : ''}
          ${paymentMethod ? `<p style="margin: 4px 0;"><strong>Payment Method:</strong> ${escapeHtml(String(paymentMethod).replace('_', ' '))}</p>` : ''}
          ${transactionId ? `<p style="margin: 4px 0;"><strong>Transaction Ref:</strong> ${escapeHtml(transactionId)}</p>` : ''}
          ${receiptNumber ? `<p style="margin: 4px 0;"><strong>Receipt No:</strong> ${escapeHtml(receiptNumber)}</p>` : ''}
          ${notes ? `<p style="margin: 4px 0;"><strong>Your Submitted Note:</strong> ${escapeHtml(notes)}</p>` : ''}
        </div>
        <p>Please log in to your IEPSL Member Portal under <strong>My Payments</strong> to review and submit an updated payment.</p>
        <br>
        <p>Best regards,<br>IEPSL Finance & Administration</p>
      </div>
    `
    }),

    renewalReminder: (memberName, year, options = {}) => {
        const unpaidYears = Array.isArray(options.unpaidYears) && options.unpaidYears.length
            ? options.unpaidYears
            : [year];
        const deadlineFormatted = formatReadableDate(options.deadlineDate);
        const amountText = options.amount ? `LKR ${Number(options.amount).toLocaleString()}` : '';
        return {
            subject: `IEPSL Membership Payment Reminder${unpaidYears.length > 1 ? ` (${unpaidYears.join(', ')})` : ` for ${year}`}`,
            html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #f59e0b;">Membership Payment Reminder</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>This is a reminder regarding your pending IEPSL membership payment for <strong>${escapeHtml(unpaidYears.join(', '))}</strong>.</p>
        <div style="background: #fffbeb; border: 1px solid #fde68a; padding: 16px; margin: 16px 0; border-radius: 6px;">
          <p style="margin: 4px 0;"><strong>Years Due:</strong> ${escapeHtml(unpaidYears.join(', '))}</p>
          ${amountText ? `<p style="margin: 4px 0;"><strong>Estimated Amount Due:</strong> ${escapeHtml(amountText)}</p>` : ''}
          ${deadlineFormatted ? `<p style="margin: 4px 0; color: #b45309;"><strong>Payment Deadline:</strong> ${escapeHtml(deadlineFormatted)}</p>` : ''}
        </div>
        ${options.customMessage ? `<div style="background: #f0fdfa; border-left: 4px solid #0d9488; padding: 14px 16px; margin: 16px 0;"><p style="margin: 0 0 6px 0; font-weight: bold; color: #115e59;">Message from IEPSL Administration:</p><p style="margin: 0; color: #134e4a; white-space: pre-line;">${escapeHtml(options.customMessage)}</p></div>` : ''}
        <p>Please settle the earliest unpaid year first in your IEPSL Member Portal under <strong>My Payments</strong>.</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
        };
    },

    adminMemberMessage: ({ memberName, subject, message, deadlineDate }) => {
        const deadlineFormatted = formatReadableDate(deadlineDate);
        return {
            subject: subject || 'Message from IEPSL Administration',
            html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #008080;">${escapeHtml(subject || 'Message from IEPSL Administration')}</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <div style="background: #f9fafb; border-left: 4px solid #008080; padding: 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 0; white-space: pre-line; color: #1f2937;">${escapeHtml(message)}</p>
        </div>
        ${deadlineFormatted ? `<p><strong>Payment Deadline:</strong> <span style="color: #b45309;">${escapeHtml(deadlineFormatted)}</span></p>` : ''}
        <br>
        <p>Best regards,<br>IEPSL Administration</p>
      </div>
    `
        };
    },

    categoryUpgradeDecision: ({ memberName, decision, requestedCategoryName, newMembershipId, notes }) => ({
        subject: `Membership Category Upgrade ${decision === 'approved' ? 'Approved' : 'Update'} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${decision === 'approved' ? '#10b981' : '#ef4444'};">
          Membership Category Upgrade ${decision === 'approved' ? 'Approved' : 'Declined'}
        </h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        ${decision === 'approved'
            ? `<p>Congratulations! Your request to upgrade to <strong>${escapeHtml(requestedCategoryName)}</strong> has been approved.</p>
               ${newMembershipId ? `<p><strong>Your Updated Membership ID:</strong> ${escapeHtml(newMembershipId)}</p>` : ''}`
            : `<p>Your request to upgrade to <strong>${escapeHtml(requestedCategoryName)}</strong> was declined at this time.</p>`
        }
        ${notes ? `<div style="background: #f9fafb; border-left: 4px solid #6b7280; padding: 12px 16px; margin: 16px 0;"><p style="margin: 0;"><strong>Admin Remarks:</strong> ${escapeHtml(notes)}</p></div>` : ''}
        <br>
        <p>Best regards,<br>IEPSL Membership Committee</p>
      </div>
    `
    }),

    eventJoinRequestDecision: ({ participantName, eventTitle, decision, isPaid, fee, adminRemarks }) => ({
        subject: `Event Join Request ${decision === 'approved' ? 'Approved' : 'Declined'}: ${eventTitle} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${decision === 'approved' ? '#10b981' : '#ef4444'};">
          Event Join Request ${decision === 'approved' ? 'Approved' : 'Declined'}
        </h2>
        <p>Dear ${escapeHtml(participantName)},</p>
        ${decision === 'approved'
            ? `<p>Your request to join <strong>${escapeHtml(eventTitle)}</strong> has been approved by the IEPSL administration.</p>
               ${isPaid ? `<p>Please complete the event fee of <strong>LKR ${Number(fee || 0).toLocaleString()}</strong> to finalize your attendance.</p>` : '<p>Your registration is now confirmed.</p>'}`
            : `<p>Unfortunately, your request to join <strong>${escapeHtml(eventTitle)}</strong> could not be approved.</p>`
        }
        ${adminRemarks ? `<div style="background: #f9fafb; border-left: 4px solid #6b7280; padding: 12px 16px; margin: 16px 0;"><p style="margin: 0;"><strong>Admin Remarks:</strong> ${escapeHtml(adminRemarks)}</p></div>` : ''}
        <br>
        <p>Best regards,<br>IEPSL Events Directorate</p>
      </div>
    `
    }),

    accountActivation: (memberName, activationUrl) => ({
        subject: 'Activate Your IEPSL Member Account',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #008080;">Activate Your IEPSL Account</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>Your IEPSL member account is ready. Please set your password using the secure link below.</p>
        <p><a href="${activationUrl}" style="display: inline-block; background: #008080; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px;">Set Password</a></p>
        <p>This link will expire in 24 hours.</p>
        <p>If the button does not work, open this link in your browser:</p>
        <p style="word-break: break-all;">${activationUrl}</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    passwordReset: (memberName, resetUrl) => ({
        subject: 'Reset Your IEPSL Password',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #008080;">Reset Your IEPSL Password</h2>
        <p>Dear ${escapeHtml(memberName)},</p>
        <p>We received a request to reset your IEPSL account password.</p>
        <p><a href="${resetUrl}" style="display: inline-block; background: #008080; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px;">Reset Password</a></p>
        <p>This link will expire in 24 hours. If you did not request this, you can ignore this email.</p>
        <p>If the button does not work, open this link in your browser:</p>
        <p style="word-break: break-all;">${resetUrl}</p>
        <br>
        <p>Best regards,<br>IEPSL Team</p>
      </div>
    `
    }),

    eventRegistration: ({ participantName, eventTitle, eventType, startDate, venueOrLink, isPaid, fee, registrationStatus }) => ({
        subject: `${registrationStatus === 'pending_admin_approval' ? 'Join Request Received' : 'Registration Confirmed'}: ${eventTitle} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
        <h2 style="color: #008080; margin-top: 0;">${registrationStatus === 'pending_admin_approval' ? 'Event Join Request Submitted' : 'Event Registration Confirmed'}</h2>
        <p>Dear ${escapeHtml(participantName)},</p>
        <p>${registrationStatus === 'pending_admin_approval'
            ? 'Your special join request for the upcoming IEPSL event has been submitted for administrator review:'
            : 'Thank you for registering for the upcoming IEPSL event:'}</p>
        <div style="background: #f3f4f6; border-left: 4px solid #008080; padding: 16px; margin: 16px 0; border-radius: 4px;">
          <h3 style="margin: 0 0 8px 0; color: #111827;">${escapeHtml(eventTitle)}</h3>
          <p style="margin: 4px 0; color: #4b5563;"><strong>Type:</strong> ${escapeHtml(eventType ? eventType.toUpperCase().replace('_', ' ') : 'Event')}</p>
          <p style="margin: 4px 0; color: #4b5563;"><strong>Date & Time:</strong> ${new Date(startDate).toLocaleString()}</p>
          <p style="margin: 4px 0; color: #4b5563;"><strong>Location / Access:</strong> ${escapeHtml(venueOrLink || 'To be communicated')}</p>
          ${isPaid ? `<p style="margin: 4px 0; color: #4b5563;"><strong>Fee:</strong> LKR ${Number(fee || 0).toLocaleString()} (${registrationStatus === 'confirmed' ? 'Paid' : 'Pending'})</p>` : '<p style="margin: 4px 0; color: #10b981;"><strong>Participation:</strong> Free</p>'}
        </div>
        <p>${registrationStatus === 'pending_admin_approval' ? 'You will be notified once an administrator reviews your request.' : 'We look forward to your active participation.'}</p>
        <br>
        <p>Best regards,<br>IEPSL Events Directorate</p>
      </div>
    `
    }),

    eventCertificate: ({ participantName, eventTitle, certificateId, certificateUrl }) => ({
        subject: `Your Certificate of Participation: ${eventTitle} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
        <h2 style="color: #10b981; margin-top: 0;">Certificate of Participation Issued</h2>
        <p>Dear ${escapeHtml(participantName)},</p>
        <p>Congratulations! Your official Certificate of Participation for <strong>${escapeHtml(eventTitle)}</strong> is now available.</p>
        <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 0 0 8px 0; color: #065f46;"><strong>Certificate ID:</strong> ${escapeHtml(certificateId)}</p>
          <p style="margin: 0; color: #047857;">Issued by the Institute of Environmental Professionals Sri Lanka (IEPSL).</p>
        </div>
        ${certificateUrl ? `<p style="margin: 20px 0;"><a href="${certificateUrl}" style="display: inline-block; background: #008080; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">View & Download Certificate</a></p>` : ''}
        <p>You can also access this certificate anytime from your IEPSL Member Portal.</p>
        <br>
        <p>Best regards,<br>IEPSL Certification Directorate</p>
      </div>
    `
    }),

    eventPaymentReceipt: ({ participantName, eventTitle, amount, transactionId, receiptNumber }) => ({
        subject: `Payment Receipt: ${eventTitle} - IEPSL`,
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
        <h2 style="color: #008080; margin-top: 0;">Payment Confirmation & Receipt</h2>
        <p>Dear ${escapeHtml(participantName)},</p>
        <p>We have successfully processed your payment for <strong>${escapeHtml(eventTitle)}</strong>.</p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; padding: 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 4px 0;"><strong>Receipt No:</strong> ${escapeHtml(receiptNumber || transactionId)}</p>
          <p style="margin: 4px 0;"><strong>Amount Paid:</strong> LKR ${Number(amount || 0).toLocaleString()}</p>
          <p style="margin: 4px 0;"><strong>Transaction Ref:</strong> ${escapeHtml(transactionId)}</p>
          <p style="margin: 4px 0;"><strong>Status:</strong> Completed / Verified</p>
        </div>
        <p>Thank you for your payment. Your registration is confirmed.</p>
        <br>
        <p>Best regards,<br>IEPSL Finance Department</p>
      </div>
    `
    })
};

exports.sendWelcomeEmail = async (to, memberName) => {
    const template = emailTemplates.welcome(memberName);
    return await sendEmail({ to, ...template });
};

exports.sendApprovalEmail = async (to, memberName, membershipId) => {
    const template = emailTemplates.approved(memberName, membershipId);
    return await sendEmail({ to, ...template });
};

exports.sendRejectionEmail = async (to, memberName, reason) => {
    const template = emailTemplates.rejected(memberName, reason);
    return await sendEmail({ to, ...template });
};

exports.sendPaymentReceivedEmail = async (to, memberName, amount, receiptNumber, details = {}) => {
    const template = emailTemplates.paymentReceived(memberName, amount, receiptNumber, details);
    return await sendEmail({ to, ...template });
};

exports.sendPaymentVerifiedEmail = async (to, memberName, amount, paymentYear, details = {}) => {
    const template = emailTemplates.paymentVerified(memberName, amount, paymentYear, details);
    return await sendEmail({ to, ...template });
};

exports.sendPaymentIssueEmail = async (to, data) => {
    const template = emailTemplates.paymentIssue(data);
    return await sendEmail({ to, ...template });
};

exports.sendRenewalReminderEmail = async (to, memberName, year, options = {}) => {
    const template = emailTemplates.renewalReminder(memberName, year, options);
    return await sendEmail({ to, ...template });
};

exports.sendAdminCustomMessageEmail = async (to, data) => {
    const template = emailTemplates.adminMemberMessage(data);
    return await sendEmail({ to, ...template });
};

exports.sendCategoryUpgradeDecisionEmail = async (to, data) => {
    const template = emailTemplates.categoryUpgradeDecision(data);
    return await sendEmail({ to, ...template });
};

exports.sendEventJoinRequestDecisionEmail = async (to, data) => {
    const template = emailTemplates.eventJoinRequestDecision(data);
    return await sendEmail({ to, ...template });
};

exports.sendAccountActivationEmail = async (to, memberName, activationUrl) => {
    const template = emailTemplates.accountActivation(memberName, activationUrl);
    return await sendEmail({ to, ...template });
};

exports.sendPasswordResetEmail = async (to, memberName, resetUrl) => {
    const template = emailTemplates.passwordReset(memberName, resetUrl);
    return await sendEmail({ to, ...template });
};

exports.sendEventRegistrationEmail = async (to, data) => {
    const template = emailTemplates.eventRegistration(data);
    return await sendEmail({ to, ...template });
};

exports.sendEventCertificateEmail = async (to, data) => {
    const template = emailTemplates.eventCertificate(data);
    return await sendEmail({ to, ...template });
};

exports.sendEventPaymentReceiptEmail = async (to, data) => {
    const template = emailTemplates.eventPaymentReceipt(data);
    return await sendEmail({ to, ...template });
};

exports.sendEmail = sendEmail;

exports.verifyEmailConnection = async () => {
    const transporter = createTransporter();
    await transporter.verify();
    return true;
};
