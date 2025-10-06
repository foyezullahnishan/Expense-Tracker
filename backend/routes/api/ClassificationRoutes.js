/*
 * Classification API Routes
 * Defines all endpoints for transaction category management in the financial tracking system
 * with comprehensive CRUD operations and advanced filtering capabilities.
 */

const express = require("express");
const classificationController = require("../../controllers/core/ClassificationManager");
const { verifyAuthentication } = require("../../middlewares/security/AuthenticationGuard");

// Initialize Express Router for classification routes
const classificationRouter = express.Router();

/**
 * Classification Management Route Definitions
 * All routes require authentication and follow RESTful conventions
 */

// ====================
// CLASSIFICATION CRUD OPERATIONS
// ====================

/**
 * Classification Creation Endpoint
 * POST /api/v1/categories/create
 * Creates a new transaction category for the authenticated user
 * Requires: Valid JWT token, classification name, and flow direction
 */
classificationRouter.post(
  "/api/v1/categories/create",
  verifyAuthentication,
  classificationController.establishNewClassification
);

/**
 * Classification Retrieval Endpoint
 * GET /api/v1/categories/lists
 * Retrieves all active classifications for the authenticated user
 * Optional query parameters:
 * - flowType: Filter by income/expense type
 * Requires: Valid JWT token
 */
classificationRouter.get(
  "/api/v1/categories/lists",
  verifyAuthentication,
  classificationController.retrieveUserClassifications
);

/**
 * Classification Filtering Endpoint
 * GET /api/v1/categories/filter
 * Advanced classification filtering with multiple criteria
 * Query parameters:
 * - flowType: Filter by transaction flow (income/expense)
 * Requires: Valid JWT token
 */
classificationRouter.get(
  "/api/v1/categories/filter",
  verifyAuthentication,
  classificationController.getClassificationsByType
);

/**
 * Classification Update Endpoint
 * PUT /api/v1/categories/update/:id
 * Updates an existing classification with new information
 * Updates related financial records if classification name changes
 * Requires: Valid JWT token, classification ownership
 */
classificationRouter.put(
  "/api/v1/categories/update/:id",
  verifyAuthentication,
  classificationController.modifyExistingClassification
);

/**
 * Classification Deletion Endpoint
 * DELETE /api/v1/categories/delete/:id
 * Soft deletes a classification and updates related financial records
 * Requires: Valid JWT token, classification ownership
 */
classificationRouter.delete(
  "/api/v1/categories/delete/:id",
  verifyAuthentication,
  classificationController.removeClassification
);

// ====================
// ROUTE PARAMETER VALIDATION MIDDLEWARE
// ====================

/**
 * Classification ID Parameter Validator
 * Validates that the id parameter is a valid MongoDB ObjectId
 */
classificationRouter.param('id', (request, response, next, id) => {
  // Basic ObjectId format validation
  const objectIdPattern = /^[0-9a-fA-F]{24}$/;
  
  if (!objectIdPattern.test(id)) {
    const validationError = new Error("Invalid classification ID format");
    validationError.status = 400;
    return next(validationError);
  }
  
  // Attach validated ID to request for use in handlers
  request.validatedClassificationId = id;
  next();
});

// ====================
// ROUTE DOCUMENTATION
// ====================

/**
 * Classification API Endpoints Summary: 
 * Authentication:
 * - All routes require Bearer token authentication
 * - Format: "Authorization: Bearer <jwt-token>"
 * 
 * Request/Response Format:
 * - Content-Type: application/json
 * - Success: { success: true, message: "...", data: {...} }
 * - Error: { success: false, error: { message: "...", ... } }
 * 
 * Classification Object Structure:
 * {
 *   classificationId: ObjectId,
 *   classificationLabel: String (lowercase, trimmed),
 *   flowDirection: String (income|expense),
 *   accountOwner: ObjectId,
 *   isActive: Boolean,
 *   createdAt: Date,
 *   updatedAt: Date
 * }
 * 
 * Flow Direction Values:
 * - "income": For revenue/earning categories
 * - "expense": For spending/cost categories
 */

// Export classification router
module.exports = classificationRouter;
