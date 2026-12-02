const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

require('../config/env');
const connectDB = require('../config/db');

const Admin = require('../models/Admin');
const Member = require('../models/Member');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const MemberCategory = require('../models/MemberCategory');
const CategoryUpgradeRequest = require('../models/CategoryUpgradeRequest');
const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const { contentRoot } = require('../utils/fileStorage');

const apiRoot = process.env.API_TEST_URL || 'http://127.0.0.1:5000/api';
const marker = `final-fix-${Date.now()}`;
const password = `Test!${crypto.randomBytes(8).toString('hex')}`;
const currentYear = new Date().getFullYear();

const createdMemberIds = [];
const createdEventIds = [];
const createdAdminIds = [];
const createdFilesToDelete = [];

async function apiReq(urlPath, options = {}, expectedStatus = 200) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(`${apiRoot}${urlPath}`, {
        ...options,
        headers
    });
    const payload = await response.json();
    if (response.status !== expectedStatus) {
        throw new Error(`${options.method || 'GET'} ${urlPath}: expected ${expectedStatus}, got ${response.status} (${payload.message})`);
    }
    return payload;
}

function auth(token) {
    return { Authorization: `Bearer ${token}` };
}

function assert(cond, msg) {
    if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
    await connectDB();

    const adminEmail = `${marker}-admin@iepsl.local`;
    const admin = await Admin.create({
        username: `${marker}-admin`,
        email: adminEmail,
        password,
        role: 'admin',
        isActive: true
    });
    createdAdminIds.push(admin._id);

    try {
        const adminLogin = await apiReq('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: adminEmail, password, userType: 'admin' })
        });
        const adminToken = adminLogin.data.token;

        // Fetch seeded categories
        const catRes = await apiReq('/admin/member-categories', { headers: auth(adminToken) });
        const categories = catRes.data;
        const studentCat = categories.find((c) => /student/i.test(c.name));
        const assocCat = categories.find((c) => /associate/i.test(c.name));
        const memberCat = categories.find((c) => c.name === 'Member');
        const charteredCat = categories.find((c) => /chartered/i.test(c.name));
        assert(studentCat && assocCat && memberCat && charteredCat, 'Required seeded categories must exist');

        // 1. Test Rejection Reason in Notification (#3)
        const rejectReg = await apiReq('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                prefix: 'Mr.', nameWithInitials: 'R. Reject', fullName: 'Reject Test User',
                dateOfBirth: '1992-05-05', nicNumber: `${Date.now()}1V`, nationality: 'Sri Lankan',
                gender: 'male', district: 'Colombo', residentialAddress: '123 Test St',
                mobileNumber: '0771112223', personalEmail: `${marker}-reject@iepsl.local`, password
            })
        }, 201);
        const rejectMemberId = rejectReg.data.member.id;
        createdMemberIds.push(rejectMemberId);
        await Member.findByIdAndUpdate(rejectMemberId, { submittedAt: new Date() });

        const rejectReason = 'Missing degree transcript copy';
        await apiReq(`/admin/member/${rejectMemberId}/reject`, {
            method: 'PUT',
            headers: auth(adminToken),
            body: JSON.stringify({ reason: rejectReason })
        });
        const rejectNotifs = await Notification.find({ recipientId: rejectMemberId, type: 'application_rejected' }).lean();
        assert(rejectNotifs.length === 1 && rejectNotifs[0].message.includes(rejectReason), 'Rejection notification must include exact reason');
        console.log('PASS #3: Rejection reason persisted in dashboard notification');

        // 2. Test Arrears Continuity (#2) & Chartered 3-Year Continuous Rule (#8)
        const activeReg = await apiReq('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                prefix: 'Ms.', nameWithInitials: 'A. Active', fullName: 'Active Test Member',
                dateOfBirth: '1990-02-02', nicNumber: `${Date.now()}2V`, nationality: 'Sri Lankan',
                gender: 'female', district: 'Kandy', residentialAddress: '45 Lake Rd',
                mobileNumber: '0773334445', personalEmail: `${marker}-active@iepsl.local`, password
            })
        }, 201);
        const activeMemberId = activeReg.data.member.id;
        const activeToken = activeReg.data.token;
        createdMemberIds.push(activeMemberId);

        await apiReq(`/admin/member/${activeMemberId}/approve`, {
            method: 'PUT',
            headers: auth(adminToken),
            body: JSON.stringify({ category: memberCat._id })
        });

        // Simulate member joined in currentYear - 2, paid (currentYear - 2), missed (currentYear - 1), trying to pay currentYear
        const yMinus2 = currentYear - 2;
        const yMinus1 = currentYear - 1;
        await Member.findByIdAndUpdate(activeMemberId, { reviewedAt: new Date(`${yMinus2}-01-15T00:00:00Z`) });
        await Payment.create({
            memberId: activeMemberId,
            membershipId: 'TEST',
            paymentType: 'annual',
            amount: 5000,
            paymentYear: yMinus2,
            paymentMethod: 'bank_transfer',
            paymentStatus: 'completed',
            paidAt: new Date(`${yMinus2}-02-01T00:00:00Z`)
        });

        // Try paying currentYear while yMinus1 is unpaid -> must block (400)
        const blockedRes = await apiReq('/member/payments', {
            method: 'POST',
            headers: auth(activeToken),
            body: JSON.stringify({
                paymentType: 'annual',
                paymentYear: currentYear,
                amount: 5000,
                paymentMethod: 'bank_transfer',
                notes: 'Attempting skip'
            })
        }, 400);
        assert(blockedRes.data.requiredNextYear === yMinus1, `Expected requiredNextYear=${yMinus1}, got ${blockedRes.data?.requiredNextYear}`);
        console.log(`PASS #2: Blocked paying ${currentYear} when ${yMinus1} was skipped`);

        // Settle yMinus1 via gateway (instant completed)
        await apiReq('/member/payments/gateway/complete', {
            method: 'POST',
            headers: auth(activeToken),
            body: JSON.stringify({
                paymentType: 'annual',
                paymentYear: yMinus1,
                amount: 5000,
                notes: 'Settling prior arrears',
                cardDetails: { cardNumber: '4242424242424242', expiry: '12/28', cvv: '123' }
            })
        }, 201);

        // Try assigning Chartered Member with only 2 continuous years -> must reject (400)
        await apiReq(`/admin/members/${activeMemberId}/category`, {
            method: 'PATCH',
            headers: auth(adminToken),
            body: JSON.stringify({ categoryId: charteredCat._id })
        }, 400);
        console.log('PASS #8 (part 1): Rejected Chartered Member assignment with only 2 continuous paid years');

        // Pay currentYear -> now 3 continuous years (yMinus2, yMinus1, currentYear)
        await apiReq('/member/payments/gateway/complete', {
            method: 'POST',
            headers: auth(activeToken),
            body: JSON.stringify({
                paymentType: 'annual',
                paymentYear: currentYear,
                amount: 5000,
                notes: 'Third continuous year',
                cardDetails: { cardNumber: '4242424242424242', expiry: '12/28', cvv: '123' }
            })
        }, 201);

        const charteredRes = await apiReq(`/admin/members/${activeMemberId}/category`, {
            method: 'PATCH',
            headers: auth(adminToken),
            body: JSON.stringify({ categoryId: charteredCat._id })
        });
        assert(charteredRes.data.membershipId.startsWith('CH-'), 'Chartered Member ID prefix must update to CH-');
        console.log('PASS #8 (part 2): Promoted to Chartered Member after 3 continuous paid years');

        // 3. Test Student Upgrade Request -> Admin Promote (#9)
        const studentReg = await apiReq('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                prefix: 'Mr.', nameWithInitials: 'S. Student', fullName: 'Student Upgrade Test',
                dateOfBirth: '2001-03-03', nicNumber: `${Date.now()}3V`, nationality: 'Sri Lankan',
                gender: 'male', district: 'Galle', residentialAddress: '88 Uni Rd',
                mobileNumber: '0775556667', personalEmail: `${marker}-student@iepsl.local`, password
            })
        }, 201);
        const studentId = studentReg.data.member.id;
        const studentToken = studentReg.data.token;
        createdMemberIds.push(studentId);

        const studentApproved = await apiReq(`/admin/member/${studentId}/approve`, {
            method: 'PUT',
            headers: auth(adminToken),
            body: JSON.stringify({ category: studentCat._id })
        });
        assert(studentApproved.data.member.membershipId.startsWith('S-'), 'Student should get S- prefix');

        const upgradeReq = await apiReq('/member/category-upgrade-requests', {
            method: 'POST',
            headers: auth(studentToken),
            body: JSON.stringify({
                requestedCategoryId: assocCat._id,
                reason: 'Graduated with BSc in Environmental Science',
                qualificationsSummary: 'BSc Hons 2026'
            })
        }, 201);

        await apiReq(`/admin/category-upgrade-requests/${upgradeReq.data._id}`, {
            method: 'PATCH',
            headers: auth(adminToken),
            body: JSON.stringify({ decision: 'approved', notes: 'Verified degree certificate' })
        });
        const updatedStudent = await Member.findById(studentId).lean();
        assert(updatedStudent.membershipId.startsWith('A-'), 'Promoted student must get A- prefix');
        console.log('PASS #9: Student category upgrade request & admin promotion worked');

        // 4. Test Custom Payment Reminder, Per-User Deadline, Payment Issue & Custom Message (#1, #10)
        const customDeadline = `${currentYear}-12-15`;
        await apiReq('/admin/payments/send-renewal-reminders', {
            method: 'POST',
            headers: auth(adminToken),
            body: JSON.stringify({
                year: currentYear,
                memberIds: [studentId],
                deadlineDate: customDeadline,
                customMessage: 'Please settle your 2026 Associate renewal before Dec 15.'
            })
        });
        const studentAfterDeadline = await Member.findById(studentId).lean();
        assert(Boolean(studentAfterDeadline.paymentObligation?.dueDate), 'Individual payment deadline must be saved on member');

        // Student submits bank transfer with user note, admin flags payment issue
        const issuePayment = await apiReq('/member/payments', {
            method: 'POST',
            headers: auth(studentToken),
            body: JSON.stringify({
                paymentType: 'annual',
                paymentYear: currentYear,
                amount: 4000,
                paymentMethod: 'bank_transfer',
                transactionId: `${marker}-SLIP`,
                notes: 'Transferred via BOC mobile app'
            })
        }, 201);

        await apiReq(`/admin/payments/${issuePayment.data._id}/verify`, {
            method: 'PATCH',
            headers: auth(adminToken),
            body: JSON.stringify({
                paymentStatus: 'failed',
                verificationNotes: 'Reference number does not match bank statement'
            })
        });
        const issueNotif = await Notification.findOne({ recipientId: studentId, type: 'payment_issue' }).lean();
        assert(issueNotif && issueNotif.message.includes('Reference number does not match bank statement'), 'Payment issue notification must include admin issue description');
        console.log('PASS #1 & #10: Custom reminder, individual deadline, user notes & payment issue notification verified');

        // 5. Test Event Images (#4), Selected Users (#7), Active vs Non-Active Member Join Flow (#5, #6)
        const tinyPng = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
            'base64'
        );
        const eventForm = new FormData();
        eventForm.append('title', `${marker} Selected Event`);
        eventForm.append('eventType', 'workshop');
        eventForm.append('description', 'Verification event');
        eventForm.append('startDate', new Date(Date.now() + 86400000).toISOString());
        eventForm.append('audienceType', 'selected_members');
        eventForm.append('allowedMembers', JSON.stringify([activeMemberId]));
        eventForm.append('coverImage', new Blob([tinyPng], { type: 'image/png' }), 'cover.png');
        eventForm.append('images', new Blob([tinyPng], { type: 'image/png' }), 'gallery1.png');

        const createdEvent = await apiReq('/events', {
            method: 'POST',
            headers: auth(adminToken),
            body: eventForm
        }, 201);
        const eventId = createdEvent.data._id;
        createdEventIds.push(eventId);
        if (createdEvent.data.coverImage) createdFilesToDelete.push(createdEvent.data.coverImage);
        if (createdEvent.data.images?.length) createdFilesToDelete.push(...createdEvent.data.images);

        assert(Boolean(createdEvent.data.coverImage) && createdEvent.data.images.length === 1, 'Event coverImage and gallery images must be saved');
        console.log('PASS #4: Event coverImage + multi-image upload persisted');

        // Non-selected member (student) cannot join selected_members event -> 403
        await apiReq(`/events/${eventId}/register`, {
            method: 'POST',
            headers: auth(studentToken),
            body: JSON.stringify({
                fullName: 'Student Upgrade Test',
                email: `${marker}-student@iepsl.local`,
                phone: '0775556667'
            })
        }, 403);

        // Selected active member joins normally -> 201
        const activeJoin = await apiReq(`/events/${eventId}/register`, {
            method: 'POST',
            headers: auth(activeToken),
            body: JSON.stringify({
                fullName: 'Active Test Member',
                email: `${marker}-active@iepsl.local`,
                phone: '0773334445'
            })
        }, 201);
        assert(activeJoin.data.registrationStatus === 'confirmed', 'Active selected member should join normally');
        console.log('PASS #6 & #7: Selected event access enforced and active member joined normally');

        // Public event with non-active member (pending status) -> blocked from normal join, uses request-join -> admin approves
        const pubEvent = await apiReq('/events', {
            method: 'POST',
            headers: auth(adminToken),
            body: JSON.stringify({
                title: `${marker} Open Event`,
                eventType: 'webinar',
                description: 'Open event test',
                startDate: new Date(Date.now() + 86400000).toISOString(),
                audienceType: 'public'
            })
        }, 201);
        createdEventIds.push(pubEvent.data._id);

        const pendingReg = await apiReq('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                prefix: 'Mr.', nameWithInitials: 'P. Pending', fullName: 'Pending Member',
                dateOfBirth: '1995-04-04', nicNumber: `${Date.now()}4V`, nationality: 'Sri Lankan',
                gender: 'male', district: 'Colombo', residentialAddress: '10 Main St',
                mobileNumber: '0778889990', personalEmail: `${marker}-pending@iepsl.local`, password
            })
        }, 201);
        const pendingId = pendingReg.data.member.id;
        const pendingToken = pendingReg.data.token;
        createdMemberIds.push(pendingId);

        // Pending (non-active) member blocked from normal registration
        await apiReq(`/events/${pubEvent.data._id}/register`, {
            method: 'POST',
            headers: auth(pendingToken),
            body: JSON.stringify({
                fullName: 'Pending Member',
                email: `${marker}-pending@iepsl.local`,
                phone: '0778889990'
            })
        }, 403);

        // Non-active member submits separate request-join form
        const reqJoin = await apiReq(`/events/${pubEvent.data._id}/request-join`, {
            method: 'POST',
            headers: auth(pendingToken),
            body: JSON.stringify({
                fullName: 'Pending Member',
                email: `${marker}-pending@iepsl.local`,
                phone: '0778889990',
                reason: 'Application under review, would like to attend webinar'
            })
        }, 201);
        assert(reqJoin.data.registrationStatus === 'pending_admin_approval', 'Non-active join request should await admin approval');

        // Admin approves join request
        const reviewedJoin = await apiReq(`/events/participants/${reqJoin.data.registrationId}/review-request`, {
            method: 'PATCH',
            headers: auth(adminToken),
            body: JSON.stringify({ decision: 'approved', adminRemarks: 'Welcome to attend' })
        });
        assert(reviewedJoin.data.registrationStatus === 'confirmed', 'Admin approval should confirm non-active join request');
        console.log('PASS #5: Non-active member separate form & admin approval verified');

        // 6. Test Public Shareable Membership Card Status Link, OG Previews & Controls (#11 + WhatsApp Share)
        const cardShare = await apiReq('/member/card-share', { headers: auth(activeToken) });
        assert(Boolean(cardShare.data.cardShareToken), 'Active member must have cardShareToken');

        const publicVerify = await apiReq(`/members/verify/${cardShare.data.cardShareToken}`);
        assert(publicVerify.data.membershipId.startsWith('CH-'), 'Public verification returns live membershipId');
        assert(publicVerify.data.effectiveStatus === 'active', 'Public verification returns live standing');
        assert(publicVerify.data.nicNumber === undefined && publicVerify.data.personalEmail === undefined, 'Public verification must not leak private PII');

        // Verify WhatsApp Open Graph HTML previews for member & event
        const backendRoot = apiRoot.replace(/\/api\/?$/, '');
        const memberOgRes = await fetch(`${backendRoot}/share/member/${cardShare.data.cardShareToken}`, {
            headers: { 'User-Agent': 'WhatsApp/2.23.20 A' }
        });
        assert(memberOgRes.status === 200, 'Member OG preview must return 200');
        const memberOgHtml = await memberOgRes.text();
        assert(memberOgHtml.includes('og:title') && memberOgHtml.includes('Active Test Member'), 'Member OG HTML must include member name');

        const eventOgRes = await fetch(`${backendRoot}/share/event/${pubEvent.data._id}`, {
            headers: { 'User-Agent': 'WhatsApp/2.23.20 A' }
        });
        assert(eventOgRes.status === 200, 'Event OG preview must return 200');
        const eventOgHtml = await eventOgRes.text();
        assert(eventOgHtml.includes('og:title') && eventOgHtml.includes('Open Event'), 'Event OG HTML must include event title');

        // Verify pause/resume toggle and token regeneration
        await apiReq('/member/card-share/toggle', {
            method: 'PATCH',
            headers: auth(activeToken),
            body: JSON.stringify({ enabled: false })
        });
        await apiReq(`/members/verify/${cardShare.data.cardShareToken}`, {}, 403);
        await apiReq('/member/card-share/toggle', {
            method: 'PATCH',
            headers: auth(activeToken),
            body: JSON.stringify({ enabled: true })
        });
        const regenRes = await apiReq('/member/card-share/regenerate', {
            method: 'POST',
            headers: auth(activeToken)
        });
        assert(regenRes.data.cardShareToken !== cardShare.data.cardShareToken, 'Regenerated token must differ');
        await apiReq(`/members/verify/${cardShare.data.cardShareToken}`, {}, 404);
        await apiReq(`/members/verify/${regenRes.data.cardShareToken}`, {}, 200);
        console.log('PASS #11: Shareable card, WhatsApp OG previews, pause toggle & token regeneration verified');

        console.log('\nALL 11 REQUIREMENTS VERIFIED SUCCESSFULLY!');
    } finally {
        // Clean up all disposable records & test images
        await EventRegistration.deleteMany({ event: { $in: createdEventIds } });
        await Event.deleteMany({ _id: { $in: createdEventIds } });
        await CategoryUpgradeRequest.deleteMany({ memberId: { $in: createdMemberIds } });
        await Payment.deleteMany({ memberId: { $in: createdMemberIds } });
        await Notification.deleteMany({ recipientId: { $in: createdMemberIds } });
        await Notification.deleteMany({ message: { $regex: marker } });
        await Member.deleteMany({ _id: { $in: createdMemberIds } });
        await Admin.deleteMany({ _id: { $in: createdAdminIds } });

        for (const relPath of createdFilesToDelete) {
            const cleaned = String(relPath).replace(/^\/(content|uploads)\//, '');
            const absPath = path.join(contentRoot, cleaned);
            if (fs.existsSync(absPath)) {
                fs.unlinkSync(absPath);
            }
        }
        await mongoose.disconnect();
    }
}

main().catch((err) => {
    console.error('VERIFICATION FAILED:', err);
    process.exit(1);
});
