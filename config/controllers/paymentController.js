const Member = require("../models/Member");
const Notification = require("../models/Notification");
const Payment = require("../models/Payment");
const EventRegistration = require("../models/EventRegistration");
const { createStoredFileRecord, normalizeStoredPath } = require("../utils/fileStorage");
const {
  sendPaymentReceivedEmail,
  sendPaymentVerifiedEmail,
  sendPaymentIssueEmail,
  sendRenewalReminderEmail,
  sendAdminCustomMessageEmail,
} = require("../utils/emailService");
const {
  buildRenewalOverview,
  summarizeMemberPayments,
} = require("../utils/paymentTracking");
const PaymentGatewayService = require("../utils/paymentGatewayService");

function isDeliverableEmail(email) {
  return Boolean(email && !String(email).toLowerCase().endsWith("@iepsl.local"));
}

function serializePayment(payment) {
  const plain =
    typeof payment.toObject === "function" ? payment.toObject() : { ...payment };

  if (plain.paymentProof) {
    plain.paymentProof = normalizeStoredPath(plain.paymentProof);
  }

  if (plain.paymentProofDetails?.path) {
    plain.paymentProofDetails = {
      ...plain.paymentProofDetails,
      path: normalizeStoredPath(plain.paymentProofDetails.path),
    };
  }

  return plain;
}

function parsePaymentYears(rawYears, fallbackYear) {
  let list = [];
  if (Array.isArray(rawYears)) {
    list = rawYears.map((y) => Number(y));
  } else if (typeof rawYears === "string" && rawYears.trim()) {
    try {
      const parsed = JSON.parse(rawYears);
      if (Array.isArray(parsed)) {
        list = parsed.map((y) => Number(y));
      } else {
        list = rawYears.split(",").map((y) => Number(y.trim()));
      }
    } catch {
      list = rawYears.split(",").map((y) => Number(y.trim()));
    }
  }

  list = list.filter((y) => Number.isInteger(y) && y >= 2000 && y <= 2100);
  if (list.length > 0) {
    return Array.from(new Set(list)).sort((a, b) => a - b);
  }

  const singleYear = Number(fallbackYear) || new Date().getFullYear();
  return [singleYear];
}

function validateSequentialYears(member, existingPayments, targetYears, paymentType) {
  if (!["annual", "renewal"].includes(paymentType)) {
    return { valid: true };
  }

  const maxTargetYear = Math.max(...targetYears);
  const summary = summarizeMemberPayments(member, existingPayments, maxTargetYear);
  const selectedSet = new Set(targetYears);

  // Every unpaid year earlier than any selected year must either already be paid/pending
  // OR included in the same multi-year settlement batch.
  const missingPriorYears = summary.unpaidYears.filter(
    (year) => year < maxTargetYear && !selectedSet.has(year)
  );

  if (missingPriorYears.length > 0) {
    const earliestMissing = missingPriorYears[0];
    return {
      valid: false,
      summary,
      requiredNextYear: earliestMissing,
      message: `Unpaid membership dues found for ${missingPriorYears.join(", ")} (LKR ${summary.annualFee.toLocaleString()}/year). Please pay ${earliestMissing} first before paying for ${maxTargetYear}.`,
    };
  }

  return { valid: true, summary };
}

