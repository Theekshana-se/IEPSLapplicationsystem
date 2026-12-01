const Member = require("../models/Member");
const Payment = require("../models/Payment");

const DEFAULT_ANNUAL_FEE = 5000;

function parseYear(value) {
  if (!value) {
    return null;
  }

  const match = String(value).match(/\b(20\d{2}|19\d{2})\b/);
  return match ? Number(match[0]) : null;
}

function getLegacyPaymentNoteStatus(note) {
  const normalized = String(note || "").trim().toLowerCase();

  if (!normalized) {
    return "missing";
  }

  if (["n", "no", "na", "not paid"].includes(normalized)) {
    return "missing";
  }

  if (
    normalized === "p" ||
    normalized === "p?" ||
    normalized.includes("pending") ||
    normalized.includes("will send receipt")
  ) {
    return "pending";
  }

  return "completed";
}

function getLegacyPaymentStatusMap(member) {
  const map = new Map();
  const paymentHistory = member?.legacyImport?.paymentHistory || {};

  for (const [columnName, note] of Object.entries(paymentHistory)) {
    const year = parseYear(columnName);
    if (!year) {
      continue;
    }

    map.set(year, getLegacyPaymentNoteStatus(note));
  }

  return map;
}

function getMemberStartYear(member) {
  const legacyYear = parseYear(member?.legacyImport?.rawRow?.["Member from (year)"]);
  if (legacyYear) {
    return legacyYear;
  }

  if (member?.reviewedAt) {
    return new Date(member.reviewedAt).getFullYear();
  }

  const createdAtYear = member?.createdAt ? new Date(member.createdAt).getFullYear() : null;
  return createdAtYear || new Date().getFullYear();
}

function getMemberAnnualFee(member) {
  const categoryFee = Number(member?.category?.annualFee);
  if (Number.isFinite(categoryFee) && categoryFee > 0) {
    return categoryFee;
  }

  const obligationFee = Number(member?.paymentObligation?.amountDue);
  if (Number.isFinite(obligationFee) && obligationFee > 0) {
    return obligationFee;
  }

  return DEFAULT_ANNUAL_FEE;
}

function computeConsecutiveStreaks(completedYears, targetYear) {
  const sortedAsc = Array.from(completedYears).sort((a, b) => a - b);
  if (!sortedAsc.length) {
    return {
      consecutivePaidYears: 0,
      longestConsecutiveStreak: 0,
      streakFromLatestPaid: 0,
      streakBroken: false,
    };
  }

  let longestConsecutiveStreak = 1;
  let running = 1;
  for (let i = 1; i < sortedAsc.length; i += 1) {
    if (sortedAsc[i] === sortedAsc[i - 1] + 1) {
      running += 1;
      if (running > longestConsecutiveStreak) {
        longestConsecutiveStreak = running;
      }
    } else {
      running = 1;
    }
  }

  const latestPaidYear = sortedAsc[sortedAsc.length - 1];
  let streakFromLatestPaid = 1;
  let cursor = latestPaidYear - 1;
  while (completedYears.has(cursor)) {
    streakFromLatestPaid += 1;
    cursor -= 1;
  }

  // If there is at least one completely missed prior year between latestPaidYear and targetYear,
  // continuity is broken until that gap is cleared.
  let streakBroken = false;
  for (let y = latestPaidYear + 1; y < targetYear; y += 1) {
    if (!completedYears.has(y)) {
      streakBroken = true;
      break;
    }
  }

  return {
    consecutivePaidYears: streakBroken ? 0 : streakFromLatestPaid,
    longestConsecutiveStreak,
    streakFromLatestPaid,
    streakBroken,
  };
}

