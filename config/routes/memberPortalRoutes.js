const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const {
  uploadRegistrationDocuments,
  uploadPaymentProof,
  uploadMultiple,
  handleUploadError,
} = require("../middleware/uploadMiddleware");
const {
  updateMyDocuments,
  getMyNotifications,
  markMyNotificationRead,
  getMyPayments,
  getMyCardShare,
  toggleMyCardShare,
  regenerateMyCardShare,
} = require("../controllers/memberPortalController");
const { recordMyPayment, createGatewaySession, completeGatewayPayment } = require("../controllers/paymentController");
const {
  submitMyUpdateRequest,
  getMyUpdateRequests,
  getMyUpgradeOptionsAndRequests,
  submitCategoryUpgradeRequest,
} = require("../controllers/managementController");

router.use(protect);

router.post("/documents", uploadRegistrationDocuments, handleUploadError, updateMyDocuments);
router.get("/notifications", getMyNotifications);
router.put("/notifications/:notificationId/read", markMyNotificationRead);
router.get("/payments", getMyPayments);
router.post("/payments", uploadPaymentProof, handleUploadError, recordMyPayment);
router.post("/payments/gateway/checkout", createGatewaySession);
router.post("/payments/gateway/complete", completeGatewayPayment);
router.get("/card-share", getMyCardShare);
router.patch("/card-share/toggle", toggleMyCardShare);
router.post("/card-share/regenerate", regenerateMyCardShare);
router.get("/category-upgrade-requests", getMyUpgradeOptionsAndRequests);
router.post(
  "/category-upgrade-requests",
  uploadMultiple("supportingDocuments", 5),
  handleUploadError,
  submitCategoryUpgradeRequest
);
router.get("/profile-update-requests", getMyUpdateRequests);
router.post("/profile-update-requests", submitMyUpdateRequest);

module.exports = router;