exports.getPaymentSummary = async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const payments = await Payment.find().lean();
    const overview = await buildRenewalOverview(year);

    const totalReceived = payments
      .filter((payment) => payment.paymentStatus === "completed")
      .reduce((sum, payment) => sum + (payment.amount || 0), 0);

    const pendingVerifications = payments.filter(
      (payment) => payment.paymentStatus === "pending"
    ).length;

    res.status(200).json({
      success: true,
      data: {
        year,
        totalPayments: payments.length,
        totalReceived,
        pendingVerifications,
        currentYearCompleted: overview.completedCount,
        membersDueThisYear: overview.dueMembers.length,
        dueMembers: overview.dueMembers,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getPayments = async (req, res, next) => {
  try {
    const { status = "", year = "", search = "" } = req.query;
    const query = {};

    if (status) {
      query.paymentStatus = status;
    }

    if (year) {
      query.paymentYear = Number(year);
    }

    const payments = await Payment.find(query)
      .populate("memberId", "membershipId personalDetails.nameWithInitials personalDetails.fullName personalDetails.personalEmail")
      .populate("eventId", "title")
      .sort({ createdAt: -1 });

    const filteredPayments = payments.filter((payment) => {
      if (!search) {
        return true;
      }

      const haystack = [
        payment.membershipId,
        payment.memberId?.personalDetails?.nameWithInitials,
        payment.memberId?.personalDetails?.fullName,
        payment.memberId?.personalDetails?.personalEmail,
        payment.payerDetails?.fullName,
        payment.payerDetails?.email,
        payment.receiptNumber,
        payment.transactionId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(search.toLowerCase());
    });

    res.status(200).json({
      success: true,
      data: filteredPayments.map(serializePayment),
    });
  } catch (error) {
    next(error);
  }
};

exports.recordPayment = async (req, res, next) => {
  try {
    const member = await Member.findById(req.body.memberId);

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    const paymentProof = req.file ? await createStoredFileRecord(req.file) : null;
    const paymentYear = req.body.paymentYear ? Number(req.body.paymentYear) : undefined;
    const amount = Number(req.body.amount);
    const paymentStatus = req.body.paymentStatus || "pending";
    const notes = String(req.body.notes || "").trim();

    const payment = await Payment.create({
      memberId: member._id,
      membershipId: member.membershipId || req.body.membershipId || "N/A",
      paymentType: req.body.paymentType || "annual",
      amount,
      paymentYear,
      dueDate: paymentYear ? new Date(`${paymentYear}-12-31T00:00:00.000Z`) : undefined,
      currency: req.body.currency || "LKR",
      paymentMethod: req.body.paymentMethod || "bank_transfer",
      paymentStatus,
      transactionId: req.body.transactionId || "",
      receiptNumber: req.body.receiptNumber || "",
      paymentProof: paymentProof?.path || "",
      paymentProofDetails: paymentProof || undefined,
      paidAt: req.body.paidAt ? new Date(req.body.paidAt) : new Date(),
      recordedBy: req.user._id,
      notes,
    });

    await Notification.create({
      recipientId: member._id,
      recipientType: "member",
      type: paymentStatus === "completed" ? "payment_verified" : "payment_received",
      title: paymentStatus === "completed" ? "Payment Recorded & Verified" : "Payment Received",
      message: `Your payment of LKR ${amount.toLocaleString()}${paymentYear ? ` for ${paymentYear}` : ""} has been recorded${paymentStatus === "completed" ? " and verified" : " and is awaiting verification"}.${notes ? ` Note: ${notes}` : ""}`,
      metadata: {
        paymentId: payment._id,
        paymentYear,
        notes,
      },
    });

    if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
      if (paymentStatus === "completed") {
        sendPaymentVerifiedEmail(
          member.personalDetails.personalEmail,
          member.personalDetails.nameWithInitials,
          amount,
          paymentYear,
          {
            paymentMethod: payment.paymentMethod,
            receiptNumber: payment.receiptNumber,
            transactionId: payment.transactionId,
            notes,
          }
        ).catch((error) => console.error("Error sending payment verified email:", error));
      } else {
        sendPaymentReceivedEmail(
          member.personalDetails.personalEmail,
          member.personalDetails.nameWithInitials,
          amount,
          payment.receiptNumber || payment.transactionId || "Pending",
          {
            paymentYear,
            paymentType: payment.paymentType,
            paymentMethod: payment.paymentMethod,
            transactionId: payment.transactionId,
            paidAt: payment.paidAt,
            notes,
          }
        ).catch((error) => console.error("Error sending payment received email:", error));
      }
    }

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      data: serializePayment(payment),
    });
  } catch (error) {
    next(error);
  }
};

exports.recordMyPayment = async (req, res, next) => {
  try {
    if (req.userType !== "member") {
      return res.status(403).json({ success: false, message: "Only members can submit payments." });
    }

    const member = await Member.findById(req.user._id).populate(
      "category",
      "name prefix annualFee tier requiresConsecutiveYears"
    );
    if (!member) {
      return res.status(404).json({ success: false, message: "Member not found." });
    }

    const amount = Number(req.body.amount);
    const paymentType = req.body.paymentType || "annual";
    const targetYears = parsePaymentYears(req.body.years, req.body.paymentYear);
    const notes = String(req.body.notes || "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: "Enter a valid payment amount." });
    }

    for (const yr of targetYears) {
      if (yr < 2000 || yr > 2100) {
        return res.status(400).json({ success: false, message: "Enter a valid payment year." });
      }
    }

    const existingPayments = await Payment.find({ memberId: member._id }).lean();
    const seqCheck = validateSequentialYears(member, existingPayments, targetYears, paymentType);
    if (!seqCheck.valid) {
      return res.status(400).json({
        success: false,
        message: seqCheck.message,
        data: {
          requiredNextYear: seqCheck.requiredNextYear,
          unpaidYears: seqCheck.summary.unpaidYears,
          annualFee: seqCheck.summary.annualFee,
        },
      });
    }

    const paymentProof = req.file ? await createStoredFileRecord(req.file) : null;
    const perYearAmount = Number((amount / targetYears.length).toFixed(2));
    const batchGroupId = targetYears.length > 1 ? `BATCH-${Date.now()}` : undefined;
    const createdPayments = [];

    for (const yr of targetYears) {
      const payment = await Payment.create({
        memberId: member._id,
        membershipId: member.membershipId || "PENDING",
        paymentType,
        amount: perYearAmount,
        paymentYear: yr,
        dueDate: new Date(`${yr}-12-31T00:00:00.000Z`),
        currency: "LKR",
        paymentMethod: req.body.paymentMethod || "bank_transfer",
        paymentStatus: "pending",
        transactionId: req.body.transactionId || "",
        receiptNumber: req.body.receiptNumber || "",
        paymentProof: paymentProof?.path || "",
        paymentProofDetails: paymentProof || undefined,
        paidAt: req.body.paidAt ? new Date(req.body.paidAt) : new Date(),
        source: "member",
        submittedByMember: true,
        notes,
        metadata: batchGroupId ? { batchGroupId, coveredYears: targetYears, totalBatchAmount: amount } : undefined,
      });
      createdPayments.push(payment);
    }

    const primaryPayment = createdPayments[0];
    const yearsLabel = targetYears.join(", ");

    await Promise.all([
      Notification.create({
        recipientId: member._id,
        recipientType: "member",
        type: "payment_received",
        title: "Payment Submitted",
        message: `Your LKR ${amount.toLocaleString()} payment for ${yearsLabel} was submitted and is awaiting admin verification.${notes ? ` Description: ${notes}` : ""}`,
        metadata: { paymentId: primaryPayment._id, paymentYear: targetYears[0], coveredYears: targetYears, notes },
      }),
      Notification.create({
        recipientType: "admin",
        type: "payment_pending",
        title: "Payment Awaiting Verification",
        message: `${member.personalDetails.nameWithInitials} submitted an LKR ${amount.toLocaleString()} payment for ${yearsLabel}.${notes ? ` Note: ${notes}` : ""}`,
        metadata: { paymentId: primaryPayment._id, memberId: member._id, paymentYear: targetYears[0], coveredYears: targetYears, notes },
      }),
    ]);

    if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
      sendPaymentReceivedEmail(
        member.personalDetails.personalEmail,
        member.personalDetails.nameWithInitials,
        amount,
        primaryPayment.receiptNumber || primaryPayment.transactionId || "Pending",
        {
          paymentYear: yearsLabel,
          paymentType,
          paymentMethod: primaryPayment.paymentMethod,
          transactionId: primaryPayment.transactionId,
          paidAt: primaryPayment.paidAt,
          notes,
        }
      ).catch((error) => console.error("Error sending payment received email:", error));
    }

    res.status(201).json({
      success: true,
      message: targetYears.length > 1
        ? `Payments for ${yearsLabel} submitted for verification.`
        : "Payment submitted for verification.",
      data: serializePayment(primaryPayment),
      payments: createdPayments.map(serializePayment),
    });
  } catch (error) {
    next(error);
  }
};