function summarizeMemberPayments(member, payments = [], year = new Date().getFullYear()) {
  const completedYears = new Set();
  const pendingYears = new Set();

  for (const payment of payments) {
    // Only annual/renewal payments count toward yearly membership continuity.
    if (
      payment.paymentType &&
      !["annual", "renewal"].includes(payment.paymentType)
    ) {
      continue;
    }

    const paymentYear =
      payment.paymentYear ||
      (payment.paidAt ? new Date(payment.paidAt).getFullYear() : null) ||
      (payment.dueDate ? new Date(payment.dueDate).getFullYear() : null);

    if (!paymentYear) {
      continue;
    }

    if (payment.paymentStatus === "completed") {
      completedYears.add(paymentYear);
      pendingYears.delete(paymentYear);
    } else if (payment.paymentStatus === "pending" && !completedYears.has(paymentYear)) {
      pendingYears.add(paymentYear);
    }
  }

  const legacyMap = getLegacyPaymentStatusMap(member);
  for (const [legacyYear, status] of legacyMap.entries()) {
    if (status === "completed" && !pendingYears.has(legacyYear)) {
      completedYears.add(legacyYear);
    }

    if (status === "pending" && !completedYears.has(legacyYear)) {
      pendingYears.add(legacyYear);
    }
  }

  const currentYearStatus = completedYears.has(year)
    ? "completed"
    : pendingYears.has(year)
      ? "pending"
      : "due";

  const latestPaidYear =
    completedYears.size > 0 ? Math.max(...Array.from(completedYears.values())) : null;
  const earliestPaidYear =
    completedYears.size > 0 ? Math.min(...Array.from(completedYears.values())) : null;

  const isApprovedOrActive = ["approved", "active"].includes(member?.status);
  const memberStartYear = getMemberStartYear(member);
  const isLegacy = Boolean(member?.legacyImport?.sourceFile);

  let trackingStartYear = year;
  if (isApprovedOrActive) {
    if (isLegacy) {
      if (earliestPaidYear) {
        trackingStartYear = Math.min(earliestPaidYear, year);
      } else {
        const legacyYears = Array.from(legacyMap.keys());
        const earliestLegacy = legacyYears.length ? Math.min(...legacyYears) : year;
        trackingStartYear = Math.max(memberStartYear, Math.min(earliestLegacy, year));
      }
    } else {
      const reviewedOrCreatedYear = member?.reviewedAt
        ? new Date(member.reviewedAt).getFullYear()
        : member?.createdAt
          ? new Date(member.createdAt).getFullYear()
          : year;
      trackingStartYear = earliestPaidYear
        ? Math.min(earliestPaidYear, reviewedOrCreatedYear)
        : reviewedOrCreatedYear;
    }
  } else if (earliestPaidYear) {
    trackingStartYear = Math.min(earliestPaidYear, year);
  }

  const unpaidYears = [];
  const unsettledYears = [];
  if (isApprovedOrActive || earliestPaidYear || pendingYears.size > 0) {
    for (let y = trackingStartYear; y <= year; y += 1) {
      if (!completedYears.has(y)) {
        unsettledYears.push(y);
        if (!pendingYears.has(y)) {
          unpaidYears.push(y);
        }
      }
    }
  } else {
    unpaidYears.push(year);
    unsettledYears.push(year);
  }

  const priorUnpaidYears = unpaidYears.filter((y) => y < year);
  const priorUnsettledYears = unsettledYears.filter((y) => y < year);
  const requiredNextYear = unpaidYears.length > 0 ? unpaidYears[0] : null;
  const annualFee = getMemberAnnualFee(member);
  const streaks = computeConsecutiveStreaks(completedYears, year);

  return {
    currentYear: year,
    currentYearStatus,
    currentYearPaid: currentYearStatus === "completed",
    latestPaidYear,
    paidYears: Array.from(completedYears.values()).sort((a, b) => b - a),
    pendingYears: Array.from(pendingYears.values()).sort((a, b) => b - a),
    unpaidYears,
    priorUnpaidYears,
    priorUnsettledYears,
    hasPriorArrears: priorUnpaidYears.length > 0,
    hasPendingPriorArrears:
      priorUnpaidYears.length === 0 && priorUnsettledYears.length > 0,
    requiredNextYear,
    annualFee,
    totalArrearsAmount: unpaidYears.length * annualFee,
    priorArrearsAmount: priorUnpaidYears.length * annualFee,
    expectedFromYear: memberStartYear,
    trackingStartYear,
    ...streaks,
  };
}

function evaluateMemberStanding(member, summary) {
  if (!member) {
    return {
      isActive: false,
      effectiveStatus: "non_member",
      reason: "No membership record found.",
    };
  }

  const status = member.status;
  if (!["active", "approved"].includes(status)) {
    return {
      isActive: false,
      effectiveStatus: status || "pending",
      reason: `Membership status is currently "${status}".`,
    };
  }

  if (summary?.hasPriorArrears) {
    return {
      isActive: false,
      effectiveStatus: "arrears_due",
      reason: `Unpaid annual dues from ${summary.priorUnpaidYears.join(", ")} must be settled before continuing.`,
    };
  }

  return {
    isActive: true,
    effectiveStatus: "active",
    reason: "Active member in good standing.",
  };
}

async function buildRenewalOverview(year = new Date().getFullYear()) {
  const members = await Member.find({
    status: { $in: ["approved", "active"] },
  })
    .populate("category", "name prefix annualFee tier requiresConsecutiveYears")
    .lean();

  const payments = await Payment.find({
    paymentType: { $in: ["annual", "renewal"] },
  }).lean();

  const paymentsByMemberId = new Map();

  for (const payment of payments) {
    const memberId = String(payment.memberId);
    if (!paymentsByMemberId.has(memberId)) {
      paymentsByMemberId.set(memberId, []);
    }
    paymentsByMemberId.get(memberId).push(payment);
  }

  const dueMembers = [];
  let completedCount = 0;
  let pendingVerificationCount = 0;

  for (const member of members) {
    const summary = summarizeMemberPayments(
      member,
      paymentsByMemberId.get(String(member._id)) || [],
      year
    );

    if (summary.currentYearStatus === "completed" && !summary.hasPriorArrears) {
      completedCount += 1;
      continue;
    }

    if (summary.currentYearStatus === "pending") {
      pendingVerificationCount += 1;
    }

    dueMembers.push({
      _id: member._id,
      membershipId: member.membershipId,
      name: member.personalDetails?.nameWithInitials || member.personalDetails?.fullName,
      fullName: member.personalDetails?.fullName,
      email: member.personalDetails?.personalEmail,
      district: member.personalDetails?.district,
      category: member.category || null,
      paymentObligation: member.paymentObligation || null,
      currentYearStatus: summary.currentYearStatus,
      latestPaidYear: summary.latestPaidYear,
      paymentSummary: summary,
    });
  }

  dueMembers.sort((a, b) => {
    if (a.currentYearStatus === b.currentYearStatus) {
      return (a.name || "").localeCompare(b.name || "");
    }

    return a.currentYearStatus === "pending" ? -1 : 1;
  });

  return {
    year,
    totalTrackedMembers: members.length,
    completedCount,
    pendingVerificationCount,
    dueMembers,
  };
}

module.exports = {
  DEFAULT_ANNUAL_FEE,
  getLegacyPaymentNoteStatus,
  getMemberAnnualFee,
  evaluateMemberStanding,
  summarizeMemberPayments,
  buildRenewalOverview,
};
