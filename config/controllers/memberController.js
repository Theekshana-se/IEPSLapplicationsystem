const Member = require("../models/Member");
const Payment = require("../models/Payment");
const asyncHandler = require("../middleware/asyncHandler");
const ApiError = require("../utils/ApiError");
const { serializeMember, serializeMembers } = require("../utils/serializeMember");
const { summarizeMemberPayments, evaluateMemberStanding } = require("../utils/paymentTracking");
const { normalizeStoredPath } = require("../utils/fileStorage");

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

exports.createMember = asyncHandler(async (req, res) => {
  const member = await Member.create(req.body);
  res.status(201).json({
    success: true,
    data: member,
  });
});

exports.getAllMembers = asyncHandler(async (req, res) => {
  const members = await Member.find();
  res.status(200).json({
    success: true,
    count: members.length,
    data: serializeMembers(members),
  });
});

exports.getMemberById = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id);

  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  res.status(200).json({
    success: true,
    data: serializeMember(member),
  });
});

exports.searchMemberForReference = asyncHandler(async (req, res) => {
  const { query } = req.query;

  if (!query) {
    throw new ApiError(400, "Search query is required");
  }

  const member = await Member.findOne({
    $or: [
      { membershipId: query },
      { "personalDetails.nicNumber": query }
    ],
    status: { $in: ["approved", "active"] }
  }).select(
    "personalDetails.nameWithInitials personalDetails.personalEmail personalDetails.mobileNumber workExperience membershipId"
  );

  if (!member) {
    return res.status(404).json({
      success: false,
      message: "Member not found or not active"
    });
  }

  const currentWork = member.workExperience.find(w => w.isCurrent) || member.workExperience[0];

  res.status(200).json({
    success: true,
    data: {
      name: member.personalDetails.nameWithInitials,
      email: member.personalDetails.personalEmail,
      phone: member.personalDetails.mobileNumber,
      designation: currentWork ? currentWork.designation : "",
      organization: currentWork ? currentWork.placeOfWork : "",
      membershipId: member.membershipId
    }
  });
});

exports.verifyMemberCard = asyncHandler(async (req, res) => {
  const identifier = String(req.params.identifier || "").trim();
  if (!identifier) {
    throw new ApiError(400, "Verification token or membership ID is required");
  }

  const member = await Member.findOne({
    $or: [
      { cardShareToken: identifier },
      { membershipId: new RegExp(`^${escapeRegex(identifier)}$`, "i") }
    ]
  })
    .populate("category", "name prefix description")
    .lean();

  if (!member) {
    return res.status(404).json({
      success: false,
      message: "Member record not found or verification link is invalid."
    });
  }

  if (member.cardShareEnabled === false) {
    return res.status(403).json({
      success: false,
      disabled: true,
      message: "This member has currently paused public membership status sharing."
    });
  }

  const payments = await Payment.find({ memberId: member._id }).lean();
  const summary = summarizeMemberPayments(member, payments);
  const standing = evaluateMemberStanding(member, summary);

  res.status(200).json({
    success: true,
    data: {
      membershipId: member.membershipId || null,
      fullName: member.personalDetails?.fullName || "",
      nameWithInitials: member.personalDetails?.nameWithInitials || "",
      district: member.personalDetails?.district || "",
      profilePhoto: member.documents?.profilePhoto ? normalizeStoredPath(member.documents.profilePhoto) : "",
      category: member.category ? { name: member.category.name, prefix: member.category.prefix } : null,
      status: member.status === "approved" ? "active" : member.status,
      effectiveStatus: standing.effectiveStatus,
      isActiveStanding: standing.isActive,
      standingReason: standing.reason,
      memberSince: member.createdAt ? new Date(member.createdAt).getFullYear() : null,
      currentYear: summary.currentYear,
      currentYearPaid: summary.currentYearPaid,
      currentYearStatus: summary.currentYearStatus,
      latestPaidYear: summary.latestPaidYear,
      consecutivePaidYears: summary.consecutivePaidYears,
      verifiedAt: new Date().toISOString()
    }
  });
});