exports.verifyPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    const nextStatus = req.body.paymentStatus || "completed";
    const verificationNotes = String(req.body.verificationNotes || "").trim();

    if (nextStatus === "failed" && !verificationNotes) {
      return res.status(400).json({
        success: false,
        message: "Please provide a description of the payment issue.",
      });
    }

    payment.paymentStatus = nextStatus;
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    payment.verificationNotes = verificationNotes;

    if (nextStatus === "completed" && !payment.paidAt) {
      payment.paidAt = new Date();
    }

    await payment.save();

    // Sync linked event registration if applicable
    if (payment.eventRegistrationId) {
      const eventReg = await EventRegistration.findById(payment.eventRegistrationId);
      if (eventReg) {
        if (nextStatus === "completed") {
          eventReg.paymentStatus = "paid";
          eventReg.amountPaid = payment.amount;
          if (eventReg.registrationStatus === "pending_payment") {
            eventReg.registrationStatus = "confirmed";
          }
          await eventReg.save();
        } else if (nextStatus === "failed") {
          eventReg.paymentStatus = "pending";
          await eventReg.save();
        }
      }
    }

    const member = payment.memberId ? await Member.findById(payment.memberId) : null;
    const recipientEmail = member?.personalDetails?.personalEmail || payment.payerDetails?.email;
    const recipientName = member?.personalDetails?.nameWithInitials || payment.payerDetails?.fullName || "Member";

    if (member) {
      if (nextStatus === "completed") {
        await Notification.create({
          recipientId: member._id,
          recipientType: "member",
          type: "payment_verified",
          title: "Payment Verified",
          message: `Your payment of LKR ${Number(payment.amount || 0).toLocaleString()} for ${payment.paymentYear || "your membership"} has been verified.${verificationNotes ? ` Admin note: ${verificationNotes}` : ""}`,
          metadata: {
            paymentId: payment._id,
            paymentYear: payment.paymentYear,
            verificationNotes,
          },
        });
      } else if (nextStatus === "failed") {
        await Notification.create({
          recipientId: member._id,
          recipientType: "member",
          type: "payment_issue",
          title: `Payment Verification Issue${payment.paymentYear ? ` (${payment.paymentYear})` : ""}`,
          message: `Your payment of LKR ${Number(payment.amount || 0).toLocaleString()} could not be verified. Issue: ${verificationNotes}`,
          metadata: {
            paymentId: payment._id,
            paymentYear: payment.paymentYear,
            issueDescription: verificationNotes,
          },
        });
      }
    }

    let emailSent = false;
    if (isDeliverableEmail(recipientEmail)) {
      try {
        if (nextStatus === "completed") {
          await sendPaymentVerifiedEmail(
            recipientEmail,
            recipientName,
            payment.amount,
            payment.paymentYear,
            {
              paymentMethod: payment.paymentMethod,
              receiptNumber: payment.receiptNumber,
              transactionId: payment.transactionId,
              notes: payment.notes,
              verificationNotes,
            }
          );
          emailSent = true;
        } else if (nextStatus === "failed") {
          await sendPaymentIssueEmail(recipientEmail, {
            memberName: recipientName,
            amount: payment.amount,
            paymentYear: payment.paymentYear,
            paymentMethod: payment.paymentMethod,
            transactionId: payment.transactionId,
            receiptNumber: payment.receiptNumber,
            notes: payment.notes,
            issueDescription: verificationNotes,
          });
          emailSent = true;
        }
      } catch (emailErr) {
        console.error("Error sending payment verification/issue email:", emailErr);
      }
    }

    res.status(200).json({
      success: true,
      message: nextStatus === "failed"
        ? "Payment flagged with issue and member notified."
        : "Payment updated successfully",
      data: serializePayment(payment),
      emailSent,
    });
  } catch (error) {
    next(error);
  }
};

