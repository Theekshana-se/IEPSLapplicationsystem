const Notification = require("../models/Notification");
const Payment = require("../models/Payment");
const Member = require("../models/Member");
const { createStoredFileRecord, normalizeStoredPath } = require("../utils/fileStorage");
const { serializeMember } = require("../utils/serializeMember");
const { summarizeMemberPayments, evaluateMemberStanding } = require("../utils/paymentTracking");
const { generateCardShareToken, ensureMemberCardShareToken } = require("../utils/cardToken");

function ensureMemberAccess(req, res) {
  if (req.userType !== "member") {
    res.status(403).json({
      success: false,
      message: "Only members can access this route.",
    });
    return false;
  }

  return true;
}

exports.updateMyDocuments = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const member = await Member.findById(req.user._id);

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    const documents = {
      ...(member.documents || {}),
    };
    const documentDetails = {
      ...(member.documentDetails || {}),
    };

    if (req.files?.profilePhoto?.[0]) {
      const profilePhoto = await createStoredFileRecord(req.files.profilePhoto[0]);
      documents.profilePhoto = profilePhoto.path;
      documentDetails.profilePhoto = profilePhoto;
    }

    if (req.files?.nicCopy?.[0]) {
      const nicCopy = await createStoredFileRecord(req.files.nicCopy[0]);
      documents.nicCopy = nicCopy.path;
      documentDetails.nicCopy = nicCopy;
    }

    if (req.files?.cvDocument?.[0]) {
      const cvDocument = await createStoredFileRecord(req.files.cvDocument[0]);
      documents.cvDocument = cvDocument.path;
      documentDetails.cvDocument = cvDocument;
    }

    if (req.files?.degreeCertificates?.length) {
      const degreeCertificates = await Promise.all(
        req.files.degreeCertificates.map((file) => createStoredFileRecord(file))
      );
      documents.degreeCertificates = degreeCertificates.map((file) => file.path);
      documentDetails.degreeCertificates = degreeCertificates;
    }

    member.documents = documents;
    member.documentDetails = documentDetails;
    await member.save();

    await Notification.create({
      recipientType: "admin",
      type: "document_uploaded",
      title: "Member Documents Updated",
      message: `${member.personalDetails.nameWithInitials} updated profile or verification documents.`,
      metadata: {
        memberId: member._id,
        memberName: member.personalDetails.nameWithInitials,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Documents updated successfully",
      data: {
        member: serializeMember(member),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyNotifications = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const notifications = await Notification.find({
      recipientType: "member",
      recipientId: req.user._id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

exports.markMyNotificationRead = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const notification = await Notification.findOne({
      _id: req.params.notificationId,
      recipientType: "member",
      recipientId: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyPayments = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const member = await Member.findById(req.user._id)
      .populate("category", "name prefix annualFee tier requiresConsecutiveYears")
      .lean();

    const payments = await Payment.find({
      memberId: req.user._id,
    }).sort({ paymentYear: -1, createdAt: -1 });

    const paymentSummary = summarizeMemberPayments(member || req.user, payments);
    const standing = evaluateMemberStanding(member || req.user, paymentSummary);

    res.status(200).json({
      success: true,
      data: {
        summary: paymentSummary,
        standing,
        paymentObligation: member?.paymentObligation || null,
        category: member?.category || null,
        payments: payments.map((payment) => {
          const plain = payment.toObject();
          if (plain.paymentProof) plain.paymentProof = normalizeStoredPath(plain.paymentProof);
          if (plain.paymentProofDetails?.path) plain.paymentProofDetails.path = normalizeStoredPath(plain.paymentProofDetails.path);
          return plain;
        }),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyCardShare = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const member = await Member.findById(req.user._id).populate(
      "category",
      "name prefix annualFee tier requiresConsecutiveYears"
    );

    if (!member || !member.membershipId) {
      return res.status(404).json({
        success: false,
        message: "Active membership ID is required before sharing your membership card.",
      });
    }

    const cardShareToken = await ensureMemberCardShareToken(member);
    const payments = await Payment.find({ memberId: member._id }).lean();
    const summary = summarizeMemberPayments(member, payments);
    const standing = evaluateMemberStanding(member, summary);

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
    const shareUrl = `${frontendUrl}/member-status/${cardShareToken}`;

    res.status(200).json({
      success: true,
      data: {
        cardShareToken,
        cardShareEnabled: member.cardShareEnabled !== false,
        shareUrl,
        membershipId: member.membershipId,
        standing,
        summary,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.toggleMyCardShare = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const member = await Member.findById(req.user._id);
    if (!member || !member.membershipId) {
      return res.status(404).json({
        success: false,
        message: "Active membership ID is required before configuring card sharing.",
      });
    }

    await ensureMemberCardShareToken(member);
    const nextEnabled =
      typeof req.body.enabled === "boolean"
        ? req.body.enabled
        : !(member.cardShareEnabled !== false);

    member.cardShareEnabled = nextEnabled;
    await member.save();

    res.status(200).json({
      success: true,
      message: nextEnabled
        ? "Public membership status sharing enabled."
        : "Public membership status sharing paused.",
      data: {
        cardShareToken: member.cardShareToken,
        cardShareEnabled: member.cardShareEnabled,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.regenerateMyCardShare = async (req, res, next) => {
  try {
    if (!ensureMemberAccess(req, res)) {
      return;
    }

    const member = await Member.findById(req.user._id);
    if (!member || !member.membershipId) {
      return res.status(404).json({
        success: false,
        message: "Active membership ID is required before regenerating a share link.",
      });
    }

    member.cardShareToken = generateCardShareToken();
    member.cardShareEnabled = true;
    await member.save();

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
    res.status(200).json({
      success: true,
      message: "New share link generated. Previous verification links are now invalid.",
      data: {
        cardShareToken: member.cardShareToken,
        cardShareEnabled: member.cardShareEnabled,
        shareUrl: `${frontendUrl}/member-status/${member.cardShareToken}`,
      },
    });
  } catch (error) {
    next(error);
  }
};