exports.sendRenewalReminders = async (req, res, next) => {
  try {
    const year = Number(req.body.year) || new Date().getFullYear();
    const customMessage = String(req.body.customMessage || "").trim();
    const deadlineDate = req.body.deadlineDate ? new Date(req.body.deadlineDate) : null;
    const requestedMemberIds = Array.isArray(req.body.memberIds) ? req.body.memberIds.filter(Boolean) : [];

    if (deadlineDate && Number.isNaN(deadlineDate.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid payment deadline date." });
    }

    let targets = [];
    if (requestedMemberIds.length > 0) {
      const members = await Member.find({ _id: { $in: requestedMemberIds } })
        .populate("category", "name prefix annualFee tier requiresConsecutiveYears");
      const payments = await Payment.find({ memberId: { $in: requestedMemberIds } }).lean();
      const paymentsById = new Map();
      for (const p of payments) {
        const key = String(p.memberId);
        if (!paymentsById.has(key)) paymentsById.set(key, []);
        paymentsById.get(key).push(p);
      }

      targets = members.map((member) => {
        const summary = summarizeMemberPayments(member, paymentsById.get(String(member._id)) || [], year);
        return {
          memberDoc: member,
          _id: member._id,
          name: member.personalDetails?.nameWithInitials || member.personalDetails?.fullName,
          email: member.personalDetails?.personalEmail,
          currentYearStatus: summary.currentYearStatus,
          paymentSummary: summary,
        };
      });
    } else {
      const overview = await buildRenewalOverview(year);
      targets = overview.dueMembers;
    }

    let emailCount = 0;

    for (const target of targets) {
      const summary = target.paymentSummary;
      const unpaidYears = summary?.unpaidYears?.length ? summary.unpaidYears : [year];
      const amount = summary?.totalArrearsAmount || summary?.annualFee;

      if (deadlineDate) {
        await Member.findByIdAndUpdate(target._id, {
          $set: {
            paymentObligation: {
              year,
              dueDate: deadlineDate,
              amountDue: amount,
              customMessage,
              setBy: req.user._id,
              setAt: new Date(),
            },
          },
        });
      }

      const deadlineText = deadlineDate
        ? ` Payment deadline: ${deadlineDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.`
        : "";
      const customText = customMessage ? ` Message: ${customMessage}` : "";

      await Notification.create({
        recipientId: target._id,
        recipientType: "member",
        type: deadlineDate ? "payment_deadline" : "renewal_reminder",
        title: deadlineDate
          ? `Payment Deadline & Renewal Reminder - ${unpaidYears.join(", ")}`
          : `Annual Membership Renewal Reminder - ${unpaidYears.join(", ")}`,
        message: `Your IEPSL membership payment for ${unpaidYears.join(", ")} is pending.${deadlineText}${customText}`,
        metadata: {
          year,
          unpaidYears,
          amount,
          deadlineDate: deadlineDate ? deadlineDate.toISOString() : null,
          customMessage,
          status: target.currentYearStatus,
        },
      });

      if (isDeliverableEmail(target.email)) {
        sendRenewalReminderEmail(target.email, target.name, year, {
          unpaidYears,
          amount,
          deadlineDate,
          customMessage,
        }).catch((error) =>
          console.error("Error sending renewal reminder email:", error)
        );
        emailCount += 1;
      }
    }

    res.status(200).json({
      success: true,
      message: `Renewal reminders sent for ${targets.length} member(s).`,
      data: {
        year,
        reminderCount: targets.length,
        emailCount,
        deadlineDate: deadlineDate ? deadlineDate.toISOString() : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.setMemberPaymentDeadline = async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.memberId).populate(
      "category",
      "name prefix annualFee"
    );
    if (!member) {
      return res.status(404).json({ success: false, message: "Member not found" });
    }

    const year = Number(req.body.year) || new Date().getFullYear();
    const dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    if (!dueDate || Number.isNaN(dueDate.getTime())) {
      return res.status(400).json({ success: false, message: "Please provide a valid deadline date." });
    }

    const payments = await Payment.find({ memberId: member._id }).lean();
    const summary = summarizeMemberPayments(member, payments, year);
    const amountDue = req.body.amountDue !== undefined && req.body.amountDue !== ""
      ? Number(req.body.amountDue)
      : (summary.totalArrearsAmount || summary.annualFee);
    const customMessage = String(req.body.customMessage || "").trim();

    member.paymentObligation = {
      year,
      dueDate,
      amountDue,
      customMessage,
      setBy: req.user._id,
      setAt: new Date(),
    };
    await member.save();

    const notifyMember = req.body.notifyMember !== false;
    let emailSent = false;

    if (notifyMember) {
      const formattedDeadline = dueDate.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      await Notification.create({
        recipientId: member._id,
        recipientType: "member",
        type: "payment_deadline",
        title: `Payment Deadline Assigned (${year})`,
        message: `Your membership payment deadline for ${year} (LKR ${Number(amountDue || 0).toLocaleString()}) is ${formattedDeadline}.${customMessage ? ` Note: ${customMessage}` : ""}`,
        metadata: {
          year,
          dueDate: dueDate.toISOString(),
          amountDue,
          customMessage,
        },
      });

      if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
        try {
          await sendRenewalReminderEmail(
            member.personalDetails.personalEmail,
            member.personalDetails.nameWithInitials || member.personalDetails.fullName,
            year,
            {
              unpaidYears: summary.unpaidYears.length ? summary.unpaidYears : [year],
              amount: amountDue,
              deadlineDate: dueDate,
              customMessage,
            }
          );
          emailSent = true;
        } catch (err) {
          console.error("Error sending payment deadline email:", err);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: "Individual payment deadline saved.",
      data: {
        memberId: member._id,
        paymentObligation: member.paymentObligation,
        emailSent,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.sendMemberMessage = async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.memberId).populate("category", "name prefix annualFee");
    if (!member) {
      return res.status(404).json({ success: false, message: "Member not found" });
    }

    const subject = String(req.body.subject || "Message from IEPSL Administration").trim();
    const message = String(req.body.message || "").trim();
    const deadlineDate = req.body.deadlineDate ? new Date(req.body.deadlineDate) : null;
    const year = Number(req.body.year) || new Date().getFullYear();

    if (!message) {
      return res.status(400).json({ success: false, message: "Message content is required." });
    }

    if (deadlineDate && !Number.isNaN(deadlineDate.getTime())) {
      const payments = await Payment.find({ memberId: member._id }).lean();
      const summary = summarizeMemberPayments(member, payments, year);
      member.paymentObligation = {
        year,
        dueDate: deadlineDate,
        amountDue: summary.totalArrearsAmount || summary.annualFee,
        customMessage: message,
        setBy: req.user._id,
        setAt: new Date(),
      };
      await member.save();
    }

    await Notification.create({
      recipientId: member._id,
      recipientType: "member",
      type: "admin_message",
      title: subject,
      message: deadlineDate
        ? `${message} (Payment deadline: ${deadlineDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })})`
        : message,
      metadata: {
        subject,
        deadlineDate: deadlineDate ? deadlineDate.toISOString() : null,
        sentBy: req.user._id,
      },
    });

    let emailSent = false;
    if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
      try {
        await sendAdminCustomMessageEmail(member.personalDetails.personalEmail, {
          memberName: member.personalDetails.nameWithInitials || member.personalDetails.fullName,
          subject,
          message,
          deadlineDate,
        });
        emailSent = true;
      } catch (err) {
        console.error("Error sending custom member email:", err);
      }
    }

    res.status(200).json({
      success: true,
      message: emailSent
        ? "Message delivered to member via email and dashboard notification."
        : "Message sent to member's dashboard notifications.",
      data: { emailSent },
    });
  } catch (error) {
    next(error);
  }
};

exports.getMemberPaymentOverview = async (memberId, year = new Date().getFullYear()) => {
  const member = await Member.findById(memberId)
    .populate("category", "name prefix annualFee tier requiresConsecutiveYears")
    .lean();
  const payments = await Payment.find({ memberId }).lean();

  return {
    member,
    summary: summarizeMemberPayments(member, payments, year),
    payments: payments.map(serializePayment),
  };
};

exports.createGatewaySession = async (req, res, next) => {
  try {
    const { amount, purpose, relatedId } = req.body;
    const session = await PaymentGatewayService.createCheckoutSession({
      amount: Number(amount),
      currency: "LKR",
      purpose: purpose || "IEPSL Payment",
      relatedId,
      customer: {
        fullName: req.user?.personalDetails?.fullName || req.user?.username || "Guest Member",
        email: req.user?.personalDetails?.personalEmail || req.user?.email || "guest@iepsl.lk",
        phone: req.user?.personalDetails?.mobileNumber || "",
      },
    });
    res.status(200).json({ success: true, data: session });
  } catch (error) {
    next(error);
  }
};

exports.completeGatewayPayment = async (req, res, next) => {
  try {
    if (req.userType !== "member") {
      return res.status(403).json({ success: false, message: "Only members can complete member gateway payments." });
    }

    const { amount, paymentType = "annual", paymentYear, years, cardDetails, orderId, notes = "" } = req.body;
    const member = await Member.findById(req.user._id).populate(
      "category",
      "name prefix annualFee tier requiresConsecutiveYears"
    );
    if (!member) {
      return res.status(404).json({ success: false, message: "Member not found" });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ success: false, message: "Enter a valid payment amount." });
    }

    const targetYears = parsePaymentYears(years, paymentYear);
    const existingPayments = await Payment.find({ memberId: member._id }).lean();
    const seqCheck = validateSequentialYears(member, existingPayments, targetYears, paymentType);
    if (!seqCheck.valid) {
      return res.status(400).json({
        success: false,
        message: seqCheck.message,
        data: {
          requiredNextYear: seqCheck.requiredNextYear,
          unpaidYears: seqCheck.summary.unpaidYears,
          annualFee: seqCheck.summary.annualFee,
        },
      });
    }

    const gatewayResult = await PaymentGatewayService.processPayment({
      orderId: orderId || `MEM-${member._id}-${Date.now()}`,
      amount: numericAmount,
      currency: "LKR",
      cardDetails,
      customer: {
        fullName: member.personalDetails?.fullName,
        email: member.personalDetails?.personalEmail,
        phone: member.personalDetails?.mobileNumber,
      },
    });

    const perYearAmount = Number((numericAmount / targetYears.length).toFixed(2));
    const cleanNotes = String(notes || "").trim();
    const createdPayments = [];

    for (const yr of targetYears) {
      const payment = await Payment.create({
        memberId: member._id,
        membershipId: member.membershipId || "MEMBER",
        paymentType,
        amount: perYearAmount,
        paymentYear: yr,
        dueDate: new Date(`${yr}-12-31T00:00:00.000Z`),
        currency: "LKR",
        paymentMethod: "gateway",
        paymentStatus: "completed",
        transactionId: gatewayResult.transactionId,
        receiptNumber: gatewayResult.receiptNumber,
        paidAt: new Date(),
        source: "member",
        submittedByMember: true,
        notes: cleanNotes,
        gatewayDetails: {
          gateway: gatewayResult.gateway,
          referenceId: gatewayResult.transactionId,
          orderId: gatewayResult.orderId,
          cardType: gatewayResult.cardDetails.cardType,
          paymentGatewayResponse: gatewayResult,
        },
      });
      createdPayments.push(payment);
    }

    const primaryPayment = createdPayments[0];
    const yearsLabel = targetYears.join(", ");

    await Notification.create({
      recipientId: member._id,
      recipientType: "member",
      type: "payment_verified",
      title: "Online Payment Completed",
      message: `Your online payment of LKR ${numericAmount.toLocaleString()} for ${yearsLabel} is confirmed (Receipt: ${gatewayResult.receiptNumber}).`,
      metadata: { paymentId: primaryPayment._id, coveredYears: targetYears, notes: cleanNotes },
    });

    if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
      sendPaymentVerifiedEmail(
        member.personalDetails.personalEmail,
        member.personalDetails.nameWithInitials,
        numericAmount,
        yearsLabel,
        {
          paymentMethod: "gateway",
          receiptNumber: gatewayResult.receiptNumber,
          transactionId: gatewayResult.transactionId,
          notes: cleanNotes,
        }
      ).catch((err) => console.error(err));
    }

    res.status(201).json({
      success: true,
      message: "Online payment completed successfully",
      data: serializePayment(primaryPayment),
      payments: createdPayments.map(serializePayment),
    });
  } catch (error) {
    next(error);
  }
};
